import mongoose from 'mongoose';
import argon2 from 'argon2';
import { env } from './config.js';
import { app } from './app.js';
import { User } from './models.js';

await mongoose.connect(env.MONGO_URI);
await mongoose.syncIndexes(); // ensures the double-booking unique index exists

// One-time admin bootstrap for free-tier hosts without Shell access
const bootPass = process.env.ADMIN_BOOTSTRAP_PASSWORD;
if (env.ADMIN_OWNER_EMAIL && bootPass && bootPass.length >= 12) {
  if (!(await User.exists({ role: 'admin' }))) {
    await User.create({
      name: 'Administrator',
      email: env.ADMIN_OWNER_EMAIL,
      role: 'admin',
      passwordHash: await argon2.hash(bootPass, { type: argon2.argon2id }),
    });
    console.log(`Bootstrapped initial admin account for ${env.ADMIN_OWNER_EMAIL}`);
  }
}

app.listen(env.PORT, () => console.log(`Prāṇasūtra API listening on :${env.PORT}`));
