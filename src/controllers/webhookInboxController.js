'use strict';
const { Queue, Worker } = require('bullmq');
const { redis, isRedisEnabled } = require('../config/redis');
const WebhookEvent = require('../models/WebhookEvent');
const {
  verifyRazorpaySignature,
  verifyStripeEvent,
  claimWebhookEvent,
} = require('../middlewares/webhookVerification');
const { transitionEscrowState } = require('../services/escrowLedgerService');
const logger = require('../utils/logger');

const WEBHOOK_QUEUE_NAME = 'krushimitra-webhook-inbox';

let webhookQueue = null;
function getWebhookQueue() {
  if (!webhookQueue) {
    webhookQueue = new Queue(WEBHOOK_QUEUE_NAME, {
      connection: redis,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 500,
        removeOnFail: false, // retain dead-letter jobs for inspection
      },
    });
  }
  return webhookQueue;
}

/**
 * Fast-ack Express handler for Stripe & Razorpay raw webhooks.
 * Verifies raw signature, claims unique (provider, eventId) in MongoDB,
 * enqueues async BullMQ job, and responds 200 immediately (<2s SLA).
 */
function createFastAckWebhookHandler({ provider, stripeClient, webhookSecret }) {
  return async (req, res) => {
    try {
      const rawBody = req.body;
      if (!Buffer.isBuffer(rawBody)) {
        return res.status(400).json({ success: false, error: 'Raw body buffer required' });
      }

      let eventId;
      let eventType;
      let parsedPayload;

      if (provider === 'stripe') {
        const sig = req.headers['stripe-signature'];
        const event = verifyStripeEvent(stripeClient, rawBody, sig, webhookSecret);
        eventId = event.id;
        eventType = event.type;
        parsedPayload = event.data?.object || {};
      } else {
        const sig = req.headers['x-razorpay-signature'];
        if (!verifyRazorpaySignature(rawBody, sig, webhookSecret)) {
          return res.status(400).json({ success: false, error: 'Invalid Razorpay signature' });
        }
        parsedPayload = JSON.parse(rawBody.toString('utf8'));
        eventId = req.headers['x-razorpay-event-id'] || parsedPayload.id || parsedPayload.event;
        eventType = parsedPayload.event || 'unknown';
      }

      const { claimed } = await claimWebhookEvent(provider, String(eventId), eventType, rawBody);
      if (!claimed) {
        // Idempotent fast-ack for duplicate deliveries
        return res.status(200).json({ received: true, duplicate: true });
      }

      if (isRedisEnabled) {
        await getWebhookQueue().add('process-webhook', {
          provider,
          eventId: String(eventId),
          eventType,
          payload: parsedPayload,
        });
      } else {
        const contractId = parsedPayload?.metadata?.contractId || parsedPayload?.notes?.contractId;
        if (
          contractId &&
          (eventType === 'payment_intent.succeeded' || eventType === 'payment.captured')
        ) {
          await transitionEscrowState({
            contractId,
            nextState: 'funded',
            provider,
            providerPaymentId: parsedPayload.id,
            reference: `${provider}:${eventId}`,
          });
        }
        await WebhookEvent.updateOne(
          { provider, eventId: String(eventId) },
          { $set: { status: 'processed', processedAt: new Date() } },
        );
      }

      return res.status(200).json({ received: true, queued: true });
    } catch (err) {
      logger.warn(`Webhook fast-ack rejected (${provider}): ${err.message}`);
      return res.status(400).json({ success: false, error: 'Webhook verification failed' });
    }
  };
}

/**
 * Start BullMQ worker that processes verified webhook inbox events
 * and emits dead-letter alerts if all retries exhaust.
 */
function startWebhookInboxWorker({ onDeadLetter } = {}) {
  const worker = new Worker(
    WEBHOOK_QUEUE_NAME,
    async (job) => {
      const { provider, eventId, eventType, payload } = job.data;
      const contractId = payload?.metadata?.contractId || payload?.notes?.contractId;

      if (
        contractId &&
        (eventType === 'payment_intent.succeeded' || eventType === 'payment.captured')
      ) {
        await transitionEscrowState({
          contractId,
          nextState: 'funded',
          provider,
          providerPaymentId: payload.id,
          reference: `${provider}:${eventId}`,
        });
      }

      await WebhookEvent.updateOne(
        { provider, eventId },
        { $set: { status: 'processed', processedAt: new Date() } },
      );
    },
    { connection: redis, concurrency: 5 },
  );

  worker.on('failed', async (job, err) => {
    if (!job) return;
    const isDeadLetter = job.attemptsMade >= (job.opts?.attempts || 5);
    if (isDeadLetter) {
      await WebhookEvent.updateOne(
        { provider: job.data.provider, eventId: job.data.eventId },
        { $set: { status: 'failed', errorMessage: err.message } },
      );
      logger.error(
        `[DEAD-LETTER] Webhook ${job.data.provider}:${job.data.eventId} failed permanently: ${err.message}`,
      );
      if (typeof onDeadLetter === 'function') {
        await onDeadLetter(job.data, err);
      }
    }
  });

  return worker;
}

module.exports = {
  WEBHOOK_QUEUE_NAME,
  getWebhookQueue,
  createFastAckWebhookHandler,
  startWebhookInboxWorker,
};
