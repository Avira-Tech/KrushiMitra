'use strict';
const express = require('express');
const router = express.Router();
const { reserveCropBooking, confirmCropBooking } = require('../controllers/bookingController');
const { protect } = require('../middlewares/auth');

// All booking endpoints require JWT Authentication
router.use(protect);

router.post('/reserve', reserveCropBooking);
router.post('/confirm', confirmCropBooking);

module.exports = router;
