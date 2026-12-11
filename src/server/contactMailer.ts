import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { ContactFormValues, validateContactForm } from '../data/padelonData.ts';

export const CONTACT_FORM_FIXED_SUBJECT = 'Contact Us Form.';
export const DEFAULT_CONTACT_RECIPIENT = 'gallerysportsshop@gmail.com';

export interface ContactMailerEnv {
  CONTACT_TO_EMAIL?: string;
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
  WEB3FORMS_ACCESS_KEY?: string;
  [key: string]: string | undefined;
}

export interface StoredContactInquiry {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  message: string;
  plan?: string;
  subject: string;
  recipient: string;
  submittedAt: string;
  deliveryStatus: 'sent' | 'queued-unconfigured' | 'failed';
  provider: 'smtp' | 'resend' | 'web3forms' | 'local-queue';
  errorNote?: string;
}

export interface ContactSubmitResult {
  ok: boolean;
  status: number;
  emailSent: boolean;
  provider: StoredContactInquiry['provider'];
  subject: string;
  recipient: string;
  inquiry?: StoredContactInquiry;
  mailtoFallbackUrl: string;
  error?: string;
}

export interface SmtpTransportLike {
  sendMail(mailOptions: {
    from: string;
    to: string;
    replyTo: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<{ messageId?: string }>;
}

export interface ContactMailerOptions {
  storageFilePath?: string;
  fetchImpl?: typeof fetch;
  createSmtpTransport?: (config: {
    host: string;
    port: number;
    secure: boolean;
    auth: { user: string; pass: string };
  }) => SmtpTransportLike;
}

function stripHeaderBreaks(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildContactMailPayload(
  values: ContactFormValues,
  recipientEmail = DEFAULT_CONTACT_RECIPIENT
) {
  const fullName = stripHeaderBreaks(values.fullName);
  const email = stripHeaderBreaks(values.email);
  const phone = stripHeaderBreaks(values.phone);
  const plan = values.plan ? stripHeaderBreaks(values.plan) : '';
  const message = values.message.trim();
  const safeRecipient = stripHeaderBreaks(recipientEmail) || DEFAULT_CONTACT_RECIPIENT;
  const replyTo = fullName ? `"${fullName.replace(/"/g, "'")}" <${email}>` : email;

  const textLines = [
    `New inquiry submitted from the Gallery Sports Contact Us page.`,
    ``,
    `Subject: ${CONTACT_FORM_FIXED_SUBJECT}`,
    `Full Name: ${fullName}`,
    `Customer Email (Reply-To): ${email}`,
    `Phone Number: ${phone}`,
    ...(plan ? [`Plan / Inquiry Topic: ${plan}`] : []),
    ``,
    `Message:`,
    message,
  ];

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; color: #0A0A0A; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden;">
      <div style="background: #01233E; color: #FFFFFF; padding: 20px 24px;">
        <p style="margin: 0; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #FFFE54;">Gallery Sports®</p>
        <h2 style="margin: 6px 0 0; font-size: 20px; font-weight: 600;">${escapeHtml(CONTACT_FORM_FIXED_SUBJECT)}</h2>
      </div>
      <div style="padding: 24px; background: #FFFFFF;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 8px 0; color: #6B7280; width: 140px; vertical-align: top;">Full Name</td>
            <td style="padding: 8px 0; font-weight: 600;">${escapeHtml(fullName)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6B7280; vertical-align: top;">Customer Email</td>
            <td style="padding: 8px 0;"><a href="mailto:${escapeHtml(email)}" style="color: #01233E; font-weight: 600;">${escapeHtml(email)}</a></td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #6B7280; vertical-align: top;">Phone Number</td>
            <td style="padding: 8px 0;">${escapeHtml(phone)}</td>
          </tr>
          ${
            plan
              ? `<tr>
            <td style="padding: 8px 0; color: #6B7280; vertical-align: top;">Topic / Plan</td>
            <td style="padding: 8px 0;">${escapeHtml(plan)}</td>
          </tr>`
              : ''
          }
        </table>
        <div style="margin-top: 18px; padding: 16px; border-radius: 12px; background: #F4F6F8;">
          <p style="margin: 0 0 8px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: #4B5563;">Message</p>
          <p style="margin: 0; font-size: 14.5px; line-height: 1.65; white-space: pre-wrap;">${escapeHtml(message)}</p>
        </div>
        <p style="margin: 18px 0 0; font-size: 12px; color: #6B7280;">
          Reply directly to this email to respond to <strong>${escapeHtml(email)}</strong>.
        </p>
      </div>
    </div>
  `.trim();

  const mailtoBody = [
    `Full Name: ${fullName}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    ...(plan ? [`Plan: ${plan}`] : []),
    '',
    message,
  ].join('\n');

  const mailtoFallbackUrl = `mailto:${encodeURIComponent(
    safeRecipient
  )}?subject=${encodeURIComponent(CONTACT_FORM_FIXED_SUBJECT)}&body=${encodeURIComponent(
    mailtoBody
  )}`;

  return {
    to: safeRecipient,
    replyTo,
    replyToEmail: email,
    subject: CONTACT_FORM_FIXED_SUBJECT,
    text: textLines.join('\n'),
    html,
    mailtoFallbackUrl,
    cleanedValues: {
      fullName,
      email,
      phone,
      plan: plan || undefined,
      message,
    },
  };
}

export function createContactMailer(
  env: ContactMailerEnv = process.env,
  options: ContactMailerOptions = {}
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

  const readStoredInquiries = (): StoredContactInquiry[] => {
    if (!options.storageFilePath) return [];
    try {
      if (!fs.existsSync(options.storageFilePath)) return [];
      const raw = fs.readFileSync(options.storageFilePath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoredContactInquiry[]) : [];
    } catch {
      return [];
    }
  };

  const appendInquiry = (inquiry: StoredContactInquiry): void => {
    if (!options.storageFilePath) return;
    try {
      const existing = readStoredInquiries();
      const next = [inquiry, ...existing].slice(0, 200);
      fs.mkdirSync(path.dirname(options.storageFilePath), { recursive: true });
      fs.writeFileSync(options.storageFilePath, JSON.stringify(next, null, 2), 'utf8');
    } catch {
      // Ignore read-only filesystem errors in ephemeral environments
    }
  };

  const cleanEnvValue = (value: string | undefined): string => {
    const trimmed = (value ?? '').trim();
    return trimmed.toLowerCase() === 'skip' ? '' : trimmed;
  };

  const getRecipientEmail = (): string =>
    stripHeaderBreaks(cleanEnvValue(env.CONTACT_TO_EMAIL)) || DEFAULT_CONTACT_RECIPIENT;

  const getSmtpConfig = () => {
    const gmailPass = cleanEnvValue(env.GMAIL_APP_PASSWORD).replace(/\s+/g, '');
    const smtpPass = cleanEnvValue(env.SMTP_PASS);
    const pass = smtpPass || gmailPass;
    const host = cleanEnvValue(env.SMTP_HOST) || (gmailPass ? 'smtp.gmail.com' : '');
    const user =
      stripHeaderBreaks(cleanEnvValue(env.SMTP_USER)) ||
      stripHeaderBreaks(cleanEnvValue(env.GMAIL_USER)) ||
      getRecipientEmail();
    const port = Number(env.SMTP_PORT) || 465;
    const secure =
      env.SMTP_SECURE !== undefined ? env.SMTP_SECURE === 'true' : port === 465;
    const from =
      stripHeaderBreaks(cleanEnvValue(env.SMTP_FROM)) ||
      (user ? `"Gallery Sports Contact" <${user}>` : '');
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

  const isMailTransportConfigured = (): boolean => {
    const smtp = getSmtpConfig();
    const resendKey = cleanEnvValue(env.RESEND_API_KEY);
    const web3FormsKey = cleanEnvValue(env.WEB3FORMS_ACCESS_KEY);
    return Boolean(smtp.configured || resendKey || web3FormsKey);
  };

  const submitContactInquiry = async (rawBody: unknown): Promise<ContactSubmitResult> => {
    const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<
      string,
      unknown
    >;

    // Intentionally ignore any subject field sent by the client.
    const values: ContactFormValues = {
      fullName: typeof body.fullName === 'string' ? body.fullName : '',
      email: typeof body.email === 'string' ? body.email : '',
      phone: typeof body.phone === 'string' ? body.phone : '',
      message: typeof body.message === 'string' ? body.message : '',
      plan: typeof body.plan === 'string' && body.plan.trim() ? body.plan.trim() : undefined,
    };

    const validation = validateContactForm(values);
    if (!validation.isValid) {
      const firstError =
        validation.errors.fullName ||
        validation.errors.email ||
        validation.errors.phone ||
        validation.errors.message ||
        'Please complete all required contact fields.';
      return {
        ok: false,
        status: 400,
        emailSent: false,
        provider: 'local-queue',
        subject: CONTACT_FORM_FIXED_SUBJECT,
        recipient: getRecipientEmail(),
        mailtoFallbackUrl: `mailto:${getRecipientEmail()}?subject=${encodeURIComponent(
          CONTACT_FORM_FIXED_SUBJECT
        )}`,
        error: firstError,
      };
    }

    const recipient = getRecipientEmail();
    const mail = buildContactMailPayload(values, recipient);
    const submittedAt = new Date().toISOString();
    const id = `inq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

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
          to: mail.to,
          replyTo: mail.replyTo,
          subject: CONTACT_FORM_FIXED_SUBJECT,
          text: mail.text,
          html: mail.html,
        });
        const inquiry: StoredContactInquiry = {
          id,
          ...mail.cleanedValues,
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          submittedAt,
          deliveryStatus: 'sent',
          provider: 'smtp',
        };
        appendInquiry(inquiry);
        return {
          ok: true,
          status: 200,
          emailSent: true,
          provider: 'smtp',
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          inquiry,
          mailtoFallbackUrl: mail.mailtoFallbackUrl,
        };
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : 'SMTP mail delivery failed.';
        const inquiry: StoredContactInquiry = {
          id,
          ...mail.cleanedValues,
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          submittedAt,
          deliveryStatus: 'failed',
          provider: 'smtp',
          errorNote: errorMessage,
        };
        appendInquiry(inquiry);
        return {
          ok: false,
          status: 502,
          emailSent: false,
          provider: 'smtp',
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          inquiry,
          mailtoFallbackUrl: mail.mailtoFallbackUrl,
          error: `Unable to deliver email right now: ${errorMessage}`,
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
            to: [mail.to],
            reply_to: mail.replyToEmail,
            subject: CONTACT_FORM_FIXED_SUBJECT,
            text: mail.text,
            html: mail.html,
          }),
        });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { message?: string };
          throw new Error(errJson.message || `Resend returned HTTP ${res.status}`);
        }
        const inquiry: StoredContactInquiry = {
          id,
          ...mail.cleanedValues,
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          submittedAt,
          deliveryStatus: 'sent',
          provider: 'resend',
        };
        appendInquiry(inquiry);
        return {
          ok: true,
          status: 200,
          emailSent: true,
          provider: 'resend',
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          inquiry,
          mailtoFallbackUrl: mail.mailtoFallbackUrl,
        };
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : 'Resend mail delivery failed.';
        const inquiry: StoredContactInquiry = {
          id,
          ...mail.cleanedValues,
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          submittedAt,
          deliveryStatus: 'failed',
          provider: 'resend',
          errorNote: errorMessage,
        };
        appendInquiry(inquiry);
        return {
          ok: false,
          status: 502,
          emailSent: false,
          provider: 'resend',
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          inquiry,
          mailtoFallbackUrl: mail.mailtoFallbackUrl,
          error: `Unable to deliver email right now: ${errorMessage}`,
        };
      }
    }

    const web3FormsKey = cleanEnvValue(env.WEB3FORMS_ACCESS_KEY);
    if (web3FormsKey) {
      try {
        const res = await fetchImpl('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            access_key: web3FormsKey,
            subject: CONTACT_FORM_FIXED_SUBJECT,
            from_name: mail.cleanedValues.fullName,
            name: mail.cleanedValues.fullName,
            email: mail.replyToEmail,
            replyto: mail.replyToEmail,
            phone: mail.cleanedValues.phone,
            message: mail.text,
          }),
        });
        const resData = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          message?: string;
        };
        if (!res.ok || resData.success === false) {
          throw new Error(resData.message || `Web3Forms returned HTTP ${res.status}`);
        }
        const inquiry: StoredContactInquiry = {
          id,
          ...mail.cleanedValues,
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          submittedAt,
          deliveryStatus: 'sent',
          provider: 'web3forms',
        };
        appendInquiry(inquiry);
        return {
          ok: true,
          status: 200,
          emailSent: true,
          provider: 'web3forms',
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          inquiry,
          mailtoFallbackUrl: mail.mailtoFallbackUrl,
        };
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : 'Web3Forms mail delivery failed.';
        const inquiry: StoredContactInquiry = {
          id,
          ...mail.cleanedValues,
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          submittedAt,
          deliveryStatus: 'failed',
          provider: 'web3forms',
          errorNote: errorMessage,
        };
        appendInquiry(inquiry);
        return {
          ok: false,
          status: 502,
          emailSent: false,
          provider: 'web3forms',
          subject: CONTACT_FORM_FIXED_SUBJECT,
          recipient: mail.to,
          inquiry,
          mailtoFallbackUrl: mail.mailtoFallbackUrl,
          error: `Unable to deliver email right now: ${errorMessage}`,
        };
      }
    }

    const queuedInquiry: StoredContactInquiry = {
      id,
      ...mail.cleanedValues,
      subject: CONTACT_FORM_FIXED_SUBJECT,
      recipient: mail.to,
      submittedAt,
      deliveryStatus: 'queued-unconfigured',
      provider: 'local-queue',
      errorNote:
        'Configure GMAIL_USER and GMAIL_APP_PASSWORD on the server to forward inquiries automatically via Gmail SMTP.',
    };
    appendInquiry(queuedInquiry);

    return {
      ok: true,
      status: 200,
      emailSent: false,
      provider: 'local-queue',
      subject: CONTACT_FORM_FIXED_SUBJECT,
      recipient: mail.to,
      inquiry: queuedInquiry,
      mailtoFallbackUrl: mail.mailtoFallbackUrl,
    };
  };

  return {
    isMailTransportConfigured,
    getRecipientEmail,
    submitContactInquiry,
  };
}
