import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_LOGISTICS_SETTINGS,
  type CourierCarrierId,
  type CourierEnvironment,
  type CourierPublicSettings,
} from '../data/orderStatusCore.ts';
import type { PathaoCourierEnv } from './pathaoCourier.ts';

export const DEFAULT_REDX_PRODUCTION_URL = 'https://openapi.redx.com.bd/v1.0.0-beta';
export const DEFAULT_REDX_SANDBOX_URL = 'https://sandbox.redx.com.bd/v1.0.0-beta';

export interface CourierWebhookLogEntry {
  id: string;
  carrier: CourierCarrierId;
  timestamp: string;
  event: string;
  trackingId?: string;
  orderId?: string;
  outcome: 'matched' | 'unmatched' | 'handshake' | 'rejected';
  note: string;
}

export interface CarrierCredentialsStatus {
  carrier: CourierCarrierId;
  active: boolean;
  disconnected: boolean;
  connected: boolean;
  webhookConfigured: boolean;
  source: 'env' | 'runtime' | 'mixed' | 'unconfigured';
  environment: CourierEnvironment;
  baseUrl: string;
  storeId: string;
  pickupPhone: string;
  pickupHubAddress: string;
  webhookUrl: string;
  hasAccessToken: boolean;
  accessTokenPreview: string;
  hasClientId: boolean;
  clientIdPreview: string;
  hasClientSecret: boolean;
  hasUsername: boolean;
  usernamePreview: string;
  hasPassword: boolean;
  hasWebhookSecret: boolean;
  webhookSecretPreview: string;
  lastTestedAt?: string;
  lastTestOk?: boolean;
  lastTestMessage?: string;
}

interface StoredRuntimeSecrets {
  pathao: {
    disconnected?: boolean;
    environment?: CourierEnvironment;
    baseUrl?: string;
    clientId?: string;
    clientSecret?: string;
    username?: string;
    password?: string;
    storeId?: string;
    pickupPhone?: string;
    pickupHubAddress?: string;
    webhookSecret?: string;
    webhookUrl?: string;
    lastTestedAt?: string;
    lastTestOk?: boolean;
    lastTestMessage?: string;
  };
  redx: {
    disconnected?: boolean;
    environment?: CourierEnvironment;
    baseUrl?: string;
    accessToken?: string;
    storeId?: string;
    pickupPhone?: string;
    pickupHubAddress?: string;
    webhookSecret?: string;
    webhookUrl?: string;
    lastTestedAt?: string;
    lastTestOk?: boolean;
    lastTestMessage?: string;
  };
  webhookEvents: CourierWebhookLogEntry[];
}

export interface LogisticsConfigStoreOptions {
  storageFilePath?: string;
  env?: Record<string, string | undefined>;
}

function cleanEnvValue(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'skip') return '';
  return trimmed;
}

function maskSecretPreview(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

function maskIdentifierPreview(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  if (clean.length <= 6) return `${clean.slice(0, 2)}••`;
  return `${clean.slice(0, 3)}•••${clean.slice(-3)}`;
}

function sanitizeText(raw: unknown, maxLen = 220): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function inferPathaoEnvFromUrl(baseUrl: string): CourierEnvironment {
  return baseUrl.toLowerCase().includes('sandbox') ? 'sandbox' : 'production';
}

function inferRedxEnvFromUrl(baseUrl: string): CourierEnvironment {
  return baseUrl.toLowerCase().includes('sandbox') ? 'sandbox' : 'production';
}

export function createLogisticsConfigStore(options: LogisticsConfigStoreOptions = {}) {
  const storagePath = options.storageFilePath
    ? path.resolve(options.storageFilePath)
    : undefined;
  const env = options.env ?? process.env;

  let state: StoredRuntimeSecrets = {
    pathao: {},
    redx: {},
    webhookEvents: [],
  };

  if (storagePath && fs.existsSync(storagePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(storagePath, 'utf8')) as Partial<StoredRuntimeSecrets>;
      if (parsed && typeof parsed === 'object') {
        state = {
          pathao: parsed.pathao && typeof parsed.pathao === 'object' ? { ...parsed.pathao } : {},
          redx: parsed.redx && typeof parsed.redx === 'object' ? { ...parsed.redx } : {},
          webhookEvents: Array.isArray(parsed.webhookEvents)
            ? parsed.webhookEvents.slice(0, 80)
            : [],
        };
      }
    } catch {
      // Keep defaults if runtime file is corrupted
    }
  }

  const persist = () => {
    if (!storagePath) return;
    try {
      fs.mkdirSync(path.dirname(storagePath), { recursive: true });
      fs.writeFileSync(storagePath, JSON.stringify(state, null, 2), 'utf8');
    } catch {
      // Ignore write failures in read-only runtimes
    }
  };

  const getPathaoRuntimeEnv = (): PathaoCourierEnv => {
    const envBaseUrl = cleanEnvValue(env.PATHAO_BASE_URL);
    const environment: CourierEnvironment =
      state.pathao.environment ??
      (envBaseUrl ? inferPathaoEnvFromUrl(envBaseUrl) : 'production');
    const resolvedBaseUrl =
      state.pathao.baseUrl ||
      envBaseUrl ||
      (environment === 'sandbox'
        ? 'https://courier-api-sandbox.pathao.com'
        : 'https://api-hermes.pathao.com');

    return {
      PATHAO_BASE_URL: resolvedBaseUrl,
      PATHAO_CLIENT_ID: state.pathao.clientId || cleanEnvValue(env.PATHAO_CLIENT_ID),
      PATHAO_CLIENT_SECRET:
        state.pathao.clientSecret || cleanEnvValue(env.PATHAO_CLIENT_SECRET),
      PATHAO_USERNAME: state.pathao.username || cleanEnvValue(env.PATHAO_USERNAME),
      PATHAO_PASSWORD: state.pathao.password || cleanEnvValue(env.PATHAO_PASSWORD),
      PATHAO_STORE_ID:
        state.pathao.storeId ||
        cleanEnvValue(env.PATHAO_STORE_ID) ||
        DEFAULT_LOGISTICS_SETTINGS.pathao.storeId,
      PATHAO_WEBHOOK_SECRET:
        state.pathao.webhookSecret || cleanEnvValue(env.PATHAO_WEBHOOK_SECRET),
    };
  };

  const getRedxRuntimeConfig = () => {
    const envBaseUrl = cleanEnvValue(env.REDX_BASE_URL);
    const environment: CourierEnvironment =
      state.redx.environment ??
      (envBaseUrl ? inferRedxEnvFromUrl(envBaseUrl) : 'production');
    const baseUrl =
      state.redx.baseUrl ||
      envBaseUrl ||
      (environment === 'sandbox' ? DEFAULT_REDX_SANDBOX_URL : DEFAULT_REDX_PRODUCTION_URL);
    const disconnected = Boolean(state.redx.disconnected);
    const accessToken = disconnected
      ? ''
      : state.redx.accessToken || cleanEnvValue(env.REDX_ACCESS_TOKEN);
    const storeIdStr = disconnected
      ? ''
      : state.redx.storeId || cleanEnvValue(env.REDX_STORE_ID);
    const storeId = /^\d+$/.test(storeIdStr) ? Number(storeIdStr) : 0;
    const webhookSecret = disconnected
      ? ''
      : state.redx.webhookSecret || cleanEnvValue(env.REDX_WEBHOOK_SECRET);
    const pickupPhone =
      state.redx.pickupPhone ||
      cleanEnvValue(env.REDX_PICKUP_PHONE) ||
      DEFAULT_LOGISTICS_SETTINGS.redx.pickupPhone;
    const pickupHubAddress =
      state.redx.pickupHubAddress ||
      cleanEnvValue(env.REDX_PICKUP_ADDRESS) ||
      DEFAULT_LOGISTICS_SETTINGS.redx.pickupHubAddress;

    return {
      disconnected,
      environment,
      baseUrl,
      accessToken,
      storeIdStr,
      storeId,
      webhookSecret,
      pickupPhone,
      pickupHubAddress,
    };
  };

  const getCarrierStatus = (
    carrier: CourierCarrierId,
    publicOverride?: Partial<CourierPublicSettings>
  ): CarrierCredentialsStatus => {
    if (carrier === 'pathao') {
      const merged = getPathaoRuntimeEnv();
      const disconnected = Boolean(state.pathao.disconnected);
      const hasEnv = Boolean(
        cleanEnvValue(env.PATHAO_CLIENT_ID) ||
          cleanEnvValue(env.PATHAO_CLIENT_SECRET) ||
          cleanEnvValue(env.PATHAO_USERNAME) ||
          cleanEnvValue(env.PATHAO_STORE_ID)
      );
      const hasRuntime = Boolean(
        state.pathao.clientId ||
          state.pathao.clientSecret ||
          state.pathao.username ||
          state.pathao.storeId
      );
      const clientId = merged.PATHAO_CLIENT_ID ?? '';
      const clientSecret = merged.PATHAO_CLIENT_SECRET ?? '';
      const username = merged.PATHAO_USERNAME ?? '';
      const password = merged.PATHAO_PASSWORD ?? '';
      const storeId = merged.PATHAO_STORE_ID ?? DEFAULT_LOGISTICS_SETTINGS.pathao.storeId;
      const webhookSecret = merged.PATHAO_WEBHOOK_SECRET ?? '';
      const baseUrl = merged.PATHAO_BASE_URL ?? 'https://api-hermes.pathao.com';
      const environment: CourierEnvironment =
        state.pathao.environment ?? inferPathaoEnvFromUrl(baseUrl);
      const hasFullCreds = Boolean(
        clientId && clientSecret && username && password && /^\d+$/.test(storeId) && Number(storeId) > 0
      );
      const connected = !disconnected && hasFullCreds;
      const active = !disconnected;

      return {
        carrier: 'pathao',
        active,
        disconnected,
        connected,
        webhookConfigured: !disconnected,
        source:
          hasEnv && hasRuntime
            ? 'mixed'
            : hasRuntime
            ? 'runtime'
            : hasEnv
            ? 'env'
            : 'unconfigured',
        environment,
        baseUrl,
        storeId: storeId || publicOverride?.storeId || '',
        pickupPhone:
          state.pathao.pickupPhone ||
          publicOverride?.pickupPhone ||
          DEFAULT_LOGISTICS_SETTINGS.pathao.pickupPhone,
        pickupHubAddress:
          state.pathao.pickupHubAddress ||
          publicOverride?.pickupHubAddress ||
          DEFAULT_LOGISTICS_SETTINGS.pathao.pickupHubAddress,
        webhookUrl:
          state.pathao.webhookUrl ||
          publicOverride?.webhookUrl ||
          DEFAULT_LOGISTICS_SETTINGS.pathao.webhookUrl,
        hasAccessToken: false,
        accessTokenPreview: '',
        hasClientId: Boolean(clientId),
        clientIdPreview: maskIdentifierPreview(clientId),
        hasClientSecret: Boolean(clientSecret),
        hasUsername: Boolean(username),
        usernamePreview: maskIdentifierPreview(username),
        hasPassword: Boolean(password),
        hasWebhookSecret: Boolean(webhookSecret),
        webhookSecretPreview: maskSecretPreview(webhookSecret),
        lastTestedAt: state.pathao.lastTestedAt,
        lastTestOk: state.pathao.lastTestOk,
        lastTestMessage: state.pathao.lastTestMessage,
      };
    }

    const redx = getRedxRuntimeConfig();
    const hasEnv = Boolean(
      cleanEnvValue(env.REDX_ACCESS_TOKEN) ||
        cleanEnvValue(env.REDX_STORE_ID) ||
        cleanEnvValue(env.REDX_WEBHOOK_SECRET)
    );
    const hasRuntime = Boolean(
      state.redx.accessToken || state.redx.storeId || state.redx.webhookSecret
    );
    const connected = Boolean(!redx.disconnected && redx.accessToken && redx.storeId > 0);
    const active = connected;

    return {
      carrier: 'redx',
      active,
      disconnected: redx.disconnected,
      connected,
      webhookConfigured: Boolean(!redx.disconnected && redx.webhookSecret),
      source:
        hasEnv && hasRuntime
          ? 'mixed'
          : hasRuntime
          ? 'runtime'
          : hasEnv
          ? 'env'
          : 'unconfigured',
      environment: redx.environment,
      baseUrl: redx.baseUrl,
      storeId: redx.storeIdStr || publicOverride?.storeId || '',
      pickupPhone:
        state.redx.pickupPhone ||
        publicOverride?.pickupPhone ||
        redx.pickupPhone,
      pickupHubAddress:
        state.redx.pickupHubAddress ||
        publicOverride?.pickupHubAddress ||
        redx.pickupHubAddress,
      webhookUrl:
        state.redx.webhookUrl ||
        publicOverride?.webhookUrl ||
        DEFAULT_LOGISTICS_SETTINGS.redx.webhookUrl,
      hasAccessToken: Boolean(redx.accessToken),
      accessTokenPreview: maskSecretPreview(redx.accessToken),
      hasClientId: false,
      clientIdPreview: '',
      hasClientSecret: false,
      hasUsername: false,
      usernamePreview: '',
      hasPassword: false,
      hasWebhookSecret: Boolean(redx.webhookSecret),
      webhookSecretPreview: maskSecretPreview(redx.webhookSecret),
      lastTestedAt: state.redx.lastTestedAt,
      lastTestOk: state.redx.lastTestOk,
      lastTestMessage: state.redx.lastTestMessage,
    };
  };

  const updateCarrierCredentials = (
    carrier: CourierCarrierId,
    rawInput: Record<string, unknown>
  ): CarrierCredentialsStatus => {
    const nextEnv: CourierEnvironment | undefined =
      rawInput.environment === 'sandbox'
        ? 'sandbox'
        : rawInput.environment === 'production'
        ? 'production'
        : undefined;

    if (carrier === 'pathao') {
      state.pathao.disconnected = false;
      if (nextEnv) {
        state.pathao.environment = nextEnv;
        state.pathao.baseUrl =
          nextEnv === 'sandbox'
            ? 'https://courier-api-sandbox.pathao.com'
            : 'https://api-hermes.pathao.com';
      }
      // Only overwrite secret fields when a non-empty value is explicitly entered
      const clientId = sanitizeText(rawInput.clientId, 160);
      if (clientId) state.pathao.clientId = clientId;
      const clientSecret = sanitizeText(rawInput.clientSecret, 240);
      if (clientSecret) state.pathao.clientSecret = clientSecret;
      const username = sanitizeText(rawInput.username, 160);
      if (username) state.pathao.username = username;
      const password = sanitizeText(rawInput.password, 240);
      if (password) state.pathao.password = password;
      const storeId = sanitizeText(rawInput.storeId, 40);
      if (storeId) state.pathao.storeId = storeId;
      const webhookSecret = sanitizeText(rawInput.webhookSecret, 240);
      if (webhookSecret) state.pathao.webhookSecret = webhookSecret;

      if (typeof rawInput.pickupPhone === 'string') {
        state.pathao.pickupPhone = sanitizeText(rawInput.pickupPhone, 40);
      }
      if (typeof rawInput.pickupHubAddress === 'string') {
        state.pathao.pickupHubAddress = sanitizeText(rawInput.pickupHubAddress, 240);
      }
      if (typeof rawInput.webhookUrl === 'string' && rawInput.webhookUrl.trim()) {
        state.pathao.webhookUrl = sanitizeText(rawInput.webhookUrl, 240);
      }
      persist();
      return getCarrierStatus('pathao');
    }

    if (nextEnv) {
      state.redx.environment = nextEnv;
      state.redx.baseUrl =
        nextEnv === 'sandbox' ? DEFAULT_REDX_SANDBOX_URL : DEFAULT_REDX_PRODUCTION_URL;
    }
    const accessToken = sanitizeText(rawInput.accessToken, 1200);
    if (accessToken) state.redx.accessToken = accessToken;
    const storeId = sanitizeText(rawInput.storeId, 40);
    if (storeId) state.redx.storeId = storeId;
    const webhookSecret = sanitizeText(rawInput.webhookSecret, 240);
    if (webhookSecret) state.redx.webhookSecret = webhookSecret;

    if (typeof rawInput.pickupPhone === 'string') {
      state.redx.pickupPhone = sanitizeText(rawInput.pickupPhone, 40);
    }
    if (typeof rawInput.pickupHubAddress === 'string') {
      state.redx.pickupHubAddress = sanitizeText(rawInput.pickupHubAddress, 240);
    }
    if (typeof rawInput.webhookUrl === 'string' && rawInput.webhookUrl.trim()) {
      state.redx.webhookUrl = sanitizeText(rawInput.webhookUrl, 240);
    }
    if (accessToken || storeId || state.redx.accessToken) {
      state.redx.disconnected = false;
    }

    persist();
    return getCarrierStatus('redx');
  };

  const disconnectCarrier = (carrier: CourierCarrierId): CarrierCredentialsStatus => {
    if (carrier === 'pathao') {
      state.pathao.disconnected = true;
      persist();
      return getCarrierStatus('pathao');
    }
    state.redx = {
      ...state.redx,
      disconnected: true,
      accessToken: '',
      storeId: '',
      webhookSecret: '',
      lastTestedAt: undefined,
      lastTestOk: undefined,
      lastTestMessage: undefined,
    };
    persist();
    return getCarrierStatus('redx');
  };

  const recordTestOutcome = (
    carrier: CourierCarrierId,
    ok: boolean,
    message: string
  ): CarrierCredentialsStatus => {
    const nowIso = new Date().toISOString();
    const safeMsg = sanitizeText(message, 220);
    if (carrier === 'pathao') {
      state.pathao.lastTestedAt = nowIso;
      state.pathao.lastTestOk = ok;
      state.pathao.lastTestMessage = safeMsg;
    } else {
      state.redx.lastTestedAt = nowIso;
      state.redx.lastTestOk = ok;
      state.redx.lastTestMessage = safeMsg;
    }
    persist();
    return getCarrierStatus(carrier);
  };

  const appendWebhookEvent = (entry: Omit<CourierWebhookLogEntry, 'id'>) => {
    const record: CourierWebhookLogEntry = {
      id: `wh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      carrier: entry.carrier,
      timestamp: entry.timestamp || new Date().toISOString(),
      event: sanitizeText(entry.event, 80) || 'webhook_event',
      trackingId: entry.trackingId ? sanitizeText(entry.trackingId, 80) : undefined,
      orderId: entry.orderId ? sanitizeText(entry.orderId, 40) : undefined,
      outcome: entry.outcome,
      note: sanitizeText(entry.note, 220),
    };
    state.webhookEvents = [record, ...state.webhookEvents].slice(0, 80);
    persist();
    return record;
  };

  const listWebhookEvents = (carrier?: CourierCarrierId): CourierWebhookLogEntry[] => {
    if (!carrier) return [...state.webhookEvents];
    return state.webhookEvents.filter((evt) => evt.carrier === carrier);
  };

  return {
    getPathaoRuntimeEnv,
    getRedxRuntimeConfig,
    getCarrierStatus,
    updateCarrierCredentials,
    disconnectCarrier,
    recordTestOutcome,
    appendWebhookEvent,
    listWebhookEvents,
  };
}
