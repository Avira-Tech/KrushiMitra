'use strict';
const mongoose = require('mongoose');
const EscrowLedger = require('../models/EscrowLedger');
const Contract = require('../models/Contract');
const { redis } = require('../config/redis');

const PLATFORM_FEE_BPS = 200; // 2.00%
const GST_ON_FEE_BPS = 1800; // 18.00% GST on platform fee

/**
 * Recompute authoritative contract & escrow totals strictly from DB records.
 * Never trust client-supplied totals, commissions, or taxes.
 * All math is done in integer paise to prevent floating-point rounding bugs.
 */
async function recomputeContractTotals(contractId) {
  const contract = await Contract.findById(contractId)
    .populate('cropId', 'pricePerKg')
    .lean();

  if (!contract) {
    const err = new Error('Contract not found');
    err.statusCode = 404;
    throw err;
  }

  const unitPriceRupees = Number(contract.agreedPricePerKg || contract.cropId?.pricePerKg || 0);
  const quantityKg = Number(contract.quantity || 0);
  if (unitPriceRupees <= 0 || quantityKg <= 0) {
    const err = new Error('Invalid contract price or quantity');
    err.statusCode = 400;
    throw err;
  }

  const cropSubtotalPaise = Math.round(unitPriceRupees * quantityKg * 100);
  const platformFeePaise = Math.round((cropSubtotalPaise * PLATFORM_FEE_BPS) / 10000);
  const taxPaise = Math.round((platformFeePaise * GST_ON_FEE_BPS) / 10000);
  const logisticsFeePaise = Math.round(Number(contract.logisticsFee || 0) * 100);
  const totalPayablePaise = cropSubtotalPaise + platformFeePaise + taxPaise + logisticsFeePaise;

  return {
    contract,
    cropSubtotalPaise,
    platformFeePaise,
    taxPaise,
    logisticsFeePaise,
    totalPayablePaise,
  };
}

/**
 * Acquire a Redis distributed lock using SET NX EX.
 */
async function withDistributedLock(lockKey, ttlSeconds, fn) {
  const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const acquired = await redis.set(lockKey, token, 'EX', ttlSeconds, 'NX');
  if (!acquired) {
    const err = new Error('Operation already in progress. Please retry shortly.');
    err.statusCode = 409;
    throw err;
  }

  try {
    return await fn();
  } finally {
    // Release only if we still own the lock
    const current = await redis.get(lockKey);
    if (current === token) {
      await redis.del(lockKey);
    }
  }
}

/**
 * Transition an EscrowLedger state inside a MongoDB transaction + Redis lock,
 * appending double-entry ledger records.
 */
async function transitionEscrowState({
  contractId,
  nextState,
  provider,
  providerOrderId,
  providerPaymentId,
  reference,
}) {
  return withDistributedLock(`lock:escrow:${contractId}`, 15, async () => {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const ledger = await EscrowLedger.findOne({ contractId }).session(session);
      if (!ledger) {
        const err = new Error('Escrow ledger not found');
        err.statusCode = 404;
        throw err;
      }

      const allowed = EscrowLedger.ALLOWED_TRANSITIONS[ledger.state] || [];
      if (!allowed.includes(nextState)) {
        const err = new Error(`Invalid escrow transition: ${ledger.state} -> ${nextState}`);
        err.statusCode = 409;
        throw err;
      }

      if (nextState === 'funded') {
        ledger.entries.push(
          {
            entryType: 'debit',
            account: 'buyer_wallet',
            amountPaise: ledger.totalPayablePaise,
            reference,
          },
          {
            entryType: 'credit',
            account: 'escrow_pool',
            amountPaise: ledger.totalPayablePaise,
            reference,
          },
        );
      } else if (nextState === 'released') {
        ledger.entries.push(
          {
            entryType: 'debit',
            account: 'escrow_pool',
            amountPaise: ledger.totalPayablePaise,
            reference,
          },
          {
            entryType: 'credit',
            account: 'farmer_payable',
            amountPaise: ledger.cropSubtotalPaise,
            reference,
          },
          {
            entryType: 'credit',
            account: 'platform_fee',
            amountPaise: ledger.platformFeePaise + ledger.taxPaise,
            reference,
          },
        );
        if (ledger.logisticsFeePaise > 0) {
          ledger.entries.push({
            entryType: 'credit',
            account: 'logistics_payable',
            amountPaise: ledger.logisticsFeePaise,
            reference,
          });
        }
      } else if (nextState === 'refunded') {
        ledger.entries.push(
          {
            entryType: 'debit',
            account: 'escrow_pool',
            amountPaise: ledger.totalPayablePaise,
            reference,
          },
          {
            entryType: 'credit',
            account: 'buyer_wallet',
            amountPaise: ledger.totalPayablePaise,
            reference,
          },
        );
      }

      ledger.state = nextState;
      if (provider) ledger.provider = provider;
      if (providerOrderId) ledger.providerOrderId = providerOrderId;
      if (providerPaymentId) ledger.providerPaymentId = providerPaymentId;

      await ledger.save({ session });
      await session.commitTransaction();
      return ledger;
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  });
}

module.exports = {
  recomputeContractTotals,
  withDistributedLock,
  transitionEscrowState,
};
