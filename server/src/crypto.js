import crypto from 'crypto';
import { env } from './config.js';

const masterKey = Buffer.from(env.FIELD_ENC_KEY, 'base64'); // 32 bytes, validated at startup

// Domain-separated subkeys via HKDF-SHA256 (never reuse a single raw key across purposes)
const fieldEncKey = Buffer.from(
  crypto.hkdfSync('sha256', masterKey, Buffer.from('pranasutra-salt-v2'), Buffer.from('field-aes-256-gcm'), 32)
);
const hmacKey = Buffer.from(
  crypto.hkdfSync('sha256', masterKey, Buffer.from('pranasutra-salt-v2'), Buffer.from('audit-and-session-hmac'), 32)
);

// AES-256-GCM field encryption: fresh 96-bit random IV per value, authenticated (tampering fails closed)
export const enc = (plain) => {
  if (plain === undefined || plain === null || plain === '') return plain;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', fieldEncKey, iv);
  const ct = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return 'v2:' + Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
};

export const dec = (v) => {
  if (typeof v !== 'string') return v;
  const ver = v.startsWith('v2:') ? 2 : v.startsWith('v1:') ? 1 : 0;
  if (!ver) return v;
  try {
    const b = Buffer.from(v.slice(3), 'base64');
    if (b.length < 28) return null;
    const d = crypto.createDecipheriv('aes-256-gcm', ver === 2 ? fieldEncKey : masterKey, b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  } catch {
    console.error('[SECURITY] field decryption failed: possible tampering or wrong key');
    return null;
  }
};

export const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const hmacSha256 = (s) => crypto.createHmac('sha256', hmacKey).update(String(s)).digest('hex');

// Binary AES-256-GCM encryption for uploaded documents stored outside the web root
export const encBuffer = (buf) => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', fieldEncKey, iv);
  const ct = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([Buffer.from('PV2:'), iv, c.getAuthTag(), ct]);
};

export const decBuffer = (encBuf) => {
  if (!Buffer.isBuffer(encBuf) || encBuf.length < 32 || encBuf.subarray(0, 4).toString('utf8') !== 'PV2:') {
    throw new Error('Invalid encrypted document format');
  }
  const iv = encBuf.subarray(4, 16);
  const tag = encBuf.subarray(16, 32);
  const ct = encBuf.subarray(32);
  const d = crypto.createDecipheriv('aes-256-gcm', fieldEncKey, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]);
};

// ---- TOTP (RFC 6238, SHA-1, 6 digits, 30 s) ----
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => {
  let bits = '';
  for (const x of crypto.randomBytes(20)) bits += x.toString(2).padStart(8, '0');
  let s = '';
  for (let i = 0; i < bits.length; i += 5) s += B32[parseInt(bits.slice(i, i + 5), 2)];
  return s;
};
const b32dec = (s) => {
  let bits = '';
  for (const c of s) bits += B32.indexOf(c).toString(2).padStart(5, '0');
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
};
export const hotp = (secret, counter) => {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', b32dec(secret)).update(buf).digest();
  const o = h[19] & 15;
  const code = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(code % 1e6).padStart(6, '0');
};
// returns the matched time-step (store it to block replay) or null
export const totpVerify = (secret, code, lastStep = 0) => {
  if (!secret || !/^\d{6}$/.test(String(code))) return null;
  const step = Math.floor(Date.now() / 30000);
  for (const d of [-1, 0, 1]) {
    const s = step + d;
    if (s > lastStep && crypto.timingSafeEqual(Buffer.from(hotp(secret, s)), Buffer.from(String(code)))) return s;
  }
  return null;
};
