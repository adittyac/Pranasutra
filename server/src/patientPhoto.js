import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import { encBuffer, decBuffer, sha256 } from './crypto.js';
import { DOCS_DIR, detectFileType } from './doctorApps.js';
import { User } from './models.js';
import { requireAuth, requireRole, audit } from './middleware.js';

const PHOTO_DIR = path.join(DOCS_DIR, 'patient-photos');
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_PHOTO_MIMES = new Set(['image/jpeg', 'image/png']);

const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1 },
}).single('photo');

export function mountPatientPhoto(app, { ok }) {
  // Upload / replace patient's own encrypted profile & health card photo
  app.post('/api/patients/photo', requireAuth, requireRole('patient'), (req, res, next) => {
    uploadPhoto(req, res, (err) => {
      if (err) {
        const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Photo must be 2 MB or smaller.' : 'Invalid photo upload.';
        return res.status(400).json({ success: false, message: msg });
      }
      next();
    });
  }, async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ success: false, message: 'Please select a JPG or PNG photo.' });
      const detected = detectFileType(req.file.buffer);
      if (!detected || !ALLOWED_PHOTO_MIMES.has(detected.mime)) {
        return res.status(400).json({ success: false, message: 'Invalid image type. Only genuine JPG and PNG photos are allowed.' });
      }
      const user = await User.findById(req.session.userId).select('+photo.storageKey');
      if (!user) return res.status(404).json({ success: false, message: 'Not found' });

      await fs.mkdir(PHOTO_DIR, { recursive: true });
      const oldKey = user.photo?.storageKey;
      const storageKey = `${crypto.randomUUID()}.enc`;
      await fs.writeFile(path.join(PHOTO_DIR, storageKey), encBuffer(req.file.buffer), { mode: 0o600 });

      user.photo = {
        storageKey,
        mimeType: detected.mime,
        size: req.file.size,
        sha256: sha256(req.file.buffer),
        uploadedAt: new Date(),
      };
      await user.save();

      if (oldKey) {
        await fs.unlink(path.join(PHOTO_DIR, path.basename(oldKey))).catch(() => {});
      }
      await audit(req, 'patient.photo_upload', user.id);
      ok(res, { hasPhoto: true }, 'Photo uploaded securely.');
    } catch (e) { next(e); }
  });

  // Strictly owner-only protected photo download (never served via a public URL)
  app.get('/api/patients/photo', requireAuth, requireRole('patient'), async (req, res, next) => {
    try {
      const user = await User.findById(req.session.userId).select('+photo.storageKey photo.mimeType');
      if (!user?.photo?.storageKey) return res.status(404).json({ success: false, message: 'No photo uploaded' });
      const encData = await fs.readFile(path.join(PHOTO_DIR, path.basename(user.photo.storageKey)));
      const plain = decBuffer(encData);
      res.set({
        'Content-Type': user.photo.mimeType || 'image/jpeg',
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
        'Cross-Origin-Resource-Policy': 'same-origin',
      }).send(plain);
    } catch (e) { next(e); }
  });
}
