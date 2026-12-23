'use strict';
const crypto = require('crypto');

const DEFAULT_GEOFENCE_METERS = Number(process.env.DELIVERY_GEOFENCE_METERS || 500);

/**
 * Compute great-circle distance in meters between two lat/lng coordinates.
 */
function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000; // Earth radius in meters
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function timingSafeOtpEqual(expectedOtp, providedOtp) {
  const a = Buffer.from(String(expectedOtp || ''), 'utf8');
  const b = Buffer.from(String(providedOtp || ''), 'utf8');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Validate delivery completion requirements before transitioning to `delivered`
 * and releasing escrow:
 *  1. Valid drop OTP
 *  2. GPS proximity within geofence radius
 *  3. Validated Cloudinary delivery proof image URL/publicId
 */
function verifyDeliveryCompletionProof({
  expectedOtp,
  providedOtp,
  dropCoords,
  driverCoords,
  proofImageUrl,
  maxDistanceMeters = DEFAULT_GEOFENCE_METERS,
}) {
  if (!timingSafeOtpEqual(expectedOtp, providedOtp)) {
    const err = new Error('Invalid delivery OTP');
    err.statusCode = 400;
    throw err;
  }

  if (
    !dropCoords ||
    !driverCoords ||
    typeof dropCoords.lat !== 'number' ||
    typeof dropCoords.lng !== 'number' ||
    typeof driverCoords.lat !== 'number' ||
    typeof driverCoords.lng !== 'number'
  ) {
    const err = new Error('GPS coordinates are required for geofence verification');
    err.statusCode = 400;
    throw err;
  }

  const distanceMeters = haversineDistanceMeters(
    dropCoords.lat,
    dropCoords.lng,
    driverCoords.lat,
    driverCoords.lng,
  );

  if (distanceMeters > maxDistanceMeters) {
    const err = new Error(
      `Driver is ${Math.round(distanceMeters)}m away from drop location (max ${maxDistanceMeters}m allowed)`,
    );
    err.statusCode = 403;
    throw err;
  }

  const isCloudinaryProof =
    typeof proofImageUrl === 'string' &&
    (proofImageUrl.startsWith('https://res.cloudinary.com/') ||
      proofImageUrl.startsWith('proofs/'));

  if (!isCloudinaryProof) {
    const err = new Error('Valid Cloudinary delivery proof image is required');
    err.statusCode = 400;
    throw err;
  }

  return {
    verified: true,
    distanceMeters: Math.round(distanceMeters),
  };
}

module.exports = {
  haversineDistanceMeters,
  verifyDeliveryCompletionProof,
};
