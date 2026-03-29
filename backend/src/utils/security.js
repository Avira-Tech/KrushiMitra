const SALT_V2 = 'KrushiMitra_SECURE_2026_SALT_v2_';
const SALT_V1 = 'KrushiMitra_SECURE_2026_SALT_';

/**
 * Derives a deterministic shared key for a conversation based on its ID.
 */
const deriveKey = (conversationId, version = 'v2') => {
  const salt = version === 'v2' ? SALT_V2 : SALT_V1;
  return CryptoJS.SHA256(salt + (conversationId ? conversationId.toString() : '')).toString();
};

/**
 * Encrypts a message string using AES-256
 */
exports.encryptMessage = (content, conversationId) => {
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
exports.decryptMessage = (payload, conversationId) => {
  if (!payload || !conversationId || typeof payload !== 'string' || !payload.startsWith('ENC:'))
    return payload;

  const ciphertext = payload.replace('ENC:', '');

  // 1. Try primary v2 key
  try {
    const keyV2 = deriveKey(conversationId, 'v2');
    const bytesV2 = CryptoJS.AES.decrypt(ciphertext, keyV2);
    const decryptedV2 = bytesV2.toString(CryptoJS.enc.Utf8);
    if (decryptedV2) return decryptedV2;
  } catch (_) {
    // Ignore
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
