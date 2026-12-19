import 'dotenv/config';
import { z } from 'zod';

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
export const env = parsed.data;
