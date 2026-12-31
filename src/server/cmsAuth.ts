import crypto from 'node:crypto';
import path from 'node:path';
import {
  AuthPersistenceError,
  type AuthStorageAdapter,
  createKeyedFileAliasAdapter,
  createLocalFileAdapter,
} from './teamPersistence.ts';

export const DEFAULT_ALLOWED_ADMIN_EMAILS = [
  'shoikotzaman@gmail.com',
  'iftekharalamifti2213@gmail.com',
] as const;

export const DEFAULT_ALLOWED_ADMIN_EMAIL = DEFAULT_ALLOWED_ADMIN_EMAILS[0];

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
export const REMEMBER_ME_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 10;

export type AuthMode = 'env' | 'claimed' | 'setup';

export interface CmsAuthStatus {
  configured: boolean;
  mode: AuthMode;
}

export type SessionRole = 'owner' | 'manager' | 'viewer';

export interface SessionPayload {
  sub: string;
  iat: number;
  exp: number;
  jti: string;
  role?: SessionRole;
  tv?: number;
  mcp?: boolean;
  name?: string;
}

export interface AuthActionResult {
  ok: boolean;
  status: number;
  error?: string;
  token?: string;
  email?: string;
  expiresAt?: number;
  role?: SessionRole;
  name?: string;
  mustChangePassword?: boolean;
}

interface PasswordRecord {
  salt: string;
  hash: string;
}

interface AttemptEntry {
  count: number;
  resetAt: number;
}

export interface CmsAuthServiceOptions {
  storageFilePath?: string;
  storageAdapter?: AuthStorageAdapter;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function getAllowedAdminEmails(
  env: Record<string, string | undefined> = process.env
): string[] {
  const emailSet = new Set<string>(DEFAULT_ALLOWED_ADMIN_EMAILS);
  const rawList = [env.CMS_ADMIN_EMAILS, env.CMS_ADMIN_EMAIL]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(',');

  if (rawList) {
    rawList
      .split(',')
      .map((entry) => normalizeEmail(entry))
      .filter((entry) => Boolean(entry) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry))
      .forEach((entry) => emailSet.add(entry));
  }

  return Array.from(emailSet);
}

export function getAllowedAdminEmail(
  env: Record<string, string | undefined> = process.env
): string {
  return getAllowedAdminEmails(env)[0] ?? DEFAULT_ALLOWED_ADMIN_EMAIL;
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
  const allowed = getAllowedAdminEmails(env);
  let matched = false;
  for (const candidate of allowed) {
    if (timingSafeEqualStrings(normalized, candidate)) {
      matched = true;
    }
  }
  return matched;
}

export function isBootstrapOwnerEmail(
  email: string,
  env: Record<string, string | undefined> = process.env
): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return false;
  }
  const bootstrapOwner = getAllowedAdminEmail(env);
  return timingSafeEqualStrings(normalized, bootstrapOwner);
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
  env: Record<string, string | undefined> = process.env,
  options: CmsAuthServiceOptions = {}
) {
  const getEnvPassword = (): string => (env.CMS_ADMIN_PASSWORD ?? '').trim();

  const AUTH_KEY = 'cms-auth';
  const REVOKED_KEY = 'cms-revoked-jtis';

  const storagePath = options.storageFilePath
    ? path.resolve(options.storageFilePath)
    : undefined;

  const adapter: AuthStorageAdapter | undefined = options.storageAdapter
    ? options.storageAdapter
    : storagePath
    ? createKeyedFileAliasAdapter(createLocalFileAdapter(path.dirname(storagePath)), {
        [AUTH_KEY]: path.basename(storagePath, '.json'),
        [REVOKED_KEY]: 'cms-revoked-jtis',
      })
    : undefined;

  const parseClaimedRecord = (raw: unknown): PasswordRecord | null => {
    if (!raw || typeof raw !== 'object') return null;
    const candidate = raw as Partial<PasswordRecord>;
    if (typeof candidate.salt === 'string' && typeof candidate.hash === 'string') {
      return { salt: candidate.salt, hash: candidate.hash };
    }
    return null;
  };

  let claimedRecord: PasswordRecord | null = null;
  if (adapter?.readSync) {
    try {
      claimedRecord = parseClaimedRecord(adapter.readSync<unknown>(AUTH_KEY));
    } catch {
      // Malformed local cache falls back to null; durable errors surface on write/async load
    }
  }

  let randomFallbackSecret: string | null = null;
  const getSessionSecret = (): string => {
    const explicit = env.CMS_SESSION_SECRET?.trim();
    if (explicit) return explicit;
    const envPwd = getEnvPassword();
    if (envPwd.length > 0) {
      return crypto
        .createHmac('sha256', 'gallery-sports-cms-session-v1')
        .update(envPwd)
        .digest('hex');
    }
    if (claimedRecord?.hash) {
      return crypto
        .createHmac('sha256', 'gallery-sports-cms-claimed-v1')
        .update(claimedRecord.hash)
        .digest('hex');
    }
    if (!randomFallbackSecret) {
      randomFallbackSecret = crypto.randomBytes(32).toString('hex');
    }
    return randomFallbackSecret;
  };

  const revokedJtis = new Map<string, number>();
  const hydrateRevokedJtis = (raw: unknown) => {
    revokedJtis.clear();
    if (!raw || typeof raw !== 'object') return;
    const now = Date.now();
    for (const [jti, exp] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof exp === 'number' && exp > now) {
        revokedJtis.set(jti, exp);
      }
    }
  };

  if (adapter?.readSync) {
    try {
      hydrateRevokedJtis(adapter.readSync<unknown>(REVOKED_KEY));
    } catch {
      // Ignore malformed local revocation cache on boot
    }
  }

  const pruneRevokedJtisObject = (): Record<string, number> => {
    const now = Date.now();
    const pruned: Record<string, number> = {};
    for (const [jti, exp] of revokedJtis.entries()) {
      if (exp > now) {
        pruned[jti] = exp;
      } else {
        revokedJtis.delete(jti);
      }
    }
    return pruned;
  };

  let claimedDirty = false;
  let revokedDirty = false;
  let lastClaimedSnapshot: PasswordRecord | null = claimedRecord
    ? { ...claimedRecord }
    : null;
  let lastLoadedAt = adapter?.kind === 'local-file' ? Date.now() : 0;

  const persistClaimedRecordSync = (record: PasswordRecord) => {
    if (!adapter) return;
    if (adapter.kind === 'local-file' && adapter.writeSync) {
      adapter.writeSync(AUTH_KEY, record);
      lastClaimedSnapshot = { ...record };
      claimedDirty = false;
      return;
    }
    claimedDirty = true;
  };

  const persistRevokedJtisSync = () => {
    if (!adapter) return;
    const pruned = pruneRevokedJtisObject();
    if (adapter.kind === 'local-file' && adapter.writeSync) {
      adapter.writeSync(REVOKED_KEY, pruned);
      revokedDirty = false;
      return;
    }
    revokedDirty = true;
  };

  const ensureLoaded = async (opts?: { force?: boolean }): Promise<void> => {
    if (!adapter) return;
    if (adapter.kind === 'memory-ephemeral') {
      return;
    }
    if (adapter.kind === 'local-file' && lastLoadedAt > 0 && !opts?.force) {
      return;
    }
    const [rawAuth, rawRevoked] = await Promise.all([
      adapter.read<unknown>(AUTH_KEY),
      adapter.read<unknown>(REVOKED_KEY),
    ]);
    claimedRecord = parseClaimedRecord(rawAuth);
    lastClaimedSnapshot = claimedRecord ? { ...claimedRecord } : null;
    claimedDirty = false;
    hydrateRevokedJtis(rawRevoked);
    revokedDirty = false;
    lastLoadedAt = Date.now();
  };

  const flushClaimedRecord = async (): Promise<void> => {
    if (!adapter || !claimedDirty || !claimedRecord) return;
    try {
      await adapter.write(AUTH_KEY, claimedRecord);
      lastClaimedSnapshot = { ...claimedRecord };
      claimedDirty = false;
    } catch (err) {
      claimedRecord = lastClaimedSnapshot ? { ...lastClaimedSnapshot } : null;
      claimedDirty = false;
      if (err instanceof AuthPersistenceError) throw err;
      throw new AuthPersistenceError(
        `Failed to persist admin password hash: ${err instanceof Error ? err.message : 'write error'}.`,
        503,
        'AUTH_CLAIM_PERSIST_FAILED'
      );
    }
  };

  const flushRevokedJtis = async (): Promise<void> => {
    if (!adapter || !revokedDirty) return;
    try {
      await adapter.write(REVOKED_KEY, pruneRevokedJtisObject());
      revokedDirty = false;
    } catch (err) {
      revokedDirty = false;
      if (err instanceof AuthPersistenceError) throw err;
      throw new AuthPersistenceError(
        `Failed to persist logout revocation state: ${err instanceof Error ? err.message : 'write error'}.`,
        503,
        'AUTH_REVOCATION_PERSIST_FAILED'
      );
    }
  };

  const attemptsByIp = new Map<string, AttemptEntry>();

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

  const signSessionToken = (
    email: string,
    nowMs = Date.now(),
    rememberMe = false,
    ownerTokenVersion?: number,
    name?: string
  ): { token: string; expiresAt: number } => {
    const ttlMs = rememberMe ? REMEMBER_ME_SESSION_TTL_MS : SESSION_TTL_MS;
    const expiresAt = nowMs + ttlMs;
    const payload: SessionPayload = {
      sub: normalizeEmail(email),
      iat: nowMs,
      exp: expiresAt,
      jti: crypto.randomUUID(),
      role: 'owner',
      ...(typeof ownerTokenVersion === 'number' ? { tv: ownerTokenVersion } : {}),
      ...(name?.trim() ? { name: name.trim().slice(0, 80) } : {}),
    };
    const encodedPayload = encodeBase64Url(JSON.stringify(payload));
    const sig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encodedPayload)
      .digest('base64url');
    return {
      token: `${encodedPayload}.${sig}`,
      expiresAt,
    };
  };

  const signTeamSessionToken = (params: {
    email: string;
    role: Exclude<SessionRole, 'owner'>;
    tokenVersion: number;
    mustChangePassword?: boolean;
    name?: string;
    nowMs?: number;
    rememberMe?: boolean;
  }): { token: string; expiresAt: number } => {
    const nowMs = params.nowMs ?? Date.now();
    const ttlMs = params.rememberMe ? REMEMBER_ME_SESSION_TTL_MS : SESSION_TTL_MS;
    const expiresAt = nowMs + ttlMs;
    const payload: SessionPayload = {
      sub: normalizeEmail(params.email),
      iat: nowMs,
      exp: expiresAt,
      jti: crypto.randomUUID(),
      role: params.role,
      tv: params.tokenVersion,
      mcp: Boolean(params.mustChangePassword),
      ...(params.name?.trim() ? { name: params.name.trim().slice(0, 80) } : {}),
    };
    const encodedPayload = encodeBase64Url(JSON.stringify(payload));
    const sig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encodedPayload)
      .digest('base64url');
    return {
      token: `${encodedPayload}.${sig}`,
      expiresAt,
    };
  };

  const verifyToken = (
    rawToken: string | undefined,
    nowMs = Date.now()
  ): { valid: true; payload: SessionPayload } | { valid: false } => {
    if (!rawToken || typeof rawToken !== 'string') {
      return { valid: false };
    }
    const token = rawToken.trim();
    const parts = token.split('.');
    if (parts.length !== 2) {
      return { valid: false };
    }
    const [encodedPayload, providedSig] = parts;
    if (!encodedPayload || !providedSig) {
      return { valid: false };
    }

    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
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
      const role: SessionRole =
        parsed.role === 'manager' || parsed.role === 'viewer' || parsed.role === 'owner'
          ? parsed.role
          : 'owner';
      if (role === 'owner' && !isAuthorizedAdminEmail(parsed.sub, env)) {
        return { valid: false };
      }
      if (role !== 'owner' && typeof parsed.tv !== 'number') {
        return { valid: false };
      }
      return {
        valid: true,
        payload: {
          sub: parsed.sub,
          iat: parsed.iat,
          exp: parsed.exp,
          jti: parsed.jti,
          role,
          ...(typeof parsed.tv === 'number' ? { tv: parsed.tv } : {}),
          ...(typeof parsed.mcp === 'boolean' ? { mcp: parsed.mcp } : {}),
          ...(typeof parsed.name === 'string' ? { name: parsed.name } : {}),
        },
      };
    } catch {
      return { valid: false };
    }
  };

  const verifyBearerToken = (
    authHeader: string | undefined,
    nowMs = Date.now()
  ): { valid: true; payload: SessionPayload } | { valid: false } => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { valid: false };
    }
    return verifyToken(authHeader.slice('Bearer '.length), nowMs);
  };

  const claimAdminPassword = ({
    email,
    password,
    confirmPassword,
    clientIp = 'local',
    nowMs = Date.now(),
    rememberMe = false,
  }: {
    email: string;
    password: string;
    confirmPassword: string;
    clientIp?: string;
    nowMs?: number;
    rememberMe?: boolean;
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

    // Atomically lock setup with scrypt hash; roll back in-memory state on persist failure
    const prevRecord = claimedRecord ? { ...claimedRecord } : null;
    claimedRecord = hashPasswordScrypt(password);
    try {
      persistClaimedRecordSync(claimedRecord);
    } catch (err) {
      claimedRecord = prevRecord;
      claimedDirty = false;
      throw err;
    }
    clearAttempts(clientIp);
    const activeEmail = normalizeEmail(email);
    const { token, expiresAt } = signSessionToken(activeEmail, nowMs, rememberMe);
    return {
      ok: true,
      status: 201,
      token,
      email: activeEmail,
      expiresAt,
    };
  };

  const login = ({
    email,
    password,
    clientIp = 'local',
    nowMs = Date.now(),
    rememberMe = false,
  }: {
    email: string;
    password: string;
    clientIp?: string;
    nowMs?: number;
    rememberMe?: boolean;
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
    const activeEmail = normalizeEmail(email);
    const { token, expiresAt } = signSessionToken(activeEmail, nowMs, rememberMe);
    return {
      ok: true,
      status: 200,
      token,
      email: activeEmail,
      expiresAt,
    };
  };

  const issueOAuthSession = ({
    email,
    clientIp = 'local',
    nowMs = Date.now(),
    rememberMe = false,
    ownerTokenVersion,
    name,
  }: {
    email: string;
    clientIp?: string;
    nowMs?: number;
    rememberMe?: boolean;
    ownerTokenVersion?: number;
    name?: string;
  }): AuthActionResult => {
    if (isRateLimited(clientIp, nowMs)) {
      return {
        ok: false,
        status: 429,
        error: 'Too many attempts. Please wait 15 minutes and try again.',
      };
    }

    if (typeof email !== 'string' || !isAuthorizedAdminEmail(email, env)) {
      recordFailedAttempt(clientIp, nowMs);
      return {
        ok: false,
        status: 403,
        error: 'Access denied: This Google account is not authorized for Gallery Sports® Studio.',
      };
    }

    clearAttempts(clientIp);
    const activeEmail = normalizeEmail(email);
    const { token, expiresAt } = signSessionToken(
      activeEmail,
      nowMs,
      rememberMe,
      ownerTokenVersion,
      name
    );
    return {
      ok: true,
      status: 200,
      token,
      email: activeEmail,
      expiresAt,
    };
  };

  const logout = (authHeader: string | undefined, cookieToken?: string): { ok: true } => {
    let changed = false;
    const verifiedBearer = verifyBearerToken(authHeader);
    if (verifiedBearer.valid) {
      revokedJtis.set(verifiedBearer.payload.jti, verifiedBearer.payload.exp);
      changed = true;
    }
    const verifiedCookie = verifyToken(cookieToken);
    if (verifiedCookie.valid) {
      revokedJtis.set(verifiedCookie.payload.jti, verifiedCookie.payload.exp);
      changed = true;
    }
    if (changed) {
      persistRevokedJtisSync();
    }
    return { ok: true };
  };

  return {
    getStatus,
    ensureLoaded,
    flushClaimedRecord,
    flushRevokedJtis,
    isDurableStorageConfigured: () => Boolean(adapter?.durable),
    claimAdminPassword,
    login,
    issueOAuthSession,
    signTeamSessionToken,
    verifyBearerToken,
    verifyToken,
    logout,
    isOwnerEmail: (email: string) => isAuthorizedAdminEmail(email, env),
    isBootstrapOwnerEmail: (email: string) => isBootstrapOwnerEmail(email, env),
    isRateLimited,
    recordFailedAttempt,
    clearAttempts,
  };
}
