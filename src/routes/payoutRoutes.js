'use strict';

const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middlewares/auth');
const { getPayoutSummary, requestWithdrawal } = require('../controllers/payoutController');
const { createRoleRateLimiter } = require('../middlewares/logisticsHmacGuard');

const payoutLimiter = createRoleRateLimiter({
  windowMs: 60_000,
  roleLimits: { farmer: 10, logistics: 10, admin: 60 },
});

router.use(protect);

// Only farmers can view summary and request withdrawals
router.get('/summary', restrictTo('farmer', 'logistics'), getPayoutSummary);
router.post('/request', payoutLimiter, restrictTo('farmer', 'logistics'), requestWithdrawal);

module.exports = router;
