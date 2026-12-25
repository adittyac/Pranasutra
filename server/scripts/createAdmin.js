// One-time admin bootstrap. Usage: ADMIN_EMAIL=a@b.com ADMIN_PASSWORD='...' npm run create-admin
import mongoose from 'mongoose';
import argon2 from 'argon2';
import { env } from '../src/config.js';
import { User } from '../src/models.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) { console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ chars).'); process.exit(1); }
await mongoose.connect(env.MONGO_URI);
const email = ADMIN_EMAIL.trim().toLowerCase();
await User.findOneAndUpdate(
  { email },
  { $set: { name: 'Administrator', email, role: 'admin', mustChangePassword: false, isActive: true, passwordHash: await argon2.hash(ADMIN_PASSWORD, { type: argon2.argon2id }) } },
  { upsert: true, new: true },
);
console.log(`Admin account ready: ${email}`); await mongoose.disconnect();
