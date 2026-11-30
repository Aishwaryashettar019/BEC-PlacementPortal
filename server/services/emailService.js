/**
 * BEC Placement Portal — Email Service
 * 
 * Provides SMTP transport creation, connection verification, and a reusable
 * sendEmail() function using Nodemailer with Gmail SMTP.
 * 
 * All credentials are read from environment variables:
 *   EMAIL_HOST           — SMTP server hostname (default: smtp.gmail.com)
 *   EMAIL_PORT           — SMTP port (default: 587)
 *   EMAIL_USER           — SMTP auth username (e.g. becplacement2026@gmail.com)
 *   EMAIL_PASS           — SMTP auth password / Gmail App Password
 *   EMAIL_FROM           — Sender address shown in the "From" header
 *   EMAIL_MODE           — OFF | TEST | LIVE (default: TEST)
 *   EMAIL_TEST_RECIPIENT — Recipient for TEST mode (never sent to actual students)
 *   CLIENT_URL           — Base frontend URL (default: http://localhost:5173)
 * 
 * SECURITY:
 *   - EMAIL_PASS is NEVER logged, printed, or exposed in responses.
 *   - Failed deliveries are captured and returned as structured errors.
 *   - In TEST mode, ALL outbound emails are strictly routed to EMAIL_TEST_RECIPIENT.
 */

import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure .env from server directory is loaded regardless of process.cwd()
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config();

// ─── Dynamic Configuration Getter ───────────────────────────────────────────

export function getEmailConfig() {
  const host = (process.env.EMAIL_HOST || 'smtp.gmail.com').trim();
  const port = parseInt(process.env.EMAIL_PORT, 10) || 587;
  const user = (process.env.EMAIL_USER || '').trim();
  const pass = (process.env.EMAIL_PASS || '').trim();
  const from = (process.env.EMAIL_FROM || user || 'becplacement2026@gmail.com').trim();
  const mode = (process.env.EMAIL_MODE || 'TEST').trim().toUpperCase();
  const testRecipient = (process.env.EMAIL_TEST_RECIPIENT || '').trim();
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').trim().replace(/\/+$/, '');

  return {
    host,
    port,
    user,
    pass,
    from,
    mode,
    testRecipient,
    clientUrl,
  };
}

/**
 * Returns a full URL pointing to a frontend route using CLIENT_URL.
 * Ensures consistent frontend link generation across all emails.
 * 
 * @param {string} subpath — e.g. '/drives' or '/reset-password?token=...'
 * @returns {string} full URL e.g. 'http://localhost:5173/drives'
 */
export function getClientUrl(subpath = '') {
  const { clientUrl } = getEmailConfig();
  const cleanPath = subpath ? (subpath.startsWith('/') ? subpath : `/${subpath}`) : '';
  return `${clientUrl}${cleanPath}`;
}

// ─── Transport ───────────────────────────────────────────────────────────────

let transporter = null;
let transporterKey = '';

/**
 * Creates (or returns cached) Nodemailer SMTP transporter.
 * Returns null if EMAIL_USER or EMAIL_PASS are missing.
 */
export function getTransporter() {
  const config = getEmailConfig();

  if (!config.user || !config.pass) {
    console.warn('[EmailService] SMTP credentials missing — EMAIL_USER or EMAIL_PASS not set in .env');
    return null;
  }

  const currentKey = `${config.host}:${config.port}:${config.user}:${config.pass}`;
  if (transporter && transporterKey === currentKey) {
    return transporter;
  }

  transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,       // true for 465, false for 587 (STARTTLS)
    auth: {
      user: config.user,
      pass: config.pass,               // Gmail App Password — never logged
    },
    pool: true,                        // reuse connections for bulk sends
    maxConnections: 3,                 // limit concurrent SMTP connections
    maxMessages: 50,                   // max messages per connection before reconnect
    tls: {
      rejectUnauthorized: false,       // accept self-signed certs in dev
    },
  });

  transporterKey = currentKey;
  console.log(`[EmailService] SMTP transporter created (host=${config.host}, port=${config.port}, user=${config.user})`);
  return transporter;
}

// ─── Connection Verification ─────────────────────────────────────────────────

/**
 * Verifies that the SMTP connection can be established.
 * Returns { success: true } on success, or { success: false, error: '...' } on failure.
 * NEVER exposes EMAIL_PASS in logs or return values.
 */
export async function verifySmtpConnection() {
  const config = getEmailConfig();
  const t = getTransporter();

  if (!t) {
    return {
      success: false,
      error: 'SMTP transporter not available — check EMAIL_USER and EMAIL_PASS in .env',
      config: {
        EMAIL_HOST: config.host,
        EMAIL_PORT: config.port,
        EMAIL_USER: config.user || '(not set)',
        EMAIL_PASS: config.pass ? '••••••••' : '(not set)',
        EMAIL_FROM: config.from,
        EMAIL_MODE: config.mode,
        EMAIL_TEST_RECIPIENT: config.testRecipient || '(not set)',
      },
    };
  }

  try {
    await t.verify();
    console.log('[EmailService] SMTP connection verified successfully.');
    return {
      success: true,
      config: {
        EMAIL_HOST: config.host,
        EMAIL_PORT: config.port,
        EMAIL_USER: config.user,
        EMAIL_PASS: '••••••••',        // masked — never expose
        EMAIL_FROM: config.from,
        EMAIL_MODE: config.mode,
        EMAIL_TEST_RECIPIENT: config.testRecipient || '(not set)',
      },
    };
  } catch (err) {
    console.error('[EmailService] SMTP verification failed:', err.message);
    const safeError = err.message
      .replace(new RegExp(config.pass, 'g'), '••••••••')
      .replace(new RegExp(config.user, 'g'), '[EMAIL_USER]');

    return {
      success: false,
      error: safeError,
      config: {
        EMAIL_HOST: config.host,
        EMAIL_PORT: config.port,
        EMAIL_USER: config.user || '(not set)',
        EMAIL_PASS: config.pass ? '••••••••' : '(not set)',
        EMAIL_FROM: config.from,
        EMAIL_MODE: config.mode,
        EMAIL_TEST_RECIPIENT: config.testRecipient || '(not set)',
      },
    };
  }
}

// ─── Send Email ──────────────────────────────────────────────────────────────

/**
 * Sends a single email with strict EMAIL_MODE enforcement:
 * 
 * - EMAIL_MODE=OFF  → Suppressed completely, no email is sent.
 * - EMAIL_MODE=TEST → Intercepted and sent ONLY to EMAIL_TEST_RECIPIENT.
 * - EMAIL_MODE=LIVE → Sent to intended recipient (`to`).
 * 
 * @param {string}  to       — Recipient email address
 * @param {string}  subject  — Email subject line
 * @param {string}  html     — HTML body content
 * @param {object}  [opts]   — Optional overrides: { from, replyTo, cc, bcc, text }
 * 
 * @returns {Promise<{ success: boolean, messageId?: string, error?: string, suppressed?: boolean }>}
 * 
 * SECURITY: On failure, the error message is sanitized — no credentials leak.
 */
export async function sendEmail(to, subject, html, opts = {}) {
  const config = getEmailConfig();

  // 1. Mode: OFF → Suppress delivery
  if (config.mode === 'OFF') {
    console.log(`[EmailService - OFF MODE] Email to ${to} suppressed (EMAIL_MODE=OFF). Subject: "${subject}"`);
    return {
      success: true,
      messageId: `off-mode-${Date.now()}`,
      response: '250 Email Mode OFF (Suppressed)',
      suppressed: true,
      mode: 'OFF',
    };
  }

  // 2. Determine actual recipient
  let actualRecipient = to;

  if (config.mode === 'TEST') {
    if (!config.testRecipient) {
      const errMsg = 'EMAIL_MODE is set to TEST, but EMAIL_TEST_RECIPIENT is not configured in server/.env';
      console.error(`[EmailService - TEST MODE ERROR] ${errMsg}`);
      return {
        success: false,
        error: errMsg,
      };
    }
    actualRecipient = config.testRecipient;
    console.log(`[EmailService - TEST MODE] Intercepted email intended for "${to}". Redirecting ONLY to EMAIL_TEST_RECIPIENT: "${actualRecipient}". Subject: "${subject}"`);
  } else if (config.mode === 'LIVE') {
    actualRecipient = to;
    console.log(`[EmailService - LIVE MODE] Dispatching email to recipient: "${actualRecipient}". Subject: "${subject}"`);
  } else {
    // Unrecognized mode: safely fallback to TEST mode if testRecipient configured, otherwise block
    if (!config.testRecipient) {
      const errMsg = `Unrecognized EMAIL_MODE="${config.mode}" and EMAIL_TEST_RECIPIENT not set. Delivery blocked for safety.`;
      console.error(`[EmailService] ${errMsg}`);
      return {
        success: false,
        error: errMsg,
      };
    }
    actualRecipient = config.testRecipient;
    console.warn(`[EmailService] Unrecognized EMAIL_MODE="${config.mode}". Safely defaulting to TEST mode (${actualRecipient}).`);
  }

  if (!actualRecipient || !subject) {
    return {
      success: false,
      error: 'Recipient (to) and subject are required.',
    };
  }

  const t = getTransporter();
  if (!t) {
    return {
      success: false,
      error: 'Email service not configured — SMTP credentials missing.',
    };
  }

  // Prepend safe audit notice when intercepted in TEST mode
  let finalHtml = html;
  if (config.mode === 'TEST' && to !== actualRecipient) {
    const testHeader = `
      <div style="background-color: #fffbeb; border: 1px solid #fef3c7; border-left: 4px solid #f59e0b; padding: 10px 14px; margin-bottom: 16px; border-radius: 6px; font-family: 'Segoe UI', system-ui, sans-serif; font-size: 12px; color: #92400e;">
        <strong>[TEST MODE INTERCEPTION]</strong> Intended student recipient: <code>${to}</code> | Delivered safely to: <code>${actualRecipient}</code>
      </div>
    `;
    if (finalHtml.includes('<!-- Body -->')) {
      finalHtml = finalHtml.replace('<!-- Body -->', `<!-- Body -->\n${testHeader}`);
    } else if (finalHtml.includes('<body')) {
      finalHtml = finalHtml.replace(/<body[^>]*>/, `$&${testHeader}`);
    } else {
      finalHtml = `${testHeader}${finalHtml}`;
    }
  }

  const mailOptions = {
    from: opts.from || `"BEC Placement Cell" <${config.from}>`,
    to: actualRecipient,
    subject: config.mode === 'TEST' && to !== actualRecipient ? `[TEST - To: ${to}] ${subject}` : subject,
    html: finalHtml,
    ...(opts.text && { text: opts.text }),
    ...(opts.replyTo && { replyTo: opts.replyTo }),
    ...(opts.cc && config.mode === 'LIVE' && { cc: opts.cc }),
    ...(opts.bcc && config.mode === 'LIVE' && { bcc: opts.bcc }),
  };

  try {
    const info = await t.sendMail(mailOptions);
    console.log(`[EmailService] Email sent → ${actualRecipient} | Subject: "${mailOptions.subject}" | MessageID: ${info.messageId}`);
    return {
      success: true,
      messageId: info.messageId,
      response: info.response,
      accepted: info.accepted,
      rejected: info.rejected,
      mode: config.mode,
      deliveredTo: actualRecipient,
      intendedRecipient: to,
    };
  } catch (err) {
    const safeError = err.message
      .replace(new RegExp(config.pass, 'g'), '••••••••')
      .replace(new RegExp(config.user, 'g'), '[EMAIL_USER]');

    console.error(`[EmailService] Failed to send email to ${actualRecipient}:`, safeError);
    return {
      success: false,
      error: safeError,
    };
  }
}

// ─── Bulk Send (Fire-and-Forget with Summary) ────────────────────────────────

/**
 * Sends emails to multiple recipients with the same subject/template.
 * Uses Promise.allSettled so one failure doesn't block others.
 * 
 * @param {Array<{ email: string, html: string }>} recipients
 * @param {string} subject
 * @returns {Promise<{ sent: number, failed: number, errors: Array }>}
 */
export async function sendBulkEmail(recipients, subject) {
  if (!Array.isArray(recipients) || recipients.length === 0) {
    return { sent: 0, failed: 0, errors: [] };
  }

  const results = await Promise.allSettled(
    recipients.map(r => sendEmail(r.email, subject, r.html))
  );

  let sent = 0;
  let failed = 0;
  const errors = [];

  results.forEach((result, index) => {
    if (result.status === 'fulfilled' && result.value.success) {
      sent++;
    } else {
      failed++;
      const errMsg = result.status === 'rejected'
        ? result.reason?.message || 'Unknown error'
        : result.value?.error || 'Send failed';
      errors.push({ email: recipients[index].email, error: errMsg });
    }
  });

  console.log(`[EmailService] Bulk send complete: ${sent} sent, ${failed} failed out of ${recipients.length}`);
  return { sent, failed, errors };
}

// ─── Environment Check ──────────────────────────────────────────────────────

/**
 * Returns the current email configuration status (with secrets masked).
 * Safe to expose to admin-only endpoints.
 */
export function getEmailConfigStatus() {
  const config = getEmailConfig();
  return {
    configured: !!(config.user && config.pass),
    host: config.host,
    port: config.port,
    user: config.user || '(not set)',
    pass: config.pass ? '••••••••' : '(not set)',
    from: config.from,
    mode: config.mode,
    testRecipient: config.testRecipient || '(not set)',
    clientUrl: config.clientUrl,
  };
}

// ─── Test Email Helper ───────────────────────────────────────────────────────

/**
 * Sends a controlled test email to verify SMTP operation.
 * 
 * @param {string} [testRecipient] — target recipient (defaults to EMAIL_TEST_RECIPIENT)
 * @param {string} [customSubject] — custom subject line
 * @param {string} [customMessage] — custom message body
 * @returns {Promise<object>} — send result
 */
export async function sendTestEmail(testRecipient, customSubject, customMessage) {
  const config = getEmailConfig();
  const recipient = testRecipient || config.testRecipient || config.from;
  const subject = customSubject || 'BEC Placement Portal - Email Test';
  const message = customMessage || 'This is a controlled test email from the BEC Placement Portal.\n\nEmail system verification successful.';
  const portalUrl = getClientUrl('/');

  const html = `
    <div style="font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; max-width: 540px; margin: 0 auto; padding: 32px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h2 style="color: #1e3a5f; margin: 0; font-size: 20px;">🎓 BEC Placement Portal — Email Test</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #64748b;">Basaveshwar Engineering College (Autonomous), Bagalkote</p>
      </div>
      <div style="background: #f0fdf4; padding: 16px; border-radius: 8px; border: 1px solid #bbf7d0; margin-bottom: 20px;">
        <p style="margin: 0; color: #166534; font-size: 14px; line-height: 1.5; white-space: pre-line;">
          ${message}
        </p>
      </div>
      <table style="width: 100%; font-size: 13px; color: #475569; border-collapse: collapse; margin-bottom: 24px;">
        <tr><td style="padding: 6px 0; font-weight: 600; width: 140px;">SMTP Host</td><td style="padding: 6px 0;">${config.host}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: 600;">SMTP Port</td><td style="padding: 6px 0;">${config.port}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: 600;">Sender</td><td style="padding: 6px 0;">${config.from}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: 600;">Delivery Mode</td><td style="padding: 6px 0;">${config.mode}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: 600;">Timestamp</td><td style="padding: 6px 0;">${new Date().toISOString()}</td></tr>
      </table>
      <div style="text-align: center; margin-bottom: 24px;">
        <a href="${portalUrl}" target="_blank" style="display: inline-block; padding: 12px 28px; background-color: #1e3a5f; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
          Open Placement Portal
        </a>
      </div>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
      <p style="margin: 0; font-size: 11px; color: #94a3b8; text-align: center;">
        BEC Placement Cell — Basaveshwar Engineering College (Autonomous), Bagalkote · S. Nijalingappa Vidyanagar
      </p>
    </div>
  `;

  return sendEmail(recipient, subject, html, { text: message });
}

export default {
  sendEmail,
  sendBulkEmail,
  sendTestEmail,
  verifySmtpConnection,
  getEmailConfig,
  getEmailConfigStatus,
  getClientUrl,
};
