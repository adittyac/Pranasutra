# Care Connect - Secure Server (MERN backend core)

## Run
1. `cd server && npm install`
2. `cp .env.example .env` and set SESSION_SECRET (32+ chars)
3. Start MongoDB, then: `ADMIN_EMAIL=you@x.com ADMIN_PASSWORD='StrongPass#2026' npm run create-admin`
4. `npm run create-doctor -- --name "Dr Asha" --email asha@x.com --specialization Cardiology`
5. `npm run dev`

## Security controls implemented
argon2id hashing, 12+ char password policy, HttpOnly + SameSite=Strict session cookies (30 min rolling),
MongoDB-backed revocable sessions, session regeneration on login/password change, account lockout (5 fails, 15 min),
rate limiting, generic login/registration responses + dummy-hash timing equalisation, forced doctor password change,
role checks + ownership-in-query (IDOR safe), strict Zod schemas (mass-assignment safe), NoSQL operator stripping,
Origin check (CSRF), helmet + strict CSP, no-store caching, 10kb body limit, audit log, race-safe double-booking via
partial unique index, env validation (refuses weak secrets in production), no public doctor/admin signup.

## Not yet built
React frontend, MFA, consultations/prescriptions, inventory, uploads, field-level encryption, tests.

## Email setup
For Gmail SMTP, enable 2-Step Verification on the Gmail account, create a Gmail App Password,
then set these values in `server/.env`:

```env
EMAIL_FROM=Pranasutra <pranasutrathehealthcare@gmail.com>
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=pranasutrathehealthcare@gmail.com
SMTP_PASS=your-16-character-app-password
```

Do not use the normal Gmail password or commit the App Password. Verify the connection and
optionally send a test message:

```bash
npm run email:check
npm run email:check -- --to recipient@example.com
```
