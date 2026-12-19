// Local demo data (fictional). Refuses to run in production. Usage: npm run seed
import mongoose from 'mongoose';
import argon2 from 'argon2';
import { env } from '../src/config.js';
import { User, Camp, Medicine, StockTransaction } from '../src/models.js';

if (env.NODE_ENV === 'production') { console.error('Refusing to seed in production.'); process.exit(1); }
await mongoose.connect(env.MONGO_URI);
const hash = (p) => argon2.hash(p, { type: argon2.argon2id });
const PASS = 'Demo@Passw0rd#26';
const mk = async (d) => (await User.findOne({ email: d.email })) || User.create({ ...d, passwordHash: await hash(PASS) });
const admin = await mk({ name: 'Demo Admin', email: 'admin@careconnect.test', role: 'admin' });
const d1 = await mk({ name: 'Dr. Asha Rao', email: 'asha@careconnect.test', role: 'doctor', specialization: 'Cardiology' });
const d2 = await mk({ name: 'Dr. Imran Khan', email: 'imran@careconnect.test', role: 'doctor', specialization: 'Diabetology' });
const d3 = await mk({ name: 'Dr. Meera Nair', email: 'meera@pranasutra.health', role: 'doctor', specialization: 'Preventive Medicine' });
await mk({ name: 'Demo Patient', email: 'patient@careconnect.test', role: 'patient', phone: '9000000000' });
const day = (n) => new Date(Date.now() + n * 864e5);
if ((await Camp.countDocuments()) < 3) {
  const existing = await Camp.find().distinct('title');
  const seedCamps = [
    { title: 'Heart & Diabetes Camp', branch: 'Jayanagar Community Centre', city: 'Bengaluru', startDate: day(0), endDate: day(6), doctors: [d1.id, d2.id], status: 'ongoing' },
    { title: 'Community Wellness Camp', branch: 'Vijayanagar Health Hub', city: 'Mysuru', startDate: day(3), endDate: day(9), doctors: [d2.id, d3.id], status: 'upcoming' },
    { title: 'Preventive Cardiac & Screening Drive', branch: 'Indiranagar Civic Clinic', city: 'Bengaluru', startDate: day(1), endDate: day(7), doctors: [d1.id, d3.id], status: 'upcoming' },
    { title: 'Rural Vital Care Outreach', branch: 'Kakkanad Primary Hall', city: 'Kochi', startDate: day(5), endDate: day(12), doctors: [d1.id, d2.id, d3.id], status: 'upcoming' },
  ];
  for (const c of seedCamps) {
    if (!existing.includes(c.title)) await Camp.create(c);
  }
}
if (!(await Medicine.countDocuments())) {
  const meds = [
    { name: 'Paracetamol 500mg', unit: 'tablets', batch: 'PS-2601', stock: 450, lowStockThreshold: 100, expiryDate: day(240) },
    { name: 'Metformin 500mg', unit: 'tablets', batch: 'PS-2602', stock: 180, lowStockThreshold: 60, expiryDate: day(180) },
    { name: 'Amlodipine 5mg', unit: 'tablets', batch: 'PS-2603', stock: 35, lowStockThreshold: 50, expiryDate: day(150) },
    { name: 'ORS Hydration Sachets', unit: 'sachets', batch: 'PS-2604', stock: 220, lowStockThreshold: 80, expiryDate: day(22) },
  ];
  for (const m of meds) {
    const doc = await Medicine.create(m);
    await StockTransaction.create({ medicine: doc.id, delta: doc.stock, reason: 'Initial Prāṇasūtra camp stock', by: admin.id });
  }
}
console.log(`Seeded (fictional data). Password for all demo accounts: ${PASS}\n  admin@careconnect.test | asha@careconnect.test | imran@careconnect.test | meera@pranasutra.health | patient@careconnect.test`);
await mongoose.disconnect();
