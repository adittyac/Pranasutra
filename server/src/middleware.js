import { ZodError } from 'zod';
import { AdminInvite, AuditLog, User } from './models.js';
import { sha256, hmacSha256 } from './crypto.js';
import { env } from './config.js';

export const SESSION_COOKIE = env.ADMIN_ONLY_MODE ? 'cc.admin.sid' : 'cc.sid';
export const clinicDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()); // YYYY-MM-DD in IST
const SESSION_MAX_ABSOLUTE_MS = 1000 * 60 * 60 * 8; // 8 hours hard cap even with activity

export const uaFingerprint = (req) => hmacSha256(String(req.get('user-agent') || 'unknown')).slice(0, 24);

// Tamper-evident audit: each entry stores the hash of the previous one. Never put PHI, passwords or tokens here.
let chain = Promise.resolve();
// Keyed (HMAC) chain: someone who can write to the database but lacks the server key cannot forge a valid chain
export const entryHash = (prev, e) => hmacSha256([prev, e.actor, e.action, e.target, e.outcome, e.ip, e.ts].join('|'));
export const audit = (req, action, target, outcome = 'success') => {
  chain = chain.then(async () => {
    const last = await AuditLog.findOne().sort({ _id: -1 }).select('hash');
    const prevHash = last?.hash || 'GENESIS';
    const e = {
      actor: String(req.session?.userId || ''),
      action,
      target: String(target || ''),
      outcome,
      ip: hmacSha256(String(req.ip)).slice(0, 16),
      ts: Date.now(),
    };
    await AuditLog.create({ ...e, prevHash, hash: entryHash(prevHash, e) });
  }).catch((err) => { console.error('[AUDIT WRITE FAILED]', err.message); });
  return chain;
};

// Authenticated; account status, tokenVersion, absolute session age, and UA fingerprint checked on EVERY request
export const requireAuth = async (req, res, next) => {
  if (!req.session?.userId) return res.status(401).json({ success: false, message: 'Not authenticated' });
  if (req.session.createdAt && Date.now() - req.session.createdAt > SESSION_MAX_ABSOLUTE_MS) {
    await audit(req, 'auth.session-expired', req.session.userId);
    return req.session.destroy(() => {
      res.clearCookie(SESSION_COOKIE);
      res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
    });
  }
  if (req.session.uaHash && req.session.uaHash !== uaFingerprint(req)) {
    await audit(req, 'auth.session-anomaly', req.session.userId, 'failure');
    return req.session.destroy(() => {
      res.clearCookie(SESSION_COOKIE);
      res.status(401).json({ success: false, message: 'Not authenticated' });
    });
  }

  let mfaNeeded = false;
  try {
    const u = await User.findById(req.session.userId).select('isActive role mustChangePassword mfaEnabled tokenVersion');
    if (!u || !u.isActive || u.tokenVersion !== req.session.tv) {
      return req.session.destroy(() => {
        res.clearCookie(SESSION_COOKIE);
        res.status(401).json({ success: false, message: 'Not authenticated' });
      });
    }
    req.session.role = u.role;
    req.session.mustChangePassword = u.mustChangePassword;
    mfaNeeded = ['doctor', 'admin'].includes(u.role) && !u.mfaEnabled; // staff must enrol an authenticator app
  } catch (e) {
    return next(e);
  }
  const allowed = ['/api/auth/change-password', '/api/auth/logout', '/api/auth/me', '/api/auth/mfa/setup', '/api/auth/mfa/enable'];
  if ((req.session.mustChangePassword || mfaNeeded) && !allowed.includes(req.originalUrl.split('?')[0])) {
    return res.status(403).json({ success: false, message: 'Account setup required', code: 'SETUP_REQUIRED' });
  }
  next();
};

export const requireRole = (...roles) => async (req, res, next) => {
  if (!roles.includes(req.session.role)) {
    audit(req, 'authz.denied', req.originalUrl, 'failure');
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  if (roles.includes('admin') && env.ADMIN_OWNER_EMAIL) {
    try {
      if (env.ADMIN_GOOGLE_CALLBACK_URL && !env.ADMIN_ONLY_MODE) {
        audit(req, 'authz.admin-isolated', req.originalUrl, 'failure');
        return res.status(403).json({ success: false, message: 'Administrator access is available only through the dedicated admin portal' });
      }
      const user = await User.findById(req.session.userId).select('email');
      const email = user?.email?.toLowerCase();
      const allowed = email === env.ADMIN_OWNER_EMAIL || await AdminInvite.exists({ email, isActive: true });
      if (!allowed) {
        audit(req, 'authz.denied', req.originalUrl, 'failure');
        return res.status(403).json({ success: false, message: 'Forbidden' });
      }
    } catch (e) {
      return next(e);
    }
  }
  next();
};

export const requireAdminOwner = async (req, res, next) => {
  if (!env.ADMIN_OWNER_EMAIL || (env.ADMIN_GOOGLE_CALLBACK_URL && !env.ADMIN_ONLY_MODE)) {
    return res.status(403).json({ success: false, message: 'Owner access is not configured' });
  }
  try {
    const user = await User.findById(req.session.userId).select('email');
    if (user?.email?.toLowerCase() !== env.ADMIN_OWNER_EMAIL) {
      audit(req, 'authz.owner-denied', req.originalUrl, 'failure');
      return res.status(403).json({ success: false, message: 'Owner access required' });
    }
    next();
  } catch (e) {
    next(e);
  }
};

// CSRF defence: SameSite=Lax cookie + Origin/Referer check on state-changing requests
export const originCheck = (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (origin !== env.CLIENT_ORIGIN) {
    audit(req, 'security.csrf-blocked', req.originalUrl, 'failure');
    return res.status(403).json({ success: false, message: 'Forbidden origin' });
  }
  next();
};

// Strict validation: unknown fields rejected (prevents mass assignment)
export const validate = (schema) => (req, res, next) => {
  const r = schema.safeParse(req.body);
  if (!r.success) return res.status(400).json({ success: false, message: 'Validation failed', errors: r.error.flatten().fieldErrors });
  req.body = r.data;
  next();
};

export const errorHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) return res.status(400).json({ success: false, message: 'Validation failed' });
  if (err.name === 'CastError') return res.status(404).json({ success: false, message: 'Not found' });
  if (err.code === 11000) return res.status(409).json({ success: false, message: 'Already exists or slot taken' });
  console.error(err.message); // never leak stack traces or bodies to clients
  res.status(500).json({ success: false, message: 'Internal server error' });
};

// Blocks NoSQL operator injection ($, .) AND prototype pollution (__proto__, constructor, prototype) + HPP array query params
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
export const sanitize = (req, _res, next) => {
  const clean = (o) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) {
      o.forEach(clean);
      return;
    }
    for (const k of Object.keys(o)) {
      if (BAD_KEYS.has(k) || k.startsWith('$') || k.includes('.')) {
        delete o[k];
      } else {
        clean(o[k]);
      }
    }
  };
  clean(req.body);
  clean(req.query);
  clean(req.params);
  // HTTP Parameter Pollution defense: collapse repeated scalar query params to first string
  if (req.query && typeof req.query === 'object') {
    for (const k of Object.keys(req.query)) {
      if (Array.isArray(req.query[k])) req.query[k] = String(req.query[k][0] ?? '');
    }
  }
  next();
};
