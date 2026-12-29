import 'dotenv/config';
import { z } from 'zod';

const optStr = (s) => z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), s.optional());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  MONGO_URI: z.string().min(10),
  CLIENT_ORIGIN: z.string().url(),
  SESSION_SECRET: z.string().min(32),
  FIELD_ENC_KEY: z.string().refine((v) => Buffer.from(v, 'base64').length === 32, 'FIELD_ENC_KEY must be 32 random bytes, base64-encoded'),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default('openai/gpt-oss-20b'),
  ANTHROPIC_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default('claude-sonnet-5-5'),
  AI_ALLOW_PHI: z.enum(['true', 'false']).default('false'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z.string().optional(),
  ADMIN_ONLY_MODE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  ADMIN_OWNER_EMAIL: optStr(z.string().email()).transform((v) => v?.trim().toLowerCase()),
  ADMIN_GOOGLE_CALLBACK_URL: optStr(z.string().url()),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  EMAIL_WEBHOOK_URL: optStr(z.string().url()),
  EMAIL_WEBHOOK_SECRET: optStr(z.string()),
  BREVO_API_KEY: optStr(z.string()),
  SMTP_HOST: optStr(z.string()),
  SMTP_PORT: z.coerce.number().default(465),
  SMTP_USER: optStr(z.string()),
  SMTP_PASS: optStr(z.string()),
  DOCS_STORAGE_DIR: optStr(z.string()),
  SETUP_TOKEN_TTL_HOURS: z.coerce.number().default(48),
  GEOCODE_USER_AGENT: optStr(z.string()).default('Pranasutra/1.0 (https://pranasutra-the-health-care.onrender.com)'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}
if (parsed.data.NODE_ENV === 'production' && parsed.data.SESSION_SECRET.startsWith('replace')) {
  console.error('Refusing to start in production with the example secret.');
  process.exit(1);
}
if (parsed.data.NODE_ENV === 'production' && !parsed.data.ADMIN_OWNER_EMAIL) {
  console.error('ADMIN_OWNER_EMAIL must be configured in production.');
  process.exit(1);
}
if (parsed.data.ADMIN_ONLY_MODE && (!parsed.data.ADMIN_OWNER_EMAIL || !parsed.data.ADMIN_GOOGLE_CALLBACK_URL || !parsed.data.GOOGLE_CLIENT_ID || !parsed.data.GOOGLE_CLIENT_SECRET)) {
  console.error('ADMIN_ONLY_MODE requires ADMIN_OWNER_EMAIL, ADMIN_GOOGLE_CALLBACK_URL, GOOGLE_CLIENT_ID, and GOOGLE_CLIENT_SECRET.');
  process.exit(1);
}
export const env = parsed.data;
