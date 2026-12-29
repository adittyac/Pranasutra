import nodemailer from 'nodemailer';
import { env } from '../config.js';

const webhookConfigured = () => Boolean(env.EMAIL_WEBHOOK_URL);
const brevoConfigured = () => Boolean(env.BREVO_API_KEY && env.EMAIL_FROM);
const smtpConfigured = () => Boolean(env.SMTP_USER && env.SMTP_PASS);
const resendConfigured = () => Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
export const emailConfigured = () => webhookConfigured() || brevoConfigured() || smtpConfigured() || resendConfigured();
export const emailProviderName = () => {
  if (webhookConfigured()) return 'webhook';
  if (brevoConfigured()) return 'brevo';
  if (smtpConfigured()) return 'smtp';
  if (resendConfigured()) return 'resend';
  return 'disabled';
};

let transporter = null;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST || 'smtp.gmail.com',
      port: env.SMTP_PORT || 465,
      secure: (env.SMTP_PORT || 465) === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
  }
  return transporter;
}

const escapeHtml = (v) => String(v ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

function renderEmailLayout({ preheader, eyebrow, heading, intro, bodyHtml, ctaLabel, ctaUrl, secondaryLabel, secondaryUrl }) {
  const baseUrl = env.CLIENT_ORIGIN.replace(/\/+$/, '');
  const logoUrl = `${baseUrl}/pranasutra-logo.png`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAF9F6;color:#1F2937;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF9F6;padding:28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E2E8E0;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="background-color:#0B4F6C;padding:26px 32px;text-align:center;border-bottom:4px solid #1B9E77;">
              <img src="${escapeHtml(logoUrl)}" alt="Pranasutra" width="60" height="46" style="display:block;margin:0 auto 10px;border:0;outline:none;" />
              <div style="font-size:21px;font-weight:700;color:#FFFFFF;letter-spacing:0.3px;">Pr&#257;&#7751;as&#363;tra</div>
              <div style="font-size:12px;color:#D6F5E8;margin-top:4px;letter-spacing:0.7px;text-transform:uppercase;">The Thread of Life</div>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 32px 24px;">
              <div style="display:inline-block;background-color:#D6F5E8;color:#0B4F6C;font-size:11px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;padding:5px 12px;border-radius:999px;margin-bottom:14px;">
                ${escapeHtml(eyebrow)}
              </div>
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#0B4F6C;font-weight:700;">
                ${escapeHtml(heading)}
              </h1>
              <p style="margin:0 0 20px;font-size:15px;line-height:1.65;color:#374151;">
                ${escapeHtml(intro)}
              </p>
              ${bodyHtml}
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 12px;">
                <tr>
                  <td style="background-color:#1B9E77;border-radius:10px;">
                    <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;">
                      ${escapeHtml(ctaLabel)}
                    </a>
                  </td>
                </tr>
              </table>
              ${secondaryUrl && secondaryLabel ? `
              <p style="margin:10px 0 0;font-size:13px;line-height:1.5;color:#6B7280;">
                <a href="${escapeHtml(secondaryUrl)}" style="color:#0B4F6C;text-decoration:underline;">${escapeHtml(secondaryLabel)}</a>
              </p>` : ''}
            </td>
          </tr>
          <tr>
            <td style="background-color:#FAF9F6;border-top:1px solid #E2E8E0;padding:18px 32px;text-align:center;">
              <div style="font-size:12px;font-weight:600;color:#0B4F6C;letter-spacing:0.6px;">Connect &bull; Care &bull; Heal</div>
              <div style="font-size:12px;color:#6B7280;margin-top:6px;">
                Pr&#257;&#7751;as&#363;tra Community Healthcare &middot;
                <a href="${escapeHtml(baseUrl)}" style="color:#1B9E77;text-decoration:none;">${escapeHtml(baseUrl)}</a>
              </div>
              <div style="font-size:11px;color:#6B7280;margin-top:8px;">
                You received this transactional email because an account was created or updated on Pr&#257;&#7751;as&#363;tra. Questions? Reply to this email.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendEmail({ to, subject, html, text }) {
  if (webhookConfigured()) {
    const response = await fetch(env.EMAIL_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        secret: env.EMAIL_WEBHOOK_SECRET || '',
        to,
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(25000),
    });
    const bodyText = await response.text().catch(() => '');
    let ok = response.ok;
    if (ok && bodyText) {
      try {
        const parsed = JSON.parse(bodyText);
        if (parsed && parsed.ok === false) ok = false;
      } catch {}
    }
    if (!ok) console.warn(`[EMAIL] Webhook error HTTP ${response.status} for ${to}: ${bodyText}`);
    return { ok, status: response.status, provider: 'webhook' };
  }

  if (brevoConfigured()) {
    const senderMatch = String(env.EMAIL_FROM).match(/^(.*?)<([^>]+)>$/);
    const sender = senderMatch
      ? { name: senderMatch[1].trim() || 'Pranasutra', email: senderMatch[2].trim() }
      : { name: 'Pranasutra', email: env.EMAIL_FROM.trim() };
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_API_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.warn(`[EMAIL] Brevo error HTTP ${response.status} for ${to}: ${detail}`);
    }
    return { ok: response.ok, status: response.status, provider: 'brevo' };
  }

  if (smtpConfigured()) {
    const from = env.EMAIL_FROM || `Pranasutra <${env.SMTP_USER}>`;
    await getTransporter().sendMail({ from, to, subject, html, text });
    return { ok: true, provider: 'smtp' };
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [to],
      subject,
      html,
      text,
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.warn(`[EMAIL] Resend error HTTP ${response.status} for ${to}: ${detail}`);
  }
  return { ok: response.ok, status: response.status, provider: 'resend' };
}

export async function verifyEmailTransport() {
  if (!emailConfigured()) {
    return {
      ok: false,
      provider: null,
      message: 'No email provider is configured.',
    };
  }

  if (smtpConfigured()) {
    try {
      await getTransporter().verify();
      return { ok: true, provider: 'smtp', message: 'Gmail/SMTP credentials verified.' };
    } catch (err) {
      return { ok: false, provider: 'smtp', message: err.message };
    }
  }

  if (webhookConfigured()) return { ok: true, provider: 'webhook', message: 'Webhook URL configured.' };
  if (brevoConfigured()) return { ok: true, provider: 'brevo', message: 'Brevo API credentials configured.' };
  if (resendConfigured()) return { ok: true, provider: 'resend', message: 'Resend API credentials configured.' };

  return { ok: false, provider: null, message: 'Email provider configuration is incomplete.' };
}

export async function sendTestEmail({ to }) {
  return sendEmail({
    to,
    subject: 'Pranasutra email test',
    text: 'This test email confirms that Pranasutra can send outgoing email.',
    html: '<p>This test email confirms that Pranasutra can send outgoing email.</p>',
  });
}

export async function sendPatientWelcomeEmail({ name, email, patientId }) {
  if (!emailConfigured()) {
    console.warn('[EMAIL] Skipping patient welcome email: configure SMTP_USER/SMTP_PASS or RESEND_API_KEY/EMAIL_FROM.');
    return false;
  }

  const baseUrl = env.CLIENT_ORIGIN.replace(/\/+$/, '');
  const portalUrl = `${baseUrl}/login/patient`;
  const meaningUrl = `${baseUrl}/meaning`;
  const safeName = escapeHtml(name || 'Friend');
  const safeEmail = escapeHtml(email);
  const safePid = patientId ? escapeHtml(patientId) : null;

  const bodyHtml = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF9F6;border:1px solid #E2E8E0;border-radius:12px;padding:16px 20px;margin-bottom:20px;">
      <tr>
        <td style="font-size:13px;color:#4B5563;line-height:1.7;">
          <div style="font-weight:700;color:#0B4F6C;margin-bottom:6px;">Your Patient Account Details</div>
          <div><strong style="color:#1F2937;">Name:</strong> ${safeName}</div>
          <div><strong style="color:#1F2937;">Email:</strong> ${safeEmail}</div>
          ${safePid ? `<div><strong style="color:#1F2937;">Patient ID:</strong> <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#0B4F6C;font-weight:700;">${safePid}</span></div>` : ''}
        </td>
      </tr>
    </table>
    <div style="font-size:14px;line-height:1.65;color:#374151;">
      <div style="font-weight:600;color:#0B4F6C;margin-bottom:8px;">What you can do on Pr&#257;&#7751;as&#363;tra:</div>
      <ul style="margin:0;padding-left:18px;color:#374151;">
        <li style="margin-bottom:6px;">Browse upcoming community health camps and book doctor slots in seconds.</li>
        <li style="margin-bottom:6px;">View your encrypted digital prescriptions and visit history anytime.</li>
        <li>Chat with <strong>Pr&#257;&#7751;a</strong>, our AI health guide, for camp and wellness guidance.</li>
      </ul>
    </div>`;

  const html = renderEmailLayout({
    preheader: `Welcome to Prāṇasūtra, ${name || 'Friend'}. Your patient portal is ready.`,
    eyebrow: 'Patient Welcome',
    heading: `Welcome to Prāṇasūtra, ${name || 'Friend'}`,
    intro: 'Thank you for joining Prāṇasūtra — The Thread of Life. Your patient account is active and protected with end-to-end field encryption.',
    bodyHtml,
    ctaLabel: 'Open Patient Portal',
    ctaUrl: portalUrl,
    secondaryLabel: 'Discover the meaning behind Prāṇasūtra',
    secondaryUrl: meaningUrl,
  });

  const text = [
    `Welcome to Prāṇasūtra, ${name || 'Friend'}!`,
    '',
    'Your patient account is active and protected with end-to-end field encryption.',
    `Email: ${email}`,
    ...(patientId ? [`Patient ID: ${patientId}`] : []),
    '',
    `Open Patient Portal: ${portalUrl}`,
    `Learn about our mission: ${meaningUrl}`,
    '',
    'Connect · Care · Heal — Prāṇasūtra',
  ].join('\n');

  try {
    const response = await sendEmail({
      to: email,
      subject: 'Welcome to Prāṇasūtra — Your Patient Account Is Ready',
      html,
      text,
    });
    if (!response.ok) {
      console.warn(`[EMAIL] Failed to send patient welcome email to ${email}: HTTP ${response.status}`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn(`[EMAIL] Error sending patient welcome email to ${email}:`, err.message);
    return false;
  }
}

export async function sendDoctorWelcomeEmail({ name, email, specialization, temporaryPassword, loginUrl }) {
  if (!emailConfigured()) {
    const err = new Error('Email is not configured. The doctor account was created, but no invitation was sent.');
    err.status = 503;
    throw err;
  }

  const baseUrl = env.CLIENT_ORIGIN.replace(/\/+$/, '');
  const portalUrl = loginUrl || `${baseUrl}/doctor/login`;
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeSpec = specialization ? escapeHtml(specialization) : null;
  const safePass = escapeHtml(temporaryPassword);

  const bodyHtml = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF9F6;border:1px solid #D4A017;border-radius:12px;padding:18px 20px;margin-bottom:20px;">
      <tr>
        <td style="font-size:13.5px;color:#374151;line-height:1.75;">
          <div style="font-weight:700;color:#0B4F6C;margin-bottom:8px;">Your Doctor Portal Credentials</div>
          <div><strong style="color:#1F2937;">Doctor:</strong> Dr. ${safeName}</div>
          ${safeSpec ? `<div><strong style="color:#1F2937;">Specialization:</strong> ${safeSpec}</div>` : ''}
          <div><strong style="color:#1F2937;">Login Email:</strong> ${safeEmail}</div>
          <div style="margin-top:8px;">
            <strong style="color:#1F2937;">Unique Temporary Password:</strong><br />
            <span style="display:inline-block;margin-top:4px;padding:8px 12px;background-color:#FFFFFF;border:1px dashed #0B4F6C;border-radius:8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:14px;font-weight:700;color:#0B4F6C;letter-spacing:0.4px;">${safePass}</span>
          </div>
        </td>
      </tr>
    </table>
    <p style="margin:0;font-size:13.5px;line-height:1.6;color:#4B5563;">
      <strong style="color:#0B4F6C;">Security requirement:</strong> On your first sign-in, you will be required to <strong>change this temporary password</strong> to your own password and <strong>enable two-factor authentication (TOTP)</strong> before accessing patient records.
    </p>`;

  const html = renderEmailLayout({
    preheader: `Your Prāṇasūtra doctor account is ready. Sign in and set your new password.`,
    eyebrow: 'Doctor Invitation',
    heading: `Welcome, Dr. ${name}`,
    intro: 'An administrator has created your Prāṇasūtra Doctor Portal account. Use the unique temporary password below to sign in for the first time.',
    bodyHtml,
    ctaLabel: 'Sign In to Doctor Portal',
    ctaUrl: portalUrl,
    secondaryLabel: 'Visit Prāṇasūtra Home',
    secondaryUrl: baseUrl,
  });

  const text = [
    `Hello Dr. ${name},`,
    '',
    'Your Prāṇasūtra Doctor Portal account is ready.',
    ...(specialization ? [`Specialization: ${specialization}`] : []),
    `Email: ${email}`,
    `Unique Temporary Password: ${temporaryPassword}`,
    `Sign in: ${portalUrl}`,
    '',
    'You will be required to change this temporary password at first login and set up two-factor authentication (TOTP) before accessing the doctor portal.',
    '',
    'Connect · Care · Heal — Prāṇasūtra',
  ].join('\n');

  const response = await sendEmail({
    to: email,
    subject: 'Welcome to Prāṇasūtra — Your Doctor Portal Credentials',
    html,
    text,
  });

  if (!response.ok) {
    const err = new Error('The doctor account was created, but the invitation email could not be sent.');
    err.status = 502;
    throw err;
  }
  return true;
}

export async function sendDoctorApplicationApprovalEmail({ name, email, setupUrl, expiresHours = 48 }) {
  if (!emailConfigured()) {
    console.warn('[EMAIL] Skipping doctor approval email: email provider not configured.');
    return false;
  }
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(setupUrl);
  const html = renderEmailLayout({
    preheader: `Your Prāṇasūtra doctor application has been approved.`,
    eyebrow: 'Application Approved',
    heading: `Congratulations, Dr. ${name}`,
    intro: 'Your doctor application has been verified and approved by our administration team. Use the single-use setup link below to set your password and complete your account setup.',
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#374151;">
        This secure link is single-use and expires in <strong>${escapeHtml(expiresHours)} hours</strong>. After setting your password, you will be prompted to enable two-factor authentication (TOTP) before accessing patient records.
      </p>
      <p style="margin:0;font-size:13px;color:#6B7280;word-break:break-all;">${safeUrl}</p>`,
    ctaLabel: 'Set Up Doctor Account',
    ctaUrl: setupUrl,
    secondaryLabel: 'Doctor Portal Login',
    secondaryUrl: `${env.CLIENT_ORIGIN.replace(/\/+$/, '')}/doctor/login`,
  });
  const text = [
    `Congratulations Dr. ${safeName},`,
    '',
    'Your Prāṇasūtra doctor application has been approved.',
    `Complete your account setup (single-use link, expires in ${expiresHours} hours):`,
    setupUrl,
    '',
    'Connect · Care · Heal — Prāṇasūtra',
  ].join('\n');
  try {
    const r = await sendEmail({ to: email, subject: 'Your Prāṇasūtra Doctor Application Is Approved', html, text });
    return Boolean(r.ok);
  } catch (err) {
    console.warn(`[EMAIL] Error sending doctor approval email to ${email}:`, err.message);
    return false;
  }
}

export async function sendDoctorApplicationRejectionEmail({ name, email, reason }) {
  if (!emailConfigured()) {
    console.warn('[EMAIL] Skipping doctor rejection email: email provider not configured.');
    return false;
  }
  const safeReason = escapeHtml(reason);
  const html = renderEmailLayout({
    preheader: 'Update on your Prāṇasūtra doctor application.',
    eyebrow: 'Application Update',
    heading: `Update for Dr. ${name}`,
    intro: 'Thank you for applying to join Prāṇasūtra. After reviewing your application, we are unable to approve it at this time.',
    bodyHtml: `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF9F6;border:1px solid #E2E8E0;border-radius:10px;padding:16px 20px;margin-bottom:16px;">
        <tr>
          <td style="font-size:14px;color:#374151;line-height:1.6;">
            <strong style="color:#0B4F6C;">Reason:</strong> ${safeReason}
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13.5px;color:#4B5563;">
        Per our retention policy, uploaded verification documents from rejected applications are automatically deleted after 90 days. You may reply to this email to request data export or earlier deletion.
      </p>`,
    ctaLabel: 'Return to Prāṇasūtra',
    ctaUrl: env.CLIENT_ORIGIN.replace(/\/+$/, ''),
  });
  const text = [
    `Hello Dr. ${name},`,
    '',
    'Thank you for applying to Prāṇasūtra. We are unable to approve your application at this time.',
    `Reason: ${reason}`,
    '',
    'Uploaded verification documents from rejected applications are automatically deleted after 90 days.',
  ].join('\n');
  try {
    const r = await sendEmail({ to: email, subject: 'Update on Your Prāṇasūtra Doctor Application', html, text });
    return Boolean(r.ok);
  } catch (err) {
    console.warn(`[EMAIL] Error sending doctor rejection email to ${email}:`, err.message);
    return false;
  }
}
