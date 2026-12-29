import crypto from 'node:crypto';
import {
  formatBangladeshPhoneForPathao,
  normalizeOrderId,
  normalizePathaoCourierStatus,
  type CustomerOrderRecord,
} from '../data/orderStatusCore.ts';

export const DEFAULT_PATHAO_BASE_URL = 'https://api-hermes.pathao.com';
export const DEFAULT_PATHAO_WEBHOOK_SECRET = 'f3992ecc-59da-4cbe-a049-a13da2018d51';

export interface PathaoCourierEnv {
  PATHAO_BASE_URL?: string;
  PATHAO_CLIENT_ID?: string;
  PATHAO_CLIENT_SECRET?: string;
  PATHAO_USERNAME?: string;
  PATHAO_PASSWORD?: string;
  PATHAO_STORE_ID?: string;
  PATHAO_WEBHOOK_SECRET?: string;
  [key: string]: string | undefined;
}

export interface PathaoLocationCity {
  id: number;
  name: string;
}

export interface PathaoLocationZone {
  id: number;
  name: string;
}

export interface PathaoLocationArea {
  id: number;
  name: string;
  homeDeliveryAvailable?: boolean;
}

export type PathaoLocationResult<T> =
  | {
      ok: true;
      items: T[];
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

export type PathaoPricePlanResult =
  | {
      ok: true;
      finalPrice: number;
      price: number;
      discount: number;
      promoDiscount: number;
      additionalCharge: number;
      codEnabled: boolean;
      codPercentage: number;
      planId?: number;
      itemWeight: number;
      recipientCityId: number;
      recipientZoneId: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

export interface PathaoDispatchOverrides {
  recipientCityId?: number;
  recipientZoneId?: number;
  recipientAreaId?: number;
  itemWeight?: number | string;
}

export type PathaoCreateShipmentResult =
  | {
      ok: true;
      consignmentId: string;
      merchantOrderId: string;
      courierStatus: string;
      deliveryFee?: number;
      recipientCity?: string;
      recipientZone?: string;
      recipientArea?: string;
      storeId: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

export type PathaoWebhookVerifyResult =
  | {
      ok: true;
      isHandshake: true;
      secret: string;
    }
  | {
      ok: true;
      isHandshake: false;
      secret: string;
      consignmentId: string;
      merchantOrderId: string;
      courierStatus: string;
      event?: string;
      timestamp: string;
      note?: string;
      deliveryFee?: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

function isSkippedOrEmpty(value: string | undefined): boolean {
  const trimmed = (value ?? '').trim();
  return !trimmed || trimmed.toLowerCase() === 'skip';
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!lower) return true;
  if (lower === 'localhost' || lower.endsWith('.local') || lower === '::1') {
    return true;
  }
  if (/^127\./.test(lower) || /^10\./.test(lower) || /^0\./.test(lower)) {
    return true;
  }
  if (/^169\.254\./.test(lower) || /^192\.168\./.test(lower)) {
    return true;
  }
  const match172 = lower.match(/^172\.(\d{1,3})\./);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (/^(fc|fd|fe80)/i.test(lower) && lower.includes(':')) {
    return true;
  }
  return false;
}

export function validatePathaoBaseUrl(rawUrl: string | undefined): {
  valid: boolean;
  baseUrl: string;
  error?: string;
} {
  if (isSkippedOrEmpty(rawUrl)) {
    return { valid: true, baseUrl: DEFAULT_PATHAO_BASE_URL };
  }
  try {
    const parsed = new URL(rawUrl!.trim());
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        baseUrl: '',
        error: 'PATHAO_BASE_URL must use https://.',
      };
    }
    if (parsed.username || parsed.password) {
      return {
        valid: false,
        baseUrl: '',
        error: 'PATHAO_BASE_URL must not contain embedded credentials.',
      };
    }
    if (isPrivateOrLoopbackHost(parsed.hostname)) {
      return {
        valid: false,
        baseUrl: '',
        error: 'PATHAO_BASE_URL cannot target private or loopback addresses.',
      };
    }
    return {
      valid: true,
      baseUrl: parsed.origin + parsed.pathname.replace(/\/+$/, ''),
    };
  } catch {
    return {
      valid: false,
      baseUrl: '',
      error: 'Invalid PATHAO_BASE_URL format.',
    };
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Burn equal time before returning false
    const padded = Buffer.alloc(bufB.length);
    bufA.copy(padded, 0, 0, Math.min(bufA.length, bufB.length));
    crypto.timingSafeEqual(padded, bufB);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function sanitizePlainText(raw: unknown, maxLen = 240): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[<>]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

interface PathaoCityEntry {
  city_id: number;
  city_name: string;
}

interface PathaoZoneEntry {
  zone_id: number;
  zone_name: string;
}

interface PathaoAreaEntry {
  area_id: number;
  area_name: string;
  home_delivery_available?: boolean;
}

const LOCATION_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const PRICE_CACHE_TTL_MS = 10 * 60 * 1000;
const PRICE_CACHE_MAX_ENTRIES = 200;
const LOCATION_TIMEOUT_MS = 7000;
const DISPATCH_TIMEOUT_MS = 10000;

function isValidPositiveLocationId(raw: unknown): number | null {
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
  if (!Number.isInteger(num) || num <= 0 || num > 1_000_000) return null;
  return num;
}

function normalizeParcelWeightKg(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0.5;
  const clamped = Math.min(10, Math.max(0.5, num));
  return Math.round(clamped * 100) / 100;
}

interface TimedCacheEntry<T> {
  key: string;
  expiresAtMs: number;
  items: T[];
}

export function createPathaoCourierClient(
  envOrGetter: PathaoCourierEnv | (() => PathaoCourierEnv) = process.env,
  fetchImpl: typeof fetch = fetch
) {
  let cachedToken: { accessToken: string; expiresAtMs: number; key: string } | null = null;
  let inFlightTokenPromise: Promise<{ ok: true; token: string } | { ok: false; status: number; error: string }> | null = null;
  let cachedCities: TimedCacheEntry<PathaoCityEntry> | null = null;
  const cachedZonesByCity = new Map<number, TimedCacheEntry<PathaoZoneEntry>>();
  const cachedAreasByZone = new Map<number, TimedCacheEntry<PathaoAreaEntry>>();
  const cachedPrices = new Map<
    string,
    { expiresAtMs: number; value: Extract<PathaoPricePlanResult, { ok: true }> }
  >();

  const fetchWithTimeout = async (
    url: string,
    init: RequestInit,
    timeoutMs: number
  ): Promise<Response> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetchImpl(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  };

  const getConfig = () => {
    const env = typeof envOrGetter === 'function' ? envOrGetter() : envOrGetter;
    const baseCheck = validatePathaoBaseUrl(env.PATHAO_BASE_URL);
    const clientId = isSkippedOrEmpty(env.PATHAO_CLIENT_ID)
      ? ''
      : (env.PATHAO_CLIENT_ID ?? '').trim();
    const clientSecret = isSkippedOrEmpty(env.PATHAO_CLIENT_SECRET)
      ? ''
      : (env.PATHAO_CLIENT_SECRET ?? '').trim();
    const username = isSkippedOrEmpty(env.PATHAO_USERNAME)
      ? ''
      : (env.PATHAO_USERNAME ?? '').trim();
    const password = isSkippedOrEmpty(env.PATHAO_PASSWORD)
      ? ''
      : (env.PATHAO_PASSWORD ?? '').trim();
    const rawStoreId = isSkippedOrEmpty(env.PATHAO_STORE_ID)
      ? ''
      : (env.PATHAO_STORE_ID ?? '').trim();
    const storeId = /^\d+$/.test(rawStoreId) ? Number(rawStoreId) : 0;
    const webhookSecret = isSkippedOrEmpty(env.PATHAO_WEBHOOK_SECRET)
      ? ''
      : (env.PATHAO_WEBHOOK_SECRET ?? '').trim();

    const dispatchConfigured = Boolean(
      baseCheck.valid &&
        clientId &&
        clientSecret &&
        username &&
        password &&
        storeId > 0
    );

    return {
      baseUrlValid: baseCheck.valid,
      baseUrlError: baseCheck.error,
      baseUrl: baseCheck.baseUrl,
      clientId,
      clientSecret,
      username,
      password,
      storeId,
      webhookSecret,
      dispatchConfigured,
      webhookConfigured: Boolean(webhookSecret),
    };
  };

  const isDispatchConfigured = (): boolean => getConfig().dispatchConfigured;
  const isWebhookConfigured = (): boolean => getConfig().webhookConfigured;

  const issueAccessToken = async (
    forceRefresh = false
  ): Promise<{ ok: true; token: string } | { ok: false; status: number; error: string }> => {
    const cfg = getConfig();
    if (!cfg.baseUrlValid) {
      return {
        ok: false,
        status: 500,
        error: cfg.baseUrlError || 'Invalid PATHAO_BASE_URL configuration.',
      };
    }
    if (!cfg.dispatchConfigured) {
      return {
        ok: false,
        status: 503,
        error:
          'Pathao Courier API credentials are not configured yet (set PATHAO_CLIENT_ID, PATHAO_CLIENT_SECRET, PATHAO_USERNAME, PATHAO_PASSWORD, and PATHAO_STORE_ID).',
      };
    }

    const tokenCacheKey = `${cfg.baseUrl}|${cfg.clientId}|${cfg.username}|${cfg.storeId}`;
    if (
      !forceRefresh &&
      cachedToken &&
      cachedToken.key === tokenCacheKey &&
      Date.now() < cachedToken.expiresAtMs - 60_000
    ) {
      return { ok: true, token: cachedToken.accessToken };
    }

    if (inFlightTokenPromise && !forceRefresh) {
      return inFlightTokenPromise;
    }

    inFlightTokenPromise = (async () => {
      try {
        const res = await fetchWithTimeout(
          `${cfg.baseUrl}/aladdin/api/v1/issue-token`,
          {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              client_id: cfg.clientId,
              client_secret: cfg.clientSecret,
              grant_type: 'password',
              username: cfg.username,
              password: cfg.password,
            }),
          },
          DISPATCH_TIMEOUT_MS
        );

        const data = (await res.json().catch(() => ({}))) as {
          access_token?: string;
          expires_in?: number;
          message?: string;
        };

        if (!res.ok || !data.access_token) {
          return {
            ok: false as const,
            status: res.status >= 400 ? res.status : 502,
            error:
              sanitizePlainText(data.message) ||
              `Pathao authentication failed (HTTP ${res.status}).`,
          };
        }

        const ttlSec = Math.max(120, Number(data.expires_in) || 3600);
        cachedToken = {
          accessToken: data.access_token,
          expiresAtMs: Date.now() + ttlSec * 1000,
          key: tokenCacheKey,
        };
        return { ok: true as const, token: data.access_token };
      } catch (error) {
        return {
          ok: false as const,
          status: 502,
          error:
            error instanceof Error
              ? `Pathao authentication network error: ${error.message}`
              : 'Pathao authentication request failed.',
        };
      } finally {
        inFlightTokenPromise = null;
      }
    })();

    return inFlightTokenPromise;
  };

  const getLocationCacheKey = (cfg: ReturnType<typeof getConfig>) =>
    `${cfg.baseUrl}|${cfg.storeId}`;

  const fetchLocationJson = async (
    path: string
  ): Promise<
    | { ok: true; rawList: unknown[]; cacheKey: string }
    | { ok: false; status: number; error: string }
  > => {
    const cfg = getConfig();
    if (!cfg.baseUrlValid) {
      return {
        ok: false,
        status: 500,
        error: 'Pathao location service is not configured.',
      };
    }
    if (!cfg.dispatchConfigured) {
      return {
        ok: false,
        status: 503,
        error: 'Pathao location lookup is currently unavailable.',
      };
    }

    let tokenResult = await issueAccessToken(false);
    if (!tokenResult.ok) {
      return {
        ok: false,
        status: tokenResult.status >= 400 ? tokenResult.status : 502,
        error: 'Pathao location lookup is temporarily unavailable.',
      };
    }

    const doRequest = (bearerToken: string) =>
      fetchWithTimeout(
        `${cfg.baseUrl}${path}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${bearerToken}`,
          },
        },
        LOCATION_TIMEOUT_MS
      );

    try {
      let res = await doRequest(tokenResult.token);
      if (res.status === 401) {
        cachedToken = null;
        tokenResult = await issueAccessToken(true);
        if (!tokenResult.ok) {
          return {
            ok: false,
            status: tokenResult.status >= 400 ? tokenResult.status : 502,
            error: 'Pathao location lookup is temporarily unavailable.',
          };
        }
        res = await doRequest(tokenResult.token);
      }

      if (!res.ok) {
        return {
          ok: false,
          status: res.status >= 400 ? res.status : 502,
          error: 'Could not load Pathao locations right now.',
        };
      }

      const json = (await res.json().catch(() => ({}))) as {
        data?: { data?: unknown[] } | unknown[];
      };
      const rawList = Array.isArray(json.data)
        ? json.data
        : Array.isArray(json.data?.data)
        ? json.data.data
        : [];
      return { ok: true, rawList, cacheKey: getLocationCacheKey(cfg) };
    } catch {
      return {
        ok: false,
        status: 502,
        error: 'Pathao location request timed out or failed.',
      };
    }
  };

  const getCityEntries = async (): Promise<
    | { ok: true; entries: PathaoCityEntry[] }
    | { ok: false; status: number; error: string }
  > => {
    const cfg = getConfig();
    const cacheKey = getLocationCacheKey(cfg);
    if (
      cachedCities &&
      cachedCities.key === cacheKey &&
      Date.now() < cachedCities.expiresAtMs
    ) {
      return { ok: true, entries: cachedCities.items };
    }

    const res = await fetchLocationJson('/aladdin/api/v1/city-list');
    if (!res.ok) return res;

    const entries = res.rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        city_id: isValidPositiveLocationId(item.city_id) ?? 0,
        city_name: sanitizePlainText(item.city_name, 100),
      }))
      .filter((c) => c.city_id > 0 && c.city_name.length > 0);

    if (entries.length > 0) {
      cachedCities = {
        key: res.cacheKey,
        expiresAtMs: Date.now() + LOCATION_CACHE_TTL_MS,
        items: entries,
      };
    }
    return { ok: true, entries };
  };

  const getZoneEntries = async (
    cityId: number
  ): Promise<
    | { ok: true; entries: PathaoZoneEntry[] }
    | { ok: false; status: number; error: string }
  > => {
    const validCityId = isValidPositiveLocationId(cityId);
    if (!validCityId) {
      return { ok: false, status: 400, error: 'Invalid city ID.' };
    }

    const cfg = getConfig();
    const cacheKey = getLocationCacheKey(cfg);
    const cached = cachedZonesByCity.get(validCityId);
    if (cached && cached.key === cacheKey && Date.now() < cached.expiresAtMs) {
      return { ok: true, entries: cached.items };
    }

    const res = await fetchLocationJson(
      `/aladdin/api/v1/cities/${encodeURIComponent(String(validCityId))}/zone-list`
    );
    if (!res.ok) return res;

    const entries = res.rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        zone_id: isValidPositiveLocationId(item.zone_id) ?? 0,
        zone_name: sanitizePlainText(item.zone_name, 120),
      }))
      .filter((z) => z.zone_id > 0 && z.zone_name.length > 0);

    if (entries.length > 0) {
      cachedZonesByCity.set(validCityId, {
        key: res.cacheKey,
        expiresAtMs: Date.now() + LOCATION_CACHE_TTL_MS,
        items: entries,
      });
    }
    return { ok: true, entries };
  };

  const getAreaEntries = async (
    zoneId: number
  ): Promise<
    | { ok: true; entries: PathaoAreaEntry[] }
    | { ok: false; status: number; error: string }
  > => {
    const validZoneId = isValidPositiveLocationId(zoneId);
    if (!validZoneId) {
      return { ok: false, status: 400, error: 'Invalid zone ID.' };
    }

    const cfg = getConfig();
    const cacheKey = getLocationCacheKey(cfg);
    const cached = cachedAreasByZone.get(validZoneId);
    if (cached && cached.key === cacheKey && Date.now() < cached.expiresAtMs) {
      return { ok: true, entries: cached.items };
    }

    const res = await fetchLocationJson(
      `/aladdin/api/v1/zones/${encodeURIComponent(String(validZoneId))}/area-list`
    );
    if (!res.ok) return res;

    const entries = res.rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        area_id: isValidPositiveLocationId(item.area_id) ?? 0,
        area_name: sanitizePlainText(item.area_name, 140),
        ...(typeof item.home_delivery_available === 'boolean'
          ? { home_delivery_available: item.home_delivery_available }
          : {}),
      }))
      .filter((a) => a.area_id > 0 && a.area_name.length > 0);

    if (entries.length > 0) {
      cachedAreasByZone.set(validZoneId, {
        key: res.cacheKey,
        expiresAtMs: Date.now() + LOCATION_CACHE_TTL_MS,
        items: entries,
      });
    }
    return { ok: true, entries };
  };

  const getCities = async (): Promise<PathaoLocationResult<PathaoLocationCity>> => {
    const res = await getCityEntries();
    if (!res.ok) return res;
    return {
      ok: true,
      items: res.entries.map((c) => ({ id: c.city_id, name: c.city_name })),
    };
  };

  const getZones = async (
    cityId: number
  ): Promise<PathaoLocationResult<PathaoLocationZone>> => {
    const res = await getZoneEntries(cityId);
    if (!res.ok) return res;
    return {
      ok: true,
      items: res.entries.map((z) => ({ id: z.zone_id, name: z.zone_name })),
    };
  };

  const getAreas = async (
    zoneId: number
  ): Promise<PathaoLocationResult<PathaoLocationArea>> => {
    const res = await getAreaEntries(zoneId);
    if (!res.ok) return res;
    return {
      ok: true,
      items: res.entries.map((a) => ({
        id: a.area_id,
        name: a.area_name,
        ...(typeof a.home_delivery_available === 'boolean'
          ? { homeDeliveryAvailable: a.home_delivery_available }
          : {}),
      })),
    };
  };

  const calculatePricePlan = async (params: {
    recipientCityId: number;
    recipientZoneId: number;
    itemWeight?: number;
  }): Promise<PathaoPricePlanResult> => {
    const validCityId = isValidPositiveLocationId(params.recipientCityId);
    const validZoneId = isValidPositiveLocationId(params.recipientZoneId);
    if (!validCityId || !validZoneId) {
      return {
        ok: false,
        status: 400,
        error: 'Valid positive recipientCityId and recipientZoneId are required.',
      };
    }

    const cfg = getConfig();
    if (!cfg.baseUrlValid) {
      return {
        ok: false,
        status: 500,
        error: 'Pathao price service is not configured.',
      };
    }
    if (!cfg.dispatchConfigured) {
      return {
        ok: false,
        status: 503,
        error: 'Pathao price calculation is currently unavailable.',
      };
    }

    const itemWeight = normalizeParcelWeightKg(params.itemWeight);
    const cacheKey = `${cfg.baseUrl}|${cfg.storeId}|${validCityId}|${validZoneId}|${itemWeight}`;
    const cached = cachedPrices.get(cacheKey);
    if (cached && Date.now() < cached.expiresAtMs) {
      return cached.value;
    }

    let tokenResult = await issueAccessToken(false);
    if (!tokenResult.ok) {
      return {
        ok: false,
        status: tokenResult.status >= 400 ? tokenResult.status : 502,
        error: 'Pathao price calculation is temporarily unavailable.',
      };
    }

    const sendRequest = (bearerToken: string) =>
      fetchWithTimeout(
        `${cfg.baseUrl}/aladdin/api/v1/merchant/price-plan`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${bearerToken}`,
          },
          body: JSON.stringify({
            store_id: cfg.storeId,
            item_type: 2,
            delivery_type: 48,
            item_weight: itemWeight,
            recipient_city: validCityId,
            recipient_zone: validZoneId,
          }),
        },
        LOCATION_TIMEOUT_MS
      );

    try {
      let res = await sendRequest(tokenResult.token);
      if (res.status === 401) {
        cachedToken = null;
        tokenResult = await issueAccessToken(true);
        if (!tokenResult.ok) {
          return {
            ok: false,
            status: tokenResult.status >= 400 ? tokenResult.status : 502,
            error: 'Pathao price calculation is temporarily unavailable.',
          };
        }
        res = await sendRequest(tokenResult.token);
      }

      const json = (await res.json().catch(() => ({}))) as {
        message?: string;
        data?: {
          price?: number | string;
          discount?: number | string;
          promo_discount?: number | string;
          plan_id?: number | string;
          cod_enabled?: number | boolean;
          cod_percentage?: number | string;
          additional_charge?: number | string;
          final_price?: number | string;
        };
      };

      if (!res.ok || !json.data) {
        return {
          ok: false,
          status: res.status >= 400 ? res.status : 502,
          error:
            sanitizePlainText(json.message, 160) ||
            'Could not calculate Pathao delivery charge right now.',
        };
      }

      const rawPrice = Number(json.data.price);
      const rawFinalPrice = Number(json.data.final_price);
      const finalPrice = Number.isFinite(rawFinalPrice) && rawFinalPrice >= 0
        ? Math.round(rawFinalPrice)
        : Number.isFinite(rawPrice) && rawPrice >= 0
        ? Math.round(rawPrice)
        : NaN;

      if (!Number.isFinite(finalPrice) || finalPrice < 0) {
        return {
          ok: false,
          status: 502,
          error: 'Pathao price response did not include a valid delivery charge.',
        };
      }

      const value: Extract<PathaoPricePlanResult, { ok: true }> = {
        ok: true,
        finalPrice,
        price: Number.isFinite(rawPrice) && rawPrice >= 0 ? Math.round(rawPrice) : finalPrice,
        discount: Number.isFinite(Number(json.data.discount))
          ? Math.max(0, Number(json.data.discount))
          : 0,
        promoDiscount: Number.isFinite(Number(json.data.promo_discount))
          ? Math.max(0, Number(json.data.promo_discount))
          : 0,
        additionalCharge: Number.isFinite(Number(json.data.additional_charge))
          ? Math.max(0, Number(json.data.additional_charge))
          : 0,
        codEnabled: Boolean(json.data.cod_enabled),
        codPercentage: Number.isFinite(Number(json.data.cod_percentage))
          ? Math.max(0, Number(json.data.cod_percentage))
          : 0,
        ...(Number.isFinite(Number(json.data.plan_id)) && Number(json.data.plan_id) > 0
          ? { planId: Number(json.data.plan_id) }
          : {}),
        itemWeight,
        recipientCityId: validCityId,
        recipientZoneId: validZoneId,
      };

      if (cachedPrices.size >= PRICE_CACHE_MAX_ENTRIES) {
        const oldestKey = cachedPrices.keys().next().value;
        if (oldestKey) cachedPrices.delete(oldestKey);
      }
      cachedPrices.set(cacheKey, {
        expiresAtMs: Date.now() + PRICE_CACHE_TTL_MS,
        value,
      });

      return value;
    } catch {
      return {
        ok: false,
        status: 502,
        error: 'Pathao price calculation request timed out or failed.',
      };
    }
  };

  const resolveCityAndZone = async (
    order: CustomerOrderRecord,
    overrides?: PathaoDispatchOverrides
  ): Promise<{
    cityId?: number;
    zoneId?: number;
    areaId?: number;
    cityName?: string;
    zoneName?: string;
    areaName?: string;
  }> => {
    const preferredCityId =
      isValidPositiveLocationId(overrides?.recipientCityId) ??
      isValidPositiveLocationId(order.pathaoCityId) ??
      undefined;
    const preferredZoneId =
      isValidPositiveLocationId(overrides?.recipientZoneId) ??
      isValidPositiveLocationId(order.pathaoZoneId) ??
      undefined;
    const preferredAreaId =
      isValidPositiveLocationId(overrides?.recipientAreaId) ??
      isValidPositiveLocationId(order.pathaoAreaId) ??
      undefined;

    if (preferredCityId && preferredZoneId) {
      return {
        cityId: preferredCityId,
        zoneId: preferredZoneId,
        ...(preferredAreaId ? { areaId: preferredAreaId } : {}),
        cityName: order.city,
        zoneName: order.zone,
        areaName: order.area,
      };
    }

    try {
      let selectedCityId = preferredCityId;
      let selectedCityName = order.city;

      if (!selectedCityId) {
        const citiesRes = await getCityEntries();
        if (citiesRes.ok && citiesRes.entries.length > 0) {
          const cleanOrderCity = order.city.trim().toLowerCase();
          const exact = citiesRes.entries.find(
            (c) => c.city_name.trim().toLowerCase() === cleanOrderCity
          );
          const partial =
            exact ||
            citiesRes.entries.find(
              (c) =>
                cleanOrderCity &&
                (c.city_name.toLowerCase().includes(cleanOrderCity) ||
                  cleanOrderCity.includes(c.city_name.toLowerCase()))
            );
          const dhakaFallback =
            partial ||
            citiesRes.entries.find((c) => c.city_name.toLowerCase().includes('dhaka')) ||
            citiesRes.entries[0];
          if (dhakaFallback) {
            selectedCityId = dhakaFallback.city_id;
            selectedCityName = dhakaFallback.city_name;
          }
        }
      }

      if (!selectedCityId) {
        return {};
      }

      let selectedZoneId = preferredZoneId;
      let selectedZoneName: string | undefined = order.zone;

      if (!selectedZoneId) {
        const zonesRes = await getZoneEntries(selectedCityId);
        if (zonesRes.ok && zonesRes.entries.length > 0) {
          const cleanZoneOrArea = (order.zone ?? order.area ?? '').trim().toLowerCase();
          const cleanAddress = `${order.zone ?? ''} ${order.area ?? ''} ${order.address} ${order.city}`.toLowerCase();
          const matchedZone =
            (cleanZoneOrArea
              ? zonesRes.entries.find(
                  (z) => z.zone_name.trim().toLowerCase() === cleanZoneOrArea
                ) ||
                zonesRes.entries.find((z) => {
                  const zn = z.zone_name.trim().toLowerCase();
                  return zn.includes(cleanZoneOrArea) || cleanZoneOrArea.includes(zn);
                })
              : undefined) ||
            zonesRes.entries.find((z) =>
              cleanAddress.includes(z.zone_name.trim().toLowerCase())
            ) ||
            zonesRes.entries[0];
          selectedZoneId = matchedZone.zone_id;
          selectedZoneName = matchedZone.zone_name;
        }
      }

      return {
        cityId: selectedCityId,
        zoneId: selectedZoneId,
        ...(preferredAreaId ? { areaId: preferredAreaId } : {}),
        cityName: selectedCityName,
        zoneName: selectedZoneName,
        areaName: order.area,
      };
    } catch {
      return {};
    }
  };

  const createOrderShipment = async (
    order: CustomerOrderRecord,
    overrides?: PathaoDispatchOverrides
  ): Promise<PathaoCreateShipmentResult> => {
    const cfg = getConfig();
    if (!cfg.baseUrlValid) {
      return {
        ok: false,
        status: 500,
        error: cfg.baseUrlError || 'Invalid PATHAO_BASE_URL.',
      };
    }
    if (!cfg.dispatchConfigured) {
      return {
        ok: false,
        status: 503,
        error:
          'Pathao Courier credentials are not configured yet (set PATHAO_CLIENT_ID, PATHAO_CLIENT_SECRET, PATHAO_USERNAME, PATHAO_PASSWORD, and PATHAO_STORE_ID).',
      };
    }

    const recipientPhone = formatBangladeshPhoneForPathao(order.phone);
    if (!/^01[3-9]\d{8}$/.test(recipientPhone)) {
      return {
        ok: false,
        status: 400,
        error:
          'Order requires a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX) before dispatching to Pathao.',
      };
    }

    let tokenResult = await issueAccessToken(false);
    if (!tokenResult.ok) {
      return tokenResult;
    }

    const addressParts = [order.address, order.area, order.zone, order.city]
      .filter((part) => typeof part === 'string' && part.trim().length > 0)
      .map((part) => part!.trim());
    const uniqueAddressParts = addressParts.filter(
      (part, idx) =>
        idx === 0 ||
        addressParts
          .slice(0, idx)
          .every((prev) => prev.toLowerCase() !== part.toLowerCase())
    );
    const baseAddress = uniqueAddressParts.join(', ').trim();
    const safeAddress =
      baseAddress.length >= 10
        ? baseAddress.slice(0, 220)
        : `${baseAddress || 'Dhaka'}, Bangladesh`.slice(0, 220);

    const totalQuantity = Math.max(
      1,
      order.items.reduce((sum, item) => sum + Math.max(1, item.quantity), 0)
    );
    const itemDescription = order.items
      .slice(0, 4)
      .map((i) => `${i.quantity}x ${i.name}`)
      .join(', ')
      .slice(0, 200);

    const amountToCollect =
      order.paymentMethod === 'cod'
        ? Math.max(0, Math.round(Number(order.total) || 0))
        : 0;

    const rawWeight = Number(overrides?.itemWeight ?? 0.5);
    const safeWeight =
      Number.isFinite(rawWeight) && rawWeight >= 0.5 && rawWeight <= 10
        ? String(rawWeight)
        : '0.5';

    const location = await resolveCityAndZone(order, overrides);

    const buildOrderBody = () => ({
      store_id: cfg.storeId,
      merchant_order_id: normalizeOrderId(order.orderId),
      recipient_name: sanitizePlainText(order.customerName, 100) || 'Customer',
      recipient_phone: recipientPhone,
      recipient_address: safeAddress,
      ...(location.cityId ? { recipient_city: location.cityId } : {}),
      ...(location.zoneId ? { recipient_zone: location.zoneId } : {}),
      ...(location.areaId ? { recipient_area: location.areaId } : {}),
      delivery_type: 48,
      item_type: 2,
      item_quantity: totalQuantity,
      item_weight: safeWeight,
      amount_to_collect: amountToCollect,
      item_description: itemDescription || 'Sports Goods Parcel',
      ...(order.notes && order.notes.trim()
        ? { special_instruction: sanitizePlainText(order.notes, 200) }
        : {}),
    });

    const sendOrderRequest = async (bearerToken: string) =>
      fetchWithTimeout(
        `${cfg.baseUrl}/aladdin/api/v1/orders`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${bearerToken}`,
          },
          body: JSON.stringify(buildOrderBody()),
        },
        DISPATCH_TIMEOUT_MS
      );

    try {
      let response = await sendOrderRequest(tokenResult.token);

      // Refresh expired/revoked token once on 401
      if (response.status === 401) {
        cachedToken = null;
        tokenResult = await issueAccessToken(true);
        if (!tokenResult.ok) return tokenResult;
        response = await sendOrderRequest(tokenResult.token);
      }

      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        errors?: Record<string, string[] | string>;
        data?: {
          consignment_id?: string;
          merchant_order_id?: string;
          order_status?: string;
          delivery_fee?: number | string;
        };
      };

      const consignmentId = sanitizePlainText(data.data?.consignment_id, 80);
      if (!response.ok || !consignmentId) {
        const firstFieldErr = data.errors
          ? Object.values(data.errors)
              .flat()
              .find((entry) => typeof entry === 'string' && entry.trim())
          : undefined;
        return {
          ok: false,
          status: response.status >= 400 ? response.status : 502,
          error:
            sanitizePlainText(firstFieldErr) ||
            sanitizePlainText(data.message) ||
            `Pathao order dispatch failed (HTTP ${response.status}).`,
        };
      }

      const rawFee = Number(data.data?.delivery_fee);
      return {
        ok: true,
        consignmentId,
        merchantOrderId: normalizeOrderId(
          data.data?.merchant_order_id || order.orderId
        ),
        courierStatus: normalizePathaoCourierStatus(
          data.data?.order_status || 'Pickup_Requested'
        ),
        deliveryFee: Number.isFinite(rawFee) ? rawFee : undefined,
        recipientCity: location.cityName,
        recipientZone: location.zoneName,
        recipientArea: location.areaName,
        storeId: cfg.storeId,
      };
    } catch (error) {
      return {
        ok: false,
        status: 502,
        error:
          error instanceof Error
            ? `Pathao network error: ${error.message}`
            : 'Unable to reach Pathao Courier API.',
      };
    }
  };

  const verifyAndParseWebhook = (params: {
    signatureHeader: string | undefined;
    rawBody: string | Buffer | undefined;
    body: unknown;
  }): PathaoWebhookVerifyResult => {
    const cfg = getConfig();

    let parsedBody: unknown = params.body;
    if (typeof parsedBody === 'string') {
      const trimmed = parsedBody.trim();
      if (!trimmed) {
        parsedBody = {};
      } else {
        try {
          parsedBody = JSON.parse(trimmed) as unknown;
        } catch {
          return {
            ok: false,
            status: 400,
            error: 'Invalid JSON payload.',
          };
        }
      }
    }

    const payload =
      parsedBody && typeof parsedBody === 'object' && !Array.isArray(parsedBody)
        ? (parsedBody as Record<string, unknown>)
        : {};

    const eventName = sanitizePlainText(payload.event, 80);
    const consignmentId = sanitizePlainText(payload.consignment_id, 80);
    const merchantOrderIdRaw = sanitizePlainText(payload.merchant_order_id, 80);
    const merchantOrderId = merchantOrderIdRaw ? normalizeOrderId(merchantOrderIdRaw) : '';
    const statusRaw = sanitizePlainText(
      payload.order_status ?? payload.status ?? payload.event,
      80
    );

    const isIntegrationHandshake =
      eventName.toLowerCase() === 'webhook_integration' ||
      (!consignmentId && !merchantOrderId && !statusRaw);

    if (isIntegrationHandshake) {
      return {
        ok: true,
        isHandshake: true,
        secret: cfg.webhookSecret || DEFAULT_PATHAO_WEBHOOK_SECRET,
      };
    }

    if (!cfg.webhookSecret) {
      return {
        ok: false,
        status: 503,
        error: 'PATHAO_WEBHOOK_SECRET is not configured on the server.',
      };
    }

    const incomingSig = (params.signatureHeader ?? '').trim();
    if (!incomingSig) {
      return {
        ok: false,
        status: 401,
        error: 'Missing X-PATHAO-Signature header.',
      };
    }

    const directMatch = timingSafeCompareStrings(incomingSig, cfg.webhookSecret);
    let hmacMatch = false;
    if (!directMatch && params.rawBody !== undefined) {
      const hmacHex = crypto
        .createHmac('sha256', cfg.webhookSecret)
        .update(params.rawBody)
        .digest('hex');
      hmacMatch = timingSafeCompareStrings(incomingSig.toLowerCase(), hmacHex);
    }

    if (!directMatch && !hmacMatch) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid X-PATHAO-Signature header.',
      };
    }

    if (!consignmentId && !merchantOrderId) {
      return {
        ok: false,
        status: 400,
        error: 'Webhook payload must include consignment_id or merchant_order_id.',
      };
    }

    const rawFee = Number(payload.delivery_fee);
    const note = sanitizePlainText(
      payload.reason ?? payload.message ?? payload.note ?? payload.invoice_id,
      240
    );
    const timestamp =
      sanitizePlainText(payload.updated_at ?? payload.timestamp, 64) ||
      new Date().toISOString();

    return {
      ok: true,
      isHandshake: false,
      secret: cfg.webhookSecret,
      consignmentId,
      merchantOrderId,
      courierStatus: normalizePathaoCourierStatus(statusRaw),
      event: eventName || undefined,
      timestamp,
      note: note || undefined,
      deliveryFee: Number.isFinite(rawFee) && rawFee >= 0 ? rawFee : undefined,
    };
  };

  const testConnection = async (): Promise<{
    ok: boolean;
    status: number;
    message: string;
  }> => {
    const cfg = getConfig();
    if (!cfg.baseUrlValid) {
      return {
        ok: false,
        status: 500,
        message: cfg.baseUrlError || 'Invalid PATHAO_BASE_URL.',
      };
    }
    const tokenRes = await issueAccessToken(true);
    if (!tokenRes.ok) {
      return {
        ok: false,
        status: tokenRes.status,
        message: tokenRes.error,
      };
    }
    return {
      ok: true,
      status: 200,
      message: `Connected to Pathao Courier (${cfg.baseUrl.includes('sandbox') ? 'Sandbox' : 'Production'}) · Store ID #${cfg.storeId}.`,
    };
  };

  return {
    isDispatchConfigured,
    isWebhookConfigured,
    issueAccessToken,
    getCities,
    getZones,
    getAreas,
    calculatePricePlan,
    testConnection,
    createOrderShipment,
    verifyAndParseWebhook,
  };
}
