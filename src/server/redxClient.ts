import crypto from 'node:crypto';
import {
  formatBangladeshPhoneForPathao,
  normalizeOrderId,
  normalizeRedxCourierStatus,
  type CustomerOrderRecord,
} from '../data/orderStatusCore.ts';

export const DEFAULT_REDX_PRODUCTION_URL = 'https://openapi.redx.com.bd/v1.0.0-beta';
export const DEFAULT_REDX_SANDBOX_URL = 'https://sandbox.redx.com.bd/v1.0.0-beta';

const ALLOWED_REDX_HOSTS = new Set([
  'openapi.redx.com.bd',
  'sandbox.redx.com.bd',
]);

export interface RedxCourierConfig {
  baseUrl?: string;
  accessToken?: string;
  storeId?: number | string;
  webhookSecret?: string;
  pickupPhone?: string;
  pickupHubAddress?: string;
}

export interface RedxDispatchOverrides {
  deliveryArea?: string;
  deliveryAreaId?: number;
  parcelWeightGrams?: number;
  pickupStoreId?: number;
  instruction?: string;
}

export type RedxCreateShipmentResult =
  | {
      ok: true;
      trackingId: string;
      merchantOrderId: string;
      courierStatus: string;
      deliveryFee?: number;
      deliveryArea?: string;
      deliveryAreaId?: number;
      storeId: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

export type RedxWebhookVerifyResult =
  | {
      ok: true;
      trackingId: string;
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

export interface RedxPickupStoreInfo {
  id: number;
  name: string;
  address?: string;
  area_name?: string;
}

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

export function validateRedxBaseUrl(rawUrl: string | undefined): {
  valid: boolean;
  baseUrl: string;
  error?: string;
} {
  if (isSkippedOrEmpty(rawUrl)) {
    return { valid: true, baseUrl: DEFAULT_REDX_PRODUCTION_URL };
  }
  try {
    const parsed = new URL(rawUrl!.trim());
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        baseUrl: '',
        error: 'REDX_BASE_URL must use https://.',
      };
    }
    if (parsed.username || parsed.password) {
      return {
        valid: false,
        baseUrl: '',
        error: 'REDX_BASE_URL must not contain embedded credentials.',
      };
    }
    if (isPrivateOrLoopbackHost(parsed.hostname)) {
      return {
        valid: false,
        baseUrl: '',
        error: 'REDX_BASE_URL cannot target private or loopback addresses.',
      };
    }
    if (!ALLOWED_REDX_HOSTS.has(parsed.hostname.toLowerCase())) {
      return {
        valid: false,
        baseUrl: '',
        error: 'REDX_BASE_URL must point to openapi.redx.com.bd or sandbox.redx.com.bd.',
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
      error: 'Invalid REDX_BASE_URL format.',
    };
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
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

interface RedxAreaEntry {
  id: number;
  name: string;
  post_code?: number;
  district_name?: string;
}

export function createRedxCourierClient(
  configOrGetter: RedxCourierConfig | (() => RedxCourierConfig) = {},
  fetchImpl: typeof fetch = fetch
) {
  let cachedAreas: RedxAreaEntry[] | null = null;
  let cachedAreasBaseUrl = '';

  const getConfig = () => {
    const raw = typeof configOrGetter === 'function' ? configOrGetter() : configOrGetter;
    const baseCheck = validateRedxBaseUrl(raw.baseUrl);
    const accessToken = isSkippedOrEmpty(raw.accessToken)
      ? ''
      : (raw.accessToken ?? '').trim();
    const rawStoreId = String(raw.storeId ?? '').trim();
    const storeId = /^\d+$/.test(rawStoreId) ? Number(rawStoreId) : 0;
    const webhookSecret = isSkippedOrEmpty(raw.webhookSecret)
      ? ''
      : (raw.webhookSecret ?? '').trim();

    return {
      baseUrlValid: baseCheck.valid,
      baseUrlError: baseCheck.error,
      baseUrl: baseCheck.baseUrl,
      accessToken,
      storeId,
      webhookSecret,
      dispatchConfigured: Boolean(baseCheck.valid && accessToken && storeId > 0),
      webhookConfigured: Boolean(webhookSecret),
    };
  };

  const isDispatchConfigured = (): boolean => getConfig().dispatchConfigured;
  const isWebhookConfigured = (): boolean => getConfig().webhookConfigured;

  const testConnection = async (): Promise<{
    ok: boolean;
    status: number;
    message: string;
    pickupStores?: RedxPickupStoreInfo[];
  }> => {
    const cfg = getConfig();
    if (!cfg.baseUrlValid) {
      return {
        ok: false,
        status: 500,
        message: cfg.baseUrlError || 'Invalid REDX_BASE_URL configuration.',
      };
    }
    if (!cfg.accessToken) {
      return {
        ok: false,
        status: 503,
        message: 'RedX API Access Token is not configured yet.',
      };
    }

    try {
      const res = await fetchImpl(`${cfg.baseUrl}/pickup/stores`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'API-ACCESS-TOKEN': `Bearer ${cfg.accessToken}`,
        },
      });
      const json = (await res.json().catch(() => ({}))) as {
        pickup_stores?: RedxPickupStoreInfo[];
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        return {
          ok: false,
          status: res.status >= 400 ? res.status : 502,
          message:
            sanitizePlainText(json.message || json.error) ||
            `RedX authentication failed (HTTP ${res.status}).`,
        };
      }

      const stores = Array.isArray(json.pickup_stores) ? json.pickup_stores : [];
      const hasConfiguredStore =
        cfg.storeId > 0 && stores.some((s) => Number(s.id) === cfg.storeId);

      if (cfg.storeId <= 0) {
        return {
          ok: true,
          status: 200,
          pickupStores: stores,
          message:
            stores.length > 0
              ? `Connected to RedX API (${stores.length} pickup store${stores.length === 1 ? '' : 's'} found). Enter Store ID ${stores[0].id} to enable parcel booking.`
              : 'Connected to RedX API. Enter a valid Pickup Store ID to enable parcel booking.',
        };
      }

      return {
        ok: true,
        status: 200,
        pickupStores: stores,
        message: hasConfiguredStore
          ? `Connected to RedX API · Verified Pickup Store #${cfg.storeId}.`
          : `Connected to RedX API (${stores.length} pickup store${stores.length === 1 ? '' : 's'} returned).`,
      };
    } catch (error) {
      return {
        ok: false,
        status: 502,
        message:
          error instanceof Error
            ? `RedX network error: ${error.message}`
            : 'Unable to reach RedX OpenAPI.',
      };
    }
  };

  const resolveDeliveryArea = async (
    baseUrl: string,
    accessToken: string,
    order: CustomerOrderRecord,
    overrides?: RedxDispatchOverrides
  ): Promise<{ areaName: string; areaId: number }> => {
    if (overrides?.deliveryArea && overrides?.deliveryAreaId) {
      return {
        areaName: overrides.deliveryArea.trim(),
        areaId: overrides.deliveryAreaId,
      };
    }

    try {
      if (!cachedAreas || cachedAreasBaseUrl !== baseUrl) {
        const res = await fetchImpl(`${baseUrl}/areas`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'API-ACCESS-TOKEN': `Bearer ${accessToken}`,
          },
        });
        if (res.ok) {
          const json = (await res.json().catch(() => ({}))) as {
            areas?: RedxAreaEntry[];
            data?: RedxAreaEntry[];
          };
          const list = Array.isArray(json.areas)
            ? json.areas
            : Array.isArray(json.data)
            ? json.data
            : [];
          if (list.length > 0) {
            cachedAreas = list.filter(
              (a) => typeof a.id === 'number' && typeof a.name === 'string'
            );
            cachedAreasBaseUrl = baseUrl;
          }
        }
      }

      if (cachedAreas && cachedAreas.length > 0) {
        const combined = `${order.address} ${order.city}`.toLowerCase();
        const orderCity = order.city.trim().toLowerCase();
        const matchedByAddress = cachedAreas.find((a) =>
          combined.includes(a.name.trim().toLowerCase())
        );
        const matchedByCity =
          matchedByAddress ||
          cachedAreas.find(
            (a) =>
              orderCity &&
              (a.name.toLowerCase().includes(orderCity) ||
                (a.district_name ?? '').toLowerCase().includes(orderCity))
          );
        const picked =
          matchedByCity ||
          cachedAreas.find((a) => a.name.toLowerCase().includes('dhaka')) ||
          cachedAreas[0];

        return {
          areaName: overrides?.deliveryArea?.trim() || picked.name,
          areaId: overrides?.deliveryAreaId || picked.id,
        };
      }
    } catch {
      // Fallback below when area lookup fails
    }

    return {
      areaName: overrides?.deliveryArea?.trim() || order.city.trim() || 'Dhaka',
      areaId: overrides?.deliveryAreaId || 1,
    };
  };

  const createOrderShipment = async (
    order: CustomerOrderRecord,
    overrides?: RedxDispatchOverrides
  ): Promise<RedxCreateShipmentResult> => {
    const cfg = getConfig();
    if (!cfg.baseUrlValid) {
      return {
        ok: false,
        status: 500,
        error: cfg.baseUrlError || 'Invalid REDX_BASE_URL.',
      };
    }
    const effectiveStoreId = overrides?.pickupStoreId || cfg.storeId;
    if (!cfg.accessToken || effectiveStoreId <= 0) {
      return {
        ok: false,
        status: 503,
        error:
          'RedX Courier credentials are not configured yet (set API Access Token and Pickup Store ID).',
      };
    }

    const recipientPhone = formatBangladeshPhoneForPathao(order.phone);
    if (!/^01[3-9]\d{8}$/.test(recipientPhone)) {
      return {
        ok: false,
        status: 400,
        error:
          'Order requires a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX) before dispatching to RedX.',
      };
    }

    const area = await resolveDeliveryArea(
      cfg.baseUrl,
      cfg.accessToken,
      order,
      overrides
    );

    const safeAddress =
      [order.address, order.city].filter(Boolean).join(', ').trim().slice(0, 220) ||
      'Dhaka, Bangladesh';
    const codAmount =
      order.paymentMethod === 'cod'
        ? Math.max(0, Math.round(Number(order.total) || 0))
        : 0;
    const rawGrams = Number(overrides?.parcelWeightGrams ?? 500);
    const parcelWeightGrams =
      Number.isFinite(rawGrams) && rawGrams >= 100 && rawGrams <= 20000
        ? Math.round(rawGrams)
        : 500;
    const merchantInvoiceId = normalizeOrderId(order.orderId);

    const requestBody = {
      customer_name: sanitizePlainText(order.customerName, 100) || 'Customer',
      customer_phone: recipientPhone,
      customer_address: safeAddress,
      delivery_area: area.areaName,
      delivery_area_id: area.areaId,
      cash_collection_amount: codAmount,
      parcel_weight: parcelWeightGrams,
      pickup_store_id: effectiveStoreId,
      merchant_invoice_id: merchantInvoiceId,
      value: String(Math.max(0, Math.round(Number(order.total) || 0))),
      instruction: sanitizePlainText(
        overrides?.instruction || order.notes || 'Handle with care',
        180
      ),
      parcel_details_json: order.items.slice(0, 10).map((item) => ({
        name: sanitizePlainText(item.name, 80),
        category: sanitizePlainText(item.category, 40) || 'Sports Gear',
        value: Math.max(0, Math.round(Number(item.price) || 0)),
      })),
    };

    try {
      const response = await fetchImpl(`${cfg.baseUrl}/parcel`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'API-ACCESS-TOKEN': `Bearer ${cfg.accessToken}`,
        },
        body: JSON.stringify(requestBody),
      });

      const data = (await response.json().catch(() => ({}))) as {
        tracking_id?: string;
        message?: string;
        error?: string;
        validation_errors?: Array<{ message?: string }>;
        parcel?: {
          tracking_id?: string;
          status?: string;
          charge?: number | string;
        };
      };

      const trackingId = sanitizePlainText(
        data.tracking_id || data.parcel?.tracking_id,
        80
      );

      if (!response.ok || !trackingId) {
        const validationErr = Array.isArray(data.validation_errors)
          ? data.validation_errors.find((v) => typeof v?.message === 'string')?.message
          : undefined;
        return {
          ok: false,
          status: response.status >= 400 ? response.status : 502,
          error:
            sanitizePlainText(validationErr) ||
            sanitizePlainText(data.message || data.error) ||
            `RedX parcel creation failed (HTTP ${response.status}).`,
        };
      }

      const rawFee = Number(data.parcel?.charge);
      return {
        ok: true,
        trackingId,
        merchantOrderId: merchantInvoiceId,
        courierStatus: normalizeRedxCourierStatus(data.parcel?.status || 'Pickup_Pending'),
        deliveryFee: Number.isFinite(rawFee) && rawFee >= 0 ? rawFee : undefined,
        deliveryArea: area.areaName,
        deliveryAreaId: area.areaId,
        storeId: effectiveStoreId,
      };
    } catch (error) {
      return {
        ok: false,
        status: 502,
        error:
          error instanceof Error
            ? `RedX network error: ${error.message}`
            : 'Unable to reach RedX OpenAPI.',
      };
    }
  };

  const trackParcel = async (
    trackingId: string
  ): Promise<
    | {
        ok: true;
        trackingId: string;
        courierStatus: string;
        note: string;
        timestamp: string;
      }
    | {
        ok: false;
        status: number;
        error: string;
      }
  > => {
    const cfg = getConfig();
    if (!cfg.baseUrlValid || !cfg.accessToken) {
      return {
        ok: false,
        status: 503,
        error: 'RedX API credentials are not configured yet.',
      };
    }
    const cleanTracking = sanitizePlainText(trackingId, 80);
    if (!cleanTracking) {
      return { ok: false, status: 400, error: 'Tracking ID is required.' };
    }

    try {
      const res = await fetchImpl(
        `${cfg.baseUrl}/parcel/track/${encodeURIComponent(cleanTracking)}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'API-ACCESS-TOKEN': `Bearer ${cfg.accessToken}`,
          },
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        tracking?: Array<{
          message_en?: string;
          message_bn?: string;
          time?: string;
          status?: string;
        }>;
        message?: string;
      };
      if (!res.ok) {
        return {
          ok: false,
          status: res.status >= 400 ? res.status : 502,
          error: sanitizePlainText(data.message) || `RedX tracking failed (HTTP ${res.status}).`,
        };
      }

      const entries = Array.isArray(data.tracking) ? data.tracking : [];
      const latest = entries[entries.length - 1] ?? entries[0];
      const latestMsg = sanitizePlainText(latest?.message_en || latest?.status, 200);
      const status = normalizeRedxCourierStatus(latest?.status || latestMsg || 'In_Transit');
      const ts = sanitizePlainText(latest?.time, 64) || new Date().toISOString();

      return {
        ok: true,
        trackingId: cleanTracking,
        courierStatus: status,
        note: latestMsg || 'Live tracking synced from RedX OpenAPI.',
        timestamp: ts,
      };
    } catch (error) {
      return {
        ok: false,
        status: 502,
        error:
          error instanceof Error
            ? `RedX tracking network error: ${error.message}`
            : 'Unable to reach RedX tracking endpoint.',
      };
    }
  };

  const verifyAndParseWebhook = (params: {
    secretHeader: string | undefined;
    authorizationHeader?: string | undefined;
    querySecret?: string | undefined;
    rawBody: string | Buffer | undefined;
    body: unknown;
  }): RedxWebhookVerifyResult => {
    const cfg = getConfig();
    if (!cfg.webhookSecret) {
      return {
        ok: false,
        status: 503,
        error: 'REDX_WEBHOOK_SECRET is not configured on the server.',
      };
    }

    const bearerRaw = (params.authorizationHeader ?? '').trim();
    const bearerSecret = bearerRaw.toLowerCase().startsWith('bearer ')
      ? bearerRaw.slice(7).trim()
      : '';
    const candidateSecret =
      (params.secretHeader ?? '').trim() ||
      bearerSecret ||
      (params.querySecret ?? '').trim();

    if (!candidateSecret) {
      return {
        ok: false,
        status: 401,
        error: 'Missing RedX webhook secret.',
      };
    }

    const directMatch = timingSafeCompareStrings(candidateSecret, cfg.webhookSecret);
    let hmacMatch = false;
    if (!directMatch && params.rawBody !== undefined) {
      const hmacHex = crypto
        .createHmac('sha256', cfg.webhookSecret)
        .update(params.rawBody)
        .digest('hex');
      hmacMatch = timingSafeCompareStrings(candidateSecret.toLowerCase(), hmacHex);
    }

    if (!directMatch && !hmacMatch) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid RedX webhook secret.',
      };
    }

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

    const trackingId = sanitizePlainText(
      payload.tracking_id ?? payload.parcel_id ?? payload.trackingId,
      80
    );
    const merchantOrderIdRaw = sanitizePlainText(
      payload.merchant_invoice_id ?? payload.invoice_number ?? payload.merchant_order_id,
      80
    );
    const merchantOrderId = merchantOrderIdRaw ? normalizeOrderId(merchantOrderIdRaw) : '';

    if (!trackingId && !merchantOrderId) {
      return {
        ok: false,
        status: 400,
        error: 'RedX webhook payload must include tracking_id or merchant_invoice_id.',
      };
    }

    const statusRaw = sanitizePlainText(
      payload.status ?? payload.current_status ?? payload.event ?? payload.message_en,
      80
    );
    const note = sanitizePlainText(
      payload.message_en ?? payload.reason ?? payload.note ?? payload.message,
      240
    );
    const timestamp =
      sanitizePlainText(payload.timestamp ?? payload.updated_at ?? payload.time, 64) ||
      new Date().toISOString();
    const rawFee = Number(payload.charge ?? payload.delivery_charge);

    return {
      ok: true,
      trackingId,
      merchantOrderId,
      courierStatus: normalizeRedxCourierStatus(statusRaw),
      event: sanitizePlainText(payload.event ?? payload.status, 80) || undefined,
      timestamp,
      note: note || undefined,
      deliveryFee: Number.isFinite(rawFee) && rawFee >= 0 ? rawFee : undefined,
    };
  };

  return {
    isDispatchConfigured,
    isWebhookConfigured,
    testConnection,
    createOrderShipment,
    trackParcel,
    verifyAndParseWebhook,
  };
}
