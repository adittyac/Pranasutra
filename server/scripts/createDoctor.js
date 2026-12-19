// Usage: npm run create-doctor -- --name "Dr Asha" --email asha@x.com --specialization Cardiology
import mongoose from 'mongoose';
import argon2 from 'argon2';
import crypto from 'crypto';
import { env } from '../src/config.js';
import { User } from '../src/models.js';

const a = process.argv.slice(2); const get = (f) => a[a.indexOf(f) + 1];
const [name, email, specialization] = [get('--name'), get('--email'), get('--specialization')];
if (!name || !email || !specialization) { console.error('Need --name --email --specialization'); process.exit(1); }
const temp = crypto.randomBytes(9).toString('base64url') + 'aA1!'; // shown ONCE, never stored or logged elsewhere
await mongoose.connect(env.MONGO_URI);
await User.create({ name, email, specialization, role: 'doctor', mustChangePassword: true, passwordHash: await argon2.hash(temp, { type: argon2.argon2id }) });
console.log(`Doctor created.\nEmail: ${email}\nTemporary password (shown once): ${temp}\nThey must change it at first login.`);
await mongoose.disconnect();
