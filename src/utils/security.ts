import CryptoJS from 'crypto-js';

/**
 * Derives a deterministic shared key for a conversation based on its ID.
 */
const SALT_V2 = 'KrushiMitra_SECURE_2026_SALT_v2_';
const SALT_V1 = 'KrushiMitra_SECURE_2026_SALT_';

/**
 * Derives a deterministic shared key for a conversation based on its ID.
 */
const deriveKey = (conversationId: string, version: 'v1' | 'v2' = 'v2'): string => {
  const salt = version === 'v2' ? SALT_V2 : SALT_V1;
  return CryptoJS.SHA256(salt + (conversationId ? conversationId.toString() : '')).toString();
};

/**
 * Encrypts a message string using AES-256
 */
export const encryptMessage = (content: string, conversationId: string): string => {
  if (!content || !conversationId) return content;
  try {
    const key = deriveKey(conversationId, 'v2');
    const encrypted = CryptoJS.AES.encrypt(content, key).toString();
    return `ENC:${encrypted}`;
  } catch (error) {
    return content;
  }
};

/**
 * Decrypts an encrypted message payload using AES-256
 */
export const decryptMessage = (payload: string, conversationId: string): string => {
  if (!payload || !conversationId || typeof payload !== 'string' || !payload.startsWith('ENC:')) {
    return payload;
  }

  const ciphertext = payload.replace('ENC:', '');

  // 1. Try primary v2 key
  try {
    const keyV2 = deriveKey(conversationId, 'v2');
    const bytesV2 = CryptoJS.AES.decrypt(ciphertext, keyV2);
    const decryptedV2 = bytesV2.toString(CryptoJS.enc.Utf8);
    if (decryptedV2) return decryptedV2;
  } catch (_) {
    // Ignore & try fallback
  }

  // 2. Try legacy v1 key fallback
  try {
    const keyV1 = deriveKey(conversationId, 'v1');
    const bytesV1 = CryptoJS.AES.decrypt(ciphertext, keyV1);
    const decryptedV1 = bytesV1.toString(CryptoJS.enc.Utf8);
    if (decryptedV1) return decryptedV1;
  } catch (_) {
    // Ignore
  }

  return ciphertext || payload;
};

/**
 * Sanitizes input text against XSS scripting / dangerous characters
 */
export const sanitizeInput = (input: string): string => {
  if (typeof input !== 'string') return input;
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

/**
 * Masks sensitive phone numbers for UI display (e.g., +91 98*****123)
 */
export const maskPhoneNumber = (phone: string): string => {
  if (!phone || phone.length < 10) return phone;
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 2)}*****${digits.slice(7)}`;
  }
  return phone;
};

/**
 * Masks Aadhaar number for UI display (e.g., XXXX-XXXX-1234)
 */
export const maskAadhaarNumber = (aadhaar: string): string => {
  if (!aadhaar || aadhaar.length !== 12) return aadhaar;
  return `XXXX-XXXX-${aadhaar.slice(8)}`;
};

/**
 * Masks Bank Account Number for UI display (e.g., *******1234)
 */
export const maskBankAccountNumber = (accNo: string): string => {
  if (!accNo || accNo.length < 4) return accNo;
  return '*'.repeat(accNo.length - 4) + accNo.slice(-4);
};

