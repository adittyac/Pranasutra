import mongoose from 'mongoose';
import { env } from './config.js';
import { app } from './app.js';

if (!env.ADMIN_ONLY_MODE) {
  throw new Error('Refusing to start the admin server unless ADMIN_ONLY_MODE=true.');
}

await mongoose.connect(env.MONGO_URI);
await mongoose.syncIndexes();
app.listen(env.PORT, () => console.log(`Prāṇasūtra Admin API listening on :${env.PORT}`));
