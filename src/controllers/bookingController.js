'use strict';
/**
 * bookingController.js
 * Production-ready controller handling high-concurrency crop bookings,
 * 2-phase stock reservations, and payment confirmations.
 */
const { reserveStock, confirmBookingAndPayment } = require('../services/bookingService');
const logger = require('../utils/logger');

/**
 * POST /api/v1/bookings/reserve
 * Atomically reserve stock for 15 minutes before proceeding to payment gateway
 */
const reserveCropBooking = async (req, res) => {
  try {
    const { cropId, quantity, pricePerKg, message } = req.body;
    const buyerId = req.user.id || req.user._id;

    if (!cropId || !quantity || !pricePerKg) {
      return res.status(400).json({
        success: false,
        error: 'cropId, quantity, and pricePerKg are required fields.',
      });
    }

    const reservation = await reserveStock({
      cropId,
      buyerId,
      requestedQuantity: parseFloat(quantity),
      pricePerKg: parseFloat(pricePerKg),
      message,
    });

    return res.status(200).json({
      success: true,
      message: 'Stock reserved for 15 minutes. Complete payment to finalize booking.',
      data: reservation,
    });
  } catch (err) {
    logger.error('reserveCropBooking Error:', err.message);
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: err.message || 'Failed to reserve crop stock',
    });
  }
};

/**
 * POST /api/v1/bookings/confirm
 * Finalize booking and escrow payment upon payment gateway callback/webhook
 */
const confirmCropBooking = async (req, res) => {
  try {
    const { offerId, paymentId, gateway, razorpaySignature } = req.body;

    if (!offerId || !paymentId) {
      return res.status(400).json({
        success: false,
        error: 'offerId and paymentId are required',
      });
    }

    const result = await confirmBookingAndPayment({
      offerId,
      paymentId,
      gateway: gateway || 'razorpay',
      razorpaySignature,
    });

    return res.status(200).json({
      success: true,
      message: 'Booking and escrow payment confirmed successfully',
      data: result,
    });
  } catch (err) {
    logger.error('confirmCropBooking Error:', err.message);
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to confirm booking payment',
    });
  }
};

module.exports = {
  reserveCropBooking,
  confirmCropBooking,
};
