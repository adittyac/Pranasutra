import { env } from '../config.js';

export async function sendDoctorWelcomeEmail({ name, email, temporaryPassword, loginUrl }) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    const err = new Error('Email is not configured. The doctor account was created, but no invitation was sent.');
    err.status = 503;
    throw err;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      subject: 'Your Pranasutra doctor account',
      text: `Hello ${name},\n\nYour Pranasutra doctor account is ready.\n\nEmail: ${email}\nTemporary password: ${temporaryPassword}\nSign in: ${loginUrl}\n\nYou must change this temporary password at first login and set up two-factor authentication before accessing the doctor portal.`,
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!response.ok) {
    const err = new Error('The doctor account was created, but the invitation email could not be sent.');
    err.status = 502;
    throw err;
  }
  return true;
}
