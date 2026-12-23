'use strict';
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('../src/models/User');

const DEFAULT_PASSWORD = process.env.BACKFILL_USER_PASSWORD;

async function run() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set in backend/.env');
  }
  if (!DEFAULT_PASSWORD || DEFAULT_PASSWORD.length < 8) {
    throw new Error('BACKFILL_USER_PASSWORD (min 8 chars) must be set in environment');
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 12);

  const filter = {
    name: { $exists: true, $ne: '' },
    $or: [{ password: { $exists: false } }, { password: null }, { password: '' }],
  };

  const result = await User.updateMany(filter, {
    $set: {
      password: hashedPassword,
      preferredLoginMethod: 'password',
      isPhoneVerified: true,
      isEmailVerified: true,
    },
  });

  const totalUsers = await User.countDocuments({ name: { $exists: true, $ne: '' } });
  console.log(
    JSON.stringify({
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
      totalRegisteredUsers: totalUsers,
    }),
  );

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Backfill failed:', err.message);
  process.exit(1);
});
