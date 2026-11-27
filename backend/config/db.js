// MongoDB Atlas connection (Mongoose ODM).
import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  if (!env.MONGODB_URI) {
    console.warn('MONGODB_URI not set - running WITHOUT database (only /api/health works).');
    return false;
  }
  await mongoose.connect(env.MONGODB_URI);
  console.log('MongoDB connected');
  return true;
}
