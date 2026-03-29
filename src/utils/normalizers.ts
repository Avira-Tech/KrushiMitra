import { Crop, Offer, Contract, User } from '../store/types';

/**
 * Normalizes user data ensuring ID consistency.
 */
export const normalizeUser = (user: any): User | null => {
  if (!user) return null;
  return {
    ...user,
    id: user.id || user._id || user.userId || '',
  } as User;
};

/**
 * Normalizes crop data from backend structure to frontend structure.
 * Handles GeoJSON coordinates to lat/lng conversion.
 */
export const normalizeCrop = (crop: any): Crop => {
  if (!crop) return crop;
  const id = crop.id || crop._id || '';

  // Normalize location from GeoJSON [lon, lat] to { lat, lng } if needed
  let location = crop.location;
  if (
    location?.coordinates &&
    Array.isArray(location.coordinates) &&
    location.coordinates.length >= 2
  ) {
    location = {
      ...location,
      lat: location.coordinates[1],
      lng: location.coordinates[0],
    };
  }

  return {
    ...crop,
    id,
    location,
    farmerId: crop.farmer?.id || crop.farmer?._id || crop.farmerId,
    farmerName: crop.farmer?.name || crop.farmerName || 'Unknown Farmer',
    farmerAvatar: crop.farmer?.avatar || crop.farmerAvatar || null,
    farmerRating:
      crop.farmer?.rating?.average ||
      (typeof crop.farmerRating === 'object' ? crop.farmerRating?.average : crop.farmerRating) ||
      0,
  };
};

/**
 * Normalizes offer data from various possible backend structures.
 */
export const normalizeOffer = (o: any): Offer => {
  if (!o) return o;
  return {
    ...o,
    id: o._id || o.id,
    cropId: o.crop?._id || o.crop,
    cropName: o.crop?.name || o.cropName || 'Unknown Crop',
    farmerId: o.farmer?._id || o.farmer || o.farmerId,
    farmerName: o.farmer?.name || o.farmerName || 'Farmer',
    farmerRating:
      o.farmer?.rating?.average ||
      (typeof o.farmerRating === 'object' ? o.farmerRating?.average : o.farmerRating) ||
      0,
    buyerId: o.buyer?._id || o.buyer || o.buyerId,
    buyerName: o.buyer?.name || o.buyerName || 'Buyer',
    buyerRating:
      o.buyer?.rating?.average ||
      (typeof o.buyerRating === 'object' ? o.buyerRating?.average : o.buyerRating) ||
      0,
    pricePerKg: o.pricePerKg || o.offeredPrice || 0,
    totalAmount: o.totalAmount || 0,
    status: o.status,
    counterOffer: o.counterOffer,
  };
};

/**
 * Normalizes contract data, extracting values from nested terms if necessary.
 */
export const normalizeContract = (c: any): Contract => {
  if (!c) return c;
  const id = c.id || c._id || '';

  // Extract values from various possible backend structures
  const qty = c.quantity || c.terms?.quantity || 0;
  const price = c.pricePerKg || c.terms?.pricePerKg || 0;

  return {
    ...c,
    id,
    _id: id,
    cropName: c.cropName || c.terms?.cropName || c.crop?.name || 'Unknown Crop',
    farmerName: c.farmerName || c.terms?.farmerName || c.farmer?.name || 'Unknown Farmer',
    farmerRating:
      c.farmer?.rating?.average ||
      (typeof c.farmerRating === 'object' ? c.farmerRating?.average : c.farmerRating) ||
      0,
    buyerName: c.buyerName || c.terms?.buyerName || c.buyer?.name || 'Unknown Buyer',
    buyerRating:
      c.buyer?.rating?.average ||
      (typeof c.buyerRating === 'object' ? c.buyerRating?.average : c.buyerRating) ||
      0,
    quantity: qty,
    pricePerKg: price,
    totalAmount: c.totalAmount || c.terms?.totalAmount || qty * price || 0,
    paymentStatus: c.paymentStatus || c.payment?.status || 'pending',
    deliveryStatus: c.deliveryStatus || c.delivery?.status || 'pending',
    trackingId: c.trackingId || c.delivery?.trackingId || '',
    logisticsFee: c.logisticsFee || c.terms?.logisticsFee || c.transport?.estimatedCost || 0,
    estimatedCost: c.transport?.estimatedCost || c.terms?.logisticsFee || 0,
    createdAt: c.createdAt || new Date().toISOString(),
  };
};
