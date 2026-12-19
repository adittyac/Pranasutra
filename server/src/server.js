import mongoose from 'mongoose';
import { env } from './config.js';
import { app } from './app.js';

await mongoose.connect(env.MONGO_URI);
await mongoose.syncIndexes(); // ensures the double-booking unique index exists
app.listen(env.PORT, () => console.log(`Prāṇasūtra API listening on :${env.PORT}`));
