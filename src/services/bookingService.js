'use strict';
const mongoose = require('mongoose');
const Crop = require('../models/Crop');
const Offer = require('../models/Offer');
const Contract = require('../models/Contract');
const Payment = require('../models/Payment');
const { redis, cache, REDIS_URL, isRedisEnabled } = require('../config/redis');
const logger = require('../utils/logger');
const { Queue, Worker } = require('bullmq');

const connection = { url: REDIS_URL };

// Queue for handling payment timeouts and automatic inventory release
const stockReleaseQueue = isRedisEnabled
  ? new Queue('stock-release-queue', { connection })
  : { add: async () => null };

/**
 * 1. High-Performance Crop Fetch (Cache-Aside Pattern)
 * Solves DB crash on heavy read load (10k concurrent users)
 */
async function getCropWithCache(cropId) {
  const cacheKey = `crop:detail:${cropId}`;
  
  // Try Redis Cache First
  const cached = await cache.get(cacheKey);
  if (cached) {
    return cached;
  }

  // Cache Miss: Query DB
  const crop = await Crop.findById(cropId).populate('farmer', 'name phone state avatar rating').lean();
  if (crop) {
    // Cache for 5 minutes (300 seconds)
    await cache.set(cacheKey, crop, 300);
  }
  return crop;
}

/**
 * 2. Atomic Inventory Reservation (Prevents Double Booking & Over-selling)
 * Solves multiple buyers reserving the same stock concurrently
 */
async function reserveStock({ cropId, buyerId, requestedQuantity, pricePerKg, message }) {
  const lockKey = `lock:crop:reserve:${cropId}`;
  
  // Acquire Redis Distributed Lock (TTL 5 sec) to linearize ultra-fast concurrent checkouts
  const acquired = await redis.set(lockKey, buyerId, 'PX', 5000, 'NX');
  if (!acquired) {
    const error = new Error('High demand for this crop! Please retry in a moment.');
    error.statusCode = 429;
    throw error;
  }

  try {
    // ATOMIC UPDATE: Decrement availableQuantity ONLY IF it is >= requestedQuantity
    const updatedCrop = await Crop.findOneAndUpdate(
      {
        _id: cropId,
        status: 'active',
        isAvailable: true,
        availableQuantity: { $gte: requestedQuantity }, // Guard against double-booking race condition
      },
      {
        $inc: {
          availableQuantity: -requestedQuantity,
          reservedQuantity: +requestedQuantity,
        },
      },
      { new: true }
    );

    if (!updatedCrop) {
      const error = new Error('Insufficient available stock or crop listing is inactive.');
      error.statusCode = 400;
      throw error;
    }

    // Invalidate crop cache immediately after inventory update
    await cache.del(`crop:detail:${cropId}`);

    const totalAmount = parseFloat((requestedQuantity * pricePerKg).toFixed(2));
    const platformFee = parseFloat((totalAmount * 0.02).toFixed(2)); // 2% platform fee

    // Create Offer with status pending payment reservation
    const offer = await Offer.create({
      crop: cropId,
      farmer: updatedCrop.farmer,
      buyer: buyerId,
      quantity: requestedQuantity,
      pricePerKg,
      totalAmount,
      platformFee,
      message: message || 'High-concurrency instant stock reservation',
      status: 'pending',
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 Minute Hold SLA
      negotiationHistory: [
        {
          by: 'buyer',
          action: 'offer',
          price: pricePerKg,
          message: 'Reserved stock for instant purchase',
          timestamp: new Date(),
        },
      ],
    });

    // Schedule automatic stock release in 15 minutes if payment fails or expires
    await stockReleaseQueue.add(
      'release-unpaid-stock',
      {
        offerId: offer._id,
        cropId,
        quantity: requestedQuantity,
      },
      { delay: 15 * 60 * 1000, jobId: `release:${offer._id}` }
    );

    logger.info(`✅ Stock Reserved: Crop ${cropId}, Qty: ${requestedQuantity}kg by Buyer ${buyerId}`);

    return {
      success: true,
      offer,
      holdExpiresInSeconds: 900,
    };
  } finally {
    // Always release lock
    await redis.del(lockKey);
  }
}

/**
 * 3. Confirm Crop Purchase & Payment Finalization (Idempotent Webhook Handler)
 */
async function confirmBookingAndPayment({ offerId, paymentId, gateway, razorpaySignature }) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const offer = await Offer.findById(offerId).session(session);
    if (!offer) {
      throw new Error('Offer not found');
    }

    if (offer.status === 'contracted') {
      await session.abortTransaction();
      session.endSession();
      return { success: true, alreadyProcessed: true, offer };
    }

    // Cancel delayed release job since payment succeeded
    await stockReleaseQueue.remove(`release:${offerId}`).catch(() => {});

    // 1. Mark Offer as contracted
    offer.status = 'contracted';
    offer.acceptedAt = new Date();
    offer.contractedAt = new Date();
    await offer.save({ session });

    // 2. Clear reserved quantity from Crop permanently
    await Crop.updateOne(
      { _id: offer.crop },
      {
        $inc: {
          reservedQuantity: -offer.quantity,
        },
      },
      { session }
    );

    // 3. Create Binding Contract
    const contract = await Contract.create(
      [
        {
          offer: offer._id,
          crop: offer.crop,
          farmer: offer.farmer,
          buyer: offer.buyer,
          quantity: offer.quantity,
          pricePerKg: offer.pricePerKg,
          totalAmount: offer.totalAmount,
          platformFee: offer.platformFee,
          status: 'active',
          paymentStatus: 'escrow_held',
          deliveryStatus: 'pending',
        },
      ],
      { session }
    );

    // 4. Create Payment Record
    await Payment.create(
      [
        {
          contract: contract[0]._id,
          payer: offer.buyer,
          payee: offer.farmer,
          amount: offer.totalAmount,
          platformFee: offer.platformFee,
          netAmount: offer.totalAmount - offer.platformFee,
          paymentGateway: gateway || 'razorpay',
          gatewayTransactionId: paymentId,
          status: 'escrow_held',
        },
      ],
      { session }
    );

    await session.commitTransaction();
    session.endSession();

    // Clear Cache
    await cache.del(`crop:detail:${offer.crop}`);

    logger.info(`🎉 Payment Confirmed & Contract Created for Offer ${offerId}`);
    return { success: true, contract: contract[0] };
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    logger.error(`❌ Booking Confirmation Failed for Offer ${offerId}: ${error.message}`);
    throw error;
  }
}

/**
 * 4. Background Stock Release Worker (Reverts Stock on Payment Expiry)
 */
const stockReleaseWorker = isRedisEnabled
  ? new Worker(
      'stock-release-queue',
      async (job) => {
        const { offerId, cropId, quantity } = job.data;
        logger.info(`⏰ Checking stock release SLA for offer: ${offerId}`);

        const offer = await Offer.findById(offerId);
        if (!offer || offer.status === 'contracted' || offer.status === 'cancelled') {
          return; // Already paid or finalized, no action required
        }

        // Mark offer as expired
        offer.status = 'expired';
        await offer.save();

        // Revert reserved stock back to availableQuantity
        await Crop.updateOne(
          { _id: cropId },
          {
            $inc: {
              availableQuantity: +quantity,
              reservedQuantity: -quantity,
            },
          }
        );

        await cache.del(`crop:detail:${cropId}`);
        logger.info(`🔄 Stock Released back to Crop ${cropId}: +${quantity}kg`);
      },
      { connection }
    )
  : null;

if (stockReleaseWorker) {
  stockReleaseWorker.on('failed', (job, err) => {
    logger.error(`Worker failed for job ${job?.id}: ${err.message}`);
  });
}

module.exports = {
  getCropWithCache,
  reserveStock,
  confirmBookingAndPayment,
};
