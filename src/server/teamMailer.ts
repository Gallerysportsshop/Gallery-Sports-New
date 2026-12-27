import nodemailer from 'nodemailer';
import { escapeHtml } from './contactMailer.ts';

export interface TeamMailerEnv {
  GMAIL_USER?: string;
  GMAIL_APP_PASSWORD?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_SECURE?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_FROM?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  CONTACT_TO_EMAIL?: string;
  [key: string]: string | undefined;
}

export interface TeamMailDeliveryResult {
  configured: boolean;
  sent: boolean;
  provider: 'smtp' | 'resend' | 'none';
  error?: string;
}

export interface TeamSmtpTransportLike {
  sendMail(mailOptions: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<{ messageId?: string }>;
}

export interface TeamMailerOptions {
  fetchImpl?: typeof fetch;
  createSmtpTransport?: (config: {
    host: string;
    port: number;
    secure: boolean;
    auth: { user: string; pass: string };
  }) => TeamSmtpTransportLike;
}

function stripHeaderBreaks(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function cleanEnvValue(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  return trimmed.toLowerCase() === 'skip' ? '' : trimmed;
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function createTeamMailer(
  env: TeamMailerEnv = process.env,
  options: TeamMailerOptions = {}
) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const createSmtpTransport =
    options.createSmtpTransport ??
    ((config) =>
      nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: config.auth,
      }));

  const getSmtpConfig = () => {
    const gmailPass = cleanEnvValue(env.GMAIL_APP_PASSWORD).replace(/\s+/g, '');
    const smtpPass = cleanEnvValue(env.SMTP_PASS);
    const pass = smtpPass || gmailPass;
    const host = cleanEnvValue(env.SMTP_HOST) || (gmailPass ? 'smtp.gmail.com' : '');
    const user =
      stripHeaderBreaks(cleanEnvValue(env.SMTP_USER)) ||
      stripHeaderBreaks(cleanEnvValue(env.GMAIL_USER)) ||
      stripHeaderBreaks(cleanEnvValue(env.CONTACT_TO_EMAIL));
    const port = Number(env.SMTP_PORT) || 465;
    const secure =
      env.SMTP_SECURE !== undefined ? env.SMTP_SECURE === 'true' : port === 465;
    const from =
      stripHeaderBreaks(cleanEnvValue(env.SMTP_FROM)) ||
      (user ? `"Gallery Sports Admin" <${user}>` : '');
    return {
      configured: Boolean(host && user && pass),
      host,
      port,
      secure,
      user,
      pass,
      from,
    };
  };

  const isMailConfigured = (): boolean => {
    const smtp = getSmtpConfig();
    const resendKey = cleanEnvValue(env.RESEND_API_KEY);
    return Boolean(smtp.configured || resendKey);
  };

  const sendRawMail = async (params: {
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<TeamMailDeliveryResult> => {
    const to = stripHeaderBreaks(params.to);
    const subject = stripHeaderBreaks(params.subject);

    const smtp = getSmtpConfig();
    if (smtp.configured) {
      try {
        const transporter = createSmtpTransport({
          host: smtp.host,
          port: smtp.port,
          secure: smtp.secure,
          auth: { user: smtp.user, pass: smtp.pass },
        });
        await transporter.sendMail({
          from: smtp.from,
          to,
          subject,
          text: params.text,
          html: params.html,
        });
        return { configured: true, sent: true, provider: 'smtp' };
      } catch (err) {
        return {
          configured: true,
          sent: false,
          provider: 'smtp',
          error: err instanceof Error ? err.message : 'SMTP delivery failed.',
        };
      }
    }

    const resendKey = cleanEnvValue(env.RESEND_API_KEY);
    if (resendKey) {
      try {
        const resendFrom =
          stripHeaderBreaks(cleanEnvValue(env.RESEND_FROM_EMAIL)) ||
          'Gallery Sports <onboarding@resend.dev>';
        const res = await fetchImpl('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: resendFrom,
            to: [to],
            subject,
            text: params.text,
            html: params.html,
          }),
        });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { message?: string };
          throw new Error(errJson.message || `Resend returned HTTP ${res.status}`);
        }
        return { configured: true, sent: true, provider: 'resend' };
      } catch (err) {
        return {
          configured: true,
          sent: false,
          provider: 'resend',
          error: err instanceof Error ? err.message : 'Resend delivery failed.',
        };
      }
    }

    return {
      configured: false,
      sent: false,
      provider: 'none',
      error:
        'Email delivery is not configured on the server yet. Set GMAIL_USER and GMAIL_APP_PASSWORD (or RESEND_API_KEY) in Settings → Secrets.',
    };
  };

  const sendTeamInviteEmail = async (params: {
    to: string;
    memberName?: string;
    roleLabel: string;
    actionUrl: string;
    expiresAt: number;
    invitedBy: string;
  }): Promise<TeamMailDeliveryResult> => {
    if (!isSafeHttpUrl(params.actionUrl)) {
      return {
        configured: isMailConfigured(),
        sent: false,
        provider: 'none',
        error: 'Invalid invitation URL.',
      };
    }
    const greetingName = params.memberName?.trim() || 'there';
    const expiryLabel = new Date(params.expiresAt).toUTCString();
    const subject = `You're invited to Gallery Sports Admin (${params.roleLabel})`;

    const text = [
      `Hi ${greetingName},`,
      ``,
      `You have been invited by ${params.invitedBy} to join the Gallery Sports Admin Portal as ${params.roleLabel}.`,
      ``,
      `Use the private single-use link below to set your own password and sign in:`,
      `${params.actionUrl}`,
      ``,
      `Account email: ${params.to}`,
      `This link expires on ${expiryLabel} and only works for ${params.to}.`,
      ``,
      `If you were not expecting this invitation, you can safely ignore this email.`,
    ].join('\n');

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; color: #0A0A0A; max-width: 560px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 14px; overflow: hidden;">
        <div style="background: #1A1A1A; color: #FFFFFF; padding: 20px 24px;">
          <p style="margin: 0; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #FFFE54;">Gallery Sports® Studio</p>
          <h2 style="margin: 6px 0 0; font-size: 19px; font-weight: 600;">Admin Portal Invitation</h2>
        </div>
        <div style="padding: 24px; background: #FFFFFF; line-height: 1.55; font-size: 14px;">
          <p style="margin: 0 0 12px;">Hi ${escapeHtml(greetingName)},</p>
          <p style="margin: 0 0 14px;">
            <strong>${escapeHtml(params.invitedBy)}</strong> invited you to access the Gallery Sports Admin Portal with the role <strong>${escapeHtml(params.roleLabel)}</strong>.
          </p>
          <p style="margin: 0 0 18px;">
            Click the button below to create your own password and sign in with <strong>${escapeHtml(params.to)}</strong>.
          </p>
          <p style="margin: 0 0 20px;">
            <a href="${escapeHtml(params.actionUrl)}" style="display: inline-block; padding: 11px 22px; background: #1A1A1A; color: #FFFFFF; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
              Set Password &amp; Sign In
            </a>
          </p>
          <p style="margin: 0 0 10px; font-size: 12px; color: #6B7280; word-break: break-all;">
            Or open this link in your browser:<br />
            <a href="${escapeHtml(params.actionUrl)}" style="color: #005BD3;">${escapeHtml(params.actionUrl)}</a>
          </p>
          <p style="margin: 16px 0 0; padding-top: 14px; border-top: 1px solid #EAEAEA; font-size: 12px; color: #6B7280;">
            This single-use link works only for <strong>${escapeHtml(params.to)}</strong> and expires on ${escapeHtml(expiryLabel)}.
          </p>
        </div>
      </div>
    `.trim();

    return sendRawMail({ to: params.to, subject, text, html });
  };

  const sendPasswordResetEmail = async (params: {
    to: string;
    memberName?: string;
    actionUrl: string;
    expiresAt: number;
    requestedBy: string;
  }): Promise<TeamMailDeliveryResult> => {
    if (!isSafeHttpUrl(params.actionUrl)) {
      return {
        configured: isMailConfigured(),
        sent: false,
        provider: 'none',
        error: 'Invalid reset URL.',
      };
    }
    const greetingName = params.memberName?.trim() || 'there';
    const expiryLabel = new Date(params.expiresAt).toUTCString();
    const subject = 'Reset your Gallery Sports Admin password';

    const text = [
      `Hi ${greetingName},`,
      ``,
      `${params.requestedBy} triggered a password reset for your Gallery Sports Admin account (${params.to}).`,
      ``,
      `Use the single-use link below to set a new password:`,
      `${params.actionUrl}`,
      ``,
      `This link expires on ${expiryLabel} and only works for ${params.to}.`,
      `Your password will not change until you complete the form.`,
    ].join('\n');

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; color: #0A0A0A; max-width: 560px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 14px; overflow: hidden;">
        <div style="background: #1A1A1A; color: #FFFFFF; padding: 20px 24px;">
          <p style="margin: 0; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #FFFE54;">Gallery Sports® Studio</p>
          <h2 style="margin: 6px 0 0; font-size: 19px; font-weight: 600;">Password Reset Link</h2>
        </div>
        <div style="padding: 24px; background: #FFFFFF; line-height: 1.55; font-size: 14px;">
          <p style="margin: 0 0 12px;">Hi ${escapeHtml(greetingName)},</p>
          <p style="margin: 0 0 14px;">
            <strong>${escapeHtml(params.requestedBy)}</strong> sent a secure password reset link for your admin account (<strong>${escapeHtml(params.to)}</strong>).
          </p>
          <p style="margin: 0 0 20px;">
            <a href="${escapeHtml(params.actionUrl)}" style="display: inline-block; padding: 11px 22px; background: #1A1A1A; color: #FFFFFF; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
              Reset Password
            </a>
          </p>
          <p style="margin: 0 0 10px; font-size: 12px; color: #6B7280; word-break: break-all;">
            Or open this link in your browser:<br />
            <a href="${escapeHtml(params.actionUrl)}" style="color: #005BD3;">${escapeHtml(params.actionUrl)}</a>
          </p>
          <p style="margin: 16px 0 0; padding-top: 14px; border-top: 1px solid #EAEAEA; font-size: 12px; color: #6B7280;">
            This single-use link works only for <strong>${escapeHtml(params.to)}</strong> and expires on ${escapeHtml(expiryLabel)}.
          </p>
        </div>
      </div>
    `.trim();

    return sendRawMail({ to: params.to, subject, text, html });
  };

  return {
    isMailConfigured,
    sendTeamInviteEmail,
    sendPasswordResetEmail,
  };
}
