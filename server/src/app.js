import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import helmet from 'helmet';
import cors from 'cors';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import rateLimit from 'express-rate-limit';
import argon2 from 'argon2';
import { z } from 'zod';
import { env } from './config.js';
import { User, Camp, Appointment, AuditLog, Prescription, Notification } from './models.js';
import { totpVerify } from './crypto.js';
import { mount } from './extra.js';
import { mountDoctorApps } from './doctorApps.js';
import { mountCampsGeo } from './campsGeo.js';
import { mountPatientPhoto } from './patientPhoto.js';
import { sendPatientWelcomeEmail } from './services/emailService.js';
import { requireAuth, requireRole, originCheck, validate, errorHandler, sanitize, audit, uaFingerprint, SESSION_COOKIE, clinicDate } from './middleware.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const isProd = env.NODE_ENV === 'production';
app.use(helmet({
  contentSecurityPolicy: isProd
    ? {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'", 'data:'],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'", 'https://accounts.google.com'],
        },
      }
    : { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  frameguard: { action: 'deny' },
  crossOriginOpenerPolicy: { policy: 'same-origin' },
  crossOriginResourcePolicy: { policy: 'same-origin' },
  referrerPolicy: { policy: 'no-referrer' },
}));
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(sanitize);
app.use(session({
  name: SESSION_COOKIE,
  secret: env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: env.MONGO_URI, ttl: 60 * 60 * 8 }),
  cookie: { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 1000 * 60 * 30 }, // 30 min rolling, 8h hard cap in middleware; lax allows OAuth GET callback state while originCheck stops CSRF
  rolling: true,
}));
app.use((_req, res, next) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    'Pragma': 'no-cache',
    'Expires': '0',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  });
  next();
});
app.use(originCheck);

if (env.ADMIN_ONLY_MODE) {
  app.use('/api', (req, res, next) => {
    const path = req.path;
    const allowed =
      (req.method === 'GET' && ['/health', '/auth/google/config', '/auth/google/start', '/auth/google/callback', '/auth/me', '/camps', '/ai/status'].includes(path)) ||
      (req.method === 'POST' && ['/auth/login', '/auth/google/start', '/auth/logout', '/auth/logout-all', '/auth/change-password', '/auth/mfa/setup', '/auth/mfa/enable', '/ai/chat'].includes(path)) ||
      path.startsWith('/admin/') ||
      (req.method === 'POST' && path === '/ai/admin/insights');
    if (allowed) return next();
    return res.status(404).json({ success: false, message: 'Not found' });
  });
}

const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 250, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many requests' } });
app.use('/api/', apiLimiter);
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many attempts' } });
const ok = (res, data, message = 'OK', code = 200) => res.status(code).json({ success: true, message, data });
const ALLOWED_SLOTS = new Set(['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '14:00', '14:30', '15:00', '15:30']);

// 12+ chars, mixed classes
const password = z.string().min(12).max(128)
  .regex(/[a-z]/, 'lowercase required').regex(/[A-Z]/, 'uppercase required')
  .regex(/\d/, 'number required').regex(/[^A-Za-z0-9]/, 'symbol required');

const DUMMY_HASH = await argon2.hash('dummy-password-for-timing', { type: argon2.argon2id });
const LOCK_AFTER = 5, LOCK_MINUTES = 15;

// ---------- AUTH ----------
app.post('/api/auth/register', authLimiter, validate(z.object({
  name: z.string().trim().min(2).max(100), email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().regex(/^\+?\d{10,14}$/).optional(), password,
}).strict()), async (req, res, next) => {
  try {
    const exists = await User.exists({ email: req.body.email });
    const passwordHash = await argon2.hash(req.body.password, { type: argon2.argon2id });
    if (!exists) {
      const created = await User.create({ ...req.body, passwordHash, role: 'patient' }); // role is never client-controlled
      await audit(req, 'auth.register', created.id);
      sendPatientWelcomeEmail({ name: created.name, email: created.email, patientId: created.patientId })
        .then((sent) => sent && User.updateOne({ _id: created._id }, { $set: { welcomeEmailSent: true } }))
        .catch(() => {});
    }
    ok(res, null, 'If the email is valid, your account has been created', 201); // same reply either way
  } catch (e) { next(e); }
});

app.post('/api/auth/login', authLimiter, validate(z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().max(128), code: z.string().regex(/^\d{6}$/).optional() }).strict()), async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email }).select('+passwordHash +mfaSecret');
    const valid = await argon2.verify(user?.passwordHash || DUMMY_HASH, req.body.password); // constant-ish timing
    const locked = user?.lockUntil && user.lockUntil > new Date();
    const fail = async () => {
      if (user && !locked) {
        user.failedLogins += 1;
        if (user.failedLogins >= LOCK_AFTER) { user.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60000); user.failedLogins = 0; }
        await user.save();
      }
      await audit(req, 'auth.login', user?.id || 'unknown', 'failure');
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    };
    if (!user || !user.isActive || locked || !user.passwordHash || !valid || (env.ADMIN_GOOGLE_CALLBACK_URL && env.ADMIN_OWNER_EMAIL && env.ADMIN_ONLY_MODE === false && user.role === 'admin')) return fail();
    let step = null;
    if (user.mfaEnabled) {
      if (!req.body.code) return ok(res, { mfaRequired: true }, 'Authenticator code required');
      step = totpVerify(user.mfaSecret, req.body.code, user.lastTotpStep);
      if (step === null) return fail();
    }
    user.failedLogins = 0; user.lockUntil = undefined; if (step) user.lastTotpStep = step; await user.save();
    req.session.regenerate((err) => { // prevents session fixation
      if (err) return next(err);
      Object.assign(req.session, {
        userId: user.id,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        tv: user.tokenVersion,
        createdAt: Date.now(),
        uaHash: uaFingerprint(req),
      });
      audit(req, 'auth.login', user.id);
      ok(res, { name: user.name, role: user.role, mustChangePassword: user.mustChangePassword }, 'Logged in');
    });
  } catch (e) { next(e); }
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  audit(req, 'auth.logout');
  req.session.destroy(() => { res.clearCookie(SESSION_COOKIE); ok(res, null, 'Logged out'); });
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const u = await User.findById(req.session.userId).select('name email role patientId mustChangePassword mfaEnabled');
  ok(res, { ...u.toJSON(), isOwner: Boolean(env.ADMIN_OWNER_EMAIL && u.email.toLowerCase() === env.ADMIN_OWNER_EMAIL) });
});

app.post('/api/auth/change-password', requireAuth, authLimiter, validate(z.object({ currentPassword: z.string().max(128), newPassword: password }).strict()), async (req, res, next) => {
  try {
    const u = await User.findById(req.session.userId).select('+passwordHash');
    if (!(await argon2.verify(u.passwordHash, req.body.currentPassword))) {
      await audit(req, 'auth.password-change', u.id, 'failure');
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }
    u.passwordHash = await argon2.hash(req.body.newPassword, { type: argon2.argon2id });
    u.mustChangePassword = false; u.tokenVersion += 1; await u.save(); // password change revokes every other session
    await audit(req, 'auth.password-change', u.id);
    req.session.regenerate((err) => { // rotate session after privilege/credential change
      if (err) return next(err);
      Object.assign(req.session, {
        userId: u.id,
        role: u.role,
        mustChangePassword: false,
        tv: u.tokenVersion,
        createdAt: Date.now(),
        uaHash: uaFingerprint(req),
      });
      ok(res, null, 'Password updated');
    });
  } catch (e) { next(e); }
});

// ---------- CAMPS ----------
app.get('/api/camps', async (req, res, next) => {
  try {
    const q = { status: { $in: ['upcoming', 'ongoing'] } };
    if (typeof req.query.city === 'string') q.city = req.query.city;
    ok(res, await Camp.find(q).populate('doctors', 'name specialization').sort('startDate').limit(50));
  } catch (e) { next(e); }
});

app.post('/api/admin/camps', requireAuth, requireRole('admin'), validate(z.object({
  title: z.string().trim().min(3).max(150), branch: z.string().trim().min(2).max(100), city: z.string().trim().min(2).max(80),
  startDate: z.coerce.date(), endDate: z.coerce.date(), doctors: z.array(z.string().regex(/^[a-f\d]{24}$/)).max(50).default([]),
}).strict()), async (req, res, next) => {
  try {
    if (req.body.endDate < req.body.startDate) return res.status(400).json({ success: false, message: 'End date must be on or after start date' });
    if (req.body.doctors.length) {
      const validDocs = await User.countDocuments({ _id: { $in: req.body.doctors }, role: 'doctor', isActive: true });
      if (validDocs !== req.body.doctors.length) return res.status(400).json({ success: false, message: 'One or more selected doctors are invalid or inactive' });
    }
    const c = await Camp.create(req.body);
    await audit(req, 'camp.create', c.id);
    ok(res, c, 'Camp created', 201);
  } catch (e) { next(e); }
});

// ---------- APPOINTMENTS (patient) ----------
app.post('/api/appointments', requireAuth, requireRole('patient'), validate(z.object({
  camp: z.string().regex(/^[a-f\d]{24}$/), doctor: z.string().regex(/^[a-f\d]{24}$/),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), slot: z.string().refine((s) => ALLOWED_SLOTS.has(s), 'Invalid clinic slot'),
  reason: z.string().trim().min(3).max(500),
}).strict()), async (req, res, next) => {
  try {
    const camp = await Camp.findOne({ _id: req.body.camp, doctors: req.body.doctor, status: { $in: ['upcoming', 'ongoing'] } });
    if (!camp) return res.status(400).json({ success: false, message: 'Invalid camp or doctor' });
    const today = clinicDate();
    if (req.body.date < today) return res.status(400).json({ success: false, message: 'Cannot book a past date' });
    const day = new Date(req.body.date);
    if (day < new Date(new Date(camp.startDate).toDateString()) || day > camp.endDate) return res.status(400).json({ success: false, message: 'Date outside camp period' });
    const a = await Appointment.create({ ...req.body, patient: req.session.userId }); // patient comes from the SESSION, never the client
    await audit(req, 'appointment.book', a.id);
    notify(req.session.userId, 'Appointment booked', `Your appointment on ${a.date} at ${a.slot} is booked.`);
    ok(res, a, 'Appointment booked', 201);
  } catch (e) { next(e); }
});

app.get('/api/patients/appointments', requireAuth, requireRole('patient'), async (req, res, next) => {
  try { ok(res, await Appointment.find({ patient: req.session.userId }).populate('doctor', 'name specialization').populate('camp', 'title city startDate endDate').sort('-date').limit(100)); } catch (e) { next(e); }
});

app.post('/api/appointments/:id/cancel', requireAuth, requireRole('patient'), async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Not found' });
    const a = await Appointment.findOneAndUpdate({ _id: req.params.id, patient: req.session.userId, status: 'booked' }, { status: 'cancelled' }, { new: true }); // ownership in the query = no IDOR
    if (!a) return res.status(404).json({ success: false, message: 'Not found' });
    await audit(req, 'appointment.cancel', a.id); notify(req.session.userId, 'Appointment cancelled', `Your appointment on ${a.date} at ${a.slot} was cancelled.`); ok(res, a, 'Cancelled');
  } catch (e) { next(e); }
});

// ---------- DOCTOR ----------
app.get('/api/doctor/today', requireAuth, requireRole('doctor'), async (req, res, next) => {
  try {
    const today = clinicDate();
    ok(res, await Appointment.find({ doctor: req.session.userId, date: today, status: 'booked' }).populate('patient', 'name patientId').sort('slot')); // own patients only
  } catch (e) { next(e); }
});
app.get('/api/doctor/upcoming', requireAuth, requireRole('doctor'), async (req, res, next) => {
  try {
    const today = clinicDate();
    ok(res, await Appointment.find({ doctor: req.session.userId, date: { $gte: today }, status: 'booked' }).populate('patient', 'name patientId').populate('camp', 'title city').sort('date slot').limit(100));
  } catch (e) { next(e); }
});

// ---------- ADMIN ----------
app.get('/api/admin/audit-logs', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try { ok(res, await AuditLog.find().sort('-createdAt').limit(200)); } catch (e) { next(e); }
});

const notify = (user, title, body = '') => Notification.create({ user, title, body }).catch(() => {});

// ---------- AVAILABILITY (public, no personal data) ----------
const isId = (s) => /^[a-f\d]{24}$/.test(String(s));
app.get('/api/camps/:id/availability', async (req, res, next) => {
  try {
    const { doctor, date } = req.query;
    if (!isId(req.params.id) || !isId(doctor) || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return res.status(400).json({ success: false, message: 'Invalid query' });
    ok(res, { taken: await Appointment.find({ camp: req.params.id, doctor, date, status: 'booked' }).distinct('slot') });
  } catch (e) { next(e); }
});

// ---------- PATIENT: prescriptions (own only) ----------
app.get('/api/patients/prescriptions', requireAuth, requireRole('patient'), async (req, res, next) => {
  try {
    await audit(req, 'prescription.list');
    ok(res, await Prescription.find({ patient: req.session.userId }).populate('doctor', 'name specialization').populate('appointment', 'date slot').sort('-createdAt').limit(100));
  } catch (e) { next(e); }
});

// ---------- DOCTOR: consult + prescribe, no-show ----------
app.post('/api/doctor/appointments/:id/consult', requireAuth, requireRole('doctor'), validate(z.object({
  diagnosis: z.string().min(2).max(500),
  medicines: z.array(z.object({ name: z.string().min(1).max(100), dosage: z.string().max(50).default(''), frequency: z.string().max(50).default(''), duration: z.string().max(50).default('') }).strict()).max(20),
  advice: z.string().max(1000).default(''),
}).strict()), async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Not found' });
    const a = await Appointment.findOneAndUpdate({ _id: req.params.id, doctor: req.session.userId, status: 'booked' }, { status: 'completed' }); // own appointment only
    if (!a) return res.status(404).json({ success: false, message: 'Not found' });
    let rx;
    try { rx = await Prescription.create({ appointment: a.id, patient: a.patient, doctor: req.session.userId, ...req.body }); }
    catch (e) { await Appointment.updateOne({ _id: a.id }, { status: 'booked' }); throw e; } // never leave a visit completed without a prescription
    await audit(req, 'consultation.finalize', a.id);
    notify(a.patient, 'Prescription ready', 'Your consultation is complete. Your prescription is now available.');
    ok(res, { id: rx.id }, 'Consultation saved', 201);
  } catch (e) { next(e); }
});

app.patch('/api/doctor/appointments/:id/no-show', requireAuth, requireRole('doctor'), async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Not found' });
    const a = await Appointment.findOneAndUpdate({ _id: req.params.id, doctor: req.session.userId, status: 'booked' }, { status: 'no-show' }, { new: true });
    if (!a) return res.status(404).json({ success: false, message: 'Not found' });
    await audit(req, 'appointment.no-show', a.id); ok(res, null, 'Marked no-show');
  } catch (e) { next(e); }
});

// ---------- ADMIN: stats, doctors ----------
app.get('/api/admin/stats', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const today = clinicDate();
    const [patients, doctors, camps, appointmentsToday, booked, completed] = await Promise.all([
      User.countDocuments({ role: 'patient' }), User.countDocuments({ role: 'doctor', isActive: true }),
      Camp.countDocuments({ status: { $in: ['upcoming', 'ongoing'] } }), Appointment.countDocuments({ date: today, status: 'booked' }),
      Appointment.countDocuments({ status: 'booked' }), Appointment.countDocuments({ status: 'completed' })]);
    ok(res, { patients, doctors, camps, appointmentsToday, booked, completed });
  } catch (e) { next(e); }
});
app.get('/api/admin/doctors', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try { ok(res, await User.find({ role: 'doctor' }).select('name email specialization isActive mfaEnabled').sort('name')); } catch (e) { next(e); }
});
app.patch('/api/admin/doctors/:id', requireAuth, requireRole('admin'), validate(z.object({ isActive: z.boolean() }).strict()), async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Not found' });
    const d = await User.findOneAndUpdate({ _id: req.params.id, role: 'doctor' }, { isActive: req.body.isActive }, { new: true }).select('name isActive');
    if (!d) return res.status(404).json({ success: false, message: 'Not found' });
    await audit(req, req.body.isActive ? 'doctor.activate' : 'doctor.deactivate', d.id); ok(res, d);
  } catch (e) { next(e); }
});

// ---------- PATIENT: profile, reschedule, notifications (own data only) ----------
const PROFILE_FIELDS = 'name email phone dob gender address emergencyName emergencyPhone allergies conditions patientId photo.storageKey createdAt';
app.get('/api/patients/profile', requireAuth, requireRole('patient'), async (req, res, next) => {
  try { ok(res, await User.findById(req.session.userId).select(PROFILE_FIELDS)); } catch (e) { next(e); }
});
app.patch('/api/patients/profile', requireAuth, requireRole('patient'), validate(z.object({
  name: z.string().min(2).max(100).optional(), phone: z.string().regex(/^(\+?\d{10,14})?$/).optional(),
  dob: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).optional(), gender: z.enum(['', 'female', 'male', 'other', 'prefer-not-to-say']).optional(),
  address: z.string().max(200).optional(), allergies: z.string().max(300).optional(), conditions: z.string().max(300).optional(), emergencyName: z.string().max(80).optional(), emergencyPhone: z.string().regex(/^(\+?\d{10,14})?$/).optional(),
}).strict()), async (req, res, next) => {
  try {
    if (req.body.dob && new Date(req.body.dob) > new Date()) return res.status(400).json({ success: false, message: 'Date of birth cannot be in the future' });
    const u = await User.findById(req.session.userId).select(PROFILE_FIELDS);
    if (!u?.photo?.storageKey) return res.status(400).json({ success: false, message: 'Please upload a profile photo before saving your profile.' });
    u.set(req.body); await u.save(); // whitelisted fields only; encrypted fields are encrypted by their setters
    await audit(req, 'profile.update', req.session.userId); ok(res, u, 'Profile updated');
  } catch (e) { next(e); }
});

app.post('/api/appointments/:id/reschedule', requireAuth, requireRole('patient'), validate(z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), slot: z.string().refine((s) => ALLOWED_SLOTS.has(s), 'Invalid clinic slot'),
}).strict()), async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Not found' });
    const today = clinicDate();
    if (req.body.date < today) return res.status(400).json({ success: false, message: 'Cannot reschedule to a past date' });
    const a = await Appointment.findOne({ _id: req.params.id, patient: req.session.userId, status: 'booked' });
    if (!a) return res.status(404).json({ success: false, message: 'Not found' });
    const camp = await Camp.findOne({ _id: a.camp, status: { $in: ['upcoming', 'ongoing'] } });
    const day = new Date(req.body.date);
    if (!camp || day < new Date(new Date(camp.startDate).toDateString()) || day > camp.endDate) return res.status(400).json({ success: false, message: 'Date outside camp period' });
    a.date = req.body.date; a.slot = req.body.slot;
    await a.save(); // unique index rejects a taken slot (409)
    await audit(req, 'appointment.reschedule', a.id);
    notify(req.session.userId, 'Appointment rescheduled', `Your appointment is now on ${a.date} at ${a.slot}.`);
    ok(res, a, 'Rescheduled');
  } catch (e) { next(e); }
});

app.get('/api/notifications', requireAuth, async (req, res, next) => {
  try { ok(res, await Notification.find({ user: req.session.userId }).sort('-createdAt').limit(50)); } catch (e) { next(e); }
});
app.post('/api/notifications/read-all', requireAuth, async (req, res, next) => {
  try { await Notification.updateMany({ user: req.session.userId, read: false }, { read: true }); ok(res, null, 'Done'); } catch (e) { next(e); }
});

mount(app, { ok, authLimiter });
mountDoctorApps(app, { ok });
mountCampsGeo(app, { ok });
mountPatientPhoto(app, { ok });

// Serve built React frontend in production (single-origin deployment)
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../../client/dist');
const frontendDir = env.ADMIN_ONLY_MODE ? path.resolve(__dirname, '../../client/dist-admin') : distDir;
if (isProd && fs.existsSync(frontendDir)) {
  app.use(express.static(frontendDir, { maxAge: '1d', index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(frontendDir, env.ADMIN_ONLY_MODE ? 'admin.html' : 'index.html'));
  });
}

app.use((_req, res) => res.status(404).json({ success: false, message: 'Not found' }));
app.use(errorHandler);
