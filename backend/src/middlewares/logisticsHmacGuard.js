'use strict';
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { timingSafeHexEqual } = require('./webhookVerification');

const MAX_CALLBACK_AGE_SECONDS = 300;

/**
 * Verify HMAC-SHA256 signature & timestamp freshness on inbound logistics
 * partner callbacks (Porter / Blackbuck / ULIP).
 */
function verifyLogisticsHmac(secret = process.env.LOGISTICS_WEBHOOK_SECRET) {
  return (req, res, next) => {
    const sig = req.headers['x-logistics-signature'];
    const ts = Number(req.headers['x-logistics-timestamp'] || 0);

    if (!sig || !ts || !secret) {
      return res.status(401).json({ success: false, error: 'Missing logistics HMAC headers' });
    }

    const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - ts);
    if (ageSeconds > MAX_CALLBACK_AGE_SECONDS) {
      return res.status(401).json({ success: false, error: 'Stale logistics callback rejected' });
    }

    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body || {});
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${ts}.${raw}`)
      .digest('hex');

    if (!timingSafeHexEqual(expected, sig)) {
      return res.status(401).json({ success: false, error: 'Invalid logistics HMAC signature' });
    }

    next();
  };
}

/**
 * Per-role rate limiter factory for high-abuse endpoints (offers, chats, OTP).
 */
function createRoleRateLimiter({ windowMs = 60_000, roleLimits = { farmer: 30, buyer: 40, logistics: 30, admin: 120 }, defaultMax = 20 } = {}) {
  return rateLimit({
    windowMs,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => String(req.user?._id || req.user?.id || req.ip),
    max: (req) => roleLimits[req.user?.role] ?? defaultMax,
    message: {
      success: false,
      error: 'Too many requests for your account role. Please slow down.',
    },
  });
}

module.exports = {
  verifyLogisticsHmac,
  createRoleRateLimiter,
};
