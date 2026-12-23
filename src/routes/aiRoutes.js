'use strict';
const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth');
const { createRoleRateLimiter } = require('../middlewares/logisticsHmacGuard');
const { parseMitraCommand } = require('../services/mitraAssistantService');
const { sendSuccess } = require('../utils/apiResponse');

const aiLimiter = createRoleRateLimiter({
  windowMs: 60_000,
  roleLimits: { farmer: 30, buyer: 30, logistics: 30, admin: 60 },
});

router.use(protect);

router.post('/mitra-command', aiLimiter, async (req, res, next) => {
  try {
    const { commandText, language } = req.body || {};
    const result = await parseMitraCommand({
      commandText,
      language: language || req.user?.language || 'en',
      role: req.user?.role || 'farmer',
    });
    return sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
