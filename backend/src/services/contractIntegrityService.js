'use strict';
const crypto = require('crypto');

const DEFAULT_DUAL_ADMIN_THRESHOLD_INR = Number(process.env.DUAL_ADMIN_THRESHOLD_INR || 50000);
const LOCKED_CONTRACT_FIELDS = [
  'cropId',
  'farmerId',
  'buyerId',
  'quantity',
  'agreedPricePerKg',
  'logisticsFee',
];

/**
 * Compute deterministic SHA-256 hash over canonical contract terms.
 */
function computeCanonicalContractHash(contract) {
  const canonical = {
    cropId: String(contract.cropId?._id || contract.cropId || ''),
    farmerId: String(contract.farmerId?._id || contract.farmerId || ''),
    buyerId: String(contract.buyerId?._id || contract.buyerId || ''),
    quantity: Number(contract.quantity || 0),
    agreedPricePerKg: Number(contract.agreedPricePerKg || 0),
    logisticsFee: Number(contract.logisticsFee || 0),
    currency: String(contract.currency || 'INR'),
  };

  const sortedJson = JSON.stringify(canonical, Object.keys(canonical).sort());
  return crypto.createHash('sha256').update(sortedJson, 'utf8').digest('hex');
}

/**
 * Verify that stored contract terms still match the sealed SHA-256 hash.
 */
function verifyContractIntegrity(contract) {
  if (!contract || !contract.termsHash) return false;
  const recomputed = computeCanonicalContractHash(contract);
  const a = Buffer.from(recomputed, 'utf8');
  const b = Buffer.from(String(contract.termsHash), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Block mutations to core commercial terms once both parties have signed.
 */
function assertContractUnlocked(existingContract, incomingUpdates = {}) {
  const isSigned = Boolean(existingContract?.farmerSignedAt && existingContract?.buyerSignedAt);
  if (!isSigned) return;

  const tamperedFields = LOCKED_CONTRACT_FIELDS.filter(
    (field) =>
      incomingUpdates[field] !== undefined &&
      String(incomingUpdates[field]) !== String(existingContract[field]),
  );

  if (tamperedFields.length > 0) {
    const err = new Error(
      `Contract is sealed post-signature. Locked fields cannot be modified: ${tamperedFields.join(', ')}`,
    );
    err.statusCode = 409;
    throw err;
  }
}

/**
 * Validate a dispute split-payout / partial-refund resolution.
 * Enforces dual-admin sign-off above `thresholdInr`.
 */
function validateDisputeResolution({
  totalEscrowPaise,
  farmerPayoutPaise,
  buyerRefundPaise,
  approvingAdminIds = [],
  thresholdInr = DEFAULT_DUAL_ADMIN_THRESHOLD_INR,
}) {
  if (farmerPayoutPaise < 0 || buyerRefundPaise < 0) {
    throw new Error('Split amounts cannot be negative');
  }
  if (farmerPayoutPaise + buyerRefundPaise > totalEscrowPaise) {
    throw new Error('Split payout + refund exceeds total held escrow');
  }

  const uniqueAdmins = Array.from(new Set(approvingAdminIds.map(String).filter(Boolean)));
  const thresholdPaise = Math.round(thresholdInr * 100);
  if (totalEscrowPaise > thresholdPaise && uniqueAdmins.length < 2) {
    const err = new Error(
      `Dual-admin sign-off required for disputes above ₹${thresholdInr.toLocaleString('en-IN')}`,
    );
    err.statusCode = 403;
    throw err;
  }

  return {
    approved: true,
    farmerPayoutPaise,
    buyerRefundPaise,
    platformRetainedPaise: totalEscrowPaise - (farmerPayoutPaise + buyerRefundPaise),
    uniqueAdmins,
  };
}

module.exports = {
  computeCanonicalContractHash,
  verifyContractIntegrity,
  assertContractUnlocked,
  validateDisputeResolution,
};
