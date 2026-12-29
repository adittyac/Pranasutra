# Care Connect – Smart Health Camp Management (MERN)

Healthier Communities, Brighter Tomorrows. Three separate portals (patient, doctor, administrator) with AI support and layered security.

## Run locally
Prerequisites: Node 18+ and MongoDB (local or Atlas).

```bash
# 1) Backend
cd server && npm install
cp .env.example .env
#   set SESSION_SECRET (32+ random chars) and FIELD_ENC_KEY:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # paste as FIELD_ENC_KEY
npm run seed          # fictional demo data (refuses to run in production)
npm run dev           # http://localhost:5000

# 2) Frontend (new terminal)
cd client && npm install && npm run dev      # http://localhost:5173
```
Demo accounts after `npm run seed` (password `Demo@Passw0rd#26`):
`patient@careconnect.test`, `asha@careconnect.test` (doctor), `admin@careconnect.test`.
Doctors and admins are sent through authenticator-app setup at first login (type the setup key into Google/Microsoft Authenticator).

## Deployable website sample
Production builds and container deployment are available for both portals:

```bash
npm run deploy:check
docker compose up --build
```

- Public website and API: `http://localhost:5000`
- Dedicated admin website and API: `http://localhost:5001`
- MongoDB: `mongodb://localhost:27017`

Set `FIELD_ENC_KEY`, `PUBLIC_SESSION_SECRET`, `ADMIN_SESSION_SECRET`, `ADMIN_OWNER_EMAIL`, and Google OAuth variables before a real deployment. The public and admin services share MongoDB and `FIELD_ENC_KEY` but use separate session secrets.

Real staff accounts: `ADMIN_EMAIL=you@x.com ADMIN_PASSWORD='Strong#Pass2026x' npm run create-admin` (once only), then create doctors from the admin portal (Doctors tab) or `npm run create-doctor`. Lost authenticator: `npm run reset-mfa -- --email dr@x.com`.

## Portals and processes
**Patient** – register (privacy consent) > log in > Overview, Book appointment (camp > doctor > date > free slot), My appointments (reschedule/cancel), Prescriptions (print, optional AI plain-language explanation), Medical history timeline, Digital health card, Notifications, Profile (allergies, conditions, emergency contact), Security.
**Doctor** – created by admin > temporary password > forced new password > forced authenticator setup > today's queue > History (allergies, conditions, past prescriptions, optional AI summary) > Consult (diagnosis, medicines, automatic allergy safety alert) > Save and finalize > patient is notified.
**Administrator** – forced authenticator setup > Overview (KPIs, 7-day chart, AI insights on aggregate numbers) > Camps > Doctors (create with one-time temp password, activate/deactivate) > Inventory (batches, in/out with reasons, low-stock/expiry flags) > Security & audit (tamper check, CSV export without patient names). No access to medical records.
**Dedicated admin deployment** – Render defines a separate `pranasutra-admin` web service with its own UI, API process, session cookie, and Google OAuth callback. Configure `ADMIN_OWNER_EMAIL` on both services; the admin service additionally needs `ADMIN_ONLY_MODE=true`, its own `CLIENT_ORIGIN`, and `ADMIN_GOOGLE_CALLBACK_URL`. Add both OAuth callback URLs to the Google OAuth client. The owner signs in with Google and can grant/revoke friends' verified Google emails under Admin Access; each admin must enroll TOTP. Share the exact same `MONGO_URI` and `FIELD_ENC_KEY` between services, but use separate `SESSION_SECRET` values. The public service denies admin logins/API operations when `ADMIN_OWNER_EMAIL` is set.
For local work, build the separate UI with `npm run build:admin` and launch `npm run start:admin` with `ADMIN_ONLY_MODE=true`, `CLIENT_ORIGIN`, `ADMIN_OWNER_EMAIL`, `ADMIN_GOOGLE_CALLBACK_URL`, and Google OAuth credentials configured for the admin origin.
**AI assistant** (every portal, role-aware chat; plus prescription explain, doctor history summary, admin insights). Runs only on the server. Disabled until `ANTHROPIC_API_KEY` is set. Health details are sent to the AI provider only if `AI_ALLOW_PHI=true` AND the user confirms each time; chat text is redacted for emails/phone numbers, conversations are not stored, and the audit log records only that AI was used.

## Security controls
Passwords: argon2id, 12+ chars, lockout (5 fails/15 min), rate limits, generic errors, timing equalisation.
Sessions: HttpOnly + SameSite=Strict cookies, MongoDB-backed, 30 min rolling, regenerated on login/password change, revoked on deactivation, "sign out of all devices", client idle logout at 15 min, no tokens in localStorage.
MFA: TOTP mandatory for doctors and admins, replay-protected.
Access control: deny by default, role checks plus ownership inside every query (IDOR-safe), doctors see only patients they have an appointment with, admins have no clinical access, strict Zod schemas (mass-assignment safe), NoSQL operator stripping, Origin check (CSRF).
Data: AES-256-GCM field encryption for diagnoses, advice, visit reasons, address, allergies, conditions, emergency contact and MFA secrets; hash-chained append-only audit log with integrity check; secrets validated at startup (refuses weak/missing keys in production); helmet + CSP, no-store caching, 10 kb body limit, CSV formula-injection guard.
Integrity: unique index blocks double booking; atomic stock updates never go negative or dispense expired batches.

## Verification status (honest)
- Tested: the AES-GCM encryption round trip and tamper detection, and TOTP (RFC 6238 test vector, replay and wrong-code rejection) pass in a standalone Node test.
- Syntax-checked only: all server files (`node --check`) and all client files (esbuild). The full app has NOT been run end-to-end and `npm run build` has not been run: the build environment had no npm registry or MongoDB access. The 3D hero has not been viewed in a browser. Expect to fix small issues on first run.
- Not independently security-reviewed or penetration-tested.

## Not built yet
Email delivery (invitations, password reset, reminders), email verification, patient MFA, file uploads (lab reports), full camp edit/cancel, medicine-to-prescription linking, QR code on the health card, multi-language, installable PWA, automated test suite, Docker/CI, database-level audit immutability (the app blocks edits; use a restricted DB user in production). Do not store real patient data until these and a professional security review are done. Keep `FIELD_ENC_KEY` backed up separately from the database.


## Doctor Self-Registration, International Support & Nearby Camps

### New Routes
- **`/doctor/apply`** — Public doctor application form with international country selector, PDF/JPG/PNG uploads (max 5 MB, magic-byte verified, AES-256-GCM encrypted outside the public web root), privacy notice, explicit consent, and data-export/deletion requests.
- **`/doctor/setup?token=...`** — Single-use expiring setup link for approved doctors to set their password before completing TOTP setup.
- **`GET /api/camps/nearby?lat=&lng=&radiusKm=`** — Geospatial `$geoNear` search sorted by distance (validates `-90..90`, `-180..180`, radius `1..200 km`, max `50` results; user coordinates are never stored).
- **`POST /api/admin/geocode`** — Server-side geocoding endpoint for administrators.

### New Environment Variables
- `DOCS_STORAGE_DIR` (optional) — Absolute or relative path outside the public web root for encrypted doctor verification documents.
- `SETUP_TOKEN_TTL_HOURS` (optional, default `48`) — Expiry window for single-use doctor setup links.
- `GEOCODE_USER_AGENT` (optional) — User-Agent header sent by the server-side Nominatim geocoder.

### Admin Approval Workflow
1. Open `/admin` → **Doctor Applications**.
2. Review applicant details and download encrypted verification documents via short-lived (5-minute) signed tokens.
3. Tick all 5 verification checklist items (`licenceVerifiedWithCouncil`, `identityConfirmed`, `degreeVerified`, `noDisciplinaryRecord`, `referencesChecked`).
4. Click **Approve & Send Setup Link** (disabled until all 5 items are checked) or enter a reason and click **Reject Application**.
5. Use **Purge >90d rejected docs** to enforce the 90-day document retention policy.
