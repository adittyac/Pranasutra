import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';

// Ensure required env vars exist for unit tests
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pranasutra_test';
process.env.CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
process.env.SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
process.env.FIELD_ENC_KEY = process.env.FIELD_ENC_KEY || crypto.randomBytes(32).toString('base64');

const { detectFileType } = await import('../src/doctorApps.js');
const { encBuffer, decBuffer, sha256 } = await import('../src/crypto.js');
const { COUNTRIES, getCountry } = await import('../src/countries.js');

test('detectFileType accepts genuine PDF, JPEG, and PNG magic bytes', () => {
  const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj');
  assert.deepEqual(detectFileType(pdf), { mime: 'application/pdf', ext: '.pdf' });

  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  assert.deepEqual(detectFileType(jpg), { mime: 'image/jpeg', ext: '.jpg' });

  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  assert.deepEqual(detectFileType(png), { mime: 'image/png', ext: '.png' });
});

test('detectFileType rejects spoofed/non-allowed file contents', () => {
  const fakePdf = Buffer.from('<html><script>alert(1)</script></html>');
  assert.equal(detectFileType(fakePdf), null);

  const exe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
  assert.equal(detectFileType(exe), null);

  assert.equal(detectFileType(Buffer.from('tiny')), null);
});

test('encBuffer / decBuffer encrypts documents with AES-256-GCM and rejects tampering', () => {
  const original = Buffer.from('%PDF-1.4 confidential degree certificate');
  const encrypted = encBuffer(original);
  assert.notEqual(encrypted.toString('utf8'), original.toString('utf8'));
  assert.equal(encrypted.subarray(0, 4).toString('utf8'), 'PV2:');
  assert.deepEqual(decBuffer(encrypted), original);

  const tampered = Buffer.from(encrypted);
  tampered[tampered.length - 1] ^= 0xff;
  assert.throws(() => decBuffer(tampered));
});

test('countries config includes required international metadata', () => {
  assert.ok(COUNTRIES.length >= 10);
  const uk = getCountry('GB');
  assert.equal(uk.dialCode, '+44');
  assert.equal(uk.currency, 'GBP');
  assert.equal(uk.defaultTimezone, 'Europe/London');
  assert.match('+447700900123', new RegExp(uk.phonePattern));
  assert.doesNotMatch('+919876543210', new RegExp(uk.phonePattern));
});

test('setup tokens are stored hashed with SHA-256', () => {
  const raw = crypto.randomBytes(32).toString('base64url');
  const hash = sha256(raw);
  assert.notEqual(hash, raw);
  assert.equal(hash.length, 64);
});
