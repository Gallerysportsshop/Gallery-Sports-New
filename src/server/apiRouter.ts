import express from 'express';
import path from 'node:path';
import {
  type CourierCarrierId,
  type PublicTrackOrderSummary,
  normalizeBdPhoneNumber,
  normalizeOrderId,
} from '../data/orderStatusCore.ts';
import {
  type ManagerPermissionMap,
  type PermissionAreaId,
  type PermissionLevel,
} from '../data/peopleRoleLogic.ts';
import {
  REMEMBER_ME_SESSION_TTL_MS,
  type SessionRole,
  createCmsAuthService,
  getAllowedAdminEmails,
  timingSafeEqualStrings,
} from './cmsAuth.ts';
import { createContactMailer } from './contactMailer.ts';
import {
  normalizeLoyaltyEmail,
  phonesMatchForLoyalty,
  sanitizeRedeemPointsInput,
} from '../data/loyaltyLogic.ts';
import { createCustomerStore } from './customerStore.ts';
import { createLoyaltyStore } from './loyaltyStore.ts';
import { createTeamMailer } from './teamMailer.ts';
import {
  AuthPersistenceError,
  type AuthStorageAdapter,
  createKeyedFileAliasAdapter,
  resolveAuthStorage,
} from './teamPersistence.ts';
import {
  type PrimaryOwnerSummary,
  createTeamStore,
  getTeamRoleLabel,
  isValidTeamRole,
} from './teamStore.ts';
import { verifyFirebaseIdToken } from './firebaseVerify.ts';
import {
  ADMIN_ACCESS_DENIED_MESSAGE,
  GOOGLE_CALLBACK_PATH,
  GOOGLE_HANDOFF_COOKIE,
  GOOGLE_STATE_COOKIE,
  type GoogleOAuthPortal,
  buildGoogleAuthorizeUrl,
  consumeGoogleOAuthState,
  consumeOAuthHandoff,
  createGoogleOAuthState,
  createOAuthHandoff,
  exchangeGoogleCodeForUser,
  getCookieFromRequest,
  isAllowedOAuthOrigin,
  isGoogleOAuthConfigured,
  renderGoogleOAuthCallbackHtml,
} from './googleOAuth.ts';
import { createLogisticsConfigStore } from './logisticsConfigStore.ts';
import { createOrderStore, isValidOrderStatusInput } from './orderStore.ts';
import { createPathaoCourierClient } from './pathaoCourier.ts';
import { createRedxCourierClient } from './redxClient.ts';
import { createReviewsStore } from './reviewsStore.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  resolveLegacyRedirectSlug,
  resolveSiteOrigin,
} from './seoAndRedirects.ts';
import { createWhatsAppNotifier } from './whatsappNotifier.ts';

export interface ApiAppOptions {
  dataDir: string;
  requireDurableAuthStorage?: boolean;
  authStorageAdapter?: AuthStorageAdapter;
  authStorageEnv?: Record<string, string | undefined>;
}

export function registerApiRoutes(
  app: express.Express,
  options: ApiAppOptions
): void {
  const safeDataDir = path.resolve(options.dataDir);
  const ordersFilePath = path.resolve(safeDataDir, 'orders.json');
  const customersFilePath = path.resolve(safeDataDir, 'customers.json');
  const contactFilePath = path.resolve(safeDataDir, 'contact-inquiries.json');
  const logisticsFilePath = path.resolve(safeDataDir, 'logistics-secrets.json');
  const reviewsFilePath = path.resolve(safeDataDir, 'reviews.json');

  const runtimeAuthEnv = options.authStorageEnv ?? process.env;
  const authStorage = options.authStorageAdapter
    ? {
        mode:
          options.authStorageAdapter.kind === 'supabase-postgres'
            ? ('supabase-postgres' as const)
            : options.authStorageAdapter.kind === 'local-file'
            ? ('local-file' as const)
            : ('unconfigured-durable' as const),
        durable: options.authStorageAdapter.durable,
        locationLabel:
          options.authStorageAdapter.kind === 'supabase-postgres'
            ? 'Supabase Postgres (durable shared store · server-only)'
            : options.authStorageAdapter.kind === 'local-file'
            ? `Local server disk (${safeDataDir})`
            : 'Not configured (Supabase env vars missing; /tmp disabled for auth)',
        adapter: options.authStorageAdapter,
      }
    : resolveAuthStorage({
        dataDir: safeDataDir,
        requireDurable: options.requireDurableAuthStorage,
        env: runtimeAuthEnv,
      });

  const authService = createCmsAuthService(runtimeAuthEnv, {
    storageAdapter: createKeyedFileAliasAdapter(authStorage.adapter, {
      'cms-auth': 'cms-auth',
      'cms-revoked-jtis': 'cms-revoked-jtis',
    }),
  });
  const teamStore = createTeamStore({
    storageAdapter: createKeyedFileAliasAdapter(authStorage.adapter, {
      'team-store': 'team-store',
    }),
  });
  const teamMailer = createTeamMailer(process.env);
  const orderStore = createOrderStore({
    storageFilePath: ordersFilePath,
  });
  const reviewsStore = createReviewsStore({
    storageFilePath: reviewsFilePath,
  });
  const customerStore = createCustomerStore(process.env, {
    storageFilePath: customersFilePath,
  });
  const loyaltyStore = createLoyaltyStore({
    dataDir: safeDataDir,
    requireDurable: options.requireDurableAuthStorage,
    env: runtimeAuthEnv,
  });
  const logisticsConfigStore = createLogisticsConfigStore({
    storageFilePath: logisticsFilePath,
    env: process.env,
  });

  const stripInternalOrderFields = <T extends { loyaltyCustomerKey?: string }>(order: T): Omit<T, 'loyaltyCustomerKey'> => {
    const copy = { ...order };
    delete copy.loyaltyCustomerKey;
    return copy;
  };
  const whatsappNotifier = createWhatsAppNotifier(process.env);
  const pathaoCourier = createPathaoCourierClient(() =>
    logisticsConfigStore.getPathaoRuntimeEnv()
  );
  const redxCourier = createRedxCourierClient(() =>
    logisticsConfigStore.getRedxRuntimeConfig()
  );
  const contactMailer = createContactMailer(process.env, {
    storageFilePath: contactFilePath,
  });

  app.set('trust proxy', 1);
  app.use('/api/webhooks/pathao', express.text({ type: '*/*', limit: '100kb' }));
  app.use('/api/webhooks/redx', express.text({ type: '*/*', limit: '100kb' }));
  // Higher body limit strictly for verified-buyer review photo uploads (still strictly validated & capped at 1.5MB decoded)
  app.use('/api/reviews/submit', express.json({ limit: '2.5mb' }));
  app.use((req, res, next) => {
    if (req.path === '/api/reviews/submit') {
      next();
      return;
    }
    express.json({
      limit: '100kb',
      verify: (verifyReq, _res, buf) => {
        (verifyReq as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })(req, res, next);
  });
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    const parserErr = err as { type?: string; status?: number } | null;
    if (parserErr?.type === 'entity.too.large' && req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(413).json({
        error: 'Order request is too large. Remove embedded image data and try again.',
      });
      return;
    }
    if (parserErr?.type === 'entity.parse.failed' && req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(400).json({ error: 'Invalid JSON in request body.' });
      return;
    }
    next(err);
  });

  const handleAuthPersistenceError = (res: express.Response, err: unknown): boolean => {
    if (err instanceof AuthPersistenceError) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(err.status).json({ error: err.message, code: err.code });
      return true;
    }
    return false;
  };

  // Lightweight keep-alive endpoint to keep free-tier Supabase Postgres active.
  // Returns { ok: true } with zero auth/member/table data exposed.
  app.get('/api/health/supabase-ping', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const expectedSecret = (runtimeAuthEnv.KEEPALIVE_SECRET ?? '').trim();
    if (expectedSecret.length > 0) {
      const headerSecret =
        typeof req.headers['x-keepalive-secret'] === 'string'
          ? req.headers['x-keepalive-secret'].trim()
          : '';
      const authHeader =
        typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
      const bearerSecret = authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : '';
      const provided = headerSecret || bearerSecret;
      if (!provided || !timingSafeEqualStrings(provided, expectedSecret)) {
        res.status(401).json({ ok: false, error: 'Unauthorized.' });
        return;
      }
    }

    if (!authStorage.adapter.ping) {
      res.status(503).json({ ok: false, error: 'Supabase Postgres is not configured.' });
      return;
    }

    try {
      await authStorage.adapter.ping();
      res.status(200).json({ ok: true });
    } catch {
      res.status(503).json({ ok: false, error: 'Supabase keep-alive query failed.' });
    }
  });

  // Ensure durable auth/team stores are hydrated before any auth or protected admin route executes
  const AUTH_HYDRATION_PREFIXES = [
    '/api/cms-auth',
    '/api/admin',
    '/api/auth/google',
    '/api/orders',
    '/api/logistics',
    '/api/reviews/admin',
    '/api/customers',
  ];
  app.use((req, res, next) => {
    if (!AUTH_HYDRATION_PREFIXES.some((prefix) => req.path === prefix || req.path.startsWith(`${prefix}/`))) {
      next();
      return;
    }
    Promise.all([authService.ensureLoaded(), teamStore.ensureLoaded()])
      .then(() => next())
      .catch((err) => {
        if (handleAuthPersistenceError(res, err)) return;
        next(err);
      });
  });

  const buildReviewInviteUrls = (req: express.Request, orderId: string, token: string, phone?: string) => {
    const origin = resolveSiteOrigin(req.get('host'), req.protocol);
    const relativePath = `/review?token=${encodeURIComponent(token)}`;
    const shareUrl = `${origin}${relativePath}`;
    const digits = (phone ?? '').replace(/\D+/g, '');
    const waNumber = digits.startsWith('01') && digits.length === 11
      ? `88${digits}`
      : digits.startsWith('8801')
      ? digits
      : '';
    const message = `Thank you for ordering from Gallery Sports (Order #${orderId}). Please share your verified review here: ${shareUrl}`;
    const whatsappShareUrl = waNumber
      ? `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;
    return { token, relativePath, shareUrl, whatsappShareUrl };
  };

  // Dynamic robots.txt, sitemap.xml, and 301 redirects from legacy product IDs to clean slugs
  app.get('/robots.txt', (req, res) => {
    const origin = resolveSiteOrigin(req.get('host'), req.protocol);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = resolveSiteOrigin(req.get('host'), req.protocol);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(buildSitemapXml(origin));
  });

  app.get('/shop/:slugOrId', (req, res, next) => {
    const rawSlug = req.params.slugOrId ?? '';
    const canonicalSlug = resolveLegacyRedirectSlug(rawSlug);
    if (canonicalSlug) {
      const qsIndex = req.originalUrl.indexOf('?');
      const query = qsIndex >= 0 ? req.originalUrl.slice(qsIndex) : '';
      res.redirect(301, `/shop/${encodeURIComponent(canonicalSlug)}${query}`);
      return;
    }
    next();
  });

  const getClientIp = (req: express.Request): string =>
    req.ip || req.socket?.remoteAddress || 'unknown';

  const CMS_SESSION_COOKIE = 'gs_cms_session';

  const isHttpsRequest = (req: express.Request): boolean => {
    const xfProto = req.headers['x-forwarded-proto'];
    if (typeof xfProto === 'string') {
      const first = xfProto.split(',')[0]?.trim().toLowerCase();
      if (first === 'https') return true;
    }
    return Boolean(req.secure || req.protocol === 'https' || process.env.NODE_ENV === 'production');
  };

  const appendCmsSessionCookie = (
    req: express.Request,
    res: express.Response,
    token: string,
    rememberMe: boolean
  ): void => {
    const parts = [`${CMS_SESSION_COOKIE}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly'];
    if (isHttpsRequest(req)) {
      parts.push('Secure', 'SameSite=None', 'Partitioned');
    } else {
      parts.push('SameSite=Lax');
    }
    if (rememberMe) {
      parts.push(`Max-Age=${Math.floor(REMEMBER_ME_SESSION_TTL_MS / 1000)}`);
    }
    res.append('Set-Cookie', parts.join('; '));
  };

  const clearCmsSessionCookie = (req: express.Request, res: express.Response): void => {
    const parts = [`${CMS_SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
    if (isHttpsRequest(req)) {
      parts.push('Secure', 'SameSite=None', 'Partitioned');
    } else {
      parts.push('SameSite=Lax');
    }
    res.append('Set-Cookie', parts.join('; '));
  };

  const isSameOrAllowedMutationOrigin = (req: express.Request): boolean => {
    const method = req.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return true;
    }
    const rawOrigin = req.headers.origin;
    const rawReferer = req.headers.referer;
    const candidate =
      typeof rawOrigin === 'string' && rawOrigin.trim().length > 0
        ? rawOrigin.trim()
        : typeof rawReferer === 'string' && rawReferer.trim().length > 0
        ? rawReferer.trim()
        : '';
    if (!candidate) return false;
    try {
      const parsed = new URL(candidate);
      const reqHost = (req.get('host') || '').trim().toLowerCase();
      if (reqHost && parsed.host.toLowerCase() === reqHost) {
        return true;
      }
      if (isAllowedOAuthOrigin(parsed.origin, process.env)) {
        return true;
      }
      if (
        process.env.NODE_ENV !== 'production' &&
        /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(parsed.host)
      ) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const PERMISSION_RANK: Record<PermissionLevel, number> = {
    hidden: 0,
    view: 1,
    edit: 2,
  };

  const resolveEffectivePermission = (
    role: SessionRole,
    permissions: ManagerPermissionMap,
    area: PermissionAreaId | 'team-roles' | 'settings-billing'
  ): PermissionLevel => {
    if (role === 'owner') return 'edit';
    if (area === 'team-roles' || area === 'settings-billing') return 'hidden';
    const raw = permissions[area] ?? 'hidden';
    if (role === 'viewer' && raw === 'edit') return 'view';
    if (area === 'home' && raw === 'edit') return 'view';
    return raw;
  };

  const verifyAdminRequest = (req: express.Request) => {
    let rawToken = '';
    let verified: ReturnType<typeof authService.verifyToken> = { valid: false };

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      rawToken = req.headers.authorization.slice('Bearer '.length).trim();
      verified = authService.verifyBearerToken(req.headers.authorization);
      if (!verified.valid) {
        return { valid: false as const };
      }
    } else {
      const cookieToken = getCookieFromRequest(req, CMS_SESSION_COOKIE);
      if (!cookieToken) {
        return { valid: false as const };
      }
      if (!isSameOrAllowedMutationOrigin(req)) {
        return { valid: false as const };
      }
      rawToken = cookieToken;
      verified = authService.verifyToken(cookieToken);
      if (!verified.valid) {
        return { valid: false as const };
      }
    }

    const tokenRole: SessionRole = verified.payload.role ?? 'owner';
    if (tokenRole === 'owner') {
      const ownerInvite = teamStore.findPrimaryOwnerInviteByEmail(verified.payload.sub);
      if (
        ownerInvite?.passwordHash &&
        typeof ownerInvite.tokenVersion === 'number' &&
        typeof verified.payload.tv === 'number' &&
        verified.payload.tv !== ownerInvite.tokenVersion
      ) {
        return { valid: false as const };
      }
      return {
        valid: true as const,
        payload: verified.payload,
        token: rawToken,
        role: 'owner' as SessionRole,
        name: ownerInvite?.name || verified.payload.name || '',
        mustChangePassword: false,
        permissions: teamStore.getManagerPermissions(),
      };
    }

    // Re-validate non-owner team member live against teamStore on every request
    const member = teamStore.findByEmail(verified.payload.sub);
    if (
      !member ||
      member.status !== 'active' ||
      member.tokenVersion !== verified.payload.tv
    ) {
      return { valid: false as const };
    }
    teamStore.touchLastActive(member.email);
    return {
      valid: true as const,
      payload: verified.payload,
      token: rawToken,
      role: member.role as SessionRole,
      name: member.name,
      mustChangePassword: Boolean(member.mustChangePassword),
      permissions: teamStore.getManagerPermissions(),
    };
  };

  type VerifiedAdminSession = Extract<ReturnType<typeof verifyAdminRequest>, { valid: true }>;

  const requireOwner = (
    req: express.Request,
    res: express.Response
  ): VerifiedAdminSession | null => {
    const verified = verifyAdminRequest(req);
    if (!verified.valid) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return null;
    }
    if (verified.mustChangePassword) {
      res.status(403).json({
        error: 'Please change your temporary password before accessing the admin portal.',
        mustChangePassword: true,
      });
      return null;
    }
    if (verified.role !== 'owner') {
      res.status(403).json({
        error: 'Forbidden. This action is restricted to the Store Owner.',
      });
      return null;
    }
    return verified;
  };

  const requireAnyAreaAccess = (
    req: express.Request,
    res: express.Response,
    checks: { area: PermissionAreaId; minLevel: Exclude<PermissionLevel, 'hidden'> }[]
  ): VerifiedAdminSession | null => {
    const verified = verifyAdminRequest(req);
    if (!verified.valid) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return null;
    }
    if (verified.mustChangePassword) {
      res.status(403).json({
        error: 'Please change your temporary password before accessing the admin portal.',
        mustChangePassword: true,
      });
      return null;
    }
    if (verified.role === 'owner') {
      return verified;
    }
    const allowed = checks.some((check) => {
      const level = resolveEffectivePermission(verified.role, verified.permissions, check.area);
      return PERMISSION_RANK[level] >= PERMISSION_RANK[check.minLevel];
    });
    if (!allowed) {
      res.status(403).json({
        error: 'Forbidden. Your current role does not have permission for this action.',
      });
      return null;
    }
    return verified;
  };

  const buildCmsActionUrl = (
    req: express.Request,
    type: 'invite' | 'reset',
    token: string
  ): string => {
    const origin = resolveSiteOrigin(req.get('host'), req.protocol);
    return `${origin}/cms?${type}=${encodeURIComponent(token)}`;
  };

  app.get('/api/cms-auth/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(authService.getStatus());
  });

  app.post('/api/cms-auth/claim', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      email?: unknown;
      password?: unknown;
      confirmPassword?: unknown;
      rememberMe?: unknown;
    };
    const rememberMe = Boolean(body.rememberMe);
    try {
      const result = authService.claimAdminPassword({
        email: typeof body.email === 'string' ? body.email : '',
        password: typeof body.password === 'string' ? body.password : '',
        confirmPassword: typeof body.confirmPassword === 'string' ? body.confirmPassword : '',
        clientIp: getClientIp(req),
        rememberMe,
      });

      if (!result.ok || !result.token) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      await authService.flushClaimedRecord();
      appendCmsSessionCookie(req, res, result.token, rememberMe);
      res.status(result.status).json({
        token: result.token,
        email: result.email,
        expiresAt: result.expiresAt,
        rememberMe,
        role: 'owner',
        mustChangePassword: false,
        permissions: teamStore.getManagerPermissions(),
      });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to save admin password.' });
    }
  });

  app.post('/api/cms-auth/login', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      email?: unknown;
      password?: unknown;
      rememberMe?: unknown;
    };
    const rememberMe = Boolean(body.rememberMe);
    const rawEmail = typeof body.email === 'string' ? body.email : '';
    const rawPassword = typeof body.password === 'string' ? body.password : '';
    const clientIp = getClientIp(req);
    const nowMs = Date.now();

    if (authService.isRateLimited(clientIp, nowMs)) {
      res.status(429).json({
        error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    // 1. Always check an individual team member record FIRST (even if email is on the allowlist),
    //    returning that user's actual stored role and never falling through to the shared owner password.
    const existingMember = teamStore.findByEmail(rawEmail);
    if (existingMember) {
      const memberCheck = teamStore.verifyMemberLogin(rawEmail, rawPassword, nowMs);
      if (!memberCheck.ok) {
        authService.recordFailedAttempt(clientIp, nowMs);
        res.status(memberCheck.status).json({ error: memberCheck.error });
        return;
      }

      await teamStore.persistAsync({ bestEffort: true });
      authService.clearAttempts(clientIp);
      const { token, expiresAt } = authService.signTeamSessionToken({
        email: memberCheck.member.email,
        role: memberCheck.member.role,
        tokenVersion: memberCheck.member.tokenVersion,
        mustChangePassword: memberCheck.member.mustChangePassword,
        name: memberCheck.member.name,
        nowMs,
        rememberMe,
      });

      appendCmsSessionCookie(req, res, token, rememberMe);
      res.status(200).json({
        token,
        email: memberCheck.member.email,
        expiresAt,
        rememberMe,
        role: memberCheck.member.role,
        name: memberCheck.member.name,
        mustChangePassword: memberCheck.member.mustChangePassword,
        permissions: teamStore.getManagerPermissions(),
      });
      return;
    }

    // 2. Check an individual primary owner password record next.
    //    If one exists, strictly validate against that owner's own password hash (no fallback).
    const ownerInvite = teamStore.findPrimaryOwnerInviteByEmail(rawEmail);
    if (ownerInvite?.passwordHash) {
      const ownerPasswordOk = teamStore.verifyPrimaryOwnerOwnPassword(rawEmail, rawPassword, nowMs);
      if (!ownerPasswordOk) {
        authService.recordFailedAttempt(clientIp, nowMs);
        res.status(401).json({ error: 'Access denied. Invalid email or password.' });
        return;
      }

      await teamStore.persistAsync({ bestEffort: true });
      const ownerSession = authService.issueOAuthSession({
        email: ownerInvite.email,
        clientIp,
        nowMs,
        rememberMe,
        ownerTokenVersion: ownerInvite.tokenVersion ?? 1,
        name: ownerInvite.name,
      });
      if (!ownerSession.ok || !ownerSession.token) {
        res.status(ownerSession.status).json({ error: ownerSession.error });
        return;
      }

      appendCmsSessionCookie(req, res, ownerSession.token, rememberMe);
      res.status(200).json({
        token: ownerSession.token,
        email: ownerSession.email,
        expiresAt: ownerSession.expiresAt,
        rememberMe,
        role: 'owner',
        ...(ownerInvite.name ? { name: ownerInvite.name } : {}),
        mustChangePassword: false,
        permissions: teamStore.getManagerPermissions(),
      });
      return;
    }

    // 3. Only when no individual member or primary-owner password record exists,
    //    allow bootstrap/allowlisted owner login via CMS_ADMIN_PASSWORD or claimed setup password.
    if (authService.isOwnerEmail(rawEmail)) {
      const result = authService.login({
        email: rawEmail,
        password: rawPassword,
        clientIp,
        nowMs,
        rememberMe,
      });

      if (!result.ok || !result.token) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      appendCmsSessionCookie(req, res, result.token, rememberMe);
      res.status(result.status).json({
        token: result.token,
        email: result.email,
        expiresAt: result.expiresAt,
        rememberMe,
        role: 'owner',
        mustChangePassword: false,
        permissions: teamStore.getManagerPermissions(),
      });
      return;
    }

    authService.recordFailedAttempt(clientIp, nowMs);
    res.status(401).json({ error: 'Access denied. Invalid email or password.' });
  });

  app.get('/api/cms-auth/token-info', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = getClientIp(req);
    if (authService.isRateLimited(clientIp, Date.now())) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
      return;
    }
    const rawType = req.query.type === 'reset' ? 'reset' : req.query.type === 'invite' ? 'invite' : '';
    const rawToken = typeof req.query.token === 'string' ? req.query.token : '';
    if (!rawType || !rawToken) {
      res.status(400).json({ error: 'Invalid link parameters.' });
      return;
    }
    const result = teamStore.inspectActionToken(rawType, rawToken);
    if (!result.ok) {
      authService.recordFailedAttempt(clientIp, Date.now());
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/cms-auth/accept-invite', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = getClientIp(req);
    const nowMs = Date.now();
    if (authService.isRateLimited(clientIp, nowMs)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
      return;
    }
    const body = (req.body ?? {}) as {
      token?: unknown;
      email?: unknown;
      password?: unknown;
      confirmPassword?: unknown;
      rememberMe?: unknown;
    };
    try {
      const result = teamStore.acceptInvite({
        token: typeof body.token === 'string' ? body.token : '',
        email: typeof body.email === 'string' ? body.email : '',
        password: typeof body.password === 'string' ? body.password : '',
        confirmPassword: typeof body.confirmPassword === 'string' ? body.confirmPassword : '',
        nowMs,
      });
      if (!result.ok) {
        if (result.status === 403 || result.status === 404) {
          authService.recordFailedAttempt(clientIp, nowMs);
        }
        res.status(result.status).json({ error: result.error });
        return;
      }

      if (result.isPrimaryOwner && !authService.isOwnerEmail(result.email)) {
        teamStore.rollbackUnsaved();
        res.status(403).json({
          error: 'Access denied. This email is not an authorized primary owner.',
        });
        return;
      }

      // Persist password hash durably BEFORE issuing any session token
      await teamStore.persistAsync();

      authService.clearAttempts(clientIp);
      const rememberMe = Boolean(body.rememberMe);
      if (result.isPrimaryOwner) {
        const ownerSession = authService.issueOAuthSession({
          email: result.email,
          clientIp,
          nowMs,
          rememberMe,
          ownerTokenVersion: result.tokenVersion,
          name: result.name,
        });
        if (!ownerSession.ok || !ownerSession.token) {
          res.status(ownerSession.status).json({ error: ownerSession.error });
          return;
        }
        appendCmsSessionCookie(req, res, ownerSession.token, rememberMe);
        res.status(200).json({
          token: ownerSession.token,
          email: ownerSession.email,
          expiresAt: ownerSession.expiresAt,
          rememberMe,
          role: 'owner',
          name: result.name,
          mustChangePassword: false,
          permissions: teamStore.getManagerPermissions(),
        });
        return;
      }

      const { token, expiresAt } = authService.signTeamSessionToken({
        email: result.member.email,
        role: result.member.role,
        tokenVersion: result.member.tokenVersion,
        mustChangePassword: false,
        name: result.member.name,
        nowMs,
        rememberMe,
      });
      appendCmsSessionCookie(req, res, token, rememberMe);
      res.status(200).json({
        token,
        email: result.member.email,
        expiresAt,
        rememberMe,
        role: result.member.role,
        name: result.member.name,
        mustChangePassword: false,
        permissions: teamStore.getManagerPermissions(),
      });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to save account credentials.' });
    }
  });

  app.post('/api/cms-auth/reset-password', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientIp = getClientIp(req);
    const nowMs = Date.now();
    if (authService.isRateLimited(clientIp, nowMs)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes and try again.' });
      return;
    }
    const body = (req.body ?? {}) as {
      token?: unknown;
      email?: unknown;
      password?: unknown;
      confirmPassword?: unknown;
      rememberMe?: unknown;
    };
    try {
      const result = teamStore.completePasswordReset({
        token: typeof body.token === 'string' ? body.token : '',
        email: typeof body.email === 'string' ? body.email : '',
        password: typeof body.password === 'string' ? body.password : '',
        confirmPassword: typeof body.confirmPassword === 'string' ? body.confirmPassword : '',
        nowMs,
      });
      if (!result.ok) {
        if (result.status === 403 || result.status === 404) {
          authService.recordFailedAttempt(clientIp, nowMs);
        }
        res.status(result.status).json({ error: result.error });
        return;
      }

      await teamStore.persistAsync();
      authService.clearAttempts(clientIp);
      const rememberMe = Boolean(body.rememberMe);
      const { token, expiresAt } = authService.signTeamSessionToken({
        email: result.member.email,
        role: result.member.role,
        tokenVersion: result.member.tokenVersion,
        mustChangePassword: false,
        name: result.member.name,
        nowMs,
        rememberMe,
      });
      appendCmsSessionCookie(req, res, token, rememberMe);
      res.status(200).json({
        token,
        email: result.member.email,
        expiresAt,
        rememberMe,
        role: result.member.role,
        name: result.member.name,
        mustChangePassword: false,
        permissions: teamStore.getManagerPermissions(),
      });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to save new password.' });
    }
  });

  app.post('/api/cms-auth/change-password', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = verifyAdminRequest(req);
    if (!verified.valid) {
      res.status(401).json({ error: 'Please sign in first.' });
      return;
    }
    if (verified.role === 'owner') {
      res.status(400).json({
        error: 'Store owner passwords are managed via invite/reset link or CMS_ADMIN_PASSWORD.',
      });
      return;
    }
    const body = (req.body ?? {}) as {
      currentPassword?: unknown;
      newPassword?: unknown;
      confirmPassword?: unknown;
    };
    try {
      const result = teamStore.changePassword({
        email: verified.payload.sub,
        currentPassword: typeof body.currentPassword === 'string' ? body.currentPassword : '',
        newPassword: typeof body.newPassword === 'string' ? body.newPassword : '',
        confirmPassword: typeof body.confirmPassword === 'string' ? body.confirmPassword : '',
        requireCurrentPassword: !verified.mustChangePassword,
      });
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      await teamStore.persistAsync();
      const { token, expiresAt } = authService.signTeamSessionToken({
        email: result.member.email,
        role: result.member.role,
        tokenVersion: result.member.tokenVersion,
        mustChangePassword: false,
        name: result.member.name,
      });
      appendCmsSessionCookie(req, res, token, false);
      res.status(200).json({
        token,
        email: result.member.email,
        expiresAt,
        role: result.member.role,
        name: result.member.name,
        mustChangePassword: false,
        permissions: teamStore.getManagerPermissions(),
      });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to save password change.' });
    }
  });

  app.get('/api/cms-auth/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = verifyAdminRequest(req);
    if (!verified.valid) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      email: verified.payload.sub,
      expiresAt: verified.payload.exp,
      token: verified.token,
      role: verified.role,
      name: verified.name,
      mustChangePassword: verified.mustChangePassword,
      permissions: verified.permissions,
    });
  });

  app.post('/api/cms-auth/logout', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cookieToken = getCookieFromRequest(req, CMS_SESSION_COOKIE);
    try {
      const result = authService.logout(req.headers.authorization, cookieToken);
      await authService.flushRevokedJtis();
      clearCmsSessionCookie(req, res);
      res.json(result);
    } catch (err) {
      clearCmsSessionCookie(req, res);
      if (err instanceof AuthPersistenceError && !authStorage.durable) {
        // Still allow clearing the browser cookie cleanly when unconfigured durable store rejects revocation writes
        res.json({ ok: true });
        return;
      }
      if (handleAuthPersistenceError(res, err)) return;
      res.json({ ok: true });
    }
  });

  const KNOWN_OWNER_META: Record<string, { name: string; isBootstrapOwner: boolean }> = {
    'shoikotzaman@gmail.com': { name: 'Whaheduzzaman Shoikot', isBootstrapOwner: true },
    'iftekharalamifti2213@gmail.com': { name: 'Md. Iftekhar Alam', isBootstrapOwner: false },
  };

  const buildPrimaryOwnerSummaries = (nowMs = Date.now()): {
    authStatus: ReturnType<typeof authService.getStatus>;
    ownerEmails: string[];
    primaryOwners: PrimaryOwnerSummary[];
  } => {
    const authStatus = authService.getStatus();
    const ownerEmails = getAllowedAdminEmails(process.env);
    const primaryOwners: PrimaryOwnerSummary[] = ownerEmails.flatMap((rawEmail, index) => {
      const email = rawEmail.trim().toLowerCase();
      const meta = KNOWN_OWNER_META[email];
      const ownerInvite = teamStore.findPrimaryOwnerInviteByEmail(email);
      const isBootstrapOwner = meta ? meta.isBootstrapOwner : index === 0;
      if (!isBootstrapOwner && teamStore.findByEmail(email)) {
        // Appear once under Team Members with the user's actual stored role and reset/resend actions
        return [];
      }
      const hasIndividualPassword = Boolean(ownerInvite?.passwordHash);
      const isActive = isBootstrapOwner ? authStatus.configured : hasIndividualPassword;
      const inviteExpired = Boolean(
        !isActive &&
          ownerInvite?.inviteTokenHash &&
          typeof ownerInvite.inviteExpiresAt === 'number' &&
          ownerInvite.inviteExpiresAt <= nowMs
      );
      const invitePendingSent = Boolean(
        !isActive && (ownerInvite?.inviteTokenHash || ownerInvite?.lastInviteSentAt)
      );

      let status: PrimaryOwnerSummary['status'] = 'password_not_set';
      let statusLabel = isBootstrapOwner
        ? 'Password not set'
        : 'Invitation pending · Password not set';
      if (isActive) {
        status = 'active';
        statusLabel = 'Active';
      } else if (inviteExpired) {
        status = 'expired';
        statusLabel = 'Invitation pending · Link expired';
      } else if (invitePendingSent) {
        status = 'invited';
        statusLabel = 'Invitation pending';
      }

      const hasPendingResetLink = Boolean(
        isActive &&
          ownerInvite?.inviteTokenHash &&
          typeof ownerInvite.inviteExpiresAt === 'number' &&
          ownerInvite.inviteExpiresAt > nowMs
      );

      return [
        {
          id: `owner_${email.replace(/[^a-z0-9]+/g, '_')}`,
          name: meta?.name || ownerInvite?.name || email.split('@')[0],
          email,
          role: 'owner' as const,
          roleLabel: 'Admin' as const,
          ownerLabel: 'Primary owner' as const,
          accessLabel: 'Full access' as const,
          status,
          statusLabel,
          lastActiveLabel: isActive
            ? ownerInvite?.lastActiveAt
              ? 'Active'
              : 'Owner account'
            : 'Not signed in',
          passwordSet: isActive,
          canSendInvite: !isActive,
          isBootstrapOwner,
          canSendResetLink: !isBootstrapOwner && isActive,
          hasPendingResetLink,
          ...(ownerInvite?.lastInviteSentAt
            ? { lastInviteSentAt: ownerInvite.lastInviteSentAt }
            : {}),
          ...(ownerInvite?.lastInviteDeliveryStatus
            ? { lastInviteDeliveryStatus: ownerInvite.lastInviteDeliveryStatus }
            : {}),
          ...(!isActive && typeof ownerInvite?.inviteExpiresAt === 'number'
            ? { inviteExpiresAt: ownerInvite.inviteExpiresAt }
            : {}),
        },
      ];
    });
    return { authStatus, ownerEmails, primaryOwners };
  };

  // Owner-only Team & Roles Management API
  app.get('/api/admin/team', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireOwner(req, res)) return;
    const { authStatus, ownerEmails, primaryOwners } = buildPrimaryOwnerSummaries();
    res.json({
      ownerEmails,
      primaryOwners,
      authMode: authStatus.mode,
      durableAuthConfigured: authStorage.durable,
      authStorageLocation: authStorage.locationLabel,
      members: teamStore.listMembers(),
      permissions: teamStore.getManagerPermissions(),
      permissionsUpdatedAt: teamStore.getPermissionsUpdatedAt(),
      mailConfigured: teamMailer.isMailConfigured(),
    });
  });

  app.post('/api/admin/team/primary-owner/invite', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const caller = requireOwner(req, res);
    if (!caller) return;

    const { primaryOwners: currentOwners } = buildPrimaryOwnerSummaries();
    const callerEmail = caller.payload.sub.trim().toLowerCase();
    const callerSummary = currentOwners.find((entry) => entry.email === callerEmail);
    if (!callerSummary || !callerSummary.passwordSet) {
      res.status(403).json({
        error: 'Only an active primary owner can send or resend a primary owner invitation.',
      });
      return;
    }

    const body = (req.body ?? {}) as { email?: unknown; allowReset?: unknown };
    const targetEmail =
      typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const allowReset = Boolean(body.allowReset);
    const targetSummary = currentOwners.find((entry) => entry.email === targetEmail);
    if (!targetSummary) {
      res.status(403).json({
        error: 'Only allowlisted primary owner emails can receive a primary owner invitation.',
      });
      return;
    }
    if (targetSummary.isBootstrapOwner && allowReset) {
      res.status(400).json({
        error: 'The bootstrap owner password is managed via CMS_ADMIN_PASSWORD.',
      });
      return;
    }

    try {
      const created = teamStore.createPrimaryOwnerInvite({
        email: targetSummary.email,
        name: targetSummary.name,
        invitedBy: callerEmail,
        isOwnerEmail: (email) => authService.isOwnerEmail(email),
        alreadyActive: targetSummary.passwordSet,
        allowReset,
      });
      if (!created.ok) {
        res.status(created.status).json({ error: created.error });
        return;
      }

      // Persist invite hash durably BEFORE sending email or exposing link
      await teamStore.persistAsync();

      const actionUrl = buildCmsActionUrl(req, 'invite', created.inviteToken);
      const delivery = await teamMailer.sendTeamInviteEmail({
        to: created.record.email,
        memberName: created.record.name,
        roleLabel: 'Admin (Primary owner · Full access)',
        actionUrl,
        expiresAt: created.expiresAt,
        invitedBy: callerEmail,
      });

      const deliveryStatus = delivery.sent
        ? 'sent'
        : delivery.configured
        ? 'failed'
        : 'not-configured';
      teamStore.recordPrimaryOwnerInviteDelivery(created.record.email, deliveryStatus);
      await teamStore.persistAsync({ bestEffort: true });

      const { primaryOwners } = buildPrimaryOwnerSummaries();
      const updatedOwner =
        primaryOwners.find((entry) => entry.email === created.record.email) ?? targetSummary;

      res.status(created.isResend ? 200 : 201).json({
        ok: true,
        owner: updatedOwner,
        primaryOwners,
        isResend: created.isResend,
        isReset: allowReset && targetSummary.passwordSet,
        emailSent: delivery.sent,
        mailConfigured: delivery.configured,
        provider: delivery.provider,
        ...(delivery.error ? { mailError: delivery.error } : {}),
        ...(!delivery.sent ? { actionUrl } : {}),
      });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to save primary owner invitation.' });
    }
  });

  app.put('/api/admin/team/permissions', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireOwner(req, res)) return;
    const body = (req.body ?? {}) as { permissions?: unknown };
    try {
      const nextPermissions = teamStore.setManagerPermissions(body.permissions);
      await teamStore.persistAsync();
      res.json({
        ok: true,
        permissions: nextPermissions,
        permissionsUpdatedAt: teamStore.getPermissionsUpdatedAt(),
      });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to save manager permissions.' });
    }
  });

  app.post('/api/admin/team/invite', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const owner = requireOwner(req, res);
    if (!owner) return;

    const body = (req.body ?? {}) as {
      email?: unknown;
      name?: unknown;
      role?: unknown;
    };
    const role = isValidTeamRole(body.role) ? body.role : 'manager';
    try {
      const created = teamStore.createInvite({
        email: typeof body.email === 'string' ? body.email : '',
        name: typeof body.name === 'string' ? body.name : '',
        role,
        invitedBy: owner.payload.sub,
        // Narrow to bootstrap owner only so allow-listed emails can be invited as team members when desired
        isOwnerEmail: (email) => authService.isBootstrapOwnerEmail(email),
      });

      if (!created.ok) {
        res.status(created.status).json({ error: created.error });
        return;
      }

      // Persist invite hash durably BEFORE sending email or returning copyable URL
      await teamStore.persistAsync();

      const actionUrl = buildCmsActionUrl(req, 'invite', created.inviteToken);
      const delivery = await teamMailer.sendTeamInviteEmail({
        to: created.member.email,
        memberName: created.member.name,
        roleLabel: getTeamRoleLabel(created.member.role),
        actionUrl,
        expiresAt: created.expiresAt,
        invitedBy: owner.payload.sub,
      });

      const deliveryStatus = delivery.sent
        ? 'sent'
        : delivery.configured
        ? 'failed'
        : 'not-configured';
      const updatedMember =
        teamStore.recordInviteDelivery(created.member.id, deliveryStatus) ?? created.member;
      await teamStore.persistAsync({ bestEffort: true });

      res.status(201).json({
        ok: true,
        member: updatedMember,
        emailSent: delivery.sent,
        mailConfigured: delivery.configured,
        provider: delivery.provider,
        ...(delivery.error ? { mailError: delivery.error } : {}),
        ...(!delivery.sent ? { actionUrl } : {}),
      });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to save team invitation.' });
    }
  });

  app.post('/api/admin/team/:memberId/resend-invite', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const owner = requireOwner(req, res);
    if (!owner) return;

    try {
      const resent = teamStore.resendInvite(req.params.memberId);
      if (!resent.ok) {
        res.status(resent.status).json({ error: resent.error });
        return;
      }

      await teamStore.persistAsync();

      const actionUrl = buildCmsActionUrl(req, 'invite', resent.inviteToken);
      const delivery = await teamMailer.sendTeamInviteEmail({
        to: resent.member.email,
        memberName: resent.member.name,
        roleLabel: getTeamRoleLabel(resent.member.role),
        actionUrl,
        expiresAt: resent.expiresAt,
        invitedBy: owner.payload.sub,
      });

      const deliveryStatus = delivery.sent
        ? 'sent'
        : delivery.configured
        ? 'failed'
        : 'not-configured';
      const updatedMember =
        teamStore.recordInviteDelivery(resent.member.id, deliveryStatus) ?? resent.member;
      await teamStore.persistAsync({ bestEffort: true });

      res.json({
        ok: true,
        member: updatedMember,
        emailSent: delivery.sent,
        mailConfigured: delivery.configured,
        provider: delivery.provider,
        ...(delivery.error ? { mailError: delivery.error } : {}),
        ...(!delivery.sent ? { actionUrl } : {}),
      });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to resend team invitation.' });
    }
  });

  app.patch('/api/admin/team/:memberId/role', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireOwner(req, res)) return;
    const body = (req.body ?? {}) as { role?: unknown };
    if (!isValidTeamRole(body.role)) {
      res.status(400).json({ error: 'Select a valid role.' });
      return;
    }
    try {
      const updated = teamStore.updateMemberRole(req.params.memberId, body.role);
      if (!updated.ok) {
        res.status(updated.status).json({ error: updated.error });
        return;
      }
      await teamStore.persistAsync();
      res.json({ ok: true, member: updated.member });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to save role change.' });
    }
  });

  app.patch('/api/admin/team/:memberId/status', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireOwner(req, res)) return;
    const body = (req.body ?? {}) as { disabled?: unknown };
    if (typeof body.disabled !== 'boolean') {
      res.status(400).json({ error: 'Expected disabled boolean.' });
      return;
    }
    try {
      const updated = teamStore.setMemberDisabled(req.params.memberId, body.disabled);
      if (!updated.ok) {
        res.status(updated.status).json({ error: updated.error });
        return;
      }
      await teamStore.persistAsync();
      res.json({ ok: true, member: updated.member });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to save member status change.' });
    }
  });

  app.delete('/api/admin/team/:memberId', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireOwner(req, res)) return;
    try {
      const removed = teamStore.removeMember(req.params.memberId);
      if (!removed.ok) {
        res.status(removed.status).json({ error: removed.error });
        return;
      }
      await teamStore.persistAsync();
      res.json({ ok: true, removedEmail: removed.removedEmail });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to remove team member.' });
    }
  });

  app.post('/api/admin/team/:memberId/reset-password', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const owner = requireOwner(req, res);
    if (!owner) return;

    const body = (req.body ?? {}) as {
      mode?: unknown;
      tempPassword?: unknown;
    };

    try {
      if (body.mode === 'temp') {
        const tempPassword = typeof body.tempPassword === 'string' ? body.tempPassword : '';
        const result = teamStore.setTemporaryPassword(req.params.memberId, tempPassword);
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        await teamStore.persistAsync();
        res.json({
          ok: true,
          mode: 'temp',
          member: result.member,
        });
        return;
      }

      const reset = teamStore.createPasswordResetToken(req.params.memberId);
      if (!reset.ok) {
        res.status(reset.status).json({ error: reset.error });
        return;
      }

      await teamStore.persistAsync();

      const actionUrl = buildCmsActionUrl(req, 'reset', reset.resetToken);
      const delivery = await teamMailer.sendPasswordResetEmail({
        to: reset.member.email,
        memberName: reset.member.name,
        actionUrl,
        expiresAt: reset.expiresAt,
        requestedBy: owner.payload.sub,
      });

      const deliveryStatus = delivery.sent
        ? 'sent'
        : delivery.configured
        ? 'failed'
        : 'not-configured';
      const updatedMember =
        teamStore.recordResetDelivery(reset.member.id, deliveryStatus) ?? reset.member;
      await teamStore.persistAsync({ bestEffort: true });

      res.json({
        ok: true,
        mode: 'link',
        member: updatedMember,
        emailSent: delivery.sent,
        mailConfigured: delivery.configured,
        provider: delivery.provider,
        ...(delivery.error ? { mailError: delivery.error } : {}),
        ...(!delivery.sent ? { actionUrl } : {}),
      });
    } catch (err) {
      if (handleAuthPersistenceError(res, err)) return;
      res.status(500).json({ error: 'Unable to save password reset.' });
    }
  });

  // Google OAuth 2.0 Popup Sign-In (Customer & Strict Allowlist Admin)
  const isPreviewFallbackAllowed = (): boolean =>
    !isGoogleOAuthConfigured(process.env) && process.env.NODE_ENV !== 'production';

  const isValidPortal = (val: unknown): val is GoogleOAuthPortal =>
    val === 'customer' || val === 'admin';

  app.get('/api/auth/google/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: true,
      provider: 'firebase',
      previewAllowed: false,
      adminPreviewAllowed: false,
    });
  });

  app.post('/api/auth/firebase/google', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as { idToken?: unknown; portal?: unknown };
    const portal = body.portal;
    if (!isValidPortal(portal)) {
      res.status(400).json({ error: 'Invalid portal specified.' });
      return;
    }

    const idToken = typeof body.idToken === 'string' ? body.idToken : '';
    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified.ok) {
      res.status(verified.status).json({ error: verified.error });
      return;
    }

    if (portal === 'admin') {
      const adminSession = authService.issueOAuthSession({
        email: verified.identity.email,
        clientIp: getClientIp(req),
      });
      if (!adminSession.ok || !adminSession.token) {
        res.status(adminSession.status).json({
          error: adminSession.error || ADMIN_ACCESS_DENIED_MESSAGE,
        });
        return;
      }
      appendCmsSessionCookie(req, res, adminSession.token, false);
      res.status(200).json({
        token: adminSession.token,
        email: adminSession.email,
        expiresAt: adminSession.expiresAt,
      });
      return;
    }

    const custResult = await customerStore.upsertGoogleCustomer({
      email: verified.identity.email,
      fullName: verified.identity.name,
    });
    if (!custResult.ok) {
      res.status(custResult.status).json({
        error: custResult.error || 'Could not complete Google sign-in.',
      });
      return;
    }
    res.status(custResult.status).json({
      token: custResult.token,
      customer: custResult.customer,
      expiresAt: custResult.expiresAt,
      githubSynced: custResult.githubSynced ?? false,
    });
  });

  app.get('/api/auth/google/url', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const portal = req.query.portal;
    if (!isValidPortal(portal)) {
      res.status(400).json({ error: 'Invalid portal specified.' });
      return;
    }
    if (!isGoogleOAuthConfigured(process.env)) {
      res.status(501).json({
        configured: false,
        error: 'Google OAuth credentials are not connected yet.',
      });
      return;
    }

    const { state, nonce } = createGoogleOAuthState(portal);
    res.cookie(GOOGLE_STATE_COOKIE, nonce, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: GOOGLE_CALLBACK_PATH,
      maxAge: 10 * 60 * 1000,
    });

    res.json({
      url: buildGoogleAuthorizeUrl({ state, env: process.env }),
    });
  });

  app.get([GOOGLE_CALLBACK_PATH, `${GOOGLE_CALLBACK_PATH}/`], async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const oauthError = typeof req.query.error === 'string' ? req.query.error : undefined;
    const code = typeof req.query.code === 'string' ? req.query.code : undefined;
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    const stateNonce = getCookieFromRequest(req, GOOGLE_STATE_COOKIE);

    res.clearCookie(GOOGLE_STATE_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: GOOGLE_CALLBACK_PATH,
    });

    const verifiedState = consumeGoogleOAuthState(state, stateNonce);
    if (oauthError || !code || !verifiedState.valid) {
      res
        .status(400)
        .type('html')
        .send(
          renderGoogleOAuthCallbackHtml({
            success: false,
            portal: verifiedState.valid ? verifiedState.portal : 'customer',
            errorMessage: oauthError ? 'Google sign-in was cancelled.' : 'Invalid or expired OAuth session.',
          })
        );
      return;
    }

    const portal = verifiedState.portal;
    const userResult = await exchangeGoogleCodeForUser({ code, env: process.env });
    if (!userResult.ok) {
      res
        .status(500)
        .type('html')
        .send(
          renderGoogleOAuthCallbackHtml({
            success: false,
            portal,
            errorMessage: userResult.error,
          })
        );
      return;
    }

    if (portal === 'admin') {
      const adminSession = authService.issueOAuthSession({
        email: userResult.profile.email,
        clientIp: getClientIp(req),
      });
      if (!adminSession.ok) {
        res
          .status(adminSession.status === 429 ? 429 : 403)
          .type('html')
          .send(
            renderGoogleOAuthCallbackHtml({
              success: false,
              portal: 'admin',
              errorMessage: adminSession.error || ADMIN_ACCESS_DENIED_MESSAGE,
            })
          );
        return;
      }

      const handoff = createOAuthHandoff('admin', {
        token: adminSession.token,
        email: adminSession.email,
        expiresAt: adminSession.expiresAt,
      });
      res.cookie(GOOGLE_HANDOFF_COOKIE, handoff, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/api/auth/google/exchange',
        maxAge: 2 * 60 * 1000,
      });
      res.type('html').send(renderGoogleOAuthCallbackHtml({ success: true, portal: 'admin' }));
      return;
    }

    const custResult = await customerStore.upsertGoogleCustomer({
      email: userResult.profile.email,
      fullName: userResult.profile.name,
    });
    if (!custResult.ok) {
      res
        .status(500)
        .type('html')
        .send(
          renderGoogleOAuthCallbackHtml({
            success: false,
            portal: 'customer',
            errorMessage: custResult.error || 'Could not sign in with Google.',
          })
        );
      return;
    }

    const handoff = createOAuthHandoff('customer', {
      token: custResult.token,
      customer: custResult.customer,
      expiresAt: custResult.expiresAt,
      githubSynced: custResult.githubSynced ?? false,
    });
    res.cookie(GOOGLE_HANDOFF_COOKIE, handoff, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/api/auth/google/exchange',
      maxAge: 2 * 60 * 1000,
    });
    res.type('html').send(renderGoogleOAuthCallbackHtml({ success: true, portal: 'customer' }));
  });

  app.post('/api/auth/google/exchange', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const originHeader = req.headers.origin;
    const isDevLocalHost =
      process.env.NODE_ENV !== 'production' &&
      typeof originHeader === 'string' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(originHeader);
    if (!isAllowedOAuthOrigin(originHeader, process.env) && !isDevLocalHost) {
      res.status(403).json({ error: 'Forbidden origin.' });
      return;
    }

    const body = (req.body ?? {}) as { portal?: unknown };
    if (!isValidPortal(body.portal)) {
      res.status(400).json({ error: 'Invalid portal.' });
      return;
    }

    const ticket = getCookieFromRequest(req, GOOGLE_HANDOFF_COOKIE);
    res.clearCookie(GOOGLE_HANDOFF_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/api/auth/google/exchange',
    });

    const payload = consumeOAuthHandoff(ticket, body.portal);
    if (!payload) {
      res.status(401).json({ error: 'No pending Google sign-in session found.' });
      return;
    }

    if (body.portal === 'admin' && 'token' in payload && typeof payload.token === 'string') {
      appendCmsSessionCookie(req, res, payload.token, false);
    }

    res.json(payload);
  });

  // Safe Preview Fallback Endpoints (disabled automatically when real Google OAuth keys are set or in production)
  app.post('/api/customers/google-preview', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isPreviewFallbackAllowed()) {
      res.status(403).json({
        error: 'Preview Google sign-in is disabled. Please use the official Google Sign-In popup.',
      });
      return;
    }
    const body = (req.body ?? {}) as { email?: unknown; fullName?: unknown };
    const result = await customerStore.upsertGoogleCustomer({
      email: typeof body.email === 'string' ? body.email : '',
      fullName: typeof body.fullName === 'string' ? body.fullName : '',
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(result.status).json({
      token: result.token,
      customer: result.customer,
      expiresAt: result.expiresAt,
      githubSynced: result.githubSynced ?? false,
    });
  });

  app.post('/api/cms-auth/google-preview', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isPreviewFallbackAllowed() || authService.getStatus().mode === 'env') {
      res.status(403).json({
        error:
          'Preview Google sign-in is disabled for Studio Admin. Connect GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET or sign in with your admin password.',
      });
      return;
    }
    const body = (req.body ?? {}) as { email?: unknown };
    const email = typeof body.email === 'string' ? body.email : '';
    const result = authService.issueOAuthSession({
      email,
      clientIp: getClientIp(req),
    });
    if (!result.ok || !result.token) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    appendCmsSessionCookie(req, res, result.token, false);
    res.status(result.status).json({
      token: result.token,
      email: result.email,
      expiresAt: result.expiresAt,
    });
  });

  // Real Customer Authentication & Profile Management (GitHub DB synced)
  app.post('/api/customers/signup', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      fullName?: unknown;
      emailOrPhone?: unknown;
      password?: unknown;
    };
    const result = await customerStore.signupCustomer({
      fullName: typeof body.fullName === 'string' ? body.fullName : '',
      emailOrPhone: typeof body.emailOrPhone === 'string' ? body.emailOrPhone : '',
      password: typeof body.password === 'string' ? body.password : '',
      clientIp: getClientIp(req),
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(result.status).json({
      token: result.token,
      customer: result.customer,
      expiresAt: result.expiresAt,
      githubSynced: result.githubSynced ?? false,
    });
  });

  app.post('/api/customers/login', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      emailOrPhone?: unknown;
      password?: unknown;
    };
    const result = customerStore.loginCustomer({
      emailOrPhone: typeof body.emailOrPhone === 'string' ? body.emailOrPhone : '',
      password: typeof body.password === 'string' ? body.password : '',
      clientIp: getClientIp(req),
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(result.status).json({
      token: result.token,
      customer: result.customer,
      expiresAt: result.expiresAt,
    });
  });

  app.get('/api/customers/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = customerStore.verifyCustomerToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      customer: verified.customer,
      expiresAt: verified.payload.exp,
    });
  });

  app.patch('/api/customers/profile', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = customerStore.verifyCustomerToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ error: 'Please sign in to update your customer details.' });
      return;
    }

    const body = (req.body ?? {}) as {
      fullName?: unknown;
      email?: unknown;
      phone?: unknown;
      address?: unknown;
      city?: unknown;
    };

    const result = await customerStore.updateCustomerProfile(verified.customer.id, {
      fullName: typeof body.fullName === 'string' ? body.fullName : undefined,
      email: typeof body.email === 'string' ? body.email : undefined,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      address: typeof body.address === 'string' ? body.address : undefined,
      city: typeof body.city === 'string' ? body.city : undefined,
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({
      customer: result.customer,
      githubSynced: result.githubSynced ?? false,
    });
  });

  app.post('/api/customers/logout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(customerStore.logoutCustomer(req.headers.authorization));
  });

  // Authenticated Customer Loyalty Summary & Ledger
  app.get('/api/customers/loyalty', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = customerStore.verifyCustomerToken(req.headers.authorization);
    if (!verified.valid) {
      res.status(401).json({ error: 'Customer authentication required.' });
      return;
    }
    const summary = await loyaltyStore.getCustomerSummary({
      customerId: verified.customer.id,
      email: verified.customer.email,
      phone: verified.customer.phone,
      fullName: verified.customer.fullName,
    });
    res.json({ loyalty: summary });
  });

  // Customer Order Creation & Individual Order Tracking
  app.post('/api/orders', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawBody =
      req.body && typeof req.body === 'object'
        ? { ...(req.body as Record<string, unknown>) }
        : {};

    // Never trust client-supplied loyalty snapshot/discount fields
    const requestedRedeemPoints = sanitizeRedeemPointsInput(
      rawBody.redeemPoints,
      Number.MAX_SAFE_INTEGER
    );
    delete rawBody.redeemPoints;
    delete rawBody.loyaltyPointsEarned;
    delete rawBody.loyaltyPointsRedeemed;
    delete rawBody.loyaltyDiscount;
    delete rawBody.loyaltyEarnStatus;
    delete rawBody.loyaltyRedeemStatus;
    delete rawBody.loyaltyBalanceAfterOrder;
    delete rawBody.loyaltyCustomerKey;

    const authCheck = customerStore.verifyCustomerToken(req.headers.authorization);
    if (requestedRedeemPoints > 0 && !authCheck.valid) {
      res.status(401).json({
        error: 'Please sign in to your account to redeem loyalty points.',
      });
      return;
    }

    const identityInput = authCheck.valid
      ? {
          customerId: authCheck.customer.id,
          email:
            (typeof rawBody.email === 'string' && normalizeLoyaltyEmail(rawBody.email)) ||
            authCheck.customer.email,
          phone:
            (typeof rawBody.phone === 'string' && rawBody.phone.trim()) ||
            authCheck.customer.phone,
          fullName:
            (typeof rawBody.customerName === 'string' && rawBody.customerName.trim()) ||
            authCheck.customer.fullName,
        }
      : {
          email: typeof rawBody.email === 'string' ? rawBody.email : undefined,
          phone: typeof rawBody.phone === 'string' ? rawBody.phone : undefined,
          fullName:
            typeof rawBody.customerName === 'string' ? rawBody.customerName : undefined,
        };

    // Pre-validate redemption before persisting order so rejected attempts never create orphan orders
    if (requestedRedeemPoints > 0 && authCheck.valid) {
      const preItems = Array.isArray(rawBody.items) ? rawBody.items : [];
      const preItemsSum = preItems.reduce((sum: number, item: unknown) => {
        if (!item || typeof item !== 'object') return sum;
        const rec = item as Record<string, unknown>;
        return sum + Math.max(0, Number(rec.price) || 0) * Math.max(1, Math.floor(Number(rec.quantity) || 1));
      }, 0);
      const rawSub = Math.max(0, Number(rawBody.subtotal) || 0);
      const preSub = preItemsSum > 0 && rawSub > 0 ? Math.min(rawSub, preItemsSum) : preItemsSum > 0 ? preItemsSum : rawSub;
      const prePromo = Math.min(
        preSub,
        Math.max(0, Number(rawBody.discountAmount) || Number(rawBody.couponDiscount) || 0)
      );
      const preMaxSubtotal = Math.max(0, Math.floor(preSub - prePromo));
      const summary = await loyaltyStore.getCustomerSummary(identityInput);
      if (!summary.storageReady) {
        res.status(503).json({
          error: 'Loyalty point redemption is temporarily unavailable. Please place your order without redeeming points.',
        });
        return;
      }
      const maxAllowed = Math.min(summary.availablePoints, preMaxSubtotal);
      if (requestedRedeemPoints > maxAllowed) {
        res.status(400).json({
          error: `Cannot redeem ${requestedRedeemPoints} points. Maximum redeemable for this order is ${maxAllowed} points.`,
        });
        return;
      }
    }

    const result = orderStore.createOrderWithError(rawBody);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    let created = result.order;
    if (result.duplicate) {
      res.status(200).json({
        order: stripInternalOrderFields(created),
        githubSynced: false,
        duplicate: true,
      });
      return;
    }

    // Server-authoritative subtotal & promo discount before loyalty redemption
    const itemsSum = created.items.reduce(
      (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
      0
    );
    const validatedSubtotal =
      itemsSum > 0 && created.subtotal > 0
        ? Math.min(created.subtotal, itemsSum)
        : itemsSum > 0
        ? itemsSum
        : created.subtotal;
    const promoDiscount = Math.min(
      validatedSubtotal,
      Math.max(0, Number(created.discountAmount ?? created.couponDiscount) || 0)
    );
    const netSubtotalBeforeLoyalty = Math.max(0, validatedSubtotal - promoDiscount);

    const settlement = await loyaltyStore.recordOrderCreated({
      orderId: created.orderId,
      identity: {
        ...identityInput,
        fallbackId: created.orderId,
      },
      netSubtotalBeforeLoyalty,
      requestedRedeemPoints,
      allowRedemption: authCheck.valid,
    });

    if (settlement.error) {
      orderStore.deleteOrder(created.orderId);
      res.status(400).json({ error: settlement.error });
      return;
    }

    const finalTotal = Math.max(
      0,
      netSubtotalBeforeLoyalty - settlement.loyaltyDiscount + (Number(created.shipping) || 0)
    );
    created =
      orderStore.applyLoyaltySnapshot(created.orderId, {
        subtotal: validatedSubtotal,
        total: finalTotal,
        loyaltyCustomerKey: settlement.customerKey,
        loyaltyPointsEarned: settlement.loyaltyPointsEarned,
        loyaltyPointsRedeemed: settlement.loyaltyPointsRedeemed,
        loyaltyDiscount: settlement.loyaltyDiscount,
        loyaltyEarnStatus: settlement.loyaltyEarnStatus,
        loyaltyRedeemStatus: settlement.loyaltyRedeemStatus,
        loyaltyBalanceAfterOrder: settlement.loyaltyBalanceAfterOrder,
      }) ?? {
        ...created,
        subtotal: validatedSubtotal,
        total: finalTotal,
        loyaltyCustomerKey: settlement.customerKey,
        loyaltyPointsEarned: settlement.loyaltyPointsEarned,
        loyaltyPointsRedeemed: settlement.loyaltyPointsRedeemed,
        loyaltyDiscount: settlement.loyaltyDiscount,
        loyaltyEarnStatus: settlement.loyaltyEarnStatus,
        loyaltyRedeemStatus: settlement.loyaltyRedeemStatus,
        loyaltyBalanceAfterOrder: settlement.loyaltyBalanceAfterOrder,
      };

    const syncRes = await orderStore.syncToGitHub(`New order #${created.orderId}`);
    res.status(201).json({
      order: stripInternalOrderFields(created),
      githubSynced: syncRes.synced,
      loyaltyStorageReady: settlement.storageReady,
      ...(settlement.storageWarning ? { loyaltyWarning: settlement.storageWarning } : {}),
    });
  });

  app.get('/api/orders/coupon-usage', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawCode = typeof req.query.code === 'string' ? req.query.code : '';
    const cleanCode = rawCode.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) {
      res.status(400).json({ error: 'Coupon code is required.' });
      return;
    }
    const rawQueryEmail = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    const email = rawQueryEmail === 'null' ? '' : rawQueryEmail;
    const phone =
      typeof req.query.phone === 'string'
        ? req.query.phone.replace(/\D+/g, '').slice(-10)
        : '';

    const allOrders = orderStore.listAllOrders();
    let totalUsed = 0;
    let customerUsed = 0;
    for (const order of allOrders) {
      const orderCode = (order.couponCode ?? '').trim().toUpperCase().replace(/\s+/g, '');
      if (!orderCode || orderCode !== cleanCode) continue;
      totalUsed += 1;
      const rawOrderEmail = (order.email ?? '').trim().toLowerCase();
      const orderEmail = rawOrderEmail === 'null' ? '' : rawOrderEmail;
      const orderPhone = (order.phone ?? '').replace(/\D+/g, '').slice(-10);
      if ((email && orderEmail && orderEmail === email) || (phone.length >= 6 && orderPhone === phone)) {
        customerUsed += 1;
      }
    }
    res.json({ code: cleanCode, totalUsed, customerUsed });
  });

  app.get('/api/orders/customer', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const email = typeof req.query.email === 'string' ? req.query.email : undefined;
    const phone = typeof req.query.phone === 'string' ? req.query.phone : undefined;
    if (!email && !phone) {
      res.status(400).json({ error: 'Customer email or phone is required.' });
      return;
    }
    const orders = orderStore.findByCustomerIdentity(email, phone);
    res.json({ orders });
  });

  // Lightweight per-IP rate limiter for public order tracking (Order ID & phone)
  const TRACK_RATE_LIMIT_WINDOW_MS = 60_000;
  const TRACK_RATE_LIMIT_MAX_REQUESTS = 20;
  const trackRateBuckets = new Map<string, { count: number; resetAt: number }>();

  const checkTrackRateLimit = (req: express.Request, res: express.Response): boolean => {
    const now = Date.now();
    if (trackRateBuckets.size > 2000) {
      for (const [key, bucket] of trackRateBuckets.entries()) {
        if (now >= bucket.resetAt) trackRateBuckets.delete(key);
      }
    }
    const clientIp = (
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown'
    ).trim();
    const existing = trackRateBuckets.get(clientIp);
    if (!existing || now >= existing.resetAt) {
      trackRateBuckets.set(clientIp, {
        count: 1,
        resetAt: now + TRACK_RATE_LIMIT_WINDOW_MS,
      });
      return true;
    }
    if (existing.count >= TRACK_RATE_LIMIT_MAX_REQUESTS) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many tracking requests. Please wait a minute and try again.',
      });
      return false;
    }
    existing.count += 1;
    return true;
  };

  app.get('/api/orders/track', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!checkTrackRateLimit(req, res)) return;

    const rawOrderId = typeof req.query.orderId === 'string' ? req.query.orderId : '';
    const rawPhone = typeof req.query.phone === 'string' ? req.query.phone : '';

    // Phone lookup mode: exact normalized match only, privacy-safe summary list newest first
    if (!rawOrderId.trim() && rawPhone.trim()) {
      const canonicalPhone = normalizeBdPhoneNumber(rawPhone);
      if (!canonicalPhone) {
        res.status(400).json({
          error: 'Please enter a valid Bangladesh phone number (01... or +8801...).',
          orders: [],
        });
        return;
      }
      const matches = orderStore.findByExactPhone(canonicalPhone);
      if (matches.length === 0) {
        res.status(404).json({
          error: 'No orders were found for this phone number.',
          orders: [],
        });
        return;
      }
      const orders: PublicTrackOrderSummary[] = matches.map((match) => ({
        orderId: match.orderId,
        placedAt: match.placedAt,
        status: match.status,
        total: match.total,
      }));
      res.json({ orders });
      return;
    }

    if (!rawOrderId.trim()) {
      res.status(400).json({ error: 'Order ID or phone number is required.' });
      return;
    }
    const found = orderStore.findByOrderId(rawOrderId);
    if (!found) {
      res.status(404).json({ error: `Order #${rawOrderId.trim().replace(/^#+/, '')} was not found.` });
      return;
    }
    const authCheck = customerStore.verifyCustomerToken(req.headers.authorization);
    const isAuthenticatedOwner =
      authCheck.valid &&
      ((normalizeLoyaltyEmail(authCheck.customer.email) &&
        normalizeLoyaltyEmail(authCheck.customer.email) === normalizeLoyaltyEmail(found.email)) ||
        phonesMatchForLoyalty(authCheck.customer.phone, found.phone));

    res.json({
      order: {
        orderId: found.orderId,
        customerName: found.customerName.split(' ')[0] || 'Customer',
        city: found.city,
        paymentMethod: found.paymentMethod,
        items: found.items,
        subtotal: found.subtotal,
        shipping: found.shipping,
        total: found.total,
        placedAt: found.placedAt,
        status: found.status,
        stageDates: found.stageDates,
        estimatedDelivery: found.estimatedDelivery,
        courierProvider: found.courierProvider,
        pathao: found.pathao,
        redx: found.redx,
        ...(isAuthenticatedOwner && found.loyaltyPointsEarned !== undefined
          ? {
              loyaltyPointsEarned: found.loyaltyPointsEarned,
              loyaltyPointsRedeemed: found.loyaltyPointsRedeemed,
              loyaltyDiscount: found.loyaltyDiscount,
              loyaltyEarnStatus: found.loyaltyEarnStatus,
              loyaltyRedeemStatus: found.loyaltyRedeemStatus,
              loyaltyBalanceAfterOrder: found.loyaltyBalanceAfterOrder,
            }
          : {}),
      },
    });
  });

  // Protected Admin Loyalty Points Management
  app.get('/api/admin/loyalty/customers', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = requireAnyAreaAccess(req, res, [
      { area: 'customer-info', minLevel: 'view' },
      { area: 'orders', minLevel: 'view' },
    ]);
    if (!verified) return;
    const data = await loyaltyStore.listAdminDirectoryBalances();
    res.json(data);
  });

  app.get('/api/admin/loyalty/customer', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = requireAnyAreaAccess(req, res, [
      { area: 'customer-info', minLevel: 'view' },
      { area: 'orders', minLevel: 'view' },
    ]);
    if (!verified) return;
    const customerKey = typeof req.query.key === 'string' ? req.query.key.trim() : undefined;
    const customerId =
      typeof req.query.customerId === 'string' ? req.query.customerId.trim() : undefined;
    const email = typeof req.query.email === 'string' ? req.query.email.trim() : undefined;
    const phone = typeof req.query.phone === 'string' ? req.query.phone.trim() : undefined;
    if (!customerKey && !customerId && !email && !phone) {
      res.status(400).json({ error: 'Customer identifier is required.' });
      return;
    }
    const loyalty = await loyaltyStore.getCustomerSummary({
      customerKey,
      customerId,
      email,
      phone,
    });
    res.json({ loyalty });
  });

  app.post('/api/admin/loyalty/adjust', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = requireAnyAreaAccess(req, res, [
      { area: 'customer-info', minLevel: 'edit' },
    ]);
    if (!verified) return;
    const body = (req.body ?? {}) as {
      customerKey?: unknown;
      customerId?: unknown;
      email?: unknown;
      phone?: unknown;
      fullName?: unknown;
      delta?: unknown;
      reason?: unknown;
    };
    const delta = Number(body.delta);
    const reason = typeof body.reason === 'string' ? body.reason : '';
    const actor = verified.name || verified.payload.sub || verified.role;
    const result = await loyaltyStore.adjustPointsManually({
      identity: {
        customerKey:
          typeof body.customerKey === 'string' ? body.customerKey.trim() : undefined,
        customerId:
          typeof body.customerId === 'string' ? body.customerId.trim() : undefined,
        email: typeof body.email === 'string' ? body.email.trim() : undefined,
        phone: typeof body.phone === 'string' ? body.phone.trim() : undefined,
        fullName: typeof body.fullName === 'string' ? body.fullName.trim() : undefined,
      },
      delta,
      reason,
      actor,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, loyalty: result.summary });
  });

  // Protected Admin Portal Customer Database Export (for GitHub Sync & Inspection)
  app.get('/api/admin/customers', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = requireAnyAreaAccess(req, res, [
      { area: 'customer-info', minLevel: 'view' },
      { area: 'orders', minLevel: 'view' },
    ]);
    if (!verified) return;
    const isOwner = verified.role === 'owner';
    const rawServerRepo = isOwner
      ? (process.env.GITHUB_REPO ?? '')
          .trim()
          .replace(/^https?:\/\/github\.com\//i, '')
          .replace(/^\/+|\/+$/g, '')
          .replace(/\.git$/i, '')
          .replace(/^\/+|\/+$/g, '')
      : '';
    const rawServerBranch = isOwner
      ? (process.env.GITHUB_BRANCH ?? 'main').trim() || 'main'
      : '';
    res.json({
      customers: customerStore.listPublicAdminCustomers(),
      ...(isOwner
        ? {
            accountsForGitHub: customerStore.listStoredAccounts(),
            serverGitHubConfigured: customerStore.isServerGitHubConfigured(),
            serverGitHubRepo: /^[^/\s]+\/[^/\s]+$/.test(rawServerRepo) ? rawServerRepo : '',
            serverGitHubBranch: rawServerBranch,
          }
        : {}),
    });
  });

  app.delete('/api/admin/customers/:customerId', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = requireAnyAreaAccess(req, res, [
      { area: 'customer-info', minLevel: 'edit' },
    ]);
    if (!verified) return;

    const result = await customerStore.deleteCustomerAccount(req.params.customerId);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({
      ok: true,
      deletedId: result.deletedId,
      githubSynced: result.githubSynced ?? false,
    });
  });

  // Protected Admin Portal Order Management
  app.get('/api/admin/orders', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = requireAnyAreaAccess(req, res, [
      { area: 'orders', minLevel: 'view' },
      { area: 'home', minLevel: 'view' },
      { area: 'analytics', minLevel: 'view' },
      { area: 'promotions', minLevel: 'view' },
      { area: 'logistics', minLevel: 'view' },
    ]);
    if (!verified) return;
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    res.json({
      orders: orderStore.listAllOrders(q),
      cloudApiConfigured: whatsappNotifier.isCloudApiConfigured(),
      pathaoConfigured: pathaoCourier.isDispatchConfigured(),
      redxConfigured: redxCourier.isDispatchConfigured(),
    });
  });

  app.patch('/api/admin/orders/:orderId/status', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = requireAnyAreaAccess(req, res, [{ area: 'orders', minLevel: 'edit' }]);
    if (!verified) return;
    const body = (req.body ?? {}) as {
      status?: unknown;
      estimatedDelivery?: unknown;
      sendWhatsApp?: unknown;
      brandName?: unknown;
    };
    if (!isValidOrderStatusInput(body.status)) {
      res.status(400).json({ error: 'Invalid order delivery status.' });
      return;
    }

    const existing = orderStore.findByOrderId(req.params.orderId);
    if (!existing) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    const shouldNotify =
      body.sendWhatsApp === true ||
      (body.sendWhatsApp !== false &&
        existing.status === 'Order Placed' &&
        body.status === 'Order Processing');

    const estDelivery =
      typeof body.estimatedDelivery === 'string' ? body.estimatedDelivery : undefined;

    let updated = orderStore.updateOrderStatus(
      req.params.orderId,
      body.status,
      estDelivery
    );
    if (!updated) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    if (updated.status === 'Delivered') {
      const loyaltyRes = await loyaltyStore.settleOrderDelivered(
        updated,
        verified.name || verified.payload.sub || 'Admin'
      );
      if (loyaltyRes.storageReady && loyaltyRes.earnStatus) {
        updated =
          orderStore.applyLoyaltySnapshot(updated.orderId, {
            loyaltyCustomerKey: loyaltyRes.customerKey,
            loyaltyEarnStatus: loyaltyRes.earnStatus,
            loyaltyRedeemStatus: loyaltyRes.redeemStatus,
            loyaltyBalanceAfterOrder: loyaltyRes.balanceAfter,
          }) ?? updated;
      }
    }

    let whatsappNotification = updated.whatsappNotification;
    if (shouldNotify) {
      const safeBrand =
        typeof body.brandName === 'string' && body.brandName.trim()
          ? body.brandName.trim().slice(0, 60)
          : 'Gallery Sports';
      whatsappNotification = await whatsappNotifier.sendOrderReceivedNotification(
        updated,
        safeBrand
      );
      updated =
        orderStore.updateOrderStatus(
          req.params.orderId,
          body.status,
          estDelivery,
          whatsappNotification
        ) ?? { ...updated, whatsappNotification };
    }

    const syncRes = await orderStore.syncToGitHub(
      `Update order #${updated.orderId} -> ${updated.status}`
    );

    const reviewInvite =
      updated.status === 'Delivered'
        ? buildReviewInviteUrls(
            req,
            updated.orderId,
            reviewsStore.ensureInviteTokenForOrder(updated.orderId),
            updated.phone
          )
        : undefined;

    res.json({
      order: updated,
      whatsappNotification,
      cloudApiConfigured: whatsappNotifier.isCloudApiConfigured(),
      pathaoConfigured: pathaoCourier.isDispatchConfigured(),
      githubSynced: syncRes.synced,
      ...(reviewInvite ? { reviewInvite } : {}),
    });
  });

  app.patch('/api/admin/orders/:orderId/details', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const verified = requireAnyAreaAccess(req, res, [{ area: 'orders', minLevel: 'edit' }]);
    if (!verified) return;

    const existingBefore = orderStore.findByOrderId(req.params.orderId);
    if (!existingBefore) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    let updated = orderStore.updateOrderDetails(
      req.params.orderId,
      (req.body ?? {}) as Record<string, unknown>
    );
    if (!updated) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    const becameRefunded =
      updated.paymentStatus === 'Refunded' && existingBefore.paymentStatus !== 'Refunded';
    const becameRestocked =
      updated.fulfillmentStatus === 'Restocked' && existingBefore.fulfillmentStatus !== 'Restocked';
    if (becameRefunded || becameRestocked) {
      const loyaltyRes = await loyaltyStore.settleOrderCancelledOrReturned(updated, {
        wasDelivered: existingBefore.status === 'Delivered',
        reason: becameRefunded ? 'Order refunded' : 'Order cancelled / restocked',
        actor: verified.name || verified.payload.sub || 'Admin',
      });
      if (loyaltyRes.storageReady && loyaltyRes.earnStatus) {
        updated =
          orderStore.applyLoyaltySnapshot(updated.orderId, {
            loyaltyCustomerKey: loyaltyRes.customerKey,
            loyaltyEarnStatus: loyaltyRes.earnStatus,
            loyaltyRedeemStatus: loyaltyRes.redeemStatus,
            loyaltyBalanceAfterOrder: loyaltyRes.balanceAfter,
          }) ?? updated;
      }
    }

    const syncRes = await orderStore.syncToGitHub(
      `Update order details #${updated.orderId}`
    );

    res.json({
      order: updated,
      githubSynced: syncRes.synced,
    });
  });

  app.delete('/api/admin/orders/:orderId', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireAnyAreaAccess(req, res, [{ area: 'orders', minLevel: 'edit' }])) return;

    const cleanId = normalizeOrderId(req.params.orderId);
    const deleted = orderStore.deleteOrder(cleanId);
    if (!deleted) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    const syncRes = await orderStore.syncToGitHub(`Delete order #${cleanId}`);
    res.json({
      ok: true,
      deletedOrderId: cleanId,
      githubSynced: syncRes.synced,
    });
  });

  app.post('/api/admin/orders/bulk-delete', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireAnyAreaAccess(req, res, [{ area: 'orders', minLevel: 'edit' }])) return;

    const body = (req.body ?? {}) as { orderIds?: unknown };
    if (!Array.isArray(body.orderIds)) {
      res.status(400).json({ error: 'orderIds array is required.' });
      return;
    }

    const rawIds = body.orderIds
      .filter((id): id is string => typeof id === 'string')
      .slice(0, 100);
    const deletedOrderIds = orderStore.deleteOrders(rawIds);
    const syncRes =
      deletedOrderIds.length > 0
        ? await orderStore.syncToGitHub(
            `Delete ${deletedOrderIds.length} order${deletedOrderIds.length === 1 ? '' : 's'}`
          )
        : { synced: false };

    res.json({
      ok: true,
      deletedOrderIds,
      githubSynced: syncRes.synced,
    });
  });

  // Public read-only courier status flags (no credentials, secrets, or internal URLs)
  app.get('/api/logistics/public-status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const pathao = logisticsConfigStore.getCarrierStatus('pathao');
    const redx = logisticsConfigStore.getCarrierStatus('redx');
    res.json({
      pathaoActive: Boolean(pathao.active),
      redxActive: Boolean(redx.active),
      pathaoWebhookActive: Boolean(pathao.active && pathao.webhookConfigured),
      redxWebhookActive: Boolean(redx.active && redx.webhookConfigured),
    });
  });

  // Public cached Pathao location proxy endpoints (IDs + names only; never expose credentials or tokens)
  const parseLocationIdParam = (raw: unknown): number | null => {
    const str = typeof raw === 'string' ? raw.trim() : typeof raw === 'number' ? String(raw) : '';
    if (!/^\d+$/.test(str)) return null;
    const num = Number(str);
    if (!Number.isInteger(num) || num <= 0 || num > 1_000_000) return null;
    return num;
  };

  app.get('/api/pathao/cities', async (_req, res) => {
    const pathao = logisticsConfigStore.getCarrierStatus('pathao');
    if (!pathao.active || !pathaoCourier.isDispatchConfigured()) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(503).json({
        ok: false,
        fallback: true,
        error: 'City list is currently unavailable.',
      });
      return;
    }

    const result = await pathaoCourier.getCities();
    if (!result.ok) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.status).json({
        ok: false,
        fallback: true,
        error: result.error,
      });
      return;
    }

    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.json({
      ok: true,
      cities: result.items,
    });
  });

  app.get('/api/pathao/zones', async (req, res) => {
    const cityId = parseLocationIdParam(req.query.cityId ?? req.query.city_id);
    if (!cityId) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(400).json({
        ok: false,
        fallback: false,
        error: 'A valid positive cityId query parameter is required.',
      });
      return;
    }

    const pathao = logisticsConfigStore.getCarrierStatus('pathao');
    if (!pathao.active || !pathaoCourier.isDispatchConfigured()) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(503).json({
        ok: false,
        fallback: true,
        error: 'Zone list is currently unavailable.',
      });
      return;
    }

    const result = await pathaoCourier.getZones(cityId);
    if (!result.ok) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.status).json({
        ok: false,
        fallback: true,
        error: result.error,
      });
      return;
    }

    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.json({
      ok: true,
      cityId,
      zones: result.items,
    });
  });

  app.get('/api/pathao/areas', async (req, res) => {
    const zoneId = parseLocationIdParam(req.query.zoneId ?? req.query.zone_id);
    if (!zoneId) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(400).json({
        ok: false,
        fallback: false,
        error: 'A valid positive zoneId query parameter is required.',
      });
      return;
    }

    const pathao = logisticsConfigStore.getCarrierStatus('pathao');
    if (!pathao.active || !pathaoCourier.isDispatchConfigured()) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(503).json({
        ok: false,
        fallback: true,
        error: 'Area list is currently unavailable.',
      });
      return;
    }

    const result = await pathaoCourier.getAreas(zoneId);
    if (!result.ok) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.status).json({
        ok: false,
        fallback: true,
        error: result.error,
      });
      return;
    }

    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.json({
      ok: true,
      zoneId,
      areas: result.items,
    });
  });

  app.post('/api/pathao/price-plan', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};

    const cityId = parseLocationIdParam(body.recipientCityId ?? body.cityId);
    const zoneId = parseLocationIdParam(body.recipientZoneId ?? body.zoneId);
    if (!cityId || !zoneId) {
      res.status(400).json({
        ok: false,
        fallback: false,
        error: 'Valid positive recipientCityId and recipientZoneId are required.',
      });
      return;
    }

    const pathao = logisticsConfigStore.getCarrierStatus('pathao');
    if (!pathao.active || !pathaoCourier.isDispatchConfigured()) {
      res.status(503).json({
        ok: false,
        fallback: true,
        error: 'Delivery fee calculation is currently unavailable.',
      });
      return;
    }

    let computedWeightKg: number | undefined;
    if (Array.isArray(body.items) && body.items.length > 0) {
      let sumKg = 0;
      for (const rawItem of body.items.slice(0, 50)) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const item = rawItem as Record<string, unknown>;
        const qtyRaw = Number(item.quantity);
        const qty = Number.isFinite(qtyRaw) ? Math.max(1, Math.min(99, Math.floor(qtyRaw))) : 1;
        const wRaw = Number(item.weightKg);
        const unitKg = Number.isFinite(wRaw) && wRaw > 0 && wRaw <= 10 ? wRaw : 0.5;
        sumKg += unitKg * qty;
      }
      computedWeightKg = Math.round(Math.min(10, Math.max(0.5, sumKg)) * 100) / 100;
    } else {
      const rawWeight = Number(body.itemWeight);
      computedWeightKg =
        Number.isFinite(rawWeight) && rawWeight > 0
          ? Math.round(Math.min(10, Math.max(0.5, rawWeight)) * 100) / 100
          : 0.5;
    }

    const result = await pathaoCourier.calculatePricePlan({
      recipientCityId: cityId,
      recipientZoneId: zoneId,
      itemWeight: computedWeightKg,
    });

    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        fallback: true,
        error: result.error,
      });
      return;
    }

    res.json({
      ok: true,
      finalPrice: result.finalPrice,
      price: result.price,
      discount: result.discount,
      promoDiscount: result.promoDiscount,
      additionalCharge: result.additionalCharge,
      itemWeight: result.itemWeight,
      recipientCityId: result.recipientCityId,
      recipientZoneId: result.recipientZoneId,
    });
  });

  // Protected Admin Portal -> Courier Logistics Configuration, Testing & Webhook Logs
  app.get('/api/admin/logistics/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (
      !requireAnyAreaAccess(req, res, [{ area: 'logistics', minLevel: 'view' }])
    ) {
      return;
    }
    res.json({
      pathao: logisticsConfigStore.getCarrierStatus('pathao'),
      redx: logisticsConfigStore.getCarrierStatus('redx'),
      pathaoWebhookEvents: logisticsConfigStore.listWebhookEvents('pathao').slice(0, 25),
      redxWebhookEvents: logisticsConfigStore.listWebhookEvents('redx').slice(0, 25),
    });
  });

  app.post('/api/admin/logistics/:carrier/credentials', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireOwner(req, res)) return;
    const carrierRaw = req.params.carrier.trim().toLowerCase();
    if (carrierRaw !== 'pathao' && carrierRaw !== 'redx') {
      res.status(400).json({ error: 'Unsupported courier carrier.' });
      return;
    }
    const carrier = carrierRaw as CourierCarrierId;
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const status = logisticsConfigStore.updateCarrierCredentials(carrier, body);
    res.json({
      ok: true,
      carrierStatus: status,
    });
  });

  app.post('/api/admin/logistics/:carrier/test', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireOwner(req, res)) return;
    const carrierRaw = req.params.carrier.trim().toLowerCase();
    if (carrierRaw !== 'pathao' && carrierRaw !== 'redx') {
      res.status(400).json({ error: 'Unsupported courier carrier.' });
      return;
    }
    const carrier = carrierRaw as CourierCarrierId;

    if (carrier === 'pathao') {
      const result = await pathaoCourier.testConnection();
      const status = logisticsConfigStore.recordTestOutcome(
        'pathao',
        result.ok,
        result.message
      );
      res.status(result.ok ? 200 : result.status).json({
        ok: result.ok,
        message: result.message,
        carrierStatus: status,
      });
      return;
    }

    const result = await redxCourier.testConnection();
    const status = logisticsConfigStore.recordTestOutcome(
      'redx',
      result.ok,
      result.message
    );
    res.status(result.ok ? 200 : result.status).json({
      ok: result.ok,
      message: result.message,
      pickupStores: result.pickupStores,
      carrierStatus: status,
    });
  });

  app.post('/api/admin/logistics/:carrier/disconnect', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireOwner(req, res)) return;
    const carrierRaw = req.params.carrier.trim().toLowerCase();
    if (carrierRaw !== 'pathao' && carrierRaw !== 'redx') {
      res.status(400).json({ error: 'Unsupported courier carrier.' });
      return;
    }
    const status = logisticsConfigStore.disconnectCarrier(carrierRaw as CourierCarrierId);
    res.json({
      ok: true,
      carrierStatus: status,
    });
  });

  // Protected Admin Portal -> Pathao Courier Dispatch ("Send to Pathao")
  app.post('/api/admin/orders/:orderId/pathao', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireAnyAreaAccess(req, res, [{ area: 'orders', minLevel: 'edit' }])) return;
    const pathaoStatus = logisticsConfigStore.getCarrierStatus('pathao');
    if (!pathaoStatus.active) {
      res.status(409).json({
        error: 'Pathao Courier is currently Not Active. Enable it in Settings → Courier Integration.',
      });
      return;
    }

    const existing = orderStore.findByOrderId(req.params.orderId);
    if (!existing) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    if (existing.pathao?.consignmentId) {
      res.status(409).json({
        error: `Order #${existing.orderId} is already dispatched via Pathao (${existing.pathao.consignmentId}).`,
        order: existing,
      });
      return;
    }

    const body = (req.body ?? {}) as {
      recipientCityId?: unknown;
      recipientZoneId?: unknown;
      recipientAreaId?: unknown;
      itemWeight?: unknown;
    };

    const cityOverride = parseLocationIdParam(body.recipientCityId);
    const zoneOverride = parseLocationIdParam(body.recipientZoneId);
    const areaOverride = parseLocationIdParam(body.recipientAreaId);
    const weightOverride = Number(body.itemWeight);

    const dispatchResult = await pathaoCourier.createOrderShipment(existing, {
      recipientCityId: cityOverride ?? existing.pathaoCityId,
      recipientZoneId: zoneOverride ?? existing.pathaoZoneId,
      recipientAreaId: areaOverride ?? existing.pathaoAreaId,
      itemWeight:
        Number.isFinite(weightOverride) && weightOverride >= 0.5 && weightOverride <= 10
          ? weightOverride
          : undefined,
    });

    if (!dispatchResult.ok) {
      res.status(dispatchResult.status).json({ error: dispatchResult.error });
      return;
    }

    const attached = await orderStore.attachPathaoDispatch(existing.orderId, {
      consignmentId: dispatchResult.consignmentId,
      merchantOrderId: dispatchResult.merchantOrderId,
      courierStatus: dispatchResult.courierStatus,
      deliveryFee: dispatchResult.deliveryFee,
      storeId: dispatchResult.storeId,
      recipientCity: dispatchResult.recipientCity,
      recipientZone: dispatchResult.recipientZone,
      recipientArea: dispatchResult.recipientArea,
    });

    if (!attached) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    res.status(200).json({
      ok: true,
      order: attached.order,
      statusDisplay: 'Dispatched / In Transit',
      consignmentId: dispatchResult.consignmentId,
      courierStatus: dispatchResult.courierStatus,
      githubSynced: attached.githubSynced,
      githubError: attached.githubError,
      pathaoConfigured: pathaoCourier.isDispatchConfigured(),
    });
  });

  // Protected Admin Portal -> RedX Courier Dispatch & Live Parcel Tracking
  app.post('/api/admin/orders/:orderId/redx', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireAnyAreaAccess(req, res, [{ area: 'orders', minLevel: 'edit' }])) return;
    const redxStatus = logisticsConfigStore.getCarrierStatus('redx');
    if (!redxStatus.active) {
      res.status(409).json({
        error: 'RedX Courier is currently Not Active. Enable it in Settings → Courier Integration.',
      });
      return;
    }

    const existing = orderStore.findByOrderId(req.params.orderId);
    if (!existing) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    if (existing.redx?.trackingId) {
      res.status(409).json({
        error: `Order #${existing.orderId} is already dispatched via RedX (${existing.redx.trackingId}).`,
        order: existing,
      });
      return;
    }

    const body = (req.body ?? {}) as {
      deliveryArea?: unknown;
      deliveryAreaId?: unknown;
      parcelWeightGrams?: unknown;
      pickupStoreId?: unknown;
      instruction?: unknown;
    };

    const areaIdOverride = Number(body.deliveryAreaId);
    const weightGramsOverride = Number(body.parcelWeightGrams);
    const pickupStoreOverride = Number(body.pickupStoreId);

    const dispatchResult = await redxCourier.createOrderShipment(existing, {
      deliveryArea: typeof body.deliveryArea === 'string' ? body.deliveryArea : undefined,
      deliveryAreaId:
        Number.isInteger(areaIdOverride) && areaIdOverride > 0 ? areaIdOverride : undefined,
      parcelWeightGrams:
        Number.isFinite(weightGramsOverride) &&
        weightGramsOverride >= 100 &&
        weightGramsOverride <= 20000
          ? weightGramsOverride
          : undefined,
      pickupStoreId:
        Number.isInteger(pickupStoreOverride) && pickupStoreOverride > 0
          ? pickupStoreOverride
          : undefined,
      instruction: typeof body.instruction === 'string' ? body.instruction : undefined,
    });

    if (!dispatchResult.ok) {
      res.status(dispatchResult.status).json({ error: dispatchResult.error });
      return;
    }

    const attached = await orderStore.attachRedxDispatch(existing.orderId, {
      trackingId: dispatchResult.trackingId,
      merchantOrderId: dispatchResult.merchantOrderId,
      courierStatus: dispatchResult.courierStatus,
      deliveryFee: dispatchResult.deliveryFee,
      storeId: dispatchResult.storeId,
      deliveryArea: dispatchResult.deliveryArea,
      deliveryAreaId: dispatchResult.deliveryAreaId,
    });

    if (!attached) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }

    res.status(200).json({
      ok: true,
      order: attached.order,
      statusDisplay: 'Dispatched / In Transit',
      trackingId: dispatchResult.trackingId,
      courierStatus: dispatchResult.courierStatus,
      githubSynced: attached.githubSynced,
      githubError: attached.githubError,
      redxConfigured: redxCourier.isDispatchConfigured(),
    });
  });

  app.get('/api/admin/orders/:orderId/redx/track', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (
      !requireAnyAreaAccess(req, res, [
        { area: 'orders', minLevel: 'view' },
        { area: 'logistics', minLevel: 'view' },
      ])
    ) {
      return;
    }

    const existing = orderStore.findByOrderId(req.params.orderId);
    if (!existing) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }
    if (!existing.redx?.trackingId) {
      res.status(400).json({ error: 'Order has not been dispatched to RedX yet.' });
      return;
    }

    const trackResult = await redxCourier.trackParcel(existing.redx.trackingId);
    if (!trackResult.ok) {
      res.status(trackResult.status).json({ error: trackResult.error });
      return;
    }

    const wasDeliveredBefore = existing.status === 'Delivered';
    const applied = await orderStore.applyRedxWebhookUpdate(
      {
        trackingId: existing.redx.trackingId,
        merchantOrderId: existing.orderId,
      },
      {
        courierStatus: trackResult.courierStatus,
        event: 'api_track_sync',
        timestamp: trackResult.timestamp,
        note: trackResult.note,
      }
    );

    let trackedOrder = applied?.order ?? existing;
    if (applied?.order) {
      const redxStatus = applied.order.redx?.courierStatus;
      if (applied.order.status === 'Delivered') {
        const lRes = await loyaltyStore.settleOrderDelivered(applied.order, 'Courier Tracking');
        if (lRes.storageReady && lRes.earnStatus) {
          trackedOrder =
            orderStore.applyLoyaltySnapshot(applied.order.orderId, {
              loyaltyCustomerKey: lRes.customerKey,
              loyaltyEarnStatus: lRes.earnStatus,
              loyaltyRedeemStatus: lRes.redeemStatus,
              loyaltyBalanceAfterOrder: lRes.balanceAfter,
            }) ?? trackedOrder;
        }
      } else if (redxStatus === 'Returned' || redxStatus === 'Cancelled') {
        const lRes = await loyaltyStore.settleOrderCancelledOrReturned(applied.order, {
          wasDelivered: wasDeliveredBefore,
          reason: `Courier status: ${redxStatus}`,
          actor: 'Courier Tracking',
        });
        if (lRes.storageReady && lRes.earnStatus) {
          trackedOrder =
            orderStore.applyLoyaltySnapshot(applied.order.orderId, {
              loyaltyCustomerKey: lRes.customerKey,
              loyaltyEarnStatus: lRes.earnStatus,
              loyaltyRedeemStatus: lRes.redeemStatus,
              loyaltyBalanceAfterOrder: lRes.balanceAfter,
            }) ?? trackedOrder;
        }
      }
    }

    res.json({
      ok: true,
      order: trackedOrder,
      tracking: trackResult,
    });
  });

  // Pathao Courier Merchant Webhook (Verification Handshake 202 + Signature Verified Updates)
  app.post('/api/webhooks/pathao', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawHeader = req.headers['x-pathao-signature'];
    const signatureHeader = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    const rawText = typeof req.body === 'string' ? req.body : '';
    const rawBody =
      (req as express.Request & { rawBody?: Buffer }).rawBody ??
      Buffer.from(rawText, 'utf8');

    const verified = pathaoCourier.verifyAndParseWebhook({
      signatureHeader,
      rawBody,
      body: req.body,
    });

    if (!verified.ok) {
      logisticsConfigStore.appendWebhookEvent({
        carrier: 'pathao',
        timestamp: new Date().toISOString(),
        event: 'webhook_rejected',
        outcome: 'rejected',
        note: verified.error,
      });
      res.status(verified.status).json({ error: verified.error });
      return;
    }

    res.setHeader('X-Pathao-Merchant-Webhook-Integration-Secret', verified.secret);

    if (verified.isHandshake) {
      logisticsConfigStore.appendWebhookEvent({
        carrier: 'pathao',
        timestamp: new Date().toISOString(),
        event: 'webhook_integration',
        outcome: 'handshake',
        note: 'Integration handshake verified (HTTP 202).',
      });
      res.status(202).json({ status: 'accepted' });
      return;
    }

    const matchedBeforePathao =
      (verified.consignmentId
        ? orderStore.findByConsignmentId(verified.consignmentId)
        : null) ??
      (verified.merchantOrderId
        ? orderStore.findByOrderId(verified.merchantOrderId)
        : null);
    const wasDeliveredBeforePathao = matchedBeforePathao?.status === 'Delivered';

    const updated = await orderStore.applyPathaoWebhookUpdate(
      {
        consignmentId: verified.consignmentId,
        merchantOrderId: verified.merchantOrderId,
      },
      {
        courierStatus: verified.courierStatus,
        event: verified.event,
        timestamp: verified.timestamp,
        note: verified.note,
        deliveryFee: verified.deliveryFee,
      }
    );

    if (!updated) {
      logisticsConfigStore.appendWebhookEvent({
        carrier: 'pathao',
        timestamp: verified.timestamp,
        event: verified.event || verified.courierStatus,
        trackingId: verified.consignmentId,
        orderId: verified.merchantOrderId || undefined,
        outcome: 'unmatched',
        note: verified.note || 'Received event with no matching local order.',
      });
      res.status(200).json({
        status: 'accepted',
        matched: false,
        consignmentId: verified.consignmentId,
        merchantOrderId: verified.merchantOrderId,
        courierStatus: verified.courierStatus,
      });
      return;
    }

    logisticsConfigStore.appendWebhookEvent({
      carrier: 'pathao',
      timestamp: verified.timestamp,
      event: verified.event || verified.courierStatus,
      trackingId: updated.order.pathao?.consignmentId,
      orderId: updated.order.orderId,
      outcome: 'matched',
      note: verified.note || updated.order.pathao?.courierStatusLabel || 'Order status synced.',
    });

    const pathaoStatus = updated.order.pathao?.courierStatus;
    if (updated.order.status === 'Delivered') {
      reviewsStore.ensureInviteTokenForOrder(updated.order.orderId);
      const lRes = await loyaltyStore.settleOrderDelivered(updated.order, 'Pathao Webhook');
      if (lRes.storageReady && lRes.earnStatus) {
        orderStore.applyLoyaltySnapshot(updated.order.orderId, {
          loyaltyCustomerKey: lRes.customerKey,
          loyaltyEarnStatus: lRes.earnStatus,
          loyaltyRedeemStatus: lRes.redeemStatus,
          loyaltyBalanceAfterOrder: lRes.balanceAfter,
        });
      }
    } else if (pathaoStatus === 'Return' || pathaoStatus === 'Pickup_Cancelled') {
      const lRes = await loyaltyStore.settleOrderCancelledOrReturned(updated.order, {
        wasDelivered: wasDeliveredBeforePathao,
        reason: `Courier status: ${pathaoStatus}`,
        actor: 'Pathao Webhook',
      });
      if (lRes.storageReady && lRes.earnStatus) {
        orderStore.applyLoyaltySnapshot(updated.order.orderId, {
          loyaltyCustomerKey: lRes.customerKey,
          loyaltyEarnStatus: lRes.earnStatus,
          loyaltyRedeemStatus: lRes.redeemStatus,
          loyaltyBalanceAfterOrder: lRes.balanceAfter,
        });
      }
    }

    res.status(200).json({
      status: 'accepted',
      matched: true,
      orderId: updated.order.orderId,
      consignmentId: updated.order.pathao?.consignmentId,
      orderStatus: updated.order.status,
      courierStatus: updated.order.pathao?.courierStatus,
      githubSynced: updated.githubSynced,
    });
  });

  // RedX Courier Webhook Receiver (Secret Verified + Live Order Status Sync)
  app.post('/api/webhooks/redx', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawSig = req.headers['x-redx-signature'] ?? req.headers['x-webhook-secret'];
    const secretHeader = Array.isArray(rawSig) ? rawSig[0] : rawSig;
    const rawAuth = req.headers.authorization;
    const authorizationHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
    const querySecret = typeof req.query.secret === 'string' ? req.query.secret : undefined;
    const rawText = typeof req.body === 'string' ? req.body : '';
    const rawBody =
      (req as express.Request & { rawBody?: Buffer }).rawBody ??
      Buffer.from(rawText, 'utf8');

    const verified = redxCourier.verifyAndParseWebhook({
      secretHeader,
      authorizationHeader,
      querySecret,
      rawBody,
      body: req.body,
    });

    if (!verified.ok) {
      logisticsConfigStore.appendWebhookEvent({
        carrier: 'redx',
        timestamp: new Date().toISOString(),
        event: 'webhook_rejected',
        outcome: 'rejected',
        note: verified.error,
      });
      res.status(verified.status).json({ error: verified.error });
      return;
    }

    const matchedBeforeRedx =
      (verified.trackingId ? orderStore.findByRedxTrackingId(verified.trackingId) : null) ??
      (verified.merchantOrderId ? orderStore.findByOrderId(verified.merchantOrderId) : null);
    const wasDeliveredBeforeRedx = matchedBeforeRedx?.status === 'Delivered';

    const updated = await orderStore.applyRedxWebhookUpdate(
      {
        trackingId: verified.trackingId,
        merchantOrderId: verified.merchantOrderId,
      },
      {
        courierStatus: verified.courierStatus,
        event: verified.event,
        timestamp: verified.timestamp,
        note: verified.note,
        deliveryFee: verified.deliveryFee,
      }
    );

    if (!updated) {
      logisticsConfigStore.appendWebhookEvent({
        carrier: 'redx',
        timestamp: verified.timestamp,
        event: verified.event || verified.courierStatus,
        trackingId: verified.trackingId,
        orderId: verified.merchantOrderId || undefined,
        outcome: 'unmatched',
        note: verified.note || 'Received event with no matching local order.',
      });
      res.status(200).json({
        status: 'accepted',
        matched: false,
        trackingId: verified.trackingId,
        merchantOrderId: verified.merchantOrderId,
        courierStatus: verified.courierStatus,
      });
      return;
    }

    logisticsConfigStore.appendWebhookEvent({
      carrier: 'redx',
      timestamp: verified.timestamp,
      event: verified.event || verified.courierStatus,
      trackingId: updated.order.redx?.trackingId,
      orderId: updated.order.orderId,
      outcome: 'matched',
      note: verified.note || updated.order.redx?.courierStatusLabel || 'Order status synced.',
    });

    const redxStatus = updated.order.redx?.courierStatus;
    if (updated.order.status === 'Delivered') {
      reviewsStore.ensureInviteTokenForOrder(updated.order.orderId);
      const lRes = await loyaltyStore.settleOrderDelivered(updated.order, 'RedX Webhook');
      if (lRes.storageReady && lRes.earnStatus) {
        orderStore.applyLoyaltySnapshot(updated.order.orderId, {
          loyaltyCustomerKey: lRes.customerKey,
          loyaltyEarnStatus: lRes.earnStatus,
          loyaltyRedeemStatus: lRes.redeemStatus,
          loyaltyBalanceAfterOrder: lRes.balanceAfter,
        });
      }
    } else if (redxStatus === 'Returned' || redxStatus === 'Cancelled') {
      const lRes = await loyaltyStore.settleOrderCancelledOrReturned(updated.order, {
        wasDelivered: wasDeliveredBeforeRedx,
        reason: `Courier status: ${redxStatus}`,
        actor: 'RedX Webhook',
      });
      if (lRes.storageReady && lRes.earnStatus) {
        orderStore.applyLoyaltySnapshot(updated.order.orderId, {
          loyaltyCustomerKey: lRes.customerKey,
          loyaltyEarnStatus: lRes.earnStatus,
          loyaltyRedeemStatus: lRes.redeemStatus,
          loyaltyBalanceAfterOrder: lRes.balanceAfter,
        });
      }
    }

    res.status(200).json({
      status: 'accepted',
      matched: true,
      orderId: updated.order.orderId,
      trackingId: updated.order.redx?.trackingId,
      orderStatus: updated.order.status,
      courierStatus: updated.order.redx?.courierStatus,
      githubSynced: updated.githubSynced,
    });
  });

  // Public Contact Us Form -> Auto-forwards to Gallery Sports email with Reply-To customer & fixed subject
  app.post('/api/contact', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = await contactMailer.submitContactInquiry(req.body);
    if (!result.ok) {
      res.status(result.status).json({
        error: result.error || 'Unable to send your message right now.',
        mailtoFallbackUrl: result.mailtoFallbackUrl,
      });
      return;
    }
    res.status(result.status).json({
      ok: true,
      emailSent: result.emailSent,
      provider: result.provider,
      subject: result.subject,
      recipient: result.recipient,
      mailtoFallbackUrl: result.mailtoFallbackUrl,
    });
  });

  // Verified-Buyer Product Reviews (public read, delivered-order token required to submit)
  app.get('/api/reviews', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;
    res.json({
      reviews: reviewsStore.listPublicReviews(productId),
    });
  });

  app.get('/api/reviews/invite', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const result = reviewsStore.getInviteByToken(token, orderStore);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ invite: result.invite });
  });

  app.post('/api/reviews/pending', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as { orders?: unknown };
    const rawOrders = Array.isArray(body.orders) ? body.orders : [];
    const candidates = rawOrders
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 20)
      .map((item) => ({
        orderId: typeof item.orderId === 'string' ? item.orderId : undefined,
        email: typeof item.email === 'string' ? item.email : undefined,
        phone: typeof item.phone === 'string' ? item.phone : undefined,
      }));
    const pending = reviewsStore.getPendingInvitesForVerifiedOrders(candidates, orderStore);
    res.json({ pending });
  });

  app.post('/api/reviews/submit', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const result = reviewsStore.submitVerifiedReview(
      {
        token: body.token,
        productId: body.productId,
        authorName: body.authorName,
        rating: body.rating,
        comment: body.comment,
        sizeFit: body.sizeFit,
        photoUrl: body.photoUrl,
      },
      orderStore
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ review: result.review });
  });

  app.get('/api/admin/reviews/invite-link/:orderId', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!requireAnyAreaAccess(req, res, [{ area: 'orders', minLevel: 'view' }])) return;
    const order = orderStore.findByOrderId(req.params.orderId);
    if (!order) {
      res.status(404).json({ error: 'Order ID not found.' });
      return;
    }
    if (order.status !== 'Delivered') {
      res.status(409).json({
        error: 'Review links are only available once an order is marked Delivered.',
      });
      return;
    }
    const token = reviewsStore.ensureInviteTokenForOrder(order.orderId);
    const invite = buildReviewInviteUrls(req, order.orderId, token, order.phone);
    res.json({
      orderId: order.orderId,
      ...invite,
      automatedSendingNote:
        'Manual link ready to copy or share on WhatsApp. Automated 2–3 day post-delivery sending requires connecting a WhatsApp Business API or SMS gateway scheduler.',
    });
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });
}
