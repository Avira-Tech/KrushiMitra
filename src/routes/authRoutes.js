const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth');
const { authLimiter, otpLimiter, checkLimiter } = require('../middlewares/rateLimiter');
const { validate } = require('../middlewares/validate');
const {
  sendOtpSchema,
  verifyOtpSchema,
  registerSchema,
  loginWithPasswordSchema,
  updateLoginPreferenceSchema,
  resetPasswordSchema,
  googleAuthSchema,
  refreshTokenSchema,
  updateProfileSchema,
} = require('../validators/authValidators');
const {
  checkUser,
  sendOtp,
  sendEmailOtp,
  verifyOtp,
  verifyEmailOtp,
  register,
  loginWithPassword,
  updateLoginPreference,
  resetPassword,
  googleAuth,
  refreshToken,
  logout,
  getProfile,
  updateProfile,
  getBankDetails,
  updateBankDetails,
  requestBankDetailsChange,
  checkAvailability,
  verifyAadhaar,
  verifyGST,
  verifyBankDetails,
  initiateAadhaarVerification,
  completeAadhaarVerification,
  verifyPin,
} = require('../controllers/authController');
const { uploadSingle } = require('../middlewares/upload');

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Authentication and identity management
 */

// Public routes

/**
 * @swagger
 * /auth/check-user:
 *   post:
 *     summary: Check if a user exists by phone number
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone
 *             properties:
 *               phone:
 *                 type: string
 *                 example: "9876543210"
 *     responses:
 *       200:
 *         description: User status
 */
router.post('/check-user', otpLimiter, validate(sendOtpSchema), checkUser);

router.post('/check-availability', checkLimiter, checkAvailability);

/**
 * @swagger
 * /auth/send-otp:
 *   post:
 *     summary: Send OTP to mobile number
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - phone
 *             properties:
 *               phone:
 *                 type: string
 *                 example: "9876543210"
 *     responses:
 *       200:
 *         description: OTP sent successfully
 */
router.post('/send-otp', otpLimiter, validate(sendOtpSchema), sendOtp);
router.post('/verify-otp', authLimiter, validate(verifyOtpSchema), verifyOtp);
router.post('/send-email-otp', otpLimiter, sendEmailOtp);
router.post('/verify-email-otp', authLimiter, verifyEmailOtp);
router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login-password', authLimiter, validate(loginWithPasswordSchema), loginWithPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), resetPassword);
router.patch('/login-preference', protect, validate(updateLoginPreferenceSchema), updateLoginPreference);
router.post('/google', authLimiter, validate(googleAuthSchema), googleAuth);
router.post('/refresh-token', validate(refreshTokenSchema), refreshToken);

// Verification (Public for registration flow)
router.post('/verify-aadhaar/initiate', initiateAadhaarVerification);
router.post('/verify-aadhaar/complete', completeAadhaarVerification);
router.post('/verify-gst', verifyGST);

// Protected routes (attach protect per-route so unmatched /auth/* paths return 404, not 401)
router.post('/logout', protect, logout);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, uploadSingle('avatar'), validate(updateProfileSchema), updateProfile);

// Bank details
router.get('/bank-details', protect, getBankDetails);
router.put('/bank-details', protect, updateBankDetails);
router.post('/bank-details/request-change', protect, requestBankDetailsChange);
/**
 * @swagger
 * /auth/verify-pin:
 *   post:
 *     summary: Verify transaction PIN with security lockout
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - pin
 *             properties:
 *               pin:
 *                 type: string
 *                 example: "1234"
 *     responses:
 *       200:
 *         description: PIN verified
 *       401:
 *         description: Incorrect PIN
 *       403:
 *         description: Account blocked for 12 hours
 */
router.post('/verify-pin', protect, verifyPin);

// Other Verification
router.post('/verify-aadhaar', protect, verifyAadhaar);
router.post('/verify-bank', protect, verifyBankDetails);

module.exports = router;
