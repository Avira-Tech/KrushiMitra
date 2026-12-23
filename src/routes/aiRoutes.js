'use strict';
const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth');
const { createRoleRateLimiter } = require('../middlewares/logisticsHmacGuard');
const { parseMitraCommand } = require('../controllers/aiController');

const aiLimiter = createRoleRateLimiter({ windowMs: 60_000 });

router.post('/mitra-command', protect, aiLimiter, parseMitraCommand);

module.exports = router;
