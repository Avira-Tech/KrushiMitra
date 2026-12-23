const User = require('../models/User');
const bcrypt = require('bcrypt');
const { generateTokenPair, verifyRefreshToken } = require('../utils/jwt');
const { redis, cache } = require('../config/redis');
const { sendOTP } = require('../config/sms');
const { sendEmail } = require('../utils/emailService');
const {
  generateOTP,
  sanitizePhone,
  isValidIndianPhone,
  hashString,
  generateFarmerId,
} = require('../utils/helpers');
const {
  sendSuccess,
  sendCreated,
  sendError,
  sendUnauthorized,
  sendForbidden,
  sendValidationError,
} = require('../utils/apiResponse');
const NotificationService = require('../services/notificationService');
const { uploadBufferToCloudinary } = require('../config/cloudinary');
const logger = require('../utils/logger');
const verificationService = require('../services/verificationService');
const SystemSetting = require('../models/SystemSetting');

// Helper to check maintenance during auth
const isAppInMaintenance = async () => {
  const settings = await SystemSetting.find({
    key: { $in: ['maintenance_mode', 'maintenance_until', 'maintenance_message'] },
  }).lean();
  const maintenance = settings.find((s) => s.key === 'maintenance_mode');
  if (maintenance?.value === true) {
    const until = settings.find((s) => s.key === 'maintenance_until');
    const message = settings.find((s) => s.key === 'maintenance_message');
    return {
      active: true,
      until: until?.value,
      message: message?.value || 'Platform is undergoing maintenance.',
    };
  }
  return { active: false };
};

const handleMaintenance = async (user, res) => {
  const maintenance = await isAppInMaintenance();
  if (maintenance.active && user?.role !== 'admin') {
    res.status(503).json({
      success: false,
      error: maintenance.message,
      isMaintenance: true,
      maintenanceUntil: maintenance.until,
      maintenanceMessage: maintenance.message,
    });
    return true;
  }
  return false;
};

const buildPhoneQuery = (phone) => ({
  $or: [
    { phone },
    { phone: `+91${phone}` },
    { phone: `91${phone}` },
    { phone: `0${phone}` },
  ],
});

// ─── HELPERS ────────────────────────────────────────────────────────────────────────────

/**
 * Shared OTP verification logic with brute-force protection.
 * Returns { success, error, status, user }
 */
const verifyOtpHelper = async (phone, otp) => {
  const normalizedPhone = sanitizePhone(phone);
  const LOCKOUT_KEY = `lockout:otp:${normalizedPhone}`;
  const ATTEMPTS_KEY = `attempts:otp:${normalizedPhone}`;

  // 1. Check if account is locked in Redis or DB (Distributed Lockout)
  const isLocked = await redis.get(LOCKOUT_KEY);
  if (isLocked) {
    const ttl = await redis.ttl(LOCKOUT_KEY);
    const remaining = Math.ceil(ttl / 60);
    return {
      success: false,
      error: `Too many failed attempts. Try again in ${remaining} minutes.`,
      status: 403,
    };
  }

  const user = await User.findOne(buildPhoneQuery(normalizedPhone)).select('+otp +refreshToken +securityStatus');
  if (!user) return { success: false, error: 'User not found', status: 401 };

  // Check DB level block (e.g. 12hr block from PIN failures)
  if (user.securityStatus?.blockedUntil && user.securityStatus.blockedUntil > new Date()) {
    const remainingHours = Math.ceil(
      (user.securityStatus.blockedUntil - new Date()) / (1000 * 60 * 60),
    );
    return {
      success: false,
      error: `Security Alert: Your account is blocked for ${remainingHours} more hours due to multiple incorrect PIN attempts.`,
      status: 403,
    };
  }
  if (!user.otp?.code || !user.otp?.expiresAt)
    return { success: false, error: 'No active OTP. Request a new one.', status: 401 };

  // 2. Check Expiry
  if (new Date() > user.otp.expiresAt) return { success: false, error: 'OTP expired', status: 401 };

  // 3. Validate
  const hashedOtp = hashString(otp);
  if (user.otp.code !== hashedOtp) {
    const attempts = await redis.incr(ATTEMPTS_KEY);

    // Set expiry if first attempt
    if (attempts === 1) await redis.expire(ATTEMPTS_KEY, 15 * 60);

    if (attempts >= 5) {
      await redis.set(LOCKOUT_KEY, 'true', 'EX', 15 * 60);
      await redis.del(ATTEMPTS_KEY);
      logger.warn(`User ${normalizedPhone} locked out after 5 failed attempts.`);
      return {
        success: false,
        error: 'Account locked for 15 minutes due to too many failed attempts.',
        status: 403,
      };
    }

    // Also update DB for fallback/audit
    await User.findByIdAndUpdate(user._id, { 'otp.wrongAttempts': attempts });

    const remaining = 5 - attempts;
    return {
      success: false,
      error: `Invalid OTP. ${remaining} attempts remaining.`,
      status: 401,
    };
  }

  // Success: Clear Redis tracking
  await redis.del(ATTEMPTS_KEY);
  await redis.del(LOCKOUT_KEY);

  return { success: true, user };
};

// ─── CHECK USER ────────────────────────────────────────────────────────────────────────
const checkUser = async (req, res) => {
  const { phone } = req.body;
  const normalizedPhone = sanitizePhone(phone);

  if (!isValidIndianPhone(normalizedPhone)) {
    return sendValidationError(res, [
      { field: 'phone', message: 'Enter a valid 10-digit Indian mobile number' },
    ]);
  }

  // Query multiple formats to catch legacy or variably formatted numbers
  const user = await User.findOne(buildPhoneQuery(normalizedPhone));

  if (await handleMaintenance(user, res)) return;

  return sendSuccess(res, {
    data: {
      exists: !!(user && user.name), // Registered if name exists
      role: user?.role || null,
      phone: normalizedPhone,
      preferredLoginMethod: user?.preferredLoginMethod || 'otp',
    },
  });
};

// ─── CHECK AVAILABILITY ────────────────────────────────────────────────────────
const checkAvailability = async (req, res) => {
  const { phone, email } = req.body;
  const results = { phone: false, email: false };

  if (phone) {
    const normalizedPhone = sanitizePhone(phone);
    const user = await User.findOne({ phone: normalizedPhone });
    if (user && user.name) results.phone = true;
  }

  if (email) {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (user && user.name) results.email = true;
  }

  return sendSuccess(res, { data: results });
};

// ─── SEND OTP ───────────────────────────────────────────────────────────────────────────
const sendOtp = async (req, res) => {
  const { phone, role } = req.body;
  const normalizedPhone = sanitizePhone(phone);

  if (!isValidIndianPhone(normalizedPhone)) {
    return sendValidationError(res, [
      { field: 'phone', message: 'Enter a valid 10-digit Indian mobile number' },
    ]);
  }

  let user = await User.findOne(buildPhoneQuery(normalizedPhone)).select('+otp +securityStatus');
  
  if (await handleMaintenance(user, res)) return;

  const isNewUser = !user;
  // 1. Check Security Block (e.g. 12hr block from PIN failures)
  if (user?.securityStatus?.blockedUntil && user.securityStatus.blockedUntil > new Date()) {
    const remainingHours = Math.ceil(
      (user.securityStatus.blockedUntil - new Date()) / (1000 * 60 * 60),
    );
    return sendForbidden(
      res,
      `Your account is temporarily blocked for security reasons. Please try again after ${remainingHours} hours.`,
    );
  }

  // 2. Rate limiting: max 5 OTPs per 20 minutes (hardened)
  if (user?.otp?.attempts >= 5 && user.otp.expiresAt > new Date(Date.now() - 20 * 60 * 1000)) {
    return sendError(res, {
      message: 'Too many OTP requests. Please wait 15 minutes.',
      statusCode: 429,
    });
  }

  const otp = generateOTP();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  const otpData = {
    'otp.code': hashString(otp),
    'otp.expiresAt': expiresAt,
    'otp.attempts': (user?.otp?.attempts || 0) + 1,
  };

  if (user) {
    await User.findByIdAndUpdate(user._id, otpData);
  } else {
    await User.findOneAndUpdate(
      { phone: normalizedPhone },
      { $set: { phone: normalizedPhone, role: role || 'farmer', ...otpData } },
      { upsert: true },
    );
  }

  await sendOTP(`+91${normalizedPhone}`, otp);
  logger.info(`OTP sent to ${normalizedPhone}`);
  console.log("OTP sent to", otp);

  return sendSuccess(res, {
    message: `OTP sent to ${normalizedPhone}`,
    data: { phone: normalizedPhone, isNewUser, expiresIn: 300 },
  });
};

// ─── SEND EMAIL OTP ───────────────────────────────────────────────────────────────────
const sendEmailOtp = async (req, res) => {
  const { email } = req.body;
  if (!email) return sendValidationError(res, [{ field: 'email', message: 'Email is required' }]);

  // 1. Check if email already registered and verified
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser && existingUser.name) {
    return sendError(res, {
      message: 'Email already registered. Please login using your phone number.',
      statusCode: 409,
    });
  }

  const otp = generateOTP();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

  const otpData = {
    'emailOtp.code': hashString(otp),
    'emailOtp.expiresAt': expiresAt,
  };

  await User.findOneAndUpdate(
    { email: email.toLowerCase() },
    { $set: otpData },
    { upsert: true, new: true },
  );

  try {
    await sendEmail({
      to: email,
      subject: 'KrushiMitra - Email Verification OTP',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #1B5E20;">Verify your email</h2>
          <p>Thank you for joining KrushiMitra. Use the OTP below to verify your email address:</p>
          <div style="background: #F1F8E9; padding: 15px; border-radius: 8px; font-size: 24px; font-weight: bold; text-align: center; letter-spacing: 5px; color: #1B5E20;">
            ${otp}
          </div>
          <p>This OTP is valid for 10 minutes.</p>
          <p>If you didn't request this, please ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #EEE; margin: 20px 0;" />
          <p style="font-size: 12px; color: #999;">KrushiMitra Team</p>
        </div>
      `,
    });

    return sendSuccess(res, { message: `Verification code sent to ${email}` });
  } catch (err) {
    logger.error('Email OTP failed:', err);
    return sendError(res, { message: 'Failed to send email OTP' });
  }
};

// ─── VERIFY EMAIL OTP ──────────────────────────────────────────────────────────────────
const verifyEmailOtp = async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp)
    return sendValidationError(res, [{ field: 'otp', message: 'Email and OTP required' }]);

  const user = await User.findOne({ email: email.toLowerCase() }).select('+emailOtp');
  if (!user || !user.emailOtp?.code)
    return sendError(res, { message: 'Verification code not found' });

  if (new Date() > user.emailOtp.expiresAt)
    return sendError(res, { message: 'Verification code expired' });

  if (user.emailOtp.code !== hashString(otp))
    return sendError(res, { message: 'Invalid verification code' });

  await User.findByIdAndUpdate(user._id, {
    $set: { isEmailVerified: true },
    $unset: { 'emailOtp.code': 1, 'emailOtp.expiresAt': 1 },
  });

  return sendSuccess(res, { message: 'Email verified successfully' });
};

// ─── VERIFY PIN ─────────────────────────────────────────────────────────
const verifyPin = async (req, res) => {
  let { pin, type = 'transaction' } = req.body;
  const userId = req.user._id;

  // Handle nested structure if any old frontend code sends it
  if (typeof pin === 'object' && pin.pin) {
    type = pin.type || type;
    pin = pin.pin;
  }

  if (!pin || typeof pin !== 'string') {
    return sendError(res, { message: 'Valid PIN is required', statusCode: 400 });
  }

  const user = await User.findById(userId).select('+transactionPin +securityPin +securityStatus');
  if (!user) return sendError(res, { message: 'User not found', statusCode: 404 });

  // 1. Check Block
  if (user.securityStatus?.blockedUntil && user.securityStatus.blockedUntil > new Date()) {
    const remainingHours = Math.ceil(
      (user.securityStatus.blockedUntil - new Date()) / (1000 * 60 * 60),
    );
    return sendForbidden(res, `Security Block: Try again after ${remainingHours} hours.`);
  }

  // 2. Validate PIN
  let isValid = false;
  if (type === 'security') {
    if (!user.securityPin) {
      return sendError(res, { message: 'Security PIN not set.', statusCode: 400 });
    }
    isValid = await user.matchSecurityPin(pin);
  } else {
    if (!user.transactionPin) {
      return sendError(res, {
        message: 'Transaction PIN not set. Please set it in Bank Details.',
        statusCode: 400,
      });
    }
    isValid = await user.matchTransactionPin(pin);
  }

  if (!isValid) {
    const attempts = (user.securityStatus?.pinWrongAttempts || 0) + 1;
    const update = { 'securityStatus.pinWrongAttempts': attempts };

    if (attempts >= 3) {
      update['securityStatus.blockedUntil'] = new Date(Date.now() + 12 * 60 * 60 * 1000); // 12 hours
      update['securityStatus.blockReason'] = 'Too many incorrect PIN attempts';
      await User.findByIdAndUpdate(userId, { $set: update });

      // Invalidate cache
      await cache.del(`user:status:${userId}`);

      logger.warn(`User ${userId} blocked for 12 hours after 3 failed PIN attempts.`);
      return sendForbidden(
        res,
        'Security Alert: 3 incorrect PIN attempts. Withdrawals and Bank Details are blocked for 12 hours.',
      );
    }

    await User.findByIdAndUpdate(userId, { $set: update });
    return sendError(res, {
      message: `Security Warning: ${attempts} attempt(s) failed. If you enter 3 wrong PINs, your account will be blocked for 12 hours. You have ${3 - attempts} chance(s) remaining.`,
      statusCode: 401,
    });
  }

  // 3. Success: Reset attempts
  await User.findByIdAndUpdate(userId, {
    $set: { 'securityStatus.pinWrongAttempts': 0 },
  });

  return sendSuccess(res, { message: 'PIN verified' });
};

// ─── VERIFY OTP / LOGIN ─────────────────────────────────────────────────────────────
const verifyOtp = async (req, res) => {
  const { phone, otp, fcmToken } = req.body;

  const result = await verifyOtpHelper(phone, otp);
  if (!result.success) {
    return res.status(result.status).json({ success: false, error: result.error });
  }

  const user = result.user;

  if (await handleMaintenance(user, res)) return;

  // Success: Clear OTP data and reset wrong attempts
  const update = {
    $unset: { 'otp.code': 1, 'otp.expiresAt': 1, 'otp.lockedUntil': 1 },
    $set: {
      'otp.attempts': 0,
      'otp.wrongAttempts': 0,
      lastLoginAt: new Date(),
      isPhoneVerified: true,
    },
  };

  if (fcmToken) {
    update.$addToSet = { fcmTokens: fcmToken };
  }

  await User.findByIdAndUpdate(user._id, update);

  const { accessToken, refreshToken, expiresIn, csrfToken } = generateTokenPair(user);
  await User.findByIdAndUpdate(user._id, { refreshToken: hashString(refreshToken) });

  logger.info(`User logged in: ${user._id}`);

  return sendSuccess(res, {
    message: 'Login successful',
    data: {
      user: user.toSafeObject(),
      accessToken,
      refreshToken,
      csrfToken,
      expiresIn,
      isNewUser: !user.name,
    },
  });
};

// ─── REGISTER ─────────────────────────────────────────────────────────────────────────────
const register = async (req, res) => {
  const {
    name,
    phone,
    email,
    password,
    preferredLoginMethod = 'otp',
    role,
    farmerId,
    aadhaarNumber,
    companyName,
    gstNumber,
    businessAddress,
    location,
    language,
    otp,
    fcmToken,
  } = req.body;
  const normalizedPhone = sanitizePhone(phone);

  // Verify OTP via helper, or check if already verified in Step 1
  let tempUser;
  if (!otp) {
    tempUser = await User.findOne({ phone: normalizedPhone });
    if (!tempUser || !tempUser.isPhoneVerified) {
      return sendError(res, { message: 'Phone verification required', statusCode: 401 });
    }
  } else {
    const result = await verifyOtpHelper(phone, otp);
    if (!result.success) {
      // Fallback: Check if already verified (in case of retry/double tap)
      tempUser = await User.findOne({ phone: normalizedPhone });
      if (!tempUser || !tempUser.isPhoneVerified) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
    } else {
      tempUser = result.user;
    }
  }

  // Enforce one-time Email OTP verification alongside Phone OTP verification
  if (!email || !tempUser.isEmailVerified) {
    return sendError(res, {
      message: 'Both Phone and Email OTP verification are required during registration',
      statusCode: 401,
    });
  }

  if (preferredLoginMethod === 'password' && (!password || password.length < 8)) {
    return sendValidationError(res, [
      { field: 'password', message: 'Password (min 8 characters) is required for Password login mode' },
    ]);
  }

  // Check if already registered with name
  if (tempUser.name) {
    return sendError(res, {
      message: 'Phone number already registered. Please login.',
      statusCode: 409,
    });
  }

  if (await handleMaintenance(tempUser, res)) return;

  // Check email uniqueness
  if (email) {
    const emailExists = await User.findOne({
      email: email.toLowerCase(),
      _id: { $ne: tempUser._id },
    });
    if (emailExists) {
      return sendError(res, { message: 'Email already registered', statusCode: 409 });
    }
  }

  // Check Aadhaar & Farmer ID uniqueness for farmers
  if (role === 'farmer') {
    if (aadhaarNumber) {
      const aadhaarExists = await User.findOne({ aadhaarNumber, _id: { $ne: tempUser._id } });
      if (aadhaarExists) {
        return sendError(res, { message: 'Aadhaar number already registered', statusCode: 409 });
      }
    }
    if (farmerId) {
      const farmerIdExists = await User.findOne({ farmerId, _id: { $ne: tempUser._id } });
      if (farmerIdExists) {
        return sendError(res, { message: 'Farmer ID already taken', statusCode: 409 });
      }
    }
  }

  // Update user with registration data
  const updateData = {
    name,
    email: email?.toLowerCase(),
    role,
    preferredLoginMethod: preferredLoginMethod === 'password' ? 'password' : 'otp',
    language: language || 'en',
    $unset: { 'otp.code': 1, 'otp.expiresAt': 1 },
    $set: { 'otp.attempts': 0 },
  };

  if (password) {
    updateData.password = await bcrypt.hash(password, 12);
  }

  if (role === 'farmer') {
    updateData.farmerId = farmerId || generateFarmerId(name, normalizedPhone);
    updateData.aadhaarNumber = aadhaarNumber;
    // Mark verified if Aadhaar provided during registration flow (frontend ensures verification)
    if (aadhaarNumber) {
      updateData.isVerified = true;
      updateData.verificationStatus = 'approved';
    }
  } else if (role === 'buyer' || role === 'logistics') {
    updateData.companyName = companyName;
    updateData.gstNumber = gstNumber;
    updateData.businessAddress = businessAddress;
    // Mark verified if GST provided
    if (gstNumber) {
      updateData.isVerified = true;
      updateData.verificationStatus = 'approved';
    }
  }

  if (location) {
    updateData.location = {
      type: 'Point',
      coordinates: [parseFloat(location.lng), parseFloat(location.lat)],
      address: location.address,
      city: location.city,
      state: location.state,
      pincode: location.pincode,
    };
  }

  if (fcmToken) {
    updateData.$addToSet = { fcmTokens: fcmToken };
  }

  const user = await User.findByIdAndUpdate(tempUser._id, updateData, {
    new: true,
    runValidators: true,
  });

  const { accessToken, refreshToken, csrfToken, expiresIn } = generateTokenPair(user);
  await User.findByIdAndUpdate(user._id, { refreshToken: hashString(refreshToken) });

  // Notify admin of new registration
  const admins = await User.find({ role: 'admin' }).select('_id');
  if (admins.length > 0) {
    NotificationService.createBulk(
      admins.map((a) => a._id),
      {
        type: 'system',
        title: '👤 New User Registration',
        body: `${name} registered as ${role}. Verification required.`,
        priority: 'normal',
      },
    ).catch(() => { });
  }

  logger.info(`New user registered: ${user._id} (${role})`);

  return sendCreated(res, {
    message: 'Registration successful! Your account is pending verification.',
    data: {
      user: user.toSafeObject(),
      accessToken,
      refreshToken,
    },
  });
};

// ─── GOOGLE AUTH ────────────────────────────────────────────────────────────────────────
const googleAuth = async (req, res) => {
  const { idToken, role } = req.body;
  try {
    // Verify Google ID token
    const { OAuth2Client } = require('google-auth-library');
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture } = payload;

    const googleIdStr = String(googleId);
    const emailStr = String(email).toLowerCase();

    let user = await User.findOne({ $or: [{ googleId: googleIdStr }, { email: emailStr }] }).select(
      '+securityStatus',
    );

    if (await handleMaintenance(user, res)) return;

    // Removed security block check to allow login/navigation while restricted

    if (!user) {
      user = await User.create({
        name,
        email: email?.toLowerCase(),
        googleId,
        role: role || 'buyer',
        avatar: { url: picture },
        isVerified: false,
        verificationStatus: 'pending',
        // Phone optional - require manual verification/add later
      });
    } else if (!user.googleId) {
      user.googleId = googleId;
      await user.save();
    }

    const { accessToken, refreshToken } = generateTokenPair(user);
    await User.findByIdAndUpdate(user._id, {
      refreshToken: hashString(refreshToken),
      lastLoginAt: new Date(),
    });

    return sendSuccess(res, {
      message: 'Google authentication successful',
      data: { user: user.toSafeObject(), accessToken, refreshToken },
    });
  } catch (error) {
    logger.error('Google auth error:', error.message);
    return sendUnauthorized(res, 'Google authentication failed');
  }
};

// ─── REFRESH TOKEN ─────────────────────────────────────────────────────────────────────
const refreshToken = async (req, res) => {
  const { refreshToken: token } = req.body;
  if (!token) return sendUnauthorized(res, 'Refresh token required');

  try {
    const decoded = verifyRefreshToken(token);
    const user = await User.findById(decoded.id).select('+refreshToken +securityStatus');
    if (!user) return sendUnauthorized(res, 'User not found');

    // Removed security block check to allow session refresh while restricted

    // Token Rotation & Reuse Detection
    const hashedToken = hashString(token);
    if (user.refreshToken !== hashedToken) {
      // Detection of reuse: someone is using an old/stolen token
      logger.error(`🚨 Refresh token reuse detected for user ${user._id}. Possible token theft!`);
      // Revoke ALL access as a precaution
      await User.findByIdAndUpdate(user._id, { $unset: { refreshToken: 1 } });
      return sendUnauthorized(res, 'Security violation: please login again');
    }

    const {
      accessToken,
      refreshToken: newRefreshToken,
      csrfToken,
      expiresIn,
    } = generateTokenPair(user);

    // Rotate: Issue new RT and invalidate old one
    await User.findByIdAndUpdate(user._id, {
      refreshToken: hashString(newRefreshToken),
      lastLoginAt: new Date(),
    });

    logger.info(`Token rotated for user ${user._id}`);

    return sendSuccess(res, {
      message: 'Token refreshed',
      data: { accessToken, refreshToken: newRefreshToken, csrfToken, expiresIn },
    });
  } catch (err) {
    logger.warn(`Refresh failed: ${err.message}`);
    return sendUnauthorized(res, 'Invalid or expired refresh token');
  }
};

// ─── LOGOUT ───────────────────────────────────────────────────────────────────────────────
const logout = async (req, res) => {
  try {
    const { fcmToken } = req.body;
    const token = req.token;

    // 1. Blacklist current access token in Redis (TTL 15m matching JWT_EXPIRE)
    if (token) {
      const BLACKLIST_PREFIX = 'blacklist:token:';
      await redis.set(`${BLACKLIST_PREFIX}${token}`, 'true', 'EX', 15 * 60);
    }

    // 2. Remove refresh token from DB and FCM token if provided
    const update = { $unset: { refreshToken: 1 } };
    if (fcmToken) {
      update.$pull = { fcmTokens: fcmToken };
    }

    await User.findByIdAndUpdate(req.user._id, update);

    logger.info(`User logged out: ${req.user._id}${fcmToken ? ' (FCM token removed)' : ''}`);
    return sendSuccess(res, { message: 'Logged out successfully' });
  } catch (err) {
    logger.error('Logout error:', err.message);
    return sendError(res, { message: 'Logout failed', statusCode: 500 });
  }
};

// ─── GET PROFILE ─────────────────────────────────────────────────────────────────────────
const getProfile = async (req, res) => {
  const user = await User.findById(req.user._id);
  return sendSuccess(res, { data: { user: user.toSafeObject() } });
};

// ─── UPDATE PROFILE ──────────────────────────────────────────────────────────────────────
const updateProfile = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      language,
      fcmToken,
      location,
      companyName,
      businessAddress,
      username,
      avatar,
      securityPin,
      transactionPin,
      securityPinHistory,
      transactionPinHistory,
    } = req.body;
    const updateData = {};
    const specialUpdates = {};

    if (name) updateData.name = name;
    if (securityPin) updateData.securityPin = securityPin;
    if (transactionPin) updateData.transactionPin = transactionPin;
    if (securityPinHistory) updateData.securityPinHistory = securityPinHistory;
    if (transactionPinHistory) updateData.transactionPinHistory = transactionPinHistory;
    if (req.body.securityPinUpdatedAt)
      updateData.securityPinUpdatedAt = req.body.securityPinUpdatedAt;
    if (req.body.transactionPinUpdatedAt)
      updateData.transactionPinUpdatedAt = req.body.transactionPinUpdatedAt;

    if (email && email.toLowerCase() !== req.user.email) {
      const emailExists = await User.findOne({
        email: email.toLowerCase(),
        _id: { $ne: req.user._id },
      });
      if (emailExists) return sendError(res, { message: 'Email already taken', statusCode: 400 });
      updateData.email = email.toLowerCase();
    }

    if (phone) {
      const normalizedPhone = phone.replace(/\D/g, '').slice(-10);
      if (normalizedPhone !== req.user.phone) {
        const phoneExists = await User.findOne({
          phone: normalizedPhone,
          _id: { $ne: req.user._id },
        });
        if (phoneExists)
          return sendError(res, { message: 'Phone number already taken', statusCode: 400 });
        updateData.phone = normalizedPhone;
      }
    }

    if (language) updateData.language = language;
    if (companyName) updateData.companyName = companyName;
    if (businessAddress) updateData.businessAddress = businessAddress;
    if (username) updateData.username = username.trim();
    if (avatar) updateData.avatar = avatar;

    // Handle File Upload for Avatar
    if (req.file) {
      const result = await uploadBufferToCloudinary(req.file.buffer, 'avatars');
      updateData.avatar = result.url;
    }

    if (fcmToken) {
      specialUpdates.$addToSet = { fcmTokens: fcmToken };
    }

    if (location) {
      try {
        const loc = typeof location === 'string' ? JSON.parse(location) : location;
        updateData.location = {
          type: 'Point',
          coordinates: [parseFloat(loc.lng), parseFloat(loc.lat)],
          address: loc.address,
          city: loc.city,
          state: loc.state,
          pincode: loc.pincode,
        };
      } catch (e) {
        // Fallback if location parsing fails (e.g. from FormData)
      }
    } else if (req.body.address || req.body.lat || req.body.lng) {
      // Direct field support (better for FormData or simple JSON)
      const lat = parseFloat(req.body.lat || req.user.location?.coordinates?.[1] || 0);
      const lng = parseFloat(req.body.lng || req.user.location?.coordinates?.[0] || 0);
      updateData.location = {
        type: 'Point',
        coordinates: [lng, lat],
        address: req.body.address || req.user.location?.address,
        city: req.body.city || req.user.location?.city,
        state: req.body.state || req.user.location?.state,
        pincode: req.body.pincode || req.user.location?.pincode,
      };
    }

    const user = await User.findById(req.user._id).select('+fcmTokens');
    if (!user) return sendError(res, { message: 'User not found', statusCode: 404 });

    Object.assign(user, updateData);
    if (fcmToken) {
      if (!user.fcmTokens) {
        user.fcmTokens = [];
      }
      if (!user.fcmTokens.includes(fcmToken)) {
        user.fcmTokens.push(fcmToken);
      }
    }

    await user.save();
    await cache.del(`user:status:${user._id}`);

    return sendSuccess(res, {
      message: updateData.email
        ? 'Profile updated. Please verify your new email.'
        : 'Profile updated',
      data: { user: user.toSafeObject() },
    });
  } catch (err) {
    logger.error('updateProfile error: ' + err.message);
    return sendError(res, { message: 'Failed to update profile' });
  }
};

// ─── BANK DETAILS ────────────────────────────────────────────────────────────────────────
const getBankDetails = async (req, res) => {
  const user = await User.findById(req.user._id).select('bankDetails');
  return sendSuccess(res, { data: { bankDetails: user.bankDetails || {} } });
};

const updateBankDetails = async (req, res) => {
  const { accountNumber, bankName, ifscCode, accountHolderName, upiId } = req.body;

  // Check Security Block
  if (req.user.isSecurityBlocked) {
    const remainingHours = Math.ceil(
      (new Date(req.user.blockedUntil) - new Date()) / (1000 * 60 * 60),
    );
    return sendForbidden(
      res,
      `Security Block: Bank Details cannot be updated for ${remainingHours} more hours due to multiple incorrect PIN attempts.`,
    );
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        bankDetails: { accountNumber, bankName, ifscCode, accountHolderName, upiId },
      },
    },
    { new: true, runValidators: true },
  );

  if (user) {
    await cache.del(`user:status:${user._id}`);
  }

  return sendSuccess(res, {
    message: 'Bank details updated successfully',
    data: { bankDetails: user.bankDetails },
  });
};

const requestBankDetailsChange = async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.user._id,
    {
      bankDetailsChangeRequest: { status: 'pending', requestedAt: new Date() },
    },
    { new: true, runValidators: true }
  );

  await cache.del(`user:status:${req.user._id}`);

  return sendSuccess(res, {
    message: 'Change request submitted successfully',
    data: { bankDetailsChangeRequest: user.bankDetailsChangeRequest },
  });
};

// ─── VERIFICATION ────────────────────────────────────────────────────────────────────────
const verifyAadhaar = async (req, res) => {
  const { aadhaarNumber } = req.body;
  if (!aadhaarNumber)
    return sendValidationError(res, [
      { field: 'aadhaarNumber', message: 'Aadhaar number is required' },
    ]);

  const isValid = verificationService.validateAadhaarFormat(aadhaarNumber);

  if (!isValid) {
    return sendError(res, {
      message: 'Invalid Aadhaar number format or checksum',
      statusCode: 400,
    });
  }

  return sendSuccess(res, {
    message: 'Aadhaar format is valid',
    data: { isValid: true },
  });
};

const initiateAadhaarVerification = async (req, res) => {
  const { aadhaarNumber, phoneNumber } = req.body;
  if (!aadhaarNumber)
    return sendValidationError(res, [
      { field: 'aadhaarNumber', message: 'Aadhaar number is required' },
    ]);

  try {
    // If phone not in body, try to get from logged in user
    const targetPhone = phoneNumber || req.user?.phone;
    if (!targetPhone) {
      return sendValidationError(res, [
        { field: 'phoneNumber', message: 'Phone number is required' },
      ]);
    }
    const result = await verificationService.initiateAadhaarOTP(aadhaarNumber, targetPhone);
    return sendSuccess(res, {
      message: 'OTP initiated successfully',
      data: result,
    });
  } catch (error) {
    return sendError(res, { message: error.message, statusCode: 400 });
  }
};

const completeAadhaarVerification = async (req, res) => {
  const { referenceId, otp } = req.body;
  if (!referenceId || !otp) {
    return sendValidationError(res, [
      { field: 'referenceId', message: 'Reference ID is required' },
      { field: 'otp', message: 'OTP is required' },
    ]);
  }

  try {
    const result = await verificationService.verifyAadhaarOTP(referenceId, otp);

    // If verified, we could update the user's status in DB
    if (result.isValid && req.user) {
      await User.findByIdAndUpdate(req.user._id, {
        isVerified: true,
        verificationStatus: 'approved',
        'verificationDetails.aadhaar': result.details,
      });
    }

    return sendSuccess(res, {
      message: 'Aadhaar verification successful',
      data: result,
    });
  } catch (error) {
    return sendError(res, { message: error.message, statusCode: 400 });
  }
};

const verifyGST = async (req, res) => {
  const { gstNumber } = req.body;
  if (!gstNumber)
    return sendValidationError(res, [{ field: 'gstNumber', message: 'GST number is required' }]);

  try {
    const result = await verificationService.verifyGSTWithRazorpay(gstNumber);
    return sendSuccess(res, {
      message: 'GST verification successful',
      data: result,
    });
  } catch (error) {
    return sendError(res, { message: error.message, statusCode: 400 });
  }
};

const verifyBankDetails = async (req, res) => {
  const { accountNumber, ifscCode, accountHolderName } = req.body;
  if (!accountNumber || !ifscCode) {
    return sendValidationError(res, [
      { field: 'accountNumber', message: 'Account number is required' },
      { field: 'ifscCode', message: 'IFSC code is required' },
    ]);
  }

  try {
    const result = await verificationService.verifyBankAccount(
      accountNumber,
      ifscCode,
      accountHolderName || req.user.name,
    );
    return sendSuccess(res, {
      message: 'Bank account verification successful',
      data: result,
    });
  } catch (error) {
    return sendError(res, { message: error.message, statusCode: 400 });
  }
};

// ─── LOGIN WITH PASSWORD (for accounts configured with preferredLoginMethod === 'password') ───
const loginWithPassword = async (req, res) => {
  const { identifier, password, fcmToken } = req.body;
  const trimmed = String(identifier || '').trim();
  const isEmail = trimmed.includes('@');

  const query = isEmail
    ? { email: trimmed.toLowerCase(), name: { $exists: true, $ne: '' } }
    : { ...buildPhoneQuery(sanitizePhone(trimmed)), name: { $exists: true, $ne: '' } };

  const user = await User.findOne(query).select('+password +securityStatus');
  if (!user) {
    return sendUnauthorized(res, 'Invalid credentials');
  }

  if (await handleMaintenance(user, res)) return;

  if (!user.password) {
    return sendUnauthorized(
      res,
      'No password set for this account. Please sign in with OTP.',
    );
  }

  if (!user.isPhoneVerified || !user.isEmailVerified) {
    return sendForbidden(res, 'Please complete phone and email verification before signing in.');
  }

  const LOCKOUT_KEY = `lockout:pwd:${user._id}`;
  const ATTEMPTS_KEY = `attempts:pwd:${user._id}`;
  if (await redis.get(LOCKOUT_KEY)) {
    return sendForbidden(res, 'Too many failed password attempts. Please try again in 15 minutes.');
  }

  const isMatch = user.password && (await bcrypt.compare(password, user.password));
  if (!isMatch) {
    const attempts = await redis.incr(ATTEMPTS_KEY);
    if (attempts === 1) await redis.expire(ATTEMPTS_KEY, 900);
    if (attempts >= 5) {
      await redis.set(LOCKOUT_KEY, '1', 'EX', 900);
      await redis.del(ATTEMPTS_KEY);
    }
    return sendUnauthorized(res, 'Invalid credentials');
  }

  await redis.del(ATTEMPTS_KEY);

  const update = { $set: { lastLoginAt: new Date() } };
  if (fcmToken) update.$addToSet = { fcmTokens: fcmToken };
  await User.findByIdAndUpdate(user._id, update);

  const { accessToken, refreshToken, expiresIn, csrfToken } = generateTokenPair(user);
  await User.findByIdAndUpdate(user._id, { refreshToken: hashString(refreshToken) });

  return sendSuccess(res, {
    message: 'Login successful',
    data: {
      user: user.toSafeObject(),
      accessToken,
      refreshToken,
      csrfToken,
      expiresIn,
      isNewUser: false,
    },
  });
};

// ─── RESET PASSWORD VIA PHONE OTP ───────────────────────────────────────────────────────
const resetPassword = async (req, res) => {
  const { phone, otp, newPassword } = req.body;
  const result = await verifyOtpHelper(phone, otp);
  if (!result.success) {
    return res.status(result.status).json({ success: false, error: result.error });
  }

  const user = result.user;
  const hashedPassword = await bcrypt.hash(newPassword, 12);

  await User.findByIdAndUpdate(user._id, {
    $set: { password: hashedPassword, 'otp.attempts': 0, 'otp.wrongAttempts': 0 },
    $unset: { 'otp.code': 1, 'otp.expiresAt': 1, 'otp.lockedUntil': 1 },
  });

  await Promise.allSettled([
    redis.del(`lockout:pwd:${user._id}`),
    redis.del(`attempts:pwd:${user._id}`),
  ]);

  return sendSuccess(res, { message: 'Password reset successful. You can now sign in.' });
};

// ─── UPDATE PREFERRED LOGIN METHOD ────────────────────────────────────────────────────────
const updateLoginPreference = async (req, res) => {
  const { preferredLoginMethod, password } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!user) return sendUnauthorized(res, 'User not found');

  const update = { preferredLoginMethod };
  if (preferredLoginMethod === 'password') {
    if (password) {
      update.password = await bcrypt.hash(password, 12);
    } else if (!user.password) {
      return sendValidationError(res, [
        { field: 'password', message: 'Set a password before enabling Password login mode' },
      ]);
    }
  }

  const updated = await User.findByIdAndUpdate(user._id, update, { new: true });
  return sendSuccess(res, {
    message: `Login method updated to ${preferredLoginMethod.toUpperCase()}`,
    data: { preferredLoginMethod: updated.preferredLoginMethod },
  });
};

module.exports = {
  checkUser,
  checkAvailability,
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
  verifyAadhaar,
  initiateAadhaarVerification,
  completeAadhaarVerification,
  verifyGST,
  verifyBankDetails,
  verifyPin,
};
