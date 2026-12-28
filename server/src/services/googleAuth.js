import crypto from 'crypto';
import { z } from 'zod';
import { env } from '../config.js';
import { AdminInvite, User } from '../models.js';
import { audit, uaFingerprint, validate } from '../middleware.js';
import { sendPatientWelcomeEmail } from './emailService.js';

export const googleConfigured = () => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const callbackUrl = (mode = 'login') => mode === 'admin'
  ? env.ADMIN_GOOGLE_CALLBACK_URL
  : env.GOOGLE_CALLBACK_URL || `${env.CLIENT_ORIGIN}/api/auth/google/callback`;

async function finishGoogleLogin(req, profile, mode) {
  const email = String(profile.email || '').trim().toLowerCase();
  const sub = String(profile.sub || '').trim();
  if (!email || !sub || !profile.email_verified) {
    throw Object.assign(new Error('Google account email must be verified'), { status: 400 });
  }

  if (mode === 'admin') {
    if (!env.ADMIN_ONLY_MODE || !env.ADMIN_OWNER_EMAIL) {
      throw Object.assign(new Error('Admin Google sign-in is unavailable'), { status: 403 });
    }
    const allowed = email === env.ADMIN_OWNER_EMAIL || await AdminInvite.exists({ email, isActive: true });
    if (!allowed) throw Object.assign(new Error('This Google account is not authorized for the admin portal'), { status: 403 });

    const bySub = await User.findOne({ googleSub: sub });
    if (bySub && bySub.email !== email) throw Object.assign(new Error('Google account mismatch'), { status: 403 });
    let user = await User.findOne({ email });
    if (user && user.role !== 'admin') {
      throw Object.assign(new Error('This email is already used by a non-admin account'), { status: 403 });
    }
    if (!user) {
      user = await User.create({
        name: String(profile.name || email.split('@')[0]).slice(0, 100),
        email,
        authProvider: 'google',
        googleSub: sub,
        role: 'admin',
      });
      await audit(req, 'auth.admin-google-register', user.id);
    } else {
      if (!user.isActive || (user.googleSub && user.googleSub !== sub)) {
        throw Object.assign(new Error('Account disabled or Google account mismatch'), { status: 403 });
      }
      if (!user.googleSub) {
        user.googleSub = sub;
        await user.save();
      }
      await audit(req, 'auth.admin-google-login', user.id);
    }
    return user;
  }

  let user = await User.findOne({ $or: [{ googleSub: sub }, { email }] });
  if (!user) {
    if (env.ADMIN_ONLY_MODE) throw Object.assign(new Error('Admin portal requires an authorized account'), { status: 403 });
    // Public Google signup always creates a patient account only
    user = await User.create({
      name: String(profile.name || email.split('@')[0]).slice(0, 100),
      email,
      authProvider: 'google',
      googleSub: sub,
      role: 'patient',
    });
    await audit(req, 'auth.google-register', user.id);
  } else {
    if (!user.isActive) throw Object.assign(new Error('Account disabled'), { status: 403 });
    if (env.ADMIN_OWNER_EMAIL && user.role === 'admin') {
      throw Object.assign(new Error('Administrator sign-in is available only through the dedicated admin portal'), { status: 403 });
    }
    if (!user.googleSub) {
      user.googleSub = sub;
      await user.save();
    }
    await audit(req, 'auth.google-login', user.id);
  }
  if (user.role === 'patient' && !user.welcomeEmailSent) {
    sendPatientWelcomeEmail({ name: user.name, email: user.email, patientId: user.patientId })
      .then((sent) => sent && User.updateOne({ _id: user._id }, { $set: { welcomeEmailSent: true } }))
      .catch(() => {});
  }
  return user;
}

function establishSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      Object.assign(req.session, {
        userId: user.id,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        tv: user.tokenVersion,
        createdAt: Date.now(),
        uaHash: uaFingerprint(req),
      });
      resolve();
    });
  });
}

export function mountGoogleAuth(app, { ok, authLimiter }) {
  app.get('/api/auth/google/config', (_req, res) => {
    ok(res, {
      enabled: googleConfigured(),
      clientId: env.GOOGLE_CLIENT_ID || null,
    });
  });

  // OAuth 2.0 Authorization Code flow redirect
  app.get('/api/auth/google/start', authLimiter, (req, res) => {
    const mode = req.query.mode === 'admin' ? 'admin' : req.query.mode === 'register' ? 'register' : 'login';
    if (env.ADMIN_ONLY_MODE && mode !== 'admin') return res.redirect(`${env.CLIENT_ORIGIN}/?googleError=access_denied`);
    if (!env.ADMIN_ONLY_MODE && mode === 'admin') return res.redirect(`${env.CLIENT_ORIGIN}/login/admin?googleError=not_configured`);
    if (!googleConfigured()) {
      return res.redirect(`${env.CLIENT_ORIGIN}${mode === 'admin' ? '/?googleError=not_configured' : '/login/patient?googleError=not_configured'}`);
    }
    const state = crypto.randomBytes(24).toString('hex');
    req.session.oauthState = state;
    req.session.oauthMode = mode;

    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: callbackUrl(mode),
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  });

  app.get('/api/auth/google/callback', authLimiter, async (req, res) => {
    const adminMode = req.session?.oauthMode === 'admin';
    const fail = (reason) => res.redirect(`${env.CLIENT_ORIGIN}${adminMode ? '/?googleError=' : '/login/patient?googleError='}${encodeURIComponent(reason)}`);
    if (!googleConfigured()) return fail('not_configured');
    const mode = req.session?.oauthMode || 'login';

    const { code, state, error } = req.query;
    if (error) return fail('access_denied');
    const saved = String(req.session?.oauthState || '');
    delete req.session.oauthState;
    const got = String(state || '');

    if (!saved || saved.length !== got.length || !crypto.timingSafeEqual(Buffer.from(saved), Buffer.from(got))) {
      return fail('invalid_state');
    }
    if (!code) return fail('missing_code');

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: String(code),
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: callbackUrl(mode),
          grant_type: 'authorization_code',
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!tokenRes.ok) return fail('token_exchange_failed');
      const tokens = await tokenRes.json();

      const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { authorization: `Bearer ${tokens.access_token}` },
        signal: AbortSignal.timeout(15000),
      });
      if (!infoRes.ok) return fail('userinfo_failed');
      const profile = await infoRes.json();

      const user = await finishGoogleLogin(req, profile, mode);
      await establishSession(req, user);

      if (mode === 'admin') {
        return res.redirect(`${env.CLIENT_ORIGIN}${user.mfaEnabled ? '/' : '/mfa-setup'}`);
      }
      if (user.role !== 'patient' && !user.mfaEnabled) {
        return res.redirect(`${env.CLIENT_ORIGIN}/mfa-setup`);
      }
      res.redirect(`${env.CLIENT_ORIGIN}/${user.role}`);
    } catch (e) {
      console.error('Google OAuth failed:', e.message);
      return fail(e.status === 403 ? 'access_denied' : 'oauth_error');
    }
  });

  // Google Identity Services ID-Token verification endpoint
  app.post(
    '/api/auth/google/token',
    authLimiter,
    validate(z.object({ idToken: z.string().min(20).max(4096) }).strict()),
    async (req, res, next) => {
      try {
        if (env.ADMIN_ONLY_MODE) return res.status(403).json({ success: false, message: 'Use Google OAuth to sign in to the admin portal' });
        if (!env.GOOGLE_CLIENT_ID) {
          return res.status(503).json({ success: false, message: 'Google Sign-In is not configured on this server.' });
        }
        const verifyRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(req.body.idToken)}`,
          { signal: AbortSignal.timeout(15000) }
        );
        if (!verifyRes.ok) return res.status(401).json({ success: false, message: 'Invalid Google credential' });
        const payload = await verifyRes.json();
        if (payload.aud !== env.GOOGLE_CLIENT_ID) {
          return res.status(401).json({ success: false, message: 'Google client mismatch' });
        }
        const user = await finishGoogleLogin(req, {
          sub: payload.sub,
          email: payload.email,
          email_verified: payload.email_verified === 'true' || payload.email_verified === true,
          name: payload.name,
        }, 'login');
        await establishSession(req, user);
        ok(res, { name: user.name, role: user.role, mustChangePassword: user.mustChangePassword }, 'Signed in with Google');
      } catch (e) {
        if (e.status) return res.status(e.status).json({ success: false, message: e.message });
        next(e);
      }
    }
  );
}
