'use strict';
const crypto = require('crypto');
const WebhookEvent = require('../models/WebhookEvent');

const MAX_WEBHOOK_AGE_SECONDS = 300; // 5 minutes replay window

/**
 * Constant-time hex signature comparison to prevent timing side-channels.
 */
function timingSafeHexEqual(expectedHex, receivedHex) {
  if (!expectedHex || !receivedHex) return false;
  const a = Buffer.from(String(expectedHex), 'utf8');
  const b = Buffer.from(String(receivedHex), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verify Razorpay webhook signature using raw request body + timingSafeEqual.
 */
function verifyRazorpaySignature(rawBodyBuffer, signatureHeader, secret) {
  if (!Buffer.isBuffer(rawBodyBuffer) || !signatureHeader || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBodyBuffer).digest('hex');
  return timingSafeHexEqual(expected, signatureHeader);
}

/**
 * Verify Stripe webhook signature & timestamp freshness using raw request body.
 */
function verifyStripeEvent(stripeClient, rawBodyBuffer, signatureHeader, webhookSecret) {
  if (!stripeClient || !Buffer.isBuffer(rawBodyBuffer) || !signatureHeader || !webhookSecret) {
    throw new Error('Missing Stripe webhook verification parameters');
  }
  const event = stripeClient.webhooks.constructEvent(
    rawBodyBuffer,
    signatureHeader,
    webhookSecret,
  );
  const ageSeconds = Math.floor(Date.now() / 1000) - Number(event.created || 0);
  if (ageSeconds > MAX_WEBHOOK_AGE_SECONDS) {
    throw new Error('Stale Stripe webhook event rejected');
  }
  return event;
}

/**
 * Claim a unique (provider, eventId) in the WebhookEvent ledger.
 * Returns { claimed: true, record } on first delivery, or { claimed: false } on duplicate replay.
 */
async function claimWebhookEvent(provider, eventId, eventType, rawBodyBuffer) {
  const payloadHash = crypto.createHash('sha256').update(rawBodyBuffer).digest('hex');
  try {
    const record = await WebhookEvent.create({
      provider,
      eventId,
      eventType,
      payloadHash,
      status: 'processing',
    });
    return { claimed: true, record };
  } catch (err) {
    if (err && err.code === 11000) {
      return { claimed: false, record: null };
    }
    throw err;
  }
}

module.exports = {
  timingSafeHexEqual,
  verifyRazorpaySignature,
  verifyStripeEvent,
  claimWebhookEvent,
};
