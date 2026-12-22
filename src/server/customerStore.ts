import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  CUSTOMERS_DB,
  type StoredCustomerAccount,
} from '../data/customersDb.ts';
import type { CustomerProfile } from '../data/customerPortalData.ts';
import {
  hashPasswordScrypt,
  normalizeEmail,
  timingSafeEqualStrings,
  verifyPasswordScrypt,
} from './cmsAuth.ts';
import { normalizePhoneDigits } from './orderStore.ts';

const CUSTOMER_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_AUTH_ATTEMPTS = 12;

export interface CustomerSessionPayload {
  sub: string;
  iat: number;
  exp: number;
  jti: string;
}

export interface CustomerAuthResult {
  ok: boolean;
  status: number;
  error?: string;
  token?: string;
  customer?: CustomerProfile;
  expiresAt?: number;
  githubSynced?: boolean;
}

export interface CustomerStoreOptions {
  storageFilePath?: string;
  initialCustomers?: StoredCustomerAccount[];
  fetchImpl?: typeof fetch;
}

interface AttemptEntry {
  count: number;
  resetAt: number;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_CHARS_PATTERN = /^[+()0-9\s-]{7,20}$/;

function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

function isPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('@') || !PHONE_CHARS_PATTERN.test(trimmed)) {
    return false;
  }
  const digits = normalizePhoneDigits(trimmed);
  return digits.length >= 7 && digits.length <= 15;
}

export function sanitizeCustomerProfile(account: StoredCustomerAccount): CustomerProfile {
  return {
    id: account.id,
    fullName: account.fullName,
    email: account.email,
    phone: account.phone,
    address: account.address,
    city: account.city,
    membershipTier: account.membershipTier,
    memberSince: account.memberSince,
  };
}

export function generateCustomersDbModuleSource(accounts: StoredCustomerAccount[]): string {
  return [
    "import type { StoredCustomerAccount } from './customerPortalData';",
    'export type { StoredCustomerAccount };',
    '',
    '// Live customer accounts database (password hashes only — never plaintext passwords).',
    '// Synced automatically from the server (when GITHUB_TOKEN is set) or via Admin Portal GitHub Sync.',
    `export const CUSTOMERS_DB: StoredCustomerAccount[] = ${JSON.stringify(accounts, null, 2)};`,
    '',
  ].join('\n');
}

function encodeBase64Url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function decodeBase64Url(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export async function syncCustomersToGitHubIfConfigured(
  accounts: StoredCustomerAccount[],
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch
): Promise<{ synced: boolean; error?: string }> {
  const token = (env.GITHUB_TOKEN ?? '').trim();
  const repo = (env.GITHUB_REPO ?? '')
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const branch = (env.GITHUB_BRANCH ?? 'main').trim() || 'main';
  const filePath = (env.GITHUB_CUSTOMERS_PATH ?? 'src/data/customersDb.ts')
    .trim()
    .replace(/^\/+/, '') || 'src/data/customersDb.ts';

  if (!token || !/^[^/\s]+\/[^/\s]+$/.test(repo)) {
    return { synced: false };
  }

  const encodedPath = filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const contentsUrl = `https://api.github.com/repos/${repo}/contents/${encodedPath}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  try {
    let existingSha: string | undefined;
    const getRes = await fetchImpl(`${contentsUrl}?ref=${encodeURIComponent(branch)}`, {
      method: 'GET',
      headers,
    });
    if (getRes.ok) {
      const data = (await getRes.json()) as { sha?: string };
      existingSha = data.sha;
    } else if (getRes.status !== 404) {
      return { synced: false, error: `GitHub read failed (${getRes.status})` };
    }

    const source = generateCustomersDbModuleSource(accounts);
    const putBody: {
      message: string;
      content: string;
      branch: string;
      sha?: string;
    } = {
      message: `Sync customer database (${accounts.length} account${accounts.length === 1 ? '' : 's'})`,
      content: Buffer.from(source, 'utf8').toString('base64'),
      branch,
    };
    if (existingSha) {
      putBody.sha = existingSha;
    }

    const putRes = await fetchImpl(contentsUrl, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(putBody),
    });

    if (!putRes.ok) {
      return { synced: false, error: `GitHub commit failed (${putRes.status})` };
    }
    return { synced: true };
  } catch {
    return { synced: false, error: 'Network error while syncing customers to GitHub' };
  }
}

export function createCustomerStore(
  env: Record<string, string | undefined> = process.env,
  options: CustomerStoreOptions = {}
) {
  const sessionSecret =
    env.CUSTOMER_SESSION_SECRET?.trim() ||
    env.CMS_SESSION_SECRET?.trim() ||
    crypto.randomBytes(32).toString('hex');

  const storagePath = options.storageFilePath
    ? path.resolve(options.storageFilePath)
    : undefined;

  const fetchImpl = options.fetchImpl ?? fetch;

  const accountMap = new Map<string, StoredCustomerAccount>();

  const seedList = options.initialCustomers ?? CUSTOMERS_DB;
  for (const acc of seedList) {
    if (acc && typeof acc.id === 'string' && acc.passwordHash?.hash && acc.passwordHash?.salt) {
      accountMap.set(acc.id, { ...acc });
    }
  }

  if (storagePath && fs.existsSync(storagePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(storagePath, 'utf8')) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const acc = item as Partial<StoredCustomerAccount>;
          if (
            acc &&
            typeof acc.id === 'string' &&
            typeof acc.fullName === 'string' &&
            acc.passwordHash?.salt &&
            acc.passwordHash?.hash
          ) {
            const existing = accountMap.get(acc.id);
            const existingTs = existing ? Date.parse(existing.updatedAt || '') || 0 : 0;
            const incomingTs = Date.parse(acc.updatedAt || '') || 0;
            if (!existing || incomingTs >= existingTs) {
              accountMap.set(acc.id, {
                id: acc.id,
                fullName: acc.fullName,
                email: typeof acc.email === 'string' ? acc.email : '',
                phone: typeof acc.phone === 'string' ? acc.phone : '',
                address: typeof acc.address === 'string' ? acc.address : '',
                city: typeof acc.city === 'string' ? acc.city : '',
                membershipTier:
                  typeof acc.membershipTier === 'string' && acc.membershipTier
                    ? acc.membershipTier
                    : 'Customer',
                memberSince:
                  typeof acc.memberSince === 'string' && acc.memberSince
                    ? acc.memberSince
                    : 'Dec 2026',
                passwordHash: {
                  salt: acc.passwordHash.salt,
                  hash: acc.passwordHash.hash,
                },
                createdAt:
                  typeof acc.createdAt === 'string' ? acc.createdAt : new Date().toISOString(),
                updatedAt:
                  typeof acc.updatedAt === 'string' ? acc.updatedAt : new Date().toISOString(),
              });
            }
          }
        }
      }
    } catch {
      // Keep valid seeded records if saved JSON is malformed
    }
  }

  let accounts: StoredCustomerAccount[] = Array.from(accountMap.values());
  const revokedJtis = new Set<string>();
  const attemptsByIp = new Map<string, AttemptEntry>();

  const persistLocal = () => {
    if (!storagePath) return;
    try {
      fs.mkdirSync(path.dirname(storagePath), { recursive: true });
      fs.writeFileSync(storagePath, JSON.stringify(accounts, null, 2), 'utf8');
    } catch {
      // Ignore write failures in read-only runtimes
    }
  };

  const isRateLimited = (clientIp: string, nowMs: number): boolean => {
    const entry = attemptsByIp.get(clientIp);
    if (!entry) return false;
    if (nowMs >= entry.resetAt) {
      attemptsByIp.delete(clientIp);
      return false;
    }
    return entry.count >= MAX_AUTH_ATTEMPTS;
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

  const signToken = (
    customerId: string,
    nowMs = Date.now()
  ): { token: string; expiresAt: number } => {
    const expiresAt = nowMs + CUSTOMER_SESSION_TTL_MS;
    const payload: CustomerSessionPayload = {
      sub: customerId,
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

  const findByIdentity = (emailOrPhone: string): StoredCustomerAccount | undefined => {
    const clean = emailOrPhone.trim();
    if (!clean) return undefined;
    if (isEmail(clean)) {
      const targetEmail = normalizeEmail(clean);
      return accounts.find((acc) => normalizeEmail(acc.email) === targetEmail);
    }
    const targetDigits = normalizePhoneDigits(clean);
    if (targetDigits.length < 7) return undefined;
    return accounts.find((acc) => normalizePhoneDigits(acc.phone) === targetDigits);
  };

  const signupCustomer = async ({
    fullName,
    emailOrPhone,
    password,
    clientIp = 'local',
    nowMs = Date.now(),
  }: {
    fullName: string;
    emailOrPhone: string;
    password: string;
    clientIp?: string;
    nowMs?: number;
  }): Promise<CustomerAuthResult> => {
    if (isRateLimited(clientIp, nowMs)) {
      return {
        ok: false,
        status: 429,
        error: 'Too many attempts. Please wait 15 minutes before trying again.',
      };
    }

    const cleanName = typeof fullName === 'string' ? fullName.trim().slice(0, 100) : '';
    const cleanIdentifier = typeof emailOrPhone === 'string' ? emailOrPhone.trim().slice(0, 160) : '';

    if (cleanName.length < 2) {
      return { ok: false, status: 400, error: 'Please enter your full name.' };
    }

    const identifierIsEmail = isEmail(cleanIdentifier);
    const identifierIsPhone = !identifierIsEmail && isPhone(cleanIdentifier);

    if (!identifierIsEmail && !identifierIsPhone) {
      return {
        ok: false,
        status: 400,
        error: 'Please enter a valid email address or phone number.',
      };
    }

    if (typeof password !== 'string' || password.length < 6) {
      return {
        ok: false,
        status: 400,
        error: 'Password must be at least 6 characters long.',
      };
    }

    if (findByIdentity(cleanIdentifier)) {
      return {
        ok: false,
        status: 409,
        error: 'An account with this email or phone already exists. Please sign in instead.',
      };
    }

    const nowIso = new Date(nowMs).toISOString();
    const memberSince = new Date(nowMs).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });

    const created: StoredCustomerAccount = {
      id: `cust-${crypto.randomUUID().slice(0, 8)}`,
      fullName: cleanName,
      email: identifierIsEmail ? normalizeEmail(cleanIdentifier) : '',
      phone: identifierIsPhone ? cleanIdentifier : '',
      address: '',
      city: '',
      membershipTier: 'Customer',
      memberSince,
      passwordHash: hashPasswordScrypt(password),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    accounts = [created, ...accounts];
    persistLocal();
    clearAttempts(clientIp);

    const syncRes = await syncCustomersToGitHubIfConfigured(accounts, env, fetchImpl);
    const { token, expiresAt } = signToken(created.id, nowMs);

    return {
      ok: true,
      status: 201,
      token,
      expiresAt,
      customer: sanitizeCustomerProfile(created),
      githubSynced: syncRes.synced,
    };
  };

  const loginCustomer = ({
    emailOrPhone,
    password,
    clientIp = 'local',
    nowMs = Date.now(),
  }: {
    emailOrPhone: string;
    password: string;
    clientIp?: string;
    nowMs?: number;
  }): CustomerAuthResult => {
    if (isRateLimited(clientIp, nowMs)) {
      return {
        ok: false,
        status: 429,
        error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
      };
    }

    const cleanIdentifier = typeof emailOrPhone === 'string' ? emailOrPhone.trim() : '';
    if (!cleanIdentifier || (!isEmail(cleanIdentifier) && !isPhone(cleanIdentifier))) {
      return {
        ok: false,
        status: 400,
        error: 'Please enter a valid email address or phone number.',
      };
    }

    if (typeof password !== 'string' || password.length === 0) {
      return {
        ok: false,
        status: 400,
        error: 'Please enter your password.',
      };
    }

    const account = findByIdentity(cleanIdentifier);
    if (!account || !verifyPasswordScrypt(password, account.passwordHash)) {
      recordFailedAttempt(clientIp, nowMs);
      return {
        ok: false,
        status: 401,
        error: 'Invalid email/phone or password.',
      };
    }

    clearAttempts(clientIp);
    const { token, expiresAt } = signToken(account.id, nowMs);
    return {
      ok: true,
      status: 200,
      token,
      expiresAt,
      customer: sanitizeCustomerProfile(account),
    };
  };

  const verifyCustomerToken = (
    authHeader: string | undefined,
    nowMs = Date.now()
  ): { valid: true; payload: CustomerSessionPayload; customer: CustomerProfile } | { valid: false } => {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { valid: false };
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const parts = token.split('.');
    if (parts.length !== 2) return { valid: false };
    const [encodedPayload, providedSig] = parts;
    if (!encodedPayload || !providedSig) return { valid: false };

    const expectedSig = crypto
      .createHmac('sha256', sessionSecret)
      .update(encodedPayload)
      .digest('base64url');
    if (!timingSafeEqualStrings(providedSig, expectedSig)) {
      return { valid: false };
    }

    try {
      const parsed = JSON.parse(decodeBase64Url(encodedPayload)) as Partial<CustomerSessionPayload>;
      if (
        typeof parsed.sub !== 'string' ||
        typeof parsed.exp !== 'number' ||
        typeof parsed.iat !== 'number' ||
        typeof parsed.jti !== 'string'
      ) {
        return { valid: false };
      }
      if (parsed.exp <= nowMs || revokedJtis.has(parsed.jti)) {
        return { valid: false };
      }
      const account = accounts.find((a) => a.id === parsed.sub);
      if (!account) return { valid: false };

      return {
        valid: true,
        payload: {
          sub: parsed.sub,
          iat: parsed.iat,
          exp: parsed.exp,
          jti: parsed.jti,
        },
        customer: sanitizeCustomerProfile(account),
      };
    } catch {
      return { valid: false };
    }
  };

  const updateCustomerProfile = async (
    customerId: string,
    updates: {
      fullName?: string;
      email?: string;
      phone?: string;
      address?: string;
      city?: string;
    }
  ): Promise<CustomerAuthResult> => {
    const index = accounts.findIndex((a) => a.id === customerId);
    if (index < 0) {
      return { ok: false, status: 404, error: 'Customer account not found.' };
    }

    const current = accounts[index];
    const nextName =
      typeof updates.fullName === 'string'
        ? updates.fullName.trim().slice(0, 100)
        : current.fullName;
    const nextEmail =
      typeof updates.email === 'string'
        ? updates.email.trim().slice(0, 160).toLowerCase()
        : current.email;
    const nextPhone =
      typeof updates.phone === 'string'
        ? updates.phone.trim().slice(0, 30)
        : current.phone;
    const nextAddress =
      typeof updates.address === 'string'
        ? updates.address.trim().slice(0, 240)
        : current.address;
    const nextCity =
      typeof updates.city === 'string'
        ? updates.city.trim().slice(0, 80)
        : current.city;

    if (nextName.length < 2) {
      return { ok: false, status: 400, error: 'Please enter your full name.' };
    }
    if (!nextEmail && !nextPhone) {
      return { ok: false, status: 400, error: 'Provide at least an email or phone number.' };
    }
    if (nextEmail && !isEmail(nextEmail)) {
      return { ok: false, status: 400, error: 'Please enter a valid email address.' };
    }
    if (nextPhone && !isPhone(nextPhone)) {
      return { ok: false, status: 400, error: 'Please enter a valid phone number.' };
    }

    // Prevent hijacking another customer's verified email or phone
    if (
      nextEmail &&
      accounts.some(
        (a) => a.id !== customerId && a.email && normalizeEmail(a.email) === normalizeEmail(nextEmail)
      )
    ) {
      return { ok: false, status: 409, error: 'Another account is already using this email.' };
    }
    const nextDigits = normalizePhoneDigits(nextPhone);
    if (
      nextDigits.length >= 7 &&
      accounts.some(
        (a) => a.id !== customerId && normalizePhoneDigits(a.phone) === nextDigits
      )
    ) {
      return { ok: false, status: 409, error: 'Another account is already using this phone number.' };
    }

    const updated: StoredCustomerAccount = {
      ...current,
      fullName: nextName,
      email: nextEmail,
      phone: nextPhone,
      address: nextAddress,
      city: nextCity,
      updatedAt: new Date().toISOString(),
    };

    accounts = [...accounts.slice(0, index), updated, ...accounts.slice(index + 1)];
    persistLocal();

    const syncRes = await syncCustomersToGitHubIfConfigured(accounts, env, fetchImpl);

    return {
      ok: true,
      status: 200,
      customer: sanitizeCustomerProfile(updated),
      githubSynced: syncRes.synced,
    };
  };

  const logoutCustomer = (authHeader: string | undefined): { ok: true } => {
    const verified = verifyCustomerToken(authHeader);
    if (verified.valid) {
      revokedJtis.add(verified.payload.jti);
    }
    return { ok: true };
  };

  const listPublicAdminCustomers = (): CustomerProfile[] =>
    accounts.map((acc) => sanitizeCustomerProfile(acc));

  const listStoredAccounts = (): StoredCustomerAccount[] =>
    accounts.map((acc) => ({
      ...acc,
      passwordHash: { ...acc.passwordHash },
    }));

  const isServerGitHubConfigured = (): boolean => {
    const token = (env.GITHUB_TOKEN ?? '').trim();
    const repo = (env.GITHUB_REPO ?? '').trim();
    return Boolean(token && /^[^/\s]+\/[^/\s]+$/.test(repo.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '')));
  };

  const deleteCustomerAccount = async (
    customerId: string
  ): Promise<{
    ok: boolean;
    status: number;
    deletedId?: string;
    error?: string;
    githubSynced?: boolean;
  }> => {
    const cleanId = customerId.trim();
    if (!cleanId) {
      return { ok: false, status: 400, error: 'Customer ID is required.' };
    }
    const existing = accounts.find((a) => a.id === cleanId);
    if (!existing) {
      return { ok: false, status: 404, error: 'Customer account not found.' };
    }
    accounts = accounts.filter((a) => a.id !== cleanId);
    persistLocal();
    const syncRes = await syncCustomersToGitHubIfConfigured(accounts, env, fetchImpl);
    return {
      ok: true,
      status: 200,
      deletedId: cleanId,
      githubSynced: syncRes.synced,
    };
  };

  const upsertGoogleCustomer = async ({
    email,
    fullName,
    nowMs = Date.now(),
  }: {
    email: string;
    fullName: string;
    nowMs?: number;
  }): Promise<CustomerAuthResult> => {
    const cleanEmail = typeof email === 'string' ? normalizeEmail(email).slice(0, 160) : '';
    if (!cleanEmail || !isEmail(cleanEmail)) {
      return {
        ok: false,
        status: 400,
        error: 'A valid Google email address is required.',
      };
    }

    const cleanName =
      (typeof fullName === 'string' ? fullName.trim() : '') ||
      cleanEmail.split('@')[0]?.replace(/[._-]+/g, ' ') ||
      'Customer';

    const existingIndex = accounts.findIndex(
      (acc) => acc.email && normalizeEmail(acc.email) === cleanEmail
    );

    if (existingIndex >= 0) {
      const existing = accounts[existingIndex];
      const nextAccount =
        existing.fullName && existing.fullName.trim().length >= 2
          ? existing
          : {
              ...existing,
              fullName: cleanName.slice(0, 100),
              updatedAt: new Date(nowMs).toISOString(),
            };
      if (nextAccount !== existing) {
        accounts = [
          ...accounts.slice(0, existingIndex),
          nextAccount,
          ...accounts.slice(existingIndex + 1),
        ];
        persistLocal();
      }
      const { token, expiresAt } = signToken(nextAccount.id, nowMs);
      return {
        ok: true,
        status: 200,
        token,
        expiresAt,
        customer: sanitizeCustomerProfile(nextAccount),
      };
    }

    const nowIso = new Date(nowMs).toISOString();
    const memberSince = new Date(nowMs).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });

    const created: StoredCustomerAccount = {
      id: `cust-${crypto.randomUUID().slice(0, 8)}`,
      fullName: cleanName.slice(0, 100),
      email: cleanEmail,
      phone: '',
      address: '',
      city: '',
      membershipTier: 'Customer',
      memberSince,
      // Store an unguessable random scrypt hash so password login stays locked unless set explicitly
      passwordHash: hashPasswordScrypt(crypto.randomBytes(32).toString('hex')),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    accounts = [created, ...accounts];
    persistLocal();

    const syncRes = await syncCustomersToGitHubIfConfigured(accounts, env, fetchImpl);
    const { token, expiresAt } = signToken(created.id, nowMs);

    return {
      ok: true,
      status: 201,
      token,
      expiresAt,
      customer: sanitizeCustomerProfile(created),
      githubSynced: syncRes.synced,
    };
  };

  return {
    signupCustomer,
    loginCustomer,
    upsertGoogleCustomer,
    verifyCustomerToken,
    updateCustomerProfile,
    deleteCustomerAccount,
    logoutCustomer,
    listPublicAdminCustomers,
    listStoredAccounts,
    isServerGitHubConfigured,
  };
}
