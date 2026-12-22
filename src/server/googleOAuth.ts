import crypto from 'node:crypto';
import type { Request } from 'express';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const HANDOFF_TTL_MS = 2 * 60 * 1000; // 2 minutes
const MAX_HANDOFFS = 1000;

export type GoogleOAuthPortal = 'customer' | 'admin';

export interface GoogleUserProfile {
  email: string;
  name: string;
  picture?: string;
  emailVerified: boolean;
}

interface PendingStateEntry {
  nonceHash: string;
  portal: GoogleOAuthPortal;
  expiresAt: number;
}

interface HandoffEntry {
  portal: GoogleOAuthPortal;
  payload: Record<string, unknown>;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __gsGooglePendingStates?: Map<string, PendingStateEntry>;
  __gsGoogleHandoffs?: Map<string, HandoffEntry>;
};

const pendingStates = (globalStore.__gsGooglePendingStates ??= new Map());
const handoffs = (globalStore.__gsGoogleHandoffs ??= new Map());

export const GOOGLE_STATE_COOKIE = 'gs_google_oauth_nonce';
export const GOOGLE_HANDOFF_COOKIE = 'gs_google_oauth_handoff';
export const GOOGLE_CALLBACK_PATH = '/auth/google/callback';

export const ADMIN_ACCESS_DENIED_MESSAGE =
  'Access denied: This Google account is not authorized for Gallery Sports® Studio.';

const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function isGoogleOAuthConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(env['GOOGLE_CLIENT_ID']?.trim() && env['GOOGLE_CLIENT_SECRET']?.trim());
}

export function getAppUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const raw = env['APP_URL']?.trim() || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getGoogleRedirectUri(
  env: Record<string, string | undefined> = process.env
): string {
  return `${getAppUrl(env)}${GOOGLE_CALLBACK_PATH}`;
}

export function isAllowedOAuthOrigin(
  originHeader: string | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!originHeader) return false;
  try {
    const expectedOrigin = new URL(getAppUrl(env)).origin;
    return originHeader === expectedOrigin;
  } catch {
    return false;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function getCookieFromRequest(req: Request, name: string): string | undefined {
  const cookies = parseCookieHeader(req.headers.cookie);
  return cookies[name];
}

export function createGoogleOAuthState(
  portal: GoogleOAuthPortal,
  nowMs = Date.now()
): { state: string; nonce: string } {
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= nowMs) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    portal,
    expiresAt: nowMs + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeGoogleOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
  nowMs = Date.now()
): { valid: true; portal: GoogleOAuthPortal } | { valid: false } {
  if (!incomingState || !cookieNonce) return { valid: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false };
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= nowMs) return { valid: false };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return { valid: false };
  }
  return { valid: true, portal: entry.portal };
}

export function createOAuthHandoff(
  portal: GoogleOAuthPortal,
  payload: Record<string, unknown>,
  nowMs = Date.now()
): string {
  for (const [key, entry] of handoffs.entries()) {
    if (entry.expiresAt <= nowMs) handoffs.delete(key);
  }
  while (handoffs.size >= MAX_HANDOFFS) {
    const oldestKey = handoffs.keys().next().value;
    if (!oldestKey) break;
    handoffs.delete(oldestKey);
  }
  const ticket = crypto.randomBytes(32).toString('hex');
  handoffs.set(ticket, {
    portal,
    payload,
    expiresAt: nowMs + HANDOFF_TTL_MS,
  });
  return ticket;
}

export function consumeOAuthHandoff(
  ticket: string | undefined,
  expectedPortal: GoogleOAuthPortal,
  nowMs = Date.now()
): Record<string, unknown> | null {
  if (!ticket) return null;
  const entry = handoffs.get(ticket);
  if (!entry) return null;
  if (entry.expiresAt <= nowMs) {
    handoffs.delete(ticket);
    return null;
  }
  if (entry.portal !== expectedPortal) return null;
  handoffs.delete(ticket); // Single-use
  return entry.payload;
}

export function buildGoogleAuthorizeUrl({
  state,
  env = process.env,
}: {
  state: string;
  env?: Record<string, string | undefined>;
}): string {
  const clientId = env['GOOGLE_CLIENT_ID']?.trim() || '';
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getGoogleRedirectUri(env),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
    access_type: 'online',
  });
  return `${GOOGLE_AUTHORIZE_URL}?${params.toString()}`;
}

export async function exchangeGoogleCodeForUser({
  code,
  env = process.env,
  fetchImpl = fetch,
}: {
  code: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: true; profile: GoogleUserProfile } | { ok: false; error: string }> {
  const clientId = env['GOOGLE_CLIENT_ID']?.trim() || '';
  const clientSecret = env['GOOGLE_CLIENT_SECRET']?.trim() || '';
  if (!clientId || !clientSecret) {
    return { ok: false, error: 'Google OAuth credentials are not configured on the server.' };
  }

  try {
    const tokenResp = await fetchImpl(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: getGoogleRedirectUri(env),
      }),
    });

    const tokenData = (await tokenResp.json().catch(() => ({}))) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      return {
        ok: false,
        error: tokenData.error_description || tokenData.error || 'Google token exchange failed.',
      };
    }

    const userResp = await fetchImpl(GOOGLE_USERINFO_URL, {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/json',
      },
    });

    const userData = (await userResp.json().catch(() => ({}))) as {
      email?: unknown;
      name?: unknown;
      picture?: unknown;
      email_verified?: unknown;
    };

    const email = typeof userData.email === 'string' ? userData.email.trim().toLowerCase() : '';
    const emailVerified = userData.email_verified === true;
    if (!userResp.ok || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, error: 'Could not retrieve a verified Google email address.' };
    }
    if (!emailVerified) {
      return { ok: false, error: 'Your Google account email must be verified to sign in.' };
    }

    const rawName = typeof userData.name === 'string' ? userData.name.trim() : '';
    const fallbackName = email.split('@')[0]?.replace(/[._-]+/g, ' ') || 'Customer';

    return {
      ok: true,
      profile: {
        email,
        name: (rawName || fallbackName).slice(0, 100),
        picture: typeof userData.picture === 'string' ? userData.picture : undefined,
        emailVerified: true,
      },
    };
  } catch {
    return { ok: false, error: 'Unable to reach Google sign-in service. Please try again.' };
  }
}

export function renderGoogleOAuthCallbackHtml({
  success,
  portal,
  errorMessage,
}: {
  success: boolean;
  portal: GoogleOAuthPortal;
  errorMessage?: string;
}): string {
  const payload = success
    ? { type: 'GOOGLE_OAUTH_SUCCESS', portal }
    : {
        type: 'GOOGLE_OAUTH_ERROR',
        portal,
        error: errorMessage || 'Google authentication failed.',
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Sign-in successful. This window will close automatically.'
    : errorMessage || 'Authentication failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Gallery Sports® Sign-In</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #F6F6F7; color: #1A1A1A; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; text-align: center; }
      .card { background: #fff; border: 1px solid #E1E3E5; border-radius: 16px; padding: 28px 32px; max-width: 380px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
      p { margin: 0; font-size: 14px; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="card"><p>${statusText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p></div>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}
