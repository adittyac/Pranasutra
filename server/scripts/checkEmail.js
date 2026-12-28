import { env } from '../src/config.js';
import { sendTestEmail, verifyEmailTransport } from '../src/services/emailService.js';

const args = process.argv.slice(2);
const toIndex = args.indexOf('--to');
const to = toIndex >= 0 ? args[toIndex + 1] : null;

const verification = await verifyEmailTransport();
console.log(`Email transport: ${verification.provider || 'none'}`);
console.log(verification.message);

if (!verification.ok) process.exit(1);

if (!to) {
  console.log('Configuration is ready. Use --to you@example.com to send a test message.');
  process.exit(0);
}

const result = await sendTestEmail({ to });
if (!result.ok) {
  console.error(`Test email failed (${result.provider}${result.status ? ` HTTP ${result.status}` : ''}).`);
  process.exit(1);
}

console.log(`Test email sent to ${to}.`);
