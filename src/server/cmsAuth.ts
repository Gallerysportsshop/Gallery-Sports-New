import crypto from 'node:crypto';

export const DEFAULT_ALLOWED_ADMIN_EMAIL = 'shoikotzaman@gmail.com';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 10;

export type AuthMode = 'env' | 'claimed' | 'setup';

export interface CmsAuthStatus {
  configured: boolean;
  mode: AuthMode;
}

export interface SessionPayload {
  sub: string;
  iat: number;
  exp: number;
  jti: string;
}

export interface AuthActionResult {
  ok: boolean;
  status: number;
  error?: string;
  token?: string;
  email?: string;
  expiresAt?: number;
}

interface PasswordRecord {
  salt: string;
  hash: string;
}

interface AttemptEntry {
  count: number;
  resetAt: number;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function getAllowedAdminEmail(
  env: Record<string, string | undefined> = process.env
): string {
  const configured = env.CMS_ADMIN_EMAIL?.trim();
  return configured ? normalizeEmail(configured) : DEFAULT_ALLOWED_ADMIN_EMAIL;
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function isAuthorizedAdminEmail(
  email: string,
  env: Record<string, string | undefined> = process.env
): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return false;
  }
  return timingSafeEqualStrings(normalized, getAllowedAdminEmail(env));
}

export function hashPasswordScrypt(password: string, saltHex?: string): PasswordRecord {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasswordScrypt(password: string, record: PasswordRecord): boolean {
  if (!record.salt || !record.hash) return false;
  try {
    const derived = crypto.scryptSync(password, record.salt, 64);
    const expected = Buffer.from(record.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function encodeBase64Url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function decodeBase64Url(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function createCmsAuthService(
  env: Record<string, string | undefined> = process.env
) {
  const sessionSecret =
    env.CMS_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

  let claimedRecord: PasswordRecord | null = null;
  const revokedJtis = new Set<string>();
  const attemptsByIp = new Map<string, AttemptEntry>();

  const getEnvPassword = (): string => (env.CMS_ADMIN_PASSWORD ?? '').trim();

  const getStatus = (): CmsAuthStatus => {
    if (getEnvPassword().length > 0) {
      return { configured: true, mode: 'env' };
    }
    if (claimedRecord !== null) {
      return { configured: true, mode: 'claimed' };
    }
    return { configured: false, mode: 'setup' };
  };

  const isRateLimited = (clientIp: string, nowMs: number): boolean => {
    const entry = attemptsByIp.get(clientIp);
    if (!entry) return false;
    if (nowMs >= entry.resetAt) {
      attemptsByIp.delete(clientIp);
      return false;
    }
    return entry.count >= MAX_FAILED_ATTEMPTS;
  };

  const recordFailedAttempt = (clientIp: string, nowMs: number): void => {
    const entry = attemptsByIp.get(clientIp);
    if (!entry || nowMs >= entry.resetAt) {
      attemptsByIp.set(clientIp, { count: 1, resetAt: nowMs + RATE_LIMIT_WINDOW_MS });
      return;
    }
    entry.count += 1;
  };

  const clearAttempts = (clientIp: string): void => {
    attemptsByIp.delete(clientIp);
  };

  const signSessionToken = (email: string, nowMs = Date.now()): { token: string; expiresAt: number } => {
    const expiresAt = nowMs + SESSION_TTL_MS;
    const payload: SessionPayload = {
      sub: normalizeEmail(email),
      iat: nowMs,
      exp: expiresAt,
      jti: crypto.randomUUID(),
    };
    const encodedPayload = encodeBase64Url(JSON.stringify(payload));
    const sig = crypto
      .createHmac('sha256', sessionSecret)
      .update(encodedPayload)
      .digest('base64url');
    return {
      token: `${encodedPayload}.${sig}`,
      expiresAt,
    };
  };

  const verifyBearerToken = (
    authHeader: string | undefined,
    nowMs = Date.now()
  ): { valid: true; payload: SessionPayload } | { valid: false } => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { valid: false };
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const parts = token.split('.');
    if (parts.length !== 2) {
      return { valid: false };
    }
    const [encodedPayload, providedSig] = parts;
    if (!encodedPayload || !providedSig) {
      return { valid: false };
    }

    const expectedSig = crypto
      .createHmac('sha256', sessionSecret)
      .update(encodedPayload)
      .digest('base64url');

    if (!timingSafeEqualStrings(providedSig, expectedSig)) {
      return { valid: false };
    }

    try {
      const parsed = JSON.parse(decodeBase64Url(encodedPayload)) as Partial<SessionPayload>;
      if (
        typeof parsed.sub !== 'string' ||
        typeof parsed.exp !== 'number' ||
        typeof parsed.iat !== 'number' ||
        typeof parsed.jti !== 'string'
      ) {
        return { valid: false };
      }
      if (parsed.exp <= nowMs) {
        return { valid: false };
      }
      if (revokedJtis.has(parsed.jti)) {
        return { valid: false };
      }
      if (!isAuthorizedAdminEmail(parsed.sub, env)) {
        return { valid: false };
      }
      return {
        valid: true,
        payload: {
          sub: parsed.sub,
          iat: parsed.iat,
          exp: parsed.exp,
          jti: parsed.jti,
        },
      };
    } catch {
      return { valid: false };
    }
  };

  const claimAdminPassword = ({
    email,
    password,
    confirmPassword,
    clientIp = 'local',
    nowMs = Date.now(),
  }: {
    email: string;
    password: string;
    confirmPassword: string;
    clientIp?: string;
    nowMs?: number;
  }): AuthActionResult => {
    if (isRateLimited(clientIp, nowMs)) {
      return {
        ok: false,
        status: 429,
        error: 'Too many attempts. Please wait 15 minutes before trying again.',
      };
    }

    const currentStatus = getStatus();
    if (currentStatus.configured) {
      return {
        ok: false,
        status: 409,
        error: 'Admin portal is already locked. Please sign in with your password.',
      };
    }

    if (!isAuthorizedAdminEmail(email, env)) {
      recordFailedAttempt(clientIp, nowMs);
      return {
        ok: false,
        status: 403,
        error: 'Access denied. Only the authorized owner email can claim CMS access.',
      };
    }

    if (typeof password !== 'string' || password.length < 8) {
      return {
        ok: false,
        status: 400,
        error: 'Password must be at least 8 characters long.',
      };
    }

    if (password !== confirmPassword) {
      return {
        ok: false,
        status: 400,
        error: 'Passwords do not match.',
      };
    }

    // Atomically lock setup with scrypt hash
    claimedRecord = hashPasswordScrypt(password);
    clearAttempts(clientIp);
    const allowedEmail = getAllowedAdminEmail(env);
    const { token, expiresAt } = signSessionToken(allowedEmail, nowMs);
    return {
      ok: true,
      status: 201,
      token,
      email: allowedEmail,
      expiresAt,
    };
  };

  const login = ({
    email,
    password,
    clientIp = 'local',
    nowMs = Date.now(),
  }: {
    email: string;
    password: string;
    clientIp?: string;
    nowMs?: number;
  }): AuthActionResult => {
    if (isRateLimited(clientIp, nowMs)) {
      return {
        ok: false,
        status: 429,
        error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
      };
    }

    const status = getStatus();
    if (status.mode === 'setup') {
      return {
        ok: false,
        status: 409,
        error: 'CMS Portal setup has not been completed yet. Set the admin password first.',
      };
    }

    const emailOk = typeof email === 'string' && isAuthorizedAdminEmail(email, env);
    let passwordOk = false;

    if (typeof password === 'string' && password.length > 0) {
      if (status.mode === 'env') {
        passwordOk = timingSafeEqualStrings(password, getEnvPassword());
      } else if (claimedRecord) {
        passwordOk = verifyPasswordScrypt(password, claimedRecord);
      }
    }

    if (!emailOk || !passwordOk) {
      recordFailedAttempt(clientIp, nowMs);
      return {
        ok: false,
        status: 401,
        error: 'Access denied. Invalid email or password.',
      };
    }

    clearAttempts(clientIp);
    const allowedEmail = getAllowedAdminEmail(env);
    const { token, expiresAt } = signSessionToken(allowedEmail, nowMs);
    return {
      ok: true,
      status: 200,
      token,
      email: allowedEmail,
      expiresAt,
    };
  };

  const logout = (authHeader: string | undefined): { ok: true } => {
    const verified = verifyBearerToken(authHeader);
    if (verified.valid) {
      revokedJtis.add(verified.payload.jti);
    }
    return { ok: true };
  };

  return {
    getStatus,
    claimAdminPassword,
    login,
    verifyBearerToken,
    logout,
  };
}
