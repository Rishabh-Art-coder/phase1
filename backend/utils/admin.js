
import bcrypt from 'bcrypt';
import { User } from '../models/User.js';
import { env } from '../config/env.js';

export async function seedAdmin() {
  if (!env.OWNER_EMAIL || !env.OWNER_PASSWORD) {
    console.log('Admin credentials not configured. Skipping admin seed.');
    return;
  }

  const email = env.OWNER_EMAIL.toLowerCase().trim();

  const existingAdmin = await User.findOne({ email });

  if (existingAdmin) {
    console.log('Admin account already exists.');
    return;
  }

  const passwordHash = await bcrypt.hash(env.OWNER_PASSWORD, 12);

  await User.create({
    name: env.ADMIN_NAME || "GlucoCare Admin",
    email,
    passwordHash,
    role: 'admin',
    status: 'active',
  });

  console.log('Admin account created successfully.');
}
