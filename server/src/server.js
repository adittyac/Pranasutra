import mongoose from 'mongoose';
import argon2 from 'argon2';
import { env } from './config.js';
import { app } from './app.js';
import { User } from './models.js';
import { emailConfigured, emailProviderName } from './services/emailService.js';

try {
  console.log('Starting Prāṇasūtra API...');
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  console.log('MongoDB connected.');
  await mongoose.syncIndexes(); // ensures the double-booking unique index exists
  if (!emailConfigured()) {
    console.warn('[EMAIL] Outgoing email is disabled: configure Gmail SMTP or another email provider.');
  } else {
    console.log(`[EMAIL] Outgoing email provider: ${emailProviderName()}.`);
  }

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

  app.listen(env.PORT, '0.0.0.0', () => console.log(`Prāṇasūtra API listening on :${env.PORT}`));
} catch (err) {
  console.error('STARTUP FAILED:', err?.message || err);
  if (err?.stack) console.error(err.stack);
  process.exit(1);
}
