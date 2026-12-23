'use strict';
const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middlewares/auth');
const { requireOwnership } = require('../middlewares/rbacGuard');
const { createRoleRateLimiter } = require('../middlewares/logisticsHmacGuard');
const Contract = require('../models/Contract');
const {
  getMyContracts,
  getContractById,
  choosePaymentType,
  initiatePayment,
  confirmPayment,
  releasePayment,
  raiseDispute,
  trackDelivery,
  updateDeliveryLocation,
  toggleLikeContract,
  sendContractEmail,
  getTransportQuote,
  requestTransport,
  respondTransport,
} = require('../controllers/contractController');

router.use(protect);

const contractOwnerGuard = requireOwnership(
  Contract,
  ['buyerId', 'farmerId', 'logisticsId', 'assignedDriverId'],
  'id',
);
const contractLimiter = createRoleRateLimiter({ windowMs: 60_000 });

router.get('/', getMyContracts);
router.get('/:id', contractOwnerGuard, getContractById);
router.post('/:id/like', contractOwnerGuard, toggleLikeContract);
router.post('/:id/email', contractOwnerGuard, sendContractEmail);
router.post('/:id/transport/quote', contractOwnerGuard, getTransportQuote);
router.post('/:id/transport/request', restrictTo('buyer'), contractOwnerGuard, requestTransport);
router.post('/:id/transport/respond', restrictTo('logistics'), contractOwnerGuard, respondTransport);
router.post('/:id/payment/choose', restrictTo('buyer'), contractOwnerGuard, choosePaymentType);
router.post('/:id/payment/initiate', contractLimiter, restrictTo('buyer'), contractOwnerGuard, initiatePayment);
router.post('/:id/payment/confirm', contractLimiter, restrictTo('buyer'), contractOwnerGuard, confirmPayment);
router.post('/:id/payment/release', contractLimiter, contractOwnerGuard, releasePayment);
router.post('/:id/dispute', contractLimiter, contractOwnerGuard, raiseDispute);
router.get('/:id/delivery/track', contractOwnerGuard, trackDelivery);
router.patch('/:id/delivery/location', restrictTo('buyer', 'logistics'), contractOwnerGuard, updateDeliveryLocation);

module.exports = router;
