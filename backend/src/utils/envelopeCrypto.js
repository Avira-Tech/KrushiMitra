'use strict';
const crypto = require('crypto');

const ALGO = 'aes-256-gcm';

function deriveKey(masterSecret) {
  return crypto.createHash('sha256').update(String(masterSecret)).digest();
}

/**
 * Encrypt sensitive KYC/bank fields with AES-256-GCM authenticated encryption.
 */
function encryptField(plainText, masterSecret = process.env.KYC_ENCRYPTION_KEY || process.env.JWT_SECRET) {
  if (!plainText) return null;
  if (!masterSecret) throw new Error('Encryption key not configured');

  const key = deriveKey(masterSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypt an AES-256-GCM encrypted field; throws if tampered.
 */
function decryptField(cipherPayload, masterSecret = process.env.KYC_ENCRYPTION_KEY || process.env.JWT_SECRET) {
  if (!cipherPayload) return null;
  if (!masterSecret) throw new Error('Encryption key not configured');

  const [ivHex, tagHex, dataHex] = String(cipherPayload).split(':');
  if (!ivHex || !tagHex || !dataHex) throw new Error('Malformed encrypted payload');

  const key = deriveKey(masterSecret);
  const decipher = crypto.createDecipheriv(ALGO, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

/**
 * Generate a short-TTL (default 120s) signed Cloudinary URL for private KYC / proof assets.
 */
function generateSignedCloudinaryUrl(cloudinaryClient, publicId, { ttlSeconds = 120 } = {}) {
  if (!cloudinaryClient || !publicId) {
    throw new Error('Cloudinary client and publicId are required');
  }
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  return cloudinaryClient.url(publicId, {
    sign_url: true,
    type: 'authenticated',
    secure: true,
    expires_at: expiresAt,
  });
}

module.exports = {
  encryptField,
  decryptField,
  generateSignedCloudinaryUrl,
};
