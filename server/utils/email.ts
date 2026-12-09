/**
 * Transactional email delivery.
 *
 * Uses Resend's HTTPS API (no SDK dependency) when RESEND_API_KEY and EMAIL_FROM
 * are configured. Without them the app keeps working and exposes the
 * verification code in the response for local development.
 */
export type EmailDeliveryResult = {
  sent: boolean;
  reason?: 'not_configured' | 'provider_error' | 'network_error';
};

type EmailProvider = 'brevo-smtp' | 'brevo' | 'resend';

/**
 * Brevo is used when its credentials are set because it can send from a single verified
 * email address, so no domain is needed. The SMTP route uses the SMTP login and key from
 * Brevo's SMTP & API page; the HTTP route uses an xkeysib API key. Resend stays as fallback.
 */
function activeProvider(): EmailProvider | null {
  const from = process.env.EMAIL_FROM?.trim();
  if (!from) return null;
  if (process.env.BREVO_SMTP_KEY?.trim() && process.env.BREVO_SMTP_USER?.trim()) {
    return 'brevo-smtp';
  }
  if (process.env.BREVO_API_KEY?.trim()) return 'brevo';
  if (process.env.RESEND_API_KEY?.trim()) return 'resend';
  return null;
}

function splitAddress(value: string): { name: string; email: string } {
  const match = value.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1].replace(/^"|"$/g, '') || 'FreelanceHub', email: match[2].trim() };
  return { name: 'FreelanceHub', email: value.trim() };
}

export function isEmailDeliveryConfigured(): boolean {
  return activeProvider() !== null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailDeliveryResult> {
  const provider = activeProvider();
  const from = process.env.EMAIL_FROM?.trim() ?? '';
  if (!provider || !from) return { sent: false, reason: 'not_configured' };

  try {
    if (provider === 'brevo-smtp') {
      const { default: nodemailer } = await import('nodemailer');
      const sender = splitAddress(from);
      const transport = nodemailer.createTransport({
        host: process.env.BREVO_SMTP_HOST?.trim() || 'smtp-relay.brevo.com',
        port: Number(process.env.BREVO_SMTP_PORT) || 587,
        secure: false,
        auth: {
          user: process.env.BREVO_SMTP_USER?.trim() ?? '',
          pass: process.env.BREVO_SMTP_KEY?.trim() ?? '',
        },
      });
      await transport.sendMail({
        from: `${sender.name} <${sender.email}>`,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
      });
      return { sent: true };
    }

    const response =
      provider === 'brevo'
        ? await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
              'api-key': process.env.BREVO_API_KEY?.trim() ?? '',
              'Content-Type': 'application/json',
              accept: 'application/json',
            },
            body: JSON.stringify({
              sender: splitAddress(from),
              to: [{ email: input.to }],
              subject: input.subject,
              htmlContent: input.html,
              textContent: input.text,
            }),
          })
        : await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${process.env.RESEND_API_KEY?.trim() ?? ''}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from,
              to: [input.to],
              subject: input.subject,
              html: input.html,
              text: input.text,
            }),
          });

    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 300);
      console.error(`Email provider rejected the request (${response.status}): ${detail}`);
      return { sent: false, reason: 'provider_error' };
    }
    return { sent: true };
  } catch (err) {
    console.error('Email delivery failed:', err);
    return { sent: false, reason: 'network_error' };
  }
}

export async function sendVerificationEmail(input: {
  to: string;
  fullName: string;
  code: string;
  isResend?: boolean;
}): Promise<EmailDeliveryResult> {
  const appUrl = (process.env.APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
  const verifyUrl = `${appUrl}/verify-email`;
  const safeName = escapeHtml(input.fullName || 'there');
  const safeCode = escapeHtml(input.code);

  const heading = input.isResend ? 'Your new verification code' : 'Verify your email address';

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f5f3ff;font-family:'DM Sans',Arial,sans-serif;color:#171717;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:14px;">
      <tr>
        <td style="padding:28px 28px 8px;">
          <p style="margin:0;font-size:18px;font-weight:700;color:#6d28d9;">FreelanceHub</p>
          <h1 style="margin:14px 0 0;font-size:20px;line-height:1.3;">${heading}</h1>
          <p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#404040;">
            Hi ${safeName}, use the 6-digit code below to confirm your email address. It expires in 15 minutes. Every workspace action stays locked until this step is complete.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;">
          <div style="font-family:'JetBrains Mono',Consolas,monospace;font-size:22px;letter-spacing:2px;font-weight:600;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:10px;padding:14px 16px;text-align:center;word-break:break-all;">
            ${safeCode}
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:0 28px 8px;">
          <p style="margin:0;font-size:13px;line-height:1.6;color:#525252;">
            Open <a href="${verifyUrl}" style="color:#6d28d9;font-weight:600;">${verifyUrl}</a> and paste the code. If you did not create a FreelanceHub account, you can safely ignore this email.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px 28px;">
          <p style="margin:0;font-size:11px;color:#a3a3a3;">This is an automated message from FreelanceHub.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `FreelanceHub — ${heading}\n\nHi ${input.fullName || 'there'},\n\nYour 6-digit verification code:\n${input.code}\n\nIt expires in 15 minutes. Enter it at ${verifyUrl}\n\nIf you did not create this account, ignore this email.`;

  return sendEmail({
    to: input.to,
    subject: input.isResend ? 'Your new FreelanceHub verification code' : 'Verify your FreelanceHub email',
    html,
    text,
  });
}

export async function sendPasswordResetEmail(input: {
  to: string;
  fullName: string;
  code: string;
}): Promise<EmailDeliveryResult> {
  const safeName = escapeHtml(input.fullName || 'there');
  const safeCode = escapeHtml(input.code);

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f5f3ff;font-family:'DM Sans',Arial,sans-serif;color:#171717;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;border-radius:14px;">
      <tr>
        <td style="padding:28px 28px 8px;">
          <p style="margin:0;font-size:18px;font-weight:700;color:#6d28d9;">FreelanceHub</p>
          <h1 style="margin:14px 0 0;font-size:20px;line-height:1.3;">Reset your password</h1>
          <p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#404040;">
            Hi ${safeName}, use the 6-digit code below to choose a new password. It expires in 15 minutes.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;">
          <div style="font-family:'JetBrains Mono',Consolas,monospace;font-size:22px;letter-spacing:2px;font-weight:600;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:10px;padding:14px 16px;text-align:center;">
            ${safeCode}
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:0 28px 8px;">
          <p style="margin:0;font-size:13px;line-height:1.6;color:#525252;">
            Enter this code on the password reset form. Your current password keeps working until the code is confirmed. If you did not ask for this, you can ignore this email — your account stays unchanged.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px 28px;">
          <p style="margin:0;font-size:11px;color:#a3a3a3;">This is an automated message from FreelanceHub.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `FreelanceHub — Reset your password\n\nHi ${input.fullName || 'there'},\n\nYour 6-digit password reset code:\n${input.code}\n\nIt expires in 15 minutes. Your current password keeps working until this code is confirmed. If you did not ask for this, ignore this email.`;

  return sendEmail({
    to: input.to,
    subject: 'Reset your FreelanceHub password',
    html,
    text,
  });
}
