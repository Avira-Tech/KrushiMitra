'use strict';
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema(
  {
    // ─── Core Identity (phone is the primary identifier for OTP auth) ───────
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    username: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      match: [
        /^[a-zA-Z0-9_]{3,30}$/,
        'Username must be 3-30 alphanumeric characters or underscores',
      ],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Please provide a valid 10-digit Indian mobile number'],
    },
    // ─── Optional fields — not required for OTP-only registration ────────────
    email: {
      type: String,
      lowercase: true,
      trim: true,
      match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Invalid email format'],
      default: undefined, // must be explicitly undefined so sparse index works
    },
    // Password is optional — OTP auth does not use it. Only set if the user
    // explicitly enables password login in the future.
    password: {
      type: String,
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // never returned in queries unless explicitly projected
      default: undefined,
    },
    preferredLoginMethod: {
      type: String,
      enum: ['otp', 'password'],
      default: 'otp',
    },

    // ─── Role ────────────────────────────────────────────────────────────────
    role: {
      type: String,
      enum: ['farmer', 'buyer', 'logistics', 'admin'],
      required: [true, 'Role is required'],
    },

    // ─── Profile ─────────────────────────────────────────────────────────────
    avatar: { type: String, default: null },

    // Farmer-specific
    farmerId: { type: String, trim: true },
    aadhaarNumber: { type: String, trim: true },

    // Buyer-specific
    companyName: { type: String, trim: true },
    gstNumber: { type: String, trim: true },
    businessAddress: { type: String, trim: true },

    // ─── Location (GeoJSON) ──────────────────────────────────────────────────
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [0, 0],
      },
      address: { type: String, trim: true },
      state: { type: String, trim: true },
      city: { type: String, trim: true },
      pincode: { type: String, trim: true },
    },

    // ─── Verification ────────────────────────────────────────────────────────
    isPhoneVerified: { type: Boolean, default: false },
    isEmailVerified: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false }, // admin-verified KYC
    verificationStatus: {
      type: String,
      enum: ['pending', 'under_review', 'approved', 'rejected'],
      default: 'pending',
    },
    verifiedAt: { type: Date },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // ─── Account Status ───────────────────────────────────────────────────────
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended', 'banned'],
      default: 'active',
    },
    isBanned: { type: Boolean, default: false },
    banReason: { type: String },
    isActive: { type: Boolean, default: true },

    // ─── Rating (updated by reviewService) ───────────────────────────────────
    rating: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },

    // ─── FCM Push Tokens (multi-device support) ──────────────────────────────
    fcmTokens: {
      type: [String],
      default: [],
      select: false,
    },

    // ─── Auth tokens ──────────────────────────────────────────────────────────
    refreshToken: { type: String, select: false },
    otp: {
      code: { type: String },
      expiresAt: { type: Date },
      attempts: { type: Number, default: 0 }, // OTP requests
      wrongAttempts: { type: Number, default: 0 }, // OTP verification failures
      lockedUntil: { type: Date },
    },
    transactionPin: { type: String, select: false },
    transactionPinUpdatedAt: { type: Date },
    transactionPinHistory: { type: [String], select: false },
    securityPin: { type: String, select: false },
    securityPinUpdatedAt: { type: Date },
    securityPinHistory: { type: [String], select: false },
    securityStatus: {
      pinWrongAttempts: { type: Number, default: 0 },
      blockedUntil: { type: Date },
      blockReason: { type: String },
    },
    emailOtp: {
      code: { type: String },
      expiresAt: { type: Date },
    },

    // ─── Preferences ──────────────────────────────────────────────────────────
    preferences: {
      language: { type: String, enum: ['en', 'hi', 'gu'], default: 'en' },
      notifications: { type: Boolean, default: true },
      emailNotifications: { type: Boolean, default: false },
      pushNotifications: { type: Boolean, default: true },
    },

    // ─── Bank Details ────────────────────────────────────────────────────────
    bankDetails: {
      accountNumber: { type: String, trim: true },
      bankName: { type: String, trim: true },
      ifscCode: { type: String, trim: true },
      accountHolderName: { type: String, trim: true },
      upiId: { type: String, trim: true },
    },
    bankDetailsChangeRequest: {
      status: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' },
      requestedAt: { type: Date },
    },

    // ─── Metadata ─────────────────────────────────────────────────────────────
    metadata: {
      lastLogin: { type: Date },
      loginCount: { type: Number, default: 0 },
      ipAddresses: [String],
    },

    // ─── Favourites (Buyers save favourite Farmers) ───────────────────────────
    favouriteFarmers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    // ─── KYC Extended Fields ──────────────────────────────────────────────────
    aadhaarVerified: { type: Boolean, default: false },
    gstVerified: { type: Boolean, default: false },
    kycDocuments: [
      {
        type: { type: String, enum: ['aadhaar', 'pan', 'gst', 'bank', 'land'] },
        url: { type: String },
        status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
        submittedAt: { type: Date, default: Date.now },
      },
    ],

    // ─── Escrow & Earnings ────────────────────────────────────────────────────
    escrowBalance: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// Explicit unique indexes for sparse fields
userSchema.index({ phone: 1 }, { unique: true, sparse: true });
userSchema.index({ email: 1 }, { unique: true, sparse: true });
userSchema.index({ farmerId: 1 }, { unique: true, sparse: true });
userSchema.index({ aadhaarNumber: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1 });
userSchema.index({ status: 1 });
userSchema.index({ isVerified: 1 });
userSchema.index({ verificationStatus: 1 });
userSchema.index({ 'location.coordinates': '2dsphere' });
userSchema.index({ createdAt: -1 });

// ─── Pre-save: normalize phone and hash password ─────────────────
userSchema.pre('validate', function (next) {
  if (this.phone && typeof this.phone === 'string') {
    this.phone = this.phone.replace(/\D/g, '').slice(-10);
  }
  next();
});

userSchema.pre('save', async function (next) {

  // Auto-generate farmerId if role is farmer and it's missing
  if (this.role === 'farmer' && !this.farmerId) {
    // We need to import generateFarmerId here or move it to models/User.js
    // Since it's in helpers.js, we might have a circular dependency if we import helpers.js here.
    // I'll define a simple local version or use the one from helpers.js if safe.
    const namePart = (this.name || 'USR').substring(0, 3).toUpperCase().replace(/\s/g, '');
    const phonePart = (this.phone || '0000').slice(-4);
    const random = Math.floor(100 + Math.random() * 900);
    this.farmerId = `KM-F-${namePart}-${phonePart}-${random}`;
  }

  // Hash PINs if modified
  if (this.transactionPin && this.isModified('transactionPin')) {
    const salt = await bcrypt.genSalt(10);
    this.transactionPin = await bcrypt.hash(this.transactionPin, salt);
  }
  if (this.securityPin && this.isModified('securityPin')) {
    const salt = await bcrypt.genSalt(10);
    this.securityPin = await bcrypt.hash(this.securityPin, salt);
  }

  if (!this.password || !this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// ─── Instance methods ─────────────────────────────────────────────────────────
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return bcrypt.compare(enteredPassword, this.password);
};

userSchema.methods.matchTransactionPin = async function (enteredPin) {
  if (!this.transactionPin || !enteredPin || typeof enteredPin !== 'string') return false;
  return bcrypt.compare(enteredPin, this.transactionPin);
};

userSchema.methods.matchSecurityPin = async function (enteredPin) {
  if (!this.securityPin || !enteredPin || typeof enteredPin !== 'string') return false;
  return bcrypt.compare(enteredPin, this.securityPin);
};

/**
 * Update rolling rating average atomically.
 * Call this from reviewService after creating a review.
 */
userSchema.methods.updateRating = function (newRating) {
  const current = this.rating;
  current.total = (current.total || 0) + newRating;
  current.count = (current.count || 0) + 1;
  current.average = parseFloat((current.total / current.count).toFixed(2));
};

// Strip sensitive fields from JSON output
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshToken;
  delete obj.fcmToken;
  delete obj.fcmTokens;
  delete obj.otp;
  delete obj.transactionPin;
  delete obj.transactionPinHistory;
  delete obj.securityPin;
  delete obj.securityPinHistory;
  return obj;
};

userSchema.methods.toSafeObject = function () {
  return this.toJSON();
};

// ─── Virtuals for security status ─────────────────────────────────────────────
userSchema.virtual('hasTransactionPin').get(function () {
  return !!this.transactionPin;
});

userSchema.virtual('hasSecurityPin').get(function () {
  return !!this.securityPin;
});

// ─── Virtual: full address string ─────────────────────────────────────────────
userSchema.virtual('fullAddress').get(function () {
  const l = this.location;
  return [l?.address, l?.city, l?.state, l?.pincode].filter(Boolean).join(', ');
});

module.exports = mongoose.model('User', userSchema);
