import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import argon2 from 'argon2';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from './config.js';
import { COUNTRIES, COUNTRY_CODES, getCountry } from './countries.js';
import { encBuffer, decBuffer, sha256, hmacSha256 } from './crypto.js';
import { DoctorApplication, User } from './models.js';
import { requireAuth, requireRole, validate, audit } from './middleware.js';
import { sendDoctorApplicationApprovalEmail, sendDoctorApplicationRejectionEmail } from './services/emailService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DOCS_DIR = path.resolve(env.DOCS_STORAGE_DIR || path.join(__dirname, '../../private_docs'));
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const CHECKLIST_KEYS = [
  'licenceVerifiedWithCouncil',
  'identityConfirmed',
  'degreeVerified',
  'noDisciplinaryRecord',
  'referencesChecked',
];
const isId = (v) => mongoose.Types.ObjectId.isValid(v);

// Verify real file type from magic bytes (never trust extension or Content-Type header alone)
export function detectFileType(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 8) return null;
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') return { mime: 'application/pdf', ext: '.pdf' };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: '.jpg' };
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) {
    return { mime: 'image/png', ext: '.png' };
  }
  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 2 },
}).fields([
  { name: 'degreeDocument', maxCount: 1 },
  { name: 'licenceDocument', maxCount: 1 },
]);

const passwordRule = z.string().min(12).max(128)
  .regex(/[a-z]/, 'Password needs a lowercase letter')
  .regex(/[A-Z]/, 'Password needs an uppercase letter')
  .regex(/\d/, 'Password needs a number')
  .regex(/[^A-Za-z0-9]/, 'Password needs a symbol');

const applySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().min(7).max(20),
  country: z.string().trim().toUpperCase().refine((c) => COUNTRY_CODES.includes(c), 'Invalid country'),
  city: z.string().trim().min(2).max(100),
  specialty: z.string().trim().min(2).max(100),
  registrationNumber: z.string().trim().toUpperCase().min(2).max(80),
  registeringCouncil: z.string().trim().min(2).max(150),
  yearsExperience: z.coerce.number().int().min(0).max(80),
  clinicName: z.string().trim().min(2).max(160),
  consentGiven: z.preprocess((v) => v === true || v === 'true' || v === 'on', z.literal(true)),
}).strict();

async function storeEncryptedDoc(file) {
  const detected = detectFileType(file.buffer);
  if (!detected || !ALLOWED_MIMES.has(detected.mime)) {
    const err = new Error('Invalid file type. Only genuine PDF, JPG, and PNG files are accepted.');
    err.status = 400;
    throw err;
  }
  if (file.size > MAX_FILE_BYTES) {
    const err = new Error('File exceeds the 5 MB limit.');
    err.status = 400;
    throw err;
  }
  await fs.mkdir(DOCS_DIR, { recursive: true });
  const storageKey = `${crypto.randomUUID()}.enc`;
  const target = path.join(DOCS_DIR, storageKey);
  await fs.writeFile(target, encBuffer(file.buffer), { mode: 0o600 });
  return {
    storageKey,
    originalName: path.basename(file.originalname || `document${detected.ext}`).slice(0, 180),
    mimeType: detected.mime,
    size: file.size,
    sha256: sha256(file.buffer),
    uploadedAt: new Date(),
  };
}

function makeDocToken(appId, kind, adminId, ttlSec = 300) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${appId}:${kind}:${adminId}:${exp}`;
  const sig = hmacSha256(payload);
  return Buffer.from(`${payload}:${sig}`).toString('base64url');
}

function verifyDocToken(token, appId, kind) {
  try {
    const decoded = Buffer.from(String(token || ''), 'base64url').toString('utf8');
    const parts = decoded.split(':');
    if (parts.length !== 5) return null;
    const [tAppId, tKind, adminId, expStr, sig] = parts;
    if (tAppId !== appId || tKind !== kind) return null;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return null;
    const expected = hmacSha256(`${tAppId}:${tKind}:${adminId}:${expStr}`);
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    return { adminId };
  } catch {
    return null;
  }
}

export async function purgeExpiredRejectedDocuments(days = 90) {
  const cutoff = new Date(Date.now() - days * 864e5);
  const apps = await DoctorApplication.find({
    status: 'rejected',
    reviewedAt: { $lt: cutoff },
    documentsPurgedAt: { $exists: false },
  });
  let purgedCount = 0;
  for (const appDoc of apps) {
    for (const field of ['degreeDocument', 'licenceDocument']) {
      const key = appDoc[field]?.storageKey;
      if (key) {
        const safeKey = path.basename(key);
        await fs.unlink(path.join(DOCS_DIR, safeKey)).catch(() => {});
      }
      appDoc[field] = undefined;
    }
    appDoc.documentsPurgedAt = new Date();
    await appDoc.save();
    purgedCount += 1;
  }
  return purgedCount;
}

export function mountDoctorApps(app, { ok }) {
  const applyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many applications from this address. Please try again later.' },
  });

  // Public countries config for international phone/licence/timezone handling
  app.get('/api/countries', (_req, res) => {
    ok(res, COUNTRIES);
  });

  // Public doctor self-registration with encrypted document uploads
  app.post('/api/doctor/apply', applyLimiter, (req, res, next) => {
    upload(req, res, (err) => {
      if (err) {
        const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Each uploaded file must be 5 MB or smaller.' : 'Invalid file upload.';
        return res.status(400).json({ success: false, message: msg });
      }
      next();
    });
  }, async (req, res, next) => {
    try {
      const parsed = applySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, message: 'Validation failed', errors: parsed.error.flatten().fieldErrors });
      }
      const data = parsed.data;
      const countryCfg = getCountry(data.country);
      if (countryCfg?.phonePattern && !new RegExp(countryCfg.phonePattern).test(data.phone)) {
        return res.status(400).json({ success: false, message: `Invalid phone format for ${countryCfg.name}. Expected: ${countryCfg.phoneHint}` });
      }

      const degreeFile = req.files?.degreeDocument?.[0];
      const licenceFile = req.files?.licenceDocument?.[0];
      if (!degreeFile || !licenceFile) {
        return res.status(400).json({ success: false, message: 'Both degree certificate and licence copy are required.' });
      }

      // Block duplicate applications for the same registration number + country
      const dup = await DoctorApplication.exists({ registrationNumber: data.registrationNumber, country: data.country });
      if (dup) {
        return res.status(409).json({ success: false, message: 'An application with this registration number and country already exists.' });
      }

      const [degreeDocument, licenceDocument] = await Promise.all([
        storeEncryptedDoc(degreeFile),
        storeEncryptedDoc(licenceFile),
      ]);

      const created = await DoctorApplication.create({
        ...data,
        degreeDocument,
        licenceDocument,
        consentGiven: true,
        consentAt: new Date(),
        status: 'pending',
      });
      await audit(req, 'doctor_app.submitted', created.id);
      ok(res, { id: created.id, status: created.status }, 'Application submitted for administrator review.', 201);
    } catch (e) {
      if (e.status === 400) return res.status(400).json({ success: false, message: e.message });
      next(e);
    }
  });

  // Applicant data export / deletion request
  app.post('/api/doctor/applications/data-request', applyLimiter, validate(z.object({
    email: z.string().trim().toLowerCase().email().max(254),
    registrationNumber: z.string().trim().toUpperCase().min(2).max(80),
    country: z.string().trim().toUpperCase().refine((c) => COUNTRY_CODES.includes(c)),
    type: z.enum(['export', 'deletion']),
  }).strict()), async (req, res, next) => {
    try {
      const appDoc = await DoctorApplication.findOne({
        email: req.body.email,
        registrationNumber: req.body.registrationNumber,
        country: req.body.country,
      });
      if (appDoc) {
        if (req.body.type === 'export') appDoc.dataExportRequestedAt = new Date();
        else appDoc.deletionRequestedAt = new Date();
        await appDoc.save();
        await audit(req, `doctor_app.data_${req.body.type}_requested`, appDoc.id);
      }
      // Same response either way to prevent account/application enumeration
      ok(res, null, `If a matching application exists, your ${req.body.type} request has been recorded.`);
    } catch (e) { next(e); }
  });

  // Single-use expiring setup link completion (creates password for approved doctor)
  app.post('/api/doctor/setup', applyLimiter, validate(z.object({
    token: z.string().min(20).max(200),
    password: passwordRule,
  }).strict()), async (req, res, next) => {
    try {
      const tokenHash = sha256(req.body.token);
      const user = await User.findOne({
        role: 'doctor',
        setupTokenHash: tokenHash,
      }).select('+setupTokenHash +setupTokenExpiresAt +setupTokenUsedAt');
      if (!user || user.setupTokenUsedAt || !user.setupTokenExpiresAt || user.setupTokenExpiresAt < new Date()) {
        await audit(req, 'doctor_app.setup_failed', user?.id || 'invalid-token', 'failure');
        return res.status(400).json({ success: false, message: 'Setup link is invalid or has expired.' });
      }
      user.passwordHash = await argon2.hash(req.body.password, { type: argon2.argon2id });
      user.mustChangePassword = false;
      user.setupTokenUsedAt = new Date();
      user.setupTokenHash = undefined;
      user.tokenVersion += 1;
      await user.save();
      await audit(req, 'doctor_app.setup_completed', user.id);
      ok(res, { email: user.email }, 'Password set. You can now sign in and complete authenticator setup.');
    } catch (e) { next(e); }
  });

  // ---------- ADMIN REVIEW ROUTES ----------
  const admin = [requireAuth, requireRole('admin')];

  app.get('/api/admin/doctor-applications', ...admin, async (req, res, next) => {
    try {
      const filter = {};
      if (['pending', 'approved', 'rejected'].includes(req.query.status)) filter.status = req.query.status;
      const list = await DoctorApplication.find(filter)
        .select('-degreeDocument.storageKey -licenceDocument.storageKey')
        .sort({ createdAt: -1 })
        .limit(200);
      ok(res, list);
    } catch (e) { next(e); }
  });

  app.get('/api/admin/doctor-applications/:id', ...admin, async (req, res, next) => {
    try {
      if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Not found' });
      const doc = await DoctorApplication.findById(req.params.id).select('-degreeDocument.storageKey -licenceDocument.storageKey');
      if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
      ok(res, doc);
    } catch (e) { next(e); }
  });

  app.get('/api/admin/doctor-applications/:id/documents/:kind/token', ...admin, async (req, res, next) => {
    try {
      if (!isId(req.params.id) || !['degree', 'licence'].includes(req.params.kind)) {
        return res.status(404).json({ success: false, message: 'Not found' });
      }
      const doc = await DoctorApplication.findById(req.params.id);
      const field = req.params.kind === 'degree' ? 'degreeDocument' : 'licenceDocument';
      if (!doc || !doc[field]?.storageKey) {
        return res.status(404).json({ success: false, message: 'Document not available (may have been purged).' });
      }
      const token = makeDocToken(doc.id, req.params.kind, req.session.userId, 300);
      await audit(req, 'doctor_app.document_token_issued', `${doc.id}:${req.params.kind}`);
      ok(res, {
        token,
        expiresInSeconds: 300,
        downloadUrl: `/api/admin/doctor-applications/${doc.id}/documents/${req.params.kind}/download?token=${encodeURIComponent(token)}`,
      });
    } catch (e) { next(e); }
  });

  app.get('/api/admin/doctor-applications/:id/documents/:kind/download', async (req, res, next) => {
    try {
      if (!isId(req.params.id) || !['degree', 'licence'].includes(req.params.kind)) {
        return res.status(404).json({ success: false, message: 'Not found' });
      }
      const verified = verifyDocToken(req.query.token, req.params.id, req.params.kind);
      if (!verified) {
        return res.status(403).json({ success: false, message: 'Download link is invalid or expired.' });
      }
      const doc = await DoctorApplication.findById(req.params.id);
      const field = req.params.kind === 'degree' ? 'degreeDocument' : 'licenceDocument';
      const meta = doc?.[field];
      if (!doc || !meta?.storageKey) {
        return res.status(404).json({ success: false, message: 'Document not found.' });
      }
      const encData = await fs.readFile(path.join(DOCS_DIR, path.basename(meta.storageKey)));
      const plainData = decBuffer(encData);
      await audit(req, 'doctor_app.document_viewed', `${doc.id}:${req.params.kind}`);
      res.set({
        'Content-Type': meta.mimeType,
        'Content-Disposition': `attachment; filename="${meta.originalName.replace(/"/g, '')}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      }).send(plainData);
    } catch (e) { next(e); }
  });

  app.patch('/api/admin/doctor-applications/:id/checklist', ...admin, validate(z.object({
    checklist: z.object({
      licenceVerifiedWithCouncil: z.boolean().optional(),
      identityConfirmed: z.boolean().optional(),
      degreeVerified: z.boolean().optional(),
      noDisciplinaryRecord: z.boolean().optional(),
      referencesChecked: z.boolean().optional(),
    }).strict().optional(),
    notes: z.string().max(2000).optional(),
  }).strict()), async (req, res, next) => {
    try {
      if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Not found' });
      const doc = await DoctorApplication.findById(req.params.id);
      if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
      if (req.body.checklist) {
        for (const k of CHECKLIST_KEYS) {
          if (typeof req.body.checklist[k] === 'boolean') doc.checklist[k] = req.body.checklist[k];
        }
      }
      if (typeof req.body.notes === 'string') doc.notes = req.body.notes;
      await doc.save();
      await audit(req, 'doctor_app.checklist_changed', doc.id);
      ok(res, doc, 'Checklist updated');
    } catch (e) { next(e); }
  });

  app.post('/api/admin/doctor-applications/:id/approve', ...admin, async (req, res, next) => {
    try {
      if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Not found' });
      const doc = await DoctorApplication.findById(req.params.id);
      if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
      if (doc.status !== 'pending') return res.status(400).json({ success: false, message: `Application is already ${doc.status}.` });

      const allChecked = CHECKLIST_KEYS.every((k) => Boolean(doc.checklist?.[k]));
      if (!allChecked) {
        return res.status(400).json({ success: false, message: 'Every checklist item must be ticked before approving.' });
      }
      if (await User.exists({ email: doc.email })) {
        return res.status(409).json({ success: false, message: 'A user with this email already exists.' });
      }

      const rawToken = crypto.randomBytes(32).toString('base64url');
      const tokenHash = sha256(rawToken);
      const expiresAt = new Date(Date.now() + env.SETUP_TOKEN_TTL_HOURS * 3600 * 1000);

      const user = await User.create({
        name: doc.fullName,
        email: doc.email,
        phone: doc.phone,
        country: doc.country,
        specialization: doc.specialty,
        role: 'doctor',
        isActive: true,
        mustChangePassword: false,
        mfaEnabled: false,
        setupTokenHash: tokenHash,
        setupTokenExpiresAt: expiresAt,
      });

      doc.status = 'approved';
      doc.reviewedBy = req.session.userId;
      doc.reviewedAt = new Date();
      doc.createdUserId = user.id;
      await doc.save();

      const setupUrl = `${env.CLIENT_ORIGIN.replace(/\/+$/, '')}/doctor/setup?token=${encodeURIComponent(rawToken)}`;
      const emailSent = await sendDoctorApplicationApprovalEmail({
        name: doc.fullName,
        email: doc.email,
        setupUrl,
        expiresHours: env.SETUP_TOKEN_TTL_HOURS,
      });

      await audit(req, 'doctor_app.approved', doc.id);
      ok(res, { id: doc.id, userId: user.id, status: doc.status, emailSent }, 'Doctor application approved and setup link sent.');
    } catch (e) { next(e); }
  });

  app.post('/api/admin/doctor-applications/:id/reject', ...admin, validate(z.object({
    reason: z.string().trim().min(5).max(500),
  }).strict()), async (req, res, next) => {
    try {
      if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Not found' });
      const doc = await DoctorApplication.findById(req.params.id);
      if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
      if (doc.status !== 'pending') return res.status(400).json({ success: false, message: `Application is already ${doc.status}.` });

      doc.status = 'rejected';
      doc.reviewedBy = req.session.userId;
      doc.reviewedAt = new Date();
      doc.rejectionReason = req.body.reason;
      await doc.save();

      const emailSent = await sendDoctorApplicationRejectionEmail({
        name: doc.fullName,
        email: doc.email,
        reason: req.body.reason,
      });

      await audit(req, 'doctor_app.rejected', doc.id);
      ok(res, { id: doc.id, status: doc.status, emailSent }, 'Application rejected and applicant notified.');
    } catch (e) { next(e); }
  });

  app.post('/api/admin/doctor-applications/purge-rejected', ...admin, async (req, res, next) => {
    try {
      const purged = await purgeExpiredRejectedDocuments(90);
      await audit(req, 'doctor_app.documents_purged', String(purged));
      ok(res, { purged }, `Purged documents for ${purged} rejected application(s) older than 90 days.`);
    } catch (e) { next(e); }
  });
}
