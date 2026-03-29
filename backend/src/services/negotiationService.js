'use strict';
const Offer = require('../models/Offer');
const Crop = require('../models/Crop');
const { redis, cache } = require('../config/redis');
const socketService = require('../utils/socketService');
const logger = require('../utils/logger');
const { bufferAuditLog } = require('./dbWriteQueueService');

/**
 * Handle High-Concurrency Real-Time Negotiation Counter-Offer
 */
async function processCounterOffer({ offerId, userId, userRole, counterPrice, message }) {
  const lockKey = `lock:negotiation:${offerId}`;

  // Acquire 3-second Redis Distributed Lock for atomic negotiation state changes
  const acquired = await redis.set(lockKey, userId, 'PX', 3000, 'NX');
  if (!acquired) {
    const error = new Error('Another offer/counter-offer is being processed simultaneously. Please retry.');
    error.statusCode = 429;
    throw error;
  }

  try {
    const offer = await Offer.findById(offerId);
    if (!offer) {
      const error = new Error('Offer not found');
      error.statusCode = 404;
      throw error;
    }

    if (offer.status !== 'pending' && offer.status !== 'countered') {
      const error = new Error(`Cannot negotiation on an offer with status '${offer.status}'`);
      error.statusCode = 400;
      throw error;
    }

    // Verify user authorization
    const isFarmer = offer.farmer.toString() === userId.toString();
    const isBuyer = offer.buyer.toString() === userId.toString();
    if (!isFarmer && !isBuyer) {
      const error = new Error('Unauthorized to participate in this negotiation');
      error.statusCode = 403;
      throw error;
    }

    const by = isFarmer ? 'farmer' : 'buyer';

    // Update Counter Offer State
    offer.counterOffer = {
      price: counterPrice,
      message,
      by,
      createdAt: new Date(),
    };

    offer.pricePerKg = counterPrice;
    offer.status = 'countered';
    
    // Push into Negotiation History
    offer.negotiationHistory.push({
      by,
      action: 'counter',
      price: counterPrice,
      message,
      timestamp: new Date(),
    });

    await offer.save();

    // Cache updated negotiation in Redis for sub-ms lookup
    const cacheKey = `negotiation:active:${offerId}`;
    await redis.setex(cacheKey, 1800, JSON.stringify(offer));

    // Real-Time Socket.io Broadcast to Room (Distributed via Redis Adapter)
    const payload = {
      offerId: offer._id,
      cropId: offer.crop,
      counterPrice,
      by,
      message,
      status: 'countered',
      updatedAt: offer.updatedAt,
    };

    // Emit to negotiation socket room
    const io = socketService.getIO();
    if (io) {
      io.to(`negotiation:${offerId}`).emit('negotiation_updated', payload);
      io.to(`user:${isFarmer ? offer.buyer : offer.farmer}`).emit('notification', {
        title: 'New Counter Offer Received',
        message: `New price of ₹${counterPrice}/kg proposed for crop negotiation.`,
        data: payload,
      });
    }

    // Async Audit Logging
    bufferAuditLog({
      user: userId,
      action: 'COUNTER_OFFER',
      target: 'Offer',
      targetId: offer._id,
      details: { counterPrice, by },
    }).catch(() => {});

    logger.info(`💬 Negotiation updated for Offer ${offerId}: ${by} set counter price ₹${counterPrice}`);

    return {
      success: true,
      offer,
    };
  } finally {
    // Release Redis lock
    await redis.del(lockKey);
  }
}

/**
 * Handle Real-Time Negotiation Acceptance
 */
async function acceptNegotiationOffer({ offerId, userId }) {
  const lockKey = `lock:negotiation:${offerId}`;
  const acquired = await redis.set(lockKey, userId, 'PX', 3000, 'NX');
  if (!acquired) {
    const error = new Error('Negotiation step in progress. Please retry.');
    error.statusCode = 429;
    throw error;
  }

  try {
    const offer = await Offer.findById(offerId);
    if (!offer) {
      throw new Error('Offer not found');
    }

    const isFarmer = offer.farmer.toString() === userId.toString();
    const isBuyer = offer.buyer.toString() === userId.toString();
    if (!isFarmer && !isBuyer) {
      throw new Error('Unauthorized');
    }

    const by = isFarmer ? 'farmer' : 'buyer';

    offer.status = 'accepted';
    offer.acceptedAt = new Date();
    offer.negotiationHistory.push({
      by,
      action: 'accept',
      price: offer.pricePerKg,
      message: 'Offer accepted',
      timestamp: new Date(),
    });

    await offer.save();

    const io = socketService.getIO();
    if (io) {
      io.to(`negotiation:${offerId}`).emit('negotiation_accepted', {
        offerId: offer._id,
        acceptedBy: by,
        finalPrice: offer.pricePerKg,
        totalAmount: offer.totalAmount,
      });
    }

    return { success: true, offer };
  } finally {
    await redis.del(lockKey);
  }
}

module.exports = {
  processCounterOffer,
  acceptNegotiationOffer,
};
