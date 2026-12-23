'use strict';
const crypto = require('crypto');
const { redis } = require('../config/redis');

const FAMILY_PREFIX = 'auth:token_family:';
const FAMILY_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/**
 * Create a new refresh-token family for a user session.
 */
async function issueTokenFamily(userId, refreshToken) {
  const familyId = crypto.randomUUID();
  const tokenHash = hashToken(refreshToken);
  await redis.set(
    `${FAMILY_PREFIX}${familyId}`,
    JSON.stringify({ userId: String(userId), currentHash: tokenHash, revoked: false }),
    'EX',
    FAMILY_TTL_SECONDS,
  );
  return familyId;
}

/**
 * Rotate a refresh token inside its family.
 * If an old/replayed token is presented, immediately revoke the entire family!
 */
async function rotateTokenInFamily(familyId, presentedToken, nextRefreshToken) {
  const key = `${FAMILY_PREFIX}${familyId}`;
  const raw = await redis.get(key);
  if (!raw) {
    const err = new Error('Refresh token family expired or invalid');
    err.statusCode = 401;
    throw err;
  }

  const record = JSON.parse(raw);
  if (record.revoked) {
    const err = new Error('Session revoked due to token reuse');
    err.statusCode = 401;
    throw err;
  }

  const presentedHash = hashToken(presentedToken);
  if (presentedHash !== record.currentHash) {
    // Token reuse detected -> revoke entire family immediately
    await revokeTokenFamily(familyId);
    const err = new Error('Refresh token reuse detected. All sessions in family revoked.');
    err.statusCode = 401;
    throw err;
  }

  record.currentHash = hashToken(nextRefreshToken);
  await redis.set(key, JSON.stringify(record), 'EX', FAMILY_TTL_SECONDS);
  return record.userId;
}

async function revokeTokenFamily(familyId) {
  if (!familyId) return;
  await redis.del(`${FAMILY_PREFIX}${familyId}`);
}

module.exports = {
  issueTokenFamily,
  rotateTokenInFamily,
  revokeTokenFamily,
};
