const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { paymentLimiter } = require('../middlewares/endpointRateLimiters');
const { requireRole, requireOwnership } = require('../middlewares/rbacGuard');
const { createRoleRateLimiter } = require('../middlewares/logisticsHmacGuard');
const Offer = require('../models/Offer');
const { makeOfferSchema, counterOfferSchema } = require('../validators/offerValidators');
const {
  getOffers,
  getOfferDetail,
  makeOffer,
  acceptOffer,
  rejectOffer,
  counterOffer,
  cancelOffer,
} = require('../controllers/offerController');

const offerRoleLimiter = createRoleRateLimiter({
  windowMs: 60_000,
  roleLimits: { buyer: 30, farmer: 30, admin: 100 },
});
const offerOwnerGuard = requireOwnership(Offer, ['buyerId', 'farmerId'], 'id');

// ─── Public/Authenticated detail ─────────────────────────────────────────
router.get('/:id', protect, offerOwnerGuard, getOfferDetail);

// ─── Protected routes ────────────────────────────────────────────────────
router.use(protect); // All routes below require auth

router.get('/', getOffers);
router.post('/', offerRoleLimiter, paymentLimiter, requireRole('buyer'), validate(makeOfferSchema), makeOffer);
router.post('/:id/accept', offerRoleLimiter, paymentLimiter, offerOwnerGuard, acceptOffer);
router.post('/:id/reject', offerRoleLimiter, offerOwnerGuard, rejectOffer);
router.post('/:id/counter', offerRoleLimiter, offerOwnerGuard, validate(counterOfferSchema), counterOffer);
router.post('/:id/cancel', offerRoleLimiter, offerOwnerGuard, cancelOffer);

module.exports = router;
