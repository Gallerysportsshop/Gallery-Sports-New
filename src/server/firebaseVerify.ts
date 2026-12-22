import crypto from 'node:crypto';

export const DEFAULT_FIREBASE_PROJECT_ID = 'gallery-sports';
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const DEFAULT_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
}

export type FirebaseVerifyResult =
  | { ok: true; identity: VerifiedFirebaseIdentity }
  | { ok: false; status: number; error: string };

interface CertCacheEntry {
  certs: Record<string, string>;
  expiresAt: number;
}

interface JwtHeader {
  alg?: unknown;
  kid?: unknown;
}

interface FirebaseJwtPayload {
  aud?: unknown;
  iss?: unknown;
  sub?: unknown;
  exp?: unknown;
  iat?: unknown;
  email?: unknown;
  email_verified?: unknown;
  name?: unknown;
  picture?: unknown;
  firebase?: { sign_in_provider?: unknown };
}

let cachedCerts: CertCacheEntry | null = null;

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return DEFAULT_CACHE_TTL_MS / 1000;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return DEFAULT_CACHE_TTL_MS / 1000;
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 300;
  return Math.min(parsed, 24 * 60 * 60);
}

async function fetchFirebasePublicCerts(
  fetchImpl: typeof fetch = fetch,
  forceRefresh = false,
  nowMs = Date.now()
): Promise<Record<string, string>> {
  if (!forceRefresh && cachedCerts && nowMs < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }

  const res = await fetchImpl(FIREBASE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase signing certificates (${res.status}).`);
  }

  const data = (await res.json()) as unknown;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Invalid Firebase signing certificate response.');
  }

  const certs: Record<string, string> = {};
  for (const [kid, pem] of Object.entries(data)) {
    if (typeof kid === 'string' && typeof pem === 'string' && pem.includes('BEGIN CERTIFICATE')) {
      certs[kid] = pem;
    }
  }

  if (Object.keys(certs).length === 0) {
    throw new Error('No valid Firebase signing certificates available.');
  }

  const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
  cachedCerts = {
    certs,
    expiresAt: nowMs + maxAgeSec * 1000,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const raw = Buffer.from(segment, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export interface VerifyFirebaseIdTokenOptions {
  projectId?: string;
  fetchImpl?: typeof fetch;
  certsOverride?: Record<string, string>;
  nowMs?: number;
}

export async function verifyFirebaseIdToken(
  idToken: string,
  options: VerifyFirebaseIdTokenOptions = {}
): Promise<FirebaseVerifyResult> {
  const cleanToken = typeof idToken === 'string' ? idToken.trim() : '';
  if (!cleanToken) {
    return { ok: false, status: 400, error: 'Missing Firebase authentication token.' };
  }

  const parts = cleanToken.split('.');
  if (parts.length !== 3) {
    return { ok: false, status: 401, error: 'Malformed Firebase authentication token.' };
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  if (!headerSeg || !payloadSeg || !sigSeg) {
    return { ok: false, status: 401, error: 'Malformed Firebase authentication token.' };
  }

  const header = decodeBase64UrlJson<JwtHeader>(headerSeg);
  if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return { ok: false, status: 401, error: 'Unsupported or invalid token signature header.' };
  }

  const payload = decodeBase64UrlJson<FirebaseJwtPayload>(payloadSeg);
  if (!payload) {
    return { ok: false, status: 401, error: 'Invalid token payload.' };
  }

  const expectedProjectId = (
    options.projectId ??
    process.env.FIREBASE_PROJECT_ID ??
    DEFAULT_FIREBASE_PROJECT_ID
  ).trim();
  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
  const nowMs = options.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1000);

  if (payload.aud !== expectedProjectId || payload.iss !== expectedIssuer) {
    return { ok: false, status: 401, error: 'Token does not belong to this Firebase project.' };
  }

  if (typeof payload.sub !== 'string' || payload.sub.trim().length === 0) {
    return { ok: false, status: 401, error: 'Token subject is missing.' };
  }

  if (
    typeof payload.exp !== 'number' ||
    !Number.isFinite(payload.exp) ||
    payload.exp <= nowSec
  ) {
    return { ok: false, status: 401, error: 'Firebase session token has expired. Please sign in again.' };
  }

  if (
    typeof payload.iat !== 'number' ||
    !Number.isFinite(payload.iat) ||
    payload.iat > nowSec + 60
  ) {
    return { ok: false, status: 401, error: 'Firebase session token issue time is invalid.' };
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, status: 401, error: 'Google account did not return a valid email address.' };
  }

  if (payload.email_verified !== true) {
    return { ok: false, status: 403, error: 'Please use a verified Google email address.' };
  }

  let certPem: string | undefined;
  try {
    if (options.certsOverride) {
      certPem = options.certsOverride[header.kid];
    } else {
      const certs = await fetchFirebasePublicCerts(options.fetchImpl, false, nowMs);
      certPem = certs[header.kid];
      if (!certPem) {
        const refreshed = await fetchFirebasePublicCerts(options.fetchImpl, true, nowMs);
        certPem = refreshed[header.kid];
      }
    }
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Unable to verify Google sign-in right now. Please try again.',
    };
  }

  if (!certPem) {
    return { ok: false, status: 401, error: 'Unrecognized Firebase signing key.' };
  }

  let signatureValid = false;
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerSeg}.${payloadSeg}`, 'utf8');
    verifier.end();
    signatureValid = verifier.verify(certPem, Buffer.from(sigSeg, 'base64url'));
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    return { ok: false, status: 401, error: 'Invalid Firebase token signature.' };
  }

  const displayName =
    typeof payload.name === 'string' && payload.name.trim()
      ? payload.name.trim().slice(0, 100)
      : email.split('@')[0]?.replace(/[._-]+/g, ' ') || 'Customer';

  return {
    ok: true,
    identity: {
      uid: payload.sub.trim(),
      email,
      emailVerified: true,
      name: displayName,
      picture: typeof payload.picture === 'string' ? payload.picture : undefined,
    },
  };
}
