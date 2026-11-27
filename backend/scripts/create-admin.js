import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';

const OWNER_NAME = process.env.OWNER_NAME || process.env.ADMIN_NAME;
const OWNER_EMAIL = process.env.OWNER_EMAIL || process.env.ADMIN_EMAIL;
const OWNER_PASSWORD = process.env.OWNER_PASSWORD || process.env.ADMIN_PASSWORD;
const { MONGODB_URI } = process.env;

try {
  if (!MONGODB_URI) throw new Error('Set MONGODB_URI before creating the owner account.');
  if (!OWNER_NAME || !OWNER_EMAIL || !OWNER_PASSWORD || OWNER_PASSWORD.length < 16) {
    throw new Error('Set OWNER_NAME, OWNER_EMAIL, and OWNER_PASSWORD (at least 16 characters) in backend/.env.');
  }
  await connectDB();
  const email = OWNER_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email }).select('_id role status');
  if (existing) {
    if (existing.role !== 'admin') {
      throw new Error('OWNER_EMAIL is already used by a non-admin account. Choose a different owner email.');
    }
    if (existing.status !== 'active') {
      throw new Error('The owner account exists but is disabled. Enable it from another active admin account.');
    }
    console.log(`Owner administrator already exists: ${email}`);
    process.exitCode = 0;
  } else {
    await User.create({
      name: OWNER_NAME.trim(),
      email,
      passwordHash: await bcrypt.hash(OWNER_PASSWORD, 12),
      role: 'admin',
    });
    console.log(`Owner administrator created: ${email}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
