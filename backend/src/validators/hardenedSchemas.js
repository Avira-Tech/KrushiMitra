'use strict';
const Joi = require('joi');

const objectId = Joi.string().hex().length(24);

// Strictly whitelisted fields for Offer creation — blocks price/status/role injection
const createOfferSchema = Joi.object({
  cropId: objectId.required(),
  quantity: Joi.number().positive().max(1_000_000).required(),
  pricePerKg: Joi.number().positive().max(100_000).required(),
  message: Joi.string().trim().max(500).allow('').optional(),
});

// Strictly whitelisted fields for KYC submission — blocks verificationStatus / isVerified injection
const kycSubmitSchema = Joi.object({
  documentType: Joi.string().valid('aadhaar', 'pan', 'gst', 'driving_license').required(),
  documentLast4: Joi.string()
    .pattern(/^\d{4}$/)
    .required(),
  documentImagePublicId: Joi.string().trim().min(5).max(200).required(),
  fullNameOnDoc: Joi.string().trim().min(2).max(100).required(),
});

// Strictly whitelisted fields for Payout / Withdrawal requests
const payoutRequestSchema = Joi.object({
  amountRupees: Joi.number().positive().min(100).max(5_000_000).required(),
  idempotencyKey: Joi.string().trim().min(8).max(128).required(),
  reauthToken: Joi.string().trim().min(10).required(),
});

module.exports = {
  createOfferSchema,
  kycSubmitSchema,
  payoutRequestSchema,
};
