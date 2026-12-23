'use strict';
const { Queue, Worker } = require('bullmq');
const { redis } = require('../config/redis');
const EscrowLedger = require('../models/EscrowLedger');
const { transitionEscrowState } = require('../services/escrowLedgerService');
const logger = require('../utils/logger');

const RECONCILE_QUEUE_NAME = 'krushimitra-payment-reconciliation';
const STALE_PENDING_MINUTES = 30;

/**
 * Reconcile stale initiated/funded escrow ledgers against Stripe/Razorpay APIs.
 */
async function reconcilePendingEscrows({ stripeClient, razorpayClient, onMismatch } = {}) {
  const cutoff = new Date(Date.now() - STALE_PENDING_MINUTES * 60 * 1000);
  const staleLedgers = await EscrowLedger.find({
    state: 'initiated',
    createdAt: { $lt: cutoff },
    providerPaymentId: { $exists: true, $ne: null },
  }).lean();

  let healed = 0;
  let mismatches = 0;

  for (const ledger of staleLedgers) {
    try {
      let providerStatus = null;
      if (ledger.provider === 'stripe' && stripeClient) {
        const pi = await stripeClient.paymentIntents.retrieve(ledger.providerPaymentId);
        if (pi?.status === 'succeeded' && pi.amount_received === ledger.totalPayablePaise) {
          providerStatus = 'funded';
        } else if (pi?.status === 'succeeded') {
          mismatches += 1;
          await onMismatch?.(ledger, { reason: 'amount_mismatch', pi });
        }
      } else if (ledger.provider === 'razorpay' && razorpayClient) {
        const payment = await razorpayClient.payments.fetch(ledger.providerPaymentId);
        if (payment?.status === 'captured' && payment.amount === ledger.totalPayablePaise) {
          providerStatus = 'funded';
        } else if (payment?.status === 'captured') {
          mismatches += 1;
          await onMismatch?.(ledger, { reason: 'amount_mismatch', payment });
        }
      }

      if (providerStatus === 'funded') {
        await transitionEscrowState({
          contractId: ledger.contractId,
          nextState: 'funded',
          provider: ledger.provider,
          providerPaymentId: ledger.providerPaymentId,
          reference: `reconcile:${ledger._id}`,
        });
        healed += 1;
      }
    } catch (err) {
      logger.error(`[Reconciliation] Failed for ledger ${ledger._id}: ${err.message}`);
    }
  }

  return { checked: staleLedgers.length, healed, mismatches };
}

function startReconciliationWorker(deps = {}) {
  const queue = new Queue(RECONCILE_QUEUE_NAME, { connection: redis });
  queue.add(
    'reconcile-escrows',
    {},
    { repeat: { pattern: '*/15 * * * *' }, removeOnComplete: 50 },
  );

  const worker = new Worker(
    RECONCILE_QUEUE_NAME,
    async () => reconcilePendingEscrows(deps),
    { connection: redis },
  );
  return { queue, worker };
}

module.exports = {
  RECONCILE_QUEUE_NAME,
  reconcilePendingEscrows,
  startReconciliationWorker,
};
