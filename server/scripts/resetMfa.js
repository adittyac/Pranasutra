// Lost authenticator? An operator with server access can reset it: npm run reset-mfa -- --email dr@example.com
import mongoose from 'mongoose';
import { env } from '../src/config.js';
import { User } from '../src/models.js';
const a = process.argv.slice(2); const email = a[a.indexOf('--email') + 1];
if (!email) { console.error('Need --email'); process.exit(1); }
await mongoose.connect(env.MONGO_URI);
const r = await User.updateOne({ email: email.toLowerCase() }, { $set: { mfaEnabled: false, lastTotpStep: 0 }, $unset: { mfaSecret: 1 }, $inc: { tokenVersion: 1 } });
console.log(r.matchedCount ? 'MFA reset. The user must enrol a new authenticator at next login and all sessions were revoked.' : 'No such user.'); await mongoose.disconnect();
