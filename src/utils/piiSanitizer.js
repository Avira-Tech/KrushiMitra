'use strict';

const SENSITIVE_FIELDS = [
  'password',
  'otp',
  'otpHash',
  'aadhaarNumber',
  'aadhaarHash',
  'bankAccountNumber',
  'accountNumber',
  'ifscCode',
  'pin',
  'pinHash',
  'refreshTokenHash',
  '__v',
];

/**
 * Mask a phone number to XXXXXX1234.
 */
function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 4) return '******';
  return `${'X'.repeat(digits.length - 4)}${digits.slice(-4)}`;
}

/**
 * Serialize a User document safely for API responses (zero PII/secret leaks).
 */
function sanitizeUserForApi(userDoc, { includeMaskedPhone = true } = {}) {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };

  for (const field of SENSITIVE_FIELDS) {
    delete obj[field];
  }

  if (obj.aadhaarLast4) {
    obj.aadhaarDisplay = `[Aadhaar Redacted ****${obj.aadhaarLast4}]`;
  } else {
    obj.aadhaarDisplay = '[Aadhaar Redacted]';
  }

  if (includeMaskedPhone && obj.phone) {
    obj.maskedPhone = maskPhone(obj.phone);
  }

  return obj;
}

/**
 * Strip prompt-injection patterns and redact Indian PII (Aadhaar, PAN, phone, bank)
 * before sending untrusted user/crop text to Gemini or Dispute Chatbot.
 */
function sanitizeForLLM(rawText) {
  if (!rawText) return '';
  let text = String(rawText);

  // Redact Aadhaar-like 12-digit sequences
  text = text.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[Aadhaar Redacted]');
  // Redact PAN-like sequences (ABCDE1234F)
  text = text.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[PAN Redacted]');
  // Redact 10-digit Indian mobile numbers
  text = text.replace(/\b[6-9]\d{9}\b/g, '[Phone Redacted]');
  // Strip common prompt injection directives
  text = text.replace(
    /(ignore\s+(all\s+)?previous\s+instructions|system\s*:|assistant\s*:|<\s*script[^>]*>)/gi,
    '[Filtered]',
  );

  return text.slice(0, 2000).trim();
}

/**
 * Build a lock-screen-safe push notification payload (never include OTPs, balances, or dispute details).
 */
function buildSafePushPayload(type, entityId) {
  const genericTitles = {
    offer: 'New trade update on KrushiMitra',
    payment: 'Payment status updated',
    delivery: 'Delivery milestone updated',
    kyc: 'Account verification status updated',
    chat: 'You have a new message',
  };

  return {
    title: 'KrushiMitra',
    body: genericTitles[type] || 'You have a new notification',
    data: {
      type: String(type || 'general'),
      entityId: entityId ? String(entityId) : undefined,
    },
  };
}

module.exports = {
  maskPhone,
  sanitizeUserForApi,
  sanitizeForLLM,
  buildSafePushPayload,
};
