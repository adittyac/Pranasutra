// One-time admin bootstrap. Usage: ADMIN_EMAIL=a@b.com ADMIN_PASSWORD='...' npm run create-admin
import mongoose from 'mongoose';
import argon2 from 'argon2';
import { env } from '../src/config.js';
import { User } from '../src/models.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) { console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ chars).'); process.exit(1); }
await mongoose.connect(env.MONGO_URI);
if (await User.exists({ role: 'admin' })) { console.error('An admin already exists. Refusing.'); process.exit(1); }
await User.create({ name: 'Administrator', email: ADMIN_EMAIL, role: 'admin', passwordHash: await argon2.hash(ADMIN_PASSWORD, { type: argon2.argon2id }) });
console.log('Admin created.'); await mongoose.disconnect();
