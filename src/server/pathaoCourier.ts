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

export interface PathaoDispatchOverrides {
  recipientCityId?: number;
  recipientZoneId?: number;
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

export function createPathaoCourierClient(
  envOrGetter: PathaoCourierEnv | (() => PathaoCourierEnv) = process.env,
  fetchImpl: typeof fetch = fetch
) {
  let cachedToken: { accessToken: string; expiresAtMs: number; key: string } | null = null;
  let inFlightTokenPromise: Promise<{ ok: true; token: string } | { ok: false; status: number; error: string }> | null = null;
  let cachedCities: PathaoCityEntry[] | null = null;
  const cachedZonesByCity = new Map<number, PathaoZoneEntry[]>();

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
        const res = await fetchImpl(`${cfg.baseUrl}/aladdin/api/v1/issue-token`, {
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
        });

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

  const resolveCityAndZone = async (
    baseUrl: string,
    token: string,
    order: CustomerOrderRecord,
    overrides?: PathaoDispatchOverrides
  ): Promise<{
    cityId?: number;
    zoneId?: number;
    cityName?: string;
    zoneName?: string;
  }> => {
    if (overrides?.recipientCityId && overrides?.recipientZoneId) {
      return {
        cityId: overrides.recipientCityId,
        zoneId: overrides.recipientZoneId,
        cityName: order.city,
      };
    }

    try {
      if (!cachedCities) {
        const cityRes = await fetchImpl(`${baseUrl}/aladdin/api/v1/city-list`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        if (cityRes.ok) {
          const cityJson = (await cityRes.json().catch(() => ({}))) as {
            data?: { data?: PathaoCityEntry[] } | PathaoCityEntry[];
          };
          const list = Array.isArray(cityJson.data)
            ? cityJson.data
            : Array.isArray(cityJson.data?.data)
            ? cityJson.data.data
            : [];
          if (list.length > 0) {
            cachedCities = list.filter(
              (c) => typeof c.city_id === 'number' && typeof c.city_name === 'string'
            );
          }
        }
      }

      let selectedCityId = overrides?.recipientCityId;
      let selectedCityName = order.city;

      if (!selectedCityId && cachedCities && cachedCities.length > 0) {
        const cleanOrderCity = order.city.trim().toLowerCase();
        const exact = cachedCities.find(
          (c) => c.city_name.trim().toLowerCase() === cleanOrderCity
        );
        const partial =
          exact ||
          cachedCities.find(
            (c) =>
              cleanOrderCity &&
              (c.city_name.toLowerCase().includes(cleanOrderCity) ||
                cleanOrderCity.includes(c.city_name.toLowerCase()))
          );
        const dhakaFallback =
          partial ||
          cachedCities.find((c) => c.city_name.toLowerCase().includes('dhaka')) ||
          cachedCities[0];
        if (dhakaFallback) {
          selectedCityId = dhakaFallback.city_id;
          selectedCityName = dhakaFallback.city_name;
        }
      }

      if (!selectedCityId) {
        return {};
      }

      let selectedZoneId = overrides?.recipientZoneId;
      let selectedZoneName: string | undefined;

      if (!selectedZoneId) {
        let zones = cachedZonesByCity.get(selectedCityId);
        if (!zones) {
          const zoneRes = await fetchImpl(
            `${baseUrl}/aladdin/api/v1/cities/${encodeURIComponent(String(selectedCityId))}/zone-list`,
            {
              method: 'GET',
              headers: {
                Accept: 'application/json',
                Authorization: `Bearer ${token}`,
              },
            }
          );
          if (zoneRes.ok) {
            const zoneJson = (await zoneRes.json().catch(() => ({}))) as {
              data?: { data?: PathaoZoneEntry[] } | PathaoZoneEntry[];
            };
            const zoneList = Array.isArray(zoneJson.data)
              ? zoneJson.data
              : Array.isArray(zoneJson.data?.data)
              ? zoneJson.data.data
              : [];
            if (zoneList.length > 0) {
              zones = zoneList.filter(
                (z) => typeof z.zone_id === 'number' && typeof z.zone_name === 'string'
              );
              cachedZonesByCity.set(selectedCityId, zones);
            }
          }
        }

        if (zones && zones.length > 0) {
          const cleanArea = (order.area ?? '').trim().toLowerCase();
          const cleanAddress = `${order.area ?? ''} ${order.address} ${order.city}`.toLowerCase();
          const matchedZone =
            (cleanArea
              ? zones.find((z) => z.zone_name.trim().toLowerCase() === cleanArea) ||
                zones.find((z) => {
                  const zn = z.zone_name.trim().toLowerCase();
                  return zn.includes(cleanArea) || cleanArea.includes(zn);
                })
              : undefined) ||
            zones.find((z) => cleanAddress.includes(z.zone_name.trim().toLowerCase())) ||
            zones[0];
          selectedZoneId = matchedZone.zone_id;
          selectedZoneName = matchedZone.zone_name;
        }
      }

      return {
        cityId: selectedCityId,
        zoneId: selectedZoneId,
        cityName: selectedCityName,
        zoneName: selectedZoneName,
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

    const baseAddress = [order.address, order.area, order.city]
      .filter((part) => typeof part === 'string' && part.trim().length > 0)
      .join(', ')
      .trim();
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

    const location = await resolveCityAndZone(
      cfg.baseUrl,
      tokenResult.token,
      order,
      overrides
    );

    const buildOrderBody = () => ({
      store_id: cfg.storeId,
      merchant_order_id: normalizeOrderId(order.orderId),
      recipient_name: sanitizePlainText(order.customerName, 100) || 'Customer',
      recipient_phone: recipientPhone,
      recipient_address: safeAddress,
      ...(location.cityId ? { recipient_city: location.cityId } : {}),
      ...(location.zoneId ? { recipient_zone: location.zoneId } : {}),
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
      fetchImpl(`${cfg.baseUrl}/aladdin/api/v1/orders`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bearerToken}`,
        },
        body: JSON.stringify(buildOrderBody()),
      });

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
    testConnection,
    createOrderShipment,
    verifyAndParseWebhook,
  };
}
