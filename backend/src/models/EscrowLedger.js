'use strict';
const mongoose = require('mongoose');

const ESCROW_STATES = ['initiated', 'funded', 'held', 'dispute_hold', 'released', 'refunded'];

const ledgerEntrySchema = new mongoose.Schema(
  {
    entryType: {
      type: String,
      enum: ['debit', 'credit'],
      required: true,
    },
    account: {
      type: String,
      enum: ['buyer_wallet', 'escrow_pool', 'farmer_payable', 'logistics_payable', 'platform_fee'],
      required: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 0,
    },
    reference: { type: String },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const escrowLedgerSchema = new mongoose.Schema(
  {
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contract',
      required: true,
      unique: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    logisticsId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    state: {
      type: String,
      enum: ESCROW_STATES,
      default: 'initiated',
      index: true,
    },
    // Server-authoritative amounts in integer paise (no floating-point drift)
    cropSubtotalPaise: { type: Number, required: true, min: 0 },
    platformFeePaise: { type: Number, required: true, min: 0 },
    logisticsFeePaise: { type: Number, required: true, min: 0 },
    taxPaise: { type: Number, required: true, min: 0 },
    totalPayablePaise: { type: Number, required: true, min: 0 },
    provider: { type: String, enum: ['stripe', 'razorpay'] },
    providerOrderId: { type: String, index: true },
    providerPaymentId: { type: String, index: true },
    entries: {
      type: [ledgerEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

escrowLedgerSchema.statics.ALLOWED_TRANSITIONS = {
  initiated: ['funded'],
  funded: ['held', 'refunded'],
  held: ['dispute_hold', 'released', 'refunded'],
  dispute_hold: ['released', 'refunded'],
  released: [],
  refunded: [],
};

module.exports = mongoose.model('EscrowLedger', escrowLedgerSchema);
