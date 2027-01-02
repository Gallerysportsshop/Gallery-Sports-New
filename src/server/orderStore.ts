import fs from 'node:fs';
import path from 'node:path';
import { ORDERS_DB } from '../data/ordersDb.ts';
import {
  ORDER_STATUS_STEPS,
  applyOrderStatusUpdate,
  buildInitialStageDates,
  formatPathaoStatusLabel,
  formatRedxStatusLabel,
  generateRandomOrderId,
  isRandomOrderId,
  mapPathaoStatusToOrderStatus,
  mapRedxStatusToOrderStatus,
  normalizeBdPhoneNumber,
  normalizeOrderId,
  normalizeOrderStatus,
  normalizePathaoCourierStatus,
  normalizeRedxCourierStatus,
  type CoreShopCategoryId as ShopCategoryId,
  type CustomerOrderRecord,
  type OrderActivityEntry,
  type OrderChannel,
  type OrderDeliveryMethod,
  type OrderFulfillmentStatus,
  type OrderLabelInfo,
  type OrderPaymentStatus,
  type OrderStatus,
  type PathaoTrackingEvent,
  type PathaoTrackingInfo,
  type RedXTrackingInfo,
  type ShippingCarrierName,
  type ShippingLabelStatus,
  type WhatsAppNotificationRecord,
} from '../data/orderStatusCore.ts';

const VALID_SHOP_CATEGORIES: readonly ShopCategoryId[] = [
  'jersey',
  'accessories',
  'indoor',
  'outdoor',
  'bundle',
];

const DEFAULT_INSIDE_DHAKA_DELIVERY_FEE = 80;
const DEFAULT_OUTSIDE_DHAKA_DELIVERY_FEE = 150;

function resolveDefaultDeliveryFee(city?: string): number {
  const lower = (city ?? '').trim().toLowerCase();
  if (!lower) return DEFAULT_INSIDE_DHAKA_DELIVERY_FEE;
  if (lower.includes('outside dhaka')) return DEFAULT_OUTSIDE_DHAKA_DELIVERY_FEE;
  return lower.includes('dhaka') ||
    lower.includes('gazipur') ||
    lower.includes('narayanganj')
    ? DEFAULT_INSIDE_DHAKA_DELIVERY_FEE
    : DEFAULT_OUTSIDE_DHAKA_DELIVERY_FEE;
}

function sanitizeShopCategory(raw: unknown): ShopCategoryId {
  return typeof raw === 'string' &&
    (VALID_SHOP_CATEGORIES as readonly string[]).includes(raw)
    ? (raw as ShopCategoryId)
    : 'accessories';
}

function isSkippedOrEmpty(value: string | undefined): boolean {
  const trimmed = (value ?? '').trim();
  return !trimmed || trimmed.toLowerCase() === 'skip';
}

export interface OrderStoreOptions {
  storageFilePath?: string;
  initialOrders?: CustomerOrderRecord[];
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}

export function normalizePhoneDigits(phone: string | undefined): string {
  if (!phone) return '';
  return phone.replace(/[^0-9]/g, '');
}

export function isValidOrderStatusInput(status: unknown): status is OrderStatus {
  return typeof status === 'string' && (ORDER_STATUS_STEPS as readonly string[]).includes(status);
}

export function generateOrdersDbModuleSource(orders: CustomerOrderRecord[]): string {
  return [
    "import type { CustomerOrderRecord } from './orderStatusCore.ts';",
    '',
    '// Live customer orders database synced automatically from the server (when GITHUB_TOKEN & GITHUB_REPO are set).',
    `export const ORDERS_DB: CustomerOrderRecord[] = ${JSON.stringify(orders, null, 2)};`,
    '',
  ].join('\n');
}

export async function syncOrdersToGitHubIfConfigured(
  orders: CustomerOrderRecord[],
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
  commitMessage?: string
): Promise<{ synced: boolean; error?: string }> {
  const token = isSkippedOrEmpty(env.GITHUB_TOKEN) ? '' : (env.GITHUB_TOKEN ?? '').trim();
  const repoRaw = isSkippedOrEmpty(env.GITHUB_REPO) ? '' : (env.GITHUB_REPO ?? '').trim();
  const repo = repoRaw
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const branch = isSkippedOrEmpty(env.GITHUB_BRANCH)
    ? 'main'
    : (env.GITHUB_BRANCH ?? 'main').trim() || 'main';
  const filePath =
    (env.GITHUB_ORDERS_PATH ?? 'src/data/ordersDb.ts').trim().replace(/^\/+/, '') ||
    'src/data/ordersDb.ts';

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

  const source = generateOrdersDbModuleSource(orders);
  const message =
    commitMessage?.trim() ||
    `Sync orders database (${orders.length} order${orders.length === 1 ? '' : 's'})`;

  const attemptPut = async (): Promise<{ synced: boolean; status?: number; error?: string }> => {
    let existingSha: string | undefined;
    const getRes = await fetchImpl(`${contentsUrl}?ref=${encodeURIComponent(branch)}`, {
      method: 'GET',
      headers,
    });
    if (getRes.ok) {
      const data = (await getRes.json()) as { sha?: string };
      existingSha = data.sha;
    } else if (getRes.status !== 404) {
      return { synced: false, status: getRes.status, error: `GitHub read failed (${getRes.status})` };
    }

    const putBody: {
      message: string;
      content: string;
      branch: string;
      sha?: string;
    } = {
      message,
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
      return {
        synced: false,
        status: putRes.status,
        error: `GitHub commit failed (${putRes.status})`,
      };
    }
    return { synced: true };
  };

  try {
    const firstTry = await attemptPut();
    if (!firstTry.synced && firstTry.status === 409) {
      const retry = await attemptPut();
      return { synced: retry.synced, error: retry.error };
    }
    return { synced: firstTry.synced, error: firstTry.error };
  } catch (error) {
    return {
      synced: false,
      error: error instanceof Error ? error.message : 'GitHub orders sync error',
    };
  }
}

function sanitizeChannelInput(raw: unknown): OrderChannel | undefined {
  if (
    raw === 'Online Store' ||
    raw === 'WhatsApp' ||
    raw === 'Facebook' ||
    raw === 'Phone Call'
  ) {
    return raw;
  }
  return undefined;
}

function sanitizePaymentStatusInput(raw: unknown): OrderPaymentStatus | undefined {
  if (raw === 'Paid' || raw === 'Pending' || raw === 'Refunded') {
    return raw;
  }
  return undefined;
}

function sanitizeFulfillmentStatusInput(raw: unknown): OrderFulfillmentStatus | undefined {
  if (
    raw === 'Unfulfilled' ||
    raw === 'Fulfilled' ||
    raw === 'Partial' ||
    raw === 'Restocked'
  ) {
    return raw;
  }
  return undefined;
}

function sanitizeDeliveryMethodInput(raw: unknown): OrderDeliveryMethod | undefined {
  if (
    raw === 'Pathao Express' ||
    raw === 'RedX Express' ||
    raw === 'Inside Dhaka' ||
    raw === 'Outside Dhaka' ||
    raw === 'Hub Pickup'
  ) {
    return raw;
  }
  return undefined;
}

function sanitizeLabelInfoInput(raw: unknown): OrderLabelInfo | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const labelId = typeof obj.labelId === 'string' ? obj.labelId.trim().slice(0, 40) : '';
  const trackingNumber =
    typeof obj.trackingNumber === 'string' ? obj.trackingNumber.trim().slice(0, 80) : '';
  if (!labelId || !trackingNumber) return undefined;

  const carrier: ShippingCarrierName =
    obj.carrier === 'RedX Standard' ? 'RedX Standard' : 'Pathao Parcel';
  const status: ShippingLabelStatus =
    obj.status === 'In transit' || obj.status === 'Delivered' || obj.status === 'Voided'
      ? obj.status
      : 'Ready to print';

  return {
    labelId,
    carrier,
    trackingNumber,
    status,
    cost: Math.max(0, Number(obj.cost) || 0),
    createdAt:
      typeof obj.createdAt === 'string' && obj.createdAt.trim()
        ? obj.createdAt.trim().slice(0, 64)
        : new Date().toISOString(),
    ...(typeof obj.printedAt === 'string' && obj.printedAt.trim()
      ? { printedAt: obj.printedAt.trim().slice(0, 64) }
      : {}),
  };
}

export interface OrderDetailsPatch {
  paymentStatus?: OrderPaymentStatus;
  fulfillmentStatus?: OrderFulfillmentStatus;
  deliveryMethod?: OrderDeliveryMethod;
  channel?: OrderChannel;
  address?: string;
  area?: string;
  zone?: string;
  city?: string;
  pathaoCityId?: number;
  pathaoZoneId?: number;
  pathaoAreaId?: number;
  phone?: string;
  notes?: string;
  tags?: string[];
  archived?: boolean;
  labelInfo?: OrderLabelInfo;
  activityNote?: string;
  activityActor?: string;
}

function sanitizePositiveLocationId(raw: unknown): number | undefined {
  const num =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && /^\d+$/.test(raw.trim())
      ? Number(raw.trim())
      : NaN;
  if (!Number.isInteger(num) || num <= 0 || num > 1_000_000) return undefined;
  return num;
}

function isValidAdminBdPhone(raw: string): boolean {
  const compact = raw.trim().replace(/[\s()-]+/g, '');
  return /^(?:\+?880|0)1[3-9]\d{8}$/.test(compact);
}

function isNoEmailPlaceholder(raw: string): boolean {
  return raw.trim().toLowerCase() === 'null';
}

function isValidOptionalEmail(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || isNoEmailPlaceholder(trimmed)) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

function sanitizeClientRequestId(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.trim();
  return /^[A-Za-z0-9_-]{8,80}$/.test(cleaned) ? cleaned : undefined;
}

export type NewOrderValidationResult =
  | { ok: true; order: CustomerOrderRecord; duplicate?: boolean }
  | { ok: false; error: string };

export function validateNewOrderPayload(
  raw: unknown,
  fallbackOrderId?: string
): NewOrderValidationResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid order request payload.' };
  }
  const payload = raw as Record<string, unknown>;

  const rawOrderId =
    (typeof payload.orderId === 'string' && normalizeOrderId(payload.orderId)) ||
    (fallbackOrderId ? normalizeOrderId(fallbackOrderId) : '');
  const customerName = typeof payload.customerName === 'string' ? payload.customerName.trim().slice(0, 120) : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().slice(0, 160) : '';
  const phone = typeof payload.phone === 'string' ? payload.phone.trim().slice(0, 40) : '';
  const address = typeof payload.address === 'string' ? payload.address.trim().slice(0, 240) : '';
  const area =
    typeof payload.area === 'string' && payload.area.trim()
      ? payload.area.trim().slice(0, 120)
      : undefined;
  const zone =
    typeof payload.zone === 'string' && payload.zone.trim()
      ? payload.zone.trim().slice(0, 120)
      : undefined;
  const city = typeof payload.city === 'string' ? payload.city.trim().slice(0, 80) : '';
  const pathaoCityId = sanitizePositiveLocationId(payload.pathaoCityId);
  const pathaoZoneId = sanitizePositiveLocationId(payload.pathaoZoneId);
  const pathaoAreaId = sanitizePositiveLocationId(payload.pathaoAreaId);
  const clientRequestId = sanitizeClientRequestId(payload.clientRequestId);
  const paymentMethod = payload.paymentMethod === 'card' ? 'card' : 'cod';
  const placedAt =
    typeof payload.placedAt === 'string' && payload.placedAt.trim()
      ? payload.placedAt.trim().slice(0, 40)
      : new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });

  if (!rawOrderId) {
    return { ok: false, error: 'Could not generate a valid order ID. Please try again.' };
  }
  if (!customerName) {
    return { ok: false, error: 'Customer name is required.' };
  }
  if (!address) {
    return { ok: false, error: 'Street address is required.' };
  }
  if (!city) {
    return { ok: false, error: 'City / district is required.' };
  }
  if (!email && !phone) {
    return { ok: false, error: 'Enter a customer phone number or email address.' };
  }
  if (isNoEmailPlaceholder(email) && !phone) {
    return { ok: false, error: 'Enter a customer phone number when email is Null.' };
  }
  if (email && !isValidOptionalEmail(email)) {
    return { ok: false, error: 'Enter a valid email address, type "Null", or leave email blank.' };
  }
  if (phone && !isValidAdminBdPhone(phone)) {
    return {
      ok: false,
      error: 'Enter a valid Bangladesh phone number (01XXXXXXXXX or +8801XXXXXXXXX).',
    };
  }

  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  if (rawItems.length === 0) {
    return {
      ok: false,
      error: 'Add at least one product or custom item before creating an order.',
    };
  }

  const items = rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 50)
    .map((item) => {
      const bundleItems = Array.isArray(item.bundleItems)
        ? item.bundleItems
            .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
            .slice(0, 20)
            .map((b) => ({
              productId: String(b.productId ?? '').slice(0, 80),
              name: String(b.name ?? 'Product').slice(0, 160),
              variant: String(b.variant ?? 'Standard').slice(0, 60),
              unitPrice: Math.max(0, Number(b.unitPrice) || 0),
              quantity: Math.max(1, Math.min(99, Math.floor(Number(b.quantity) || 1))),
            }))
            .filter((b) => Boolean(b.productId))
        : undefined;

      const rawImage = String(item.image ?? '').trim();
      const safeImage = /^data:/i.test(rawImage) ? '' : rawImage.slice(0, 300);

      return {
        key: String(item.key ?? `${item.productId ?? 'item'}__${item.variant ?? 'default'}`).slice(0, 220),
        productId: String(item.productId ?? 'item').slice(0, 80),
        name: String(item.name ?? 'Sports Product').slice(0, 160),
        category: sanitizeShopCategory(item.category),
        variant: String(item.variant ?? 'Standard').slice(0, 220),
        price: Math.max(0, Number(item.price) || 0),
        ...(typeof item.originalPrice === 'number' && Number.isFinite(item.originalPrice)
          ? { originalPrice: Math.max(0, Number(item.originalPrice)) }
          : {}),
        ...(typeof item.discountBadge === 'string' && item.discountBadge.trim()
          ? { discountBadge: item.discountBadge.trim().slice(0, 60) }
          : {}),
        image: safeImage,
        quantity: Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1))),
        ...(typeof item.bundleId === 'string' && item.bundleId.trim()
          ? { bundleId: item.bundleId.trim().slice(0, 80) }
          : {}),
        ...(typeof item.bundleTitle === 'string' && item.bundleTitle.trim()
          ? { bundleTitle: item.bundleTitle.trim().slice(0, 160) }
          : {}),
        ...(bundleItems && bundleItems.length > 0 ? { bundleItems } : {}),
      };
    });

  if (items.length === 0) {
    return {
      ok: false,
      error: 'Add at least one product or custom item before creating an order.',
    };
  }

  const itemsSum = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0
  );
  const rawSubtotal = Math.max(0, Number(payload.subtotal) || 0);
  const subtotal = itemsSum > 0 && rawSubtotal > 0 ? Math.min(rawSubtotal, itemsSum) : itemsSum > 0 ? itemsSum : rawSubtotal;
  const shipping = Math.max(0, Number(payload.shipping) || 0);
  const shippingSource =
    payload.shippingSource === 'pathao-api' || payload.shippingSource === 'fallback'
      ? payload.shippingSource
      : undefined;
  const rawShippingWeight = Number(payload.shippingWeightKg);
  const shippingWeightKg =
    Number.isFinite(rawShippingWeight) && rawShippingWeight > 0
      ? Math.round(Math.min(10, Math.max(0.5, rawShippingWeight)) * 100) / 100
      : undefined;
  const couponCode =
    typeof payload.couponCode === 'string' && payload.couponCode.trim()
      ? payload.couponCode.trim().toUpperCase().replace(/\s+/g, '').slice(0, 40)
      : undefined;
  const couponDiscount = Math.min(subtotal, Math.max(0, Number(payload.couponDiscount) || 0));
  const discountAmount = Math.min(
    subtotal,
    Math.max(0, Number(payload.discountAmount) || couponDiscount || 0)
  );
  const total = Math.max(0, subtotal - discountAmount + shipping);
  const { stageDates, estimatedDelivery } = buildInitialStageDates();
  const channel = sanitizeChannelInput(payload.channel);
  const paymentStatus = sanitizePaymentStatusInput(payload.paymentStatus);
  const fulfillmentStatus = sanitizeFulfillmentStatusInput(payload.fulfillmentStatus);
  const deliveryMethod = sanitizeDeliveryMethodInput(payload.deliveryMethod);
  const labelInfo = sanitizeLabelInfoInput(payload.labelInfo);
  const notes =
    typeof payload.notes === 'string' && payload.notes.trim()
      ? payload.notes.trim().slice(0, 500)
      : undefined;
  const discountLabel =
    typeof payload.discountLabel === 'string' && payload.discountLabel.trim()
      ? payload.discountLabel.trim().slice(0, 80)
      : couponCode
      ? `Code: ${couponCode}`
      : undefined;
  const tags = Array.isArray(payload.tags)
    ? payload.tags
        .filter((t): t is string => typeof t === 'string')
        .map((t) => t.trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 20)
    : undefined;
  const nowIso = new Date().toISOString();

  return {
    ok: true,
    order: {
      orderId: rawOrderId,
      customerName,
      email,
      phone,
      address,
      ...(area ? { area } : {}),
      ...(zone ? { zone } : {}),
      city,
      ...(pathaoCityId ? { pathaoCityId } : {}),
      ...(pathaoZoneId ? { pathaoZoneId } : {}),
      ...(pathaoAreaId ? { pathaoAreaId } : {}),
      paymentMethod,
      items,
      subtotal,
      shipping,
      ...(shippingSource ? { shippingSource } : {}),
      ...(shippingWeightKg ? { shippingWeightKg } : {}),
      total,
      placedAt,
      status: 'Order Placed',
      stageDates,
      estimatedDelivery,
      updatedAt: nowIso,
      ...(channel ? { channel } : {}),
      ...(paymentStatus ? { paymentStatus } : {}),
      ...(fulfillmentStatus ? { fulfillmentStatus } : {}),
      ...(deliveryMethod ? { deliveryMethod } : {}),
      ...(couponCode ? { couponCode } : {}),
      ...(couponDiscount > 0 ? { couponDiscount } : {}),
      ...(discountAmount > 0 ? { discountAmount } : {}),
      ...(discountLabel ? { discountLabel } : {}),
      ...(notes ? { notes } : {}),
      ...(tags && tags.length > 0 ? { tags } : {}),
      ...(typeof payload.archived === 'boolean' ? { archived: payload.archived } : {}),
      ...(clientRequestId ? { clientRequestId } : {}),
      ...(labelInfo ? { labelInfo } : {}),
      activityLog: [
        {
          id: `created-${rawOrderId}`,
          timestamp: nowIso,
          actor: channel || 'Online Store',
          message: `Order #${rawOrderId} created for ${customerName}.`,
          tone: 'neutral',
        },
      ],
    },
  };
}

export function sanitizeNewOrderPayload(
  raw: unknown,
  fallbackOrderId?: string
): CustomerOrderRecord | null {
  const result = validateNewOrderPayload(raw, fallbackOrderId);
  return result.ok ? result.order : null;
}

export function createOrderStore(options: OrderStoreOptions = {}) {
  const storagePath = options.storageFilePath
    ? path.resolve(options.storageFilePath)
    : undefined;
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;

  let orders: CustomerOrderRecord[] = (
    options.initialOrders ?? ORDERS_DB
  ).map((order) => ({
    ...order,
    orderId: normalizeOrderId(order.orderId),
    status: normalizeOrderStatus(order.status),
  }));

  if (storagePath && fs.existsSync(storagePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(storagePath, 'utf8')) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const mergedById = new Map<string, CustomerOrderRecord>();
        orders.forEach((order) => {
          mergedById.set(normalizeOrderId(order.orderId), order);
        });
        parsed.forEach((diskOrder: CustomerOrderRecord) => {
          const cleanId = normalizeOrderId(diskOrder.orderId);
          const existing = mergedById.get(cleanId);
          const existingTs = existing?.updatedAt ? Date.parse(existing.updatedAt) : 0;
          const diskTs = diskOrder.updatedAt ? Date.parse(diskOrder.updatedAt) : 0;
          if (!existing || diskTs >= existingTs) {
            mergedById.set(cleanId, {
              ...diskOrder,
              orderId: cleanId,
              status: normalizeOrderStatus(diskOrder.status),
            });
          }
        });
        orders = Array.from(mergedById.values());
      }
    } catch {
      // Keep seed defaults if saved JSON is corrupted
    }
  }

  const persist = () => {
    if (!storagePath) return;
    try {
      const dir = path.dirname(storagePath);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(storagePath, JSON.stringify(orders, null, 2), 'utf8');
    } catch {
      // Ignore write failures in read-only runtimes
    }
  };

  const syncToGitHub = async (commitMessage?: string) =>
    syncOrdersToGitHubIfConfigured(orders, env, fetchImpl, commitMessage);

  const createOrderWithError = (rawPayload: unknown): NewOrderValidationResult => {
    const incomingRequestId =
      rawPayload && typeof rawPayload === 'object'
        ? sanitizeClientRequestId((rawPayload as Record<string, unknown>).clientRequestId)
        : undefined;
    if (incomingRequestId) {
      const existingByRequestId = orders.find(
        (o) => o.clientRequestId && o.clientRequestId === incomingRequestId
      );
      if (existingByRequestId) {
        return { ok: true, order: existingByRequestId, duplicate: true };
      }
    }

    const existingIds = orders.map((o) => normalizeOrderId(o.orderId));
    const existingSet = new Set(existingIds);
    const incomingRaw =
      rawPayload && typeof rawPayload === 'object'
        ? (rawPayload as Record<string, unknown>).orderId
        : undefined;
    const incomingNormalized =
      typeof incomingRaw === 'string' ? normalizeOrderId(incomingRaw) : '';

    // Enforce unique, random non-sequential GS-XXXXX IDs on all new orders
    const shouldGenerateFresh =
      !incomingNormalized ||
      !isRandomOrderId(incomingNormalized) ||
      existingSet.has(incomingNormalized);

    const payloadWithSafeId =
      rawPayload && typeof rawPayload === 'object'
        ? {
            ...(rawPayload as Record<string, unknown>),
            orderId: shouldGenerateFresh
              ? generateRandomOrderId(existingIds)
              : incomingNormalized,
          }
        : rawPayload;

    const validated = validateNewOrderPayload(payloadWithSafeId);
    if (!validated.ok) return validated;
    orders = [validated.order, ...orders];
    persist();
    return validated;
  };

  const createOrder = (rawPayload: unknown): CustomerOrderRecord | null => {
    const result = createOrderWithError(rawPayload);
    return result.ok ? result.order : null;
  };

  const listAllOrders = (query = ''): CustomerOrderRecord[] => {
    const q = query.trim().toLowerCase();
    const qOrderId = normalizeOrderId(query);
    if (!q) return [...orders];
    return orders.filter(
      (order) =>
        normalizeOrderId(order.orderId).includes(qOrderId) ||
        order.customerName.toLowerCase().includes(q) ||
        order.email.toLowerCase().includes(q) ||
        (order.phone && order.phone.toLowerCase().includes(q)) ||
        (order.pathao?.consignmentId &&
          order.pathao.consignmentId.toLowerCase().includes(q)) ||
        (order.redx?.trackingId &&
          order.redx.trackingId.toLowerCase().includes(q)) ||
        order.items.some((i) => i.name.toLowerCase().includes(q))
    );
  };

  const findByOrderId = (orderId: string): CustomerOrderRecord | null => {
    const targetId = normalizeOrderId(orderId);
    if (!targetId) return null;
    return orders.find((o) => normalizeOrderId(o.orderId) === targetId) ?? null;
  };

  const findByConsignmentId = (consignmentId: string): CustomerOrderRecord | null => {
    const target = consignmentId.trim().toLowerCase();
    if (!target) return null;
    return (
      orders.find((o) => o.pathao?.consignmentId?.trim().toLowerCase() === target) ??
      null
    );
  };

  const findByRedxTrackingId = (trackingId: string): CustomerOrderRecord | null => {
    const target = trackingId.trim().toLowerCase();
    if (!target) return null;
    return (
      orders.find((o) => o.redx?.trackingId?.trim().toLowerCase() === target) ?? null
    );
  };

  const findByCustomerIdentity = (
    email?: string,
    phone?: string
  ): CustomerOrderRecord[] => {
    const rawCleanEmail = (email ?? '').trim().toLowerCase();
    const cleanEmail = rawCleanEmail === 'null' ? '' : rawCleanEmail;
    const cleanDigits = normalizePhoneDigits(phone);
    if (!cleanEmail && !cleanDigits) return [];

    return orders.filter((order) => {
      const orderEmail = order.email.trim().toLowerCase();
      const emailMatch =
        cleanEmail.length > 0 && orderEmail !== 'null' && orderEmail === cleanEmail;
      const phoneMatch =
        cleanDigits.length >= 7 &&
        normalizePhoneDigits(order.phone) === cleanDigits;
      return emailMatch || phoneMatch;
    });
  };

  const findByExactPhone = (rawPhone: string): CustomerOrderRecord[] => {
    const canonicalPhone = normalizeBdPhoneNumber(rawPhone);
    if (!canonicalPhone) return [];

    const indexedMatches: Array<{ order: CustomerOrderRecord; index: number }> = [];
    orders.forEach((order, index) => {
      if (normalizeBdPhoneNumber(order.phone) === canonicalPhone) {
        indexedMatches.push({ order, index });
      }
    });

    const parseMs = (value: string | undefined): number => {
      if (!value) return 0;
      const ms = Date.parse(value);
      return Number.isFinite(ms) ? ms : 0;
    };

    indexedMatches.sort((a, b) => {
      const placedDiff = parseMs(b.order.placedAt) - parseMs(a.order.placedAt);
      if (placedDiff !== 0) return placedDiff;
      const updatedDiff = parseMs(b.order.updatedAt) - parseMs(a.order.updatedAt);
      if (updatedDiff !== 0) return updatedDiff;
      return a.index - b.index;
    });

    return indexedMatches.map((entry) => entry.order);
  };

  const updateOrderStatus = (
    orderId: string,
    nextStatus: OrderStatus,
    estimatedDelivery?: string,
    whatsappNotification?: WhatsAppNotificationRecord
  ): CustomerOrderRecord | null => {
    const targetId = normalizeOrderId(orderId);
    const index = orders.findIndex((o) => normalizeOrderId(o.orderId) === targetId);
    if (index < 0) return null;

    const updated = applyOrderStatusUpdate(
      orders[index],
      nextStatus,
      estimatedDelivery
    );
    const withWhatsapp: CustomerOrderRecord = whatsappNotification
      ? { ...updated, whatsappNotification }
      : updated;

    orders = [
      ...orders.slice(0, index),
      withWhatsapp,
      ...orders.slice(index + 1),
    ];
    persist();
    return withWhatsapp;
  };

  const attachPathaoDispatch = async (
    orderId: string,
    dispatch: {
      consignmentId: string;
      merchantOrderId?: string;
      courierStatus: string;
      deliveryFee?: number;
      storeId?: number;
      recipientCity?: string;
      recipientZone?: string;
      recipientArea?: string;
      note?: string;
    }
  ): Promise<{
    order: CustomerOrderRecord;
    githubSynced: boolean;
    githubError?: string;
  } | null> => {
    const targetId = normalizeOrderId(orderId);
    const index = orders.findIndex((o) => normalizeOrderId(o.orderId) === targetId);
    if (index < 0) return null;

    const nowIso = new Date().toISOString();
    const existing = orders[index];
    const normalizedCourierStatus = normalizePathaoCourierStatus(dispatch.courierStatus);
    const courierStatusLabel = formatPathaoStatusLabel(normalizedCourierStatus);

    const updatedBase = applyOrderStatusUpdate(
      existing,
      'In Transit',
      existing.estimatedDelivery
    );

    const nextEvent: PathaoTrackingEvent = {
      status: normalizedCourierStatus,
      timestamp: nowIso,
      note:
        dispatch.note?.trim() ||
        `Dispatched to Pathao Courier (${dispatch.consignmentId})`,
    };

    const existingEvents = existing.pathao?.events ?? [];
    const pathaoInfo: PathaoTrackingInfo = {
      consignmentId: dispatch.consignmentId.trim(),
      merchantOrderId: normalizeOrderId(dispatch.merchantOrderId || existing.orderId),
      courierStatus: normalizedCourierStatus,
      courierStatusLabel,
      storeId: dispatch.storeId,
      deliveryFee:
        typeof dispatch.deliveryFee === 'number' && Number.isFinite(dispatch.deliveryFee)
          ? dispatch.deliveryFee
          : existing.pathao?.deliveryFee,
      recipientCity: dispatch.recipientCity || existing.pathao?.recipientCity,
      recipientZone: dispatch.recipientZone || existing.pathao?.recipientZone,
      recipientArea: dispatch.recipientArea || existing.pathao?.recipientArea,
      dispatchedAt: existing.pathao?.dispatchedAt ?? nowIso,
      updatedAt: nowIso,
      events: [nextEvent, ...existingEvents].slice(0, 30),
    };

    const digits = existing.orderId.replace(/[^0-9]/g, '') || '4090';
    const nextLabelInfo: OrderLabelInfo = existing.labelInfo ?? {
      labelId: `#LBL-${digits.slice(-4)}`,
      carrier: 'Pathao Parcel',
      trackingNumber: dispatch.consignmentId.trim(),
      status: 'In transit',
      cost:
        typeof dispatch.deliveryFee === 'number' && Number.isFinite(dispatch.deliveryFee)
          ? dispatch.deliveryFee
          : resolveDefaultDeliveryFee(existing.city),
      createdAt: nowIso,
    };

    const nextOrder: CustomerOrderRecord = {
      ...updatedBase,
      courierProvider: 'pathao',
      fulfillmentStatus: 'Fulfilled',
      deliveryMethod: 'Pathao Express',
      pathao: pathaoInfo,
      labelInfo: {
        ...nextLabelInfo,
        carrier: 'Pathao Parcel',
        trackingNumber: dispatch.consignmentId.trim(),
        status: 'In transit',
      },
      updatedAt: nowIso,
    };

    orders = [
      ...orders.slice(0, index),
      nextOrder,
      ...orders.slice(index + 1),
    ];
    persist();
    const syncRes = await syncToGitHub(
      `Dispatch #${nextOrder.orderId} via Pathao (${pathaoInfo.consignmentId})`
    );
    return {
      order: nextOrder,
      githubSynced: syncRes.synced,
      githubError: syncRes.error,
    };
  };

  const updateOrderDetails = (
    orderId: string,
    rawPatch: Record<string, unknown>
  ): CustomerOrderRecord | null => {
    const targetId = normalizeOrderId(orderId);
    const index = orders.findIndex((o) => normalizeOrderId(o.orderId) === targetId);
    if (index < 0) return null;

    const existing = orders[index];
    const nowIso = new Date().toISOString();
    const nextOrder: CustomerOrderRecord = { ...existing, updatedAt: nowIso };

    const paymentStatus = sanitizePaymentStatusInput(rawPatch.paymentStatus);
    if (paymentStatus) {
      nextOrder.paymentStatus = paymentStatus;
    }
    const fulfillmentStatus = sanitizeFulfillmentStatusInput(rawPatch.fulfillmentStatus);
    if (fulfillmentStatus) {
      nextOrder.fulfillmentStatus = fulfillmentStatus;
    }
    const deliveryMethod = sanitizeDeliveryMethodInput(rawPatch.deliveryMethod);
    if (deliveryMethod) {
      nextOrder.deliveryMethod = deliveryMethod;
    }
    const channel = sanitizeChannelInput(rawPatch.channel);
    if (channel) {
      nextOrder.channel = channel;
    }
    if (typeof rawPatch.address === 'string' && rawPatch.address.trim()) {
      nextOrder.address = rawPatch.address.trim().slice(0, 240);
    }
    const cityChanged =
      typeof rawPatch.city === 'string' &&
      rawPatch.city.trim() &&
      rawPatch.city.trim() !== existing.city;
    if (typeof rawPatch.city === 'string' && rawPatch.city.trim()) {
      nextOrder.city = rawPatch.city.trim().slice(0, 80);
    }
    const zoneChanged =
      typeof rawPatch.zone === 'string' &&
      rawPatch.zone.trim() !== (existing.zone ?? '');
    if (typeof rawPatch.zone === 'string') {
      const cleanZone = rawPatch.zone.trim().slice(0, 120);
      nextOrder.zone = cleanZone || undefined;
    }
    const areaChanged =
      typeof rawPatch.area === 'string' &&
      rawPatch.area.trim() !== (existing.area ?? '');
    if (typeof rawPatch.area === 'string') {
      const cleanArea = rawPatch.area.trim().slice(0, 120);
      nextOrder.area = cleanArea || undefined;
    }
    if (cityChanged) {
      delete nextOrder.pathaoCityId;
      delete nextOrder.pathaoZoneId;
      delete nextOrder.pathaoAreaId;
    } else if (zoneChanged) {
      delete nextOrder.pathaoZoneId;
      delete nextOrder.pathaoAreaId;
    } else if (areaChanged) {
      delete nextOrder.pathaoAreaId;
    }
    const patchCityId = sanitizePositiveLocationId(rawPatch.pathaoCityId);
    const patchZoneId = sanitizePositiveLocationId(rawPatch.pathaoZoneId);
    const patchAreaId = sanitizePositiveLocationId(rawPatch.pathaoAreaId);
    if (patchCityId) nextOrder.pathaoCityId = patchCityId;
    if (patchZoneId) nextOrder.pathaoZoneId = patchZoneId;
    if (patchAreaId) nextOrder.pathaoAreaId = patchAreaId;
    if (typeof rawPatch.phone === 'string') {
      nextOrder.phone = rawPatch.phone.trim().slice(0, 40);
    }
    if (typeof rawPatch.notes === 'string') {
      nextOrder.notes = rawPatch.notes.trim().slice(0, 500);
    }
    if (Array.isArray(rawPatch.tags)) {
      nextOrder.tags = rawPatch.tags
        .filter((t): t is string => typeof t === 'string')
        .map((t) => t.trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 20);
    }
    if (typeof rawPatch.archived === 'boolean') {
      nextOrder.archived = rawPatch.archived;
    }
    const labelInfo = sanitizeLabelInfoInput(rawPatch.labelInfo);
    if (labelInfo) {
      nextOrder.labelInfo = labelInfo;
    }

    if (typeof rawPatch.activityNote === 'string' && rawPatch.activityNote.trim()) {
      const entry: OrderActivityEntry = {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowIso,
        actor:
          typeof rawPatch.activityActor === 'string' && rawPatch.activityActor.trim()
            ? rawPatch.activityActor.trim().slice(0, 60)
            : 'Studio Admin',
        message: rawPatch.activityNote.trim().slice(0, 240),
        tone: 'neutral',
      };
      nextOrder.activityLog = [entry, ...(existing.activityLog ?? [])].slice(0, 40);
    }

    orders = [
      ...orders.slice(0, index),
      nextOrder,
      ...orders.slice(index + 1),
    ];
    persist();
    return nextOrder;
  };

  const deleteOrder = (orderId: string): boolean => {
    const cleanId = normalizeOrderId(orderId);
    if (!cleanId) return false;
    const before = orders.length;
    orders = orders.filter((o) => normalizeOrderId(o.orderId) !== cleanId);
    if (orders.length === before) return false;
    persist();
    return true;
  };

  const deleteOrders = (orderIds: readonly string[]): string[] => {
    const targetSet = new Set(
      orderIds.map((id) => normalizeOrderId(id)).filter(Boolean)
    );
    if (targetSet.size === 0) return [];
    const deleted: string[] = [];
    orders = orders.filter((o) => {
      const clean = normalizeOrderId(o.orderId);
      if (targetSet.has(clean)) {
        deleted.push(clean);
        return false;
      }
      return true;
    });
    if (deleted.length > 0) {
      persist();
    }
    return deleted;
  };

  const applyPathaoWebhookUpdate = async (
    match: { consignmentId?: string; merchantOrderId?: string },
    update: {
      courierStatus: string;
      event?: string;
      timestamp?: string;
      note?: string;
      deliveryFee?: number;
    }
  ): Promise<{
    order: CustomerOrderRecord;
    githubSynced: boolean;
    githubError?: string;
  } | null> => {
    const byConsignment = match.consignmentId
      ? findByConsignmentId(match.consignmentId)
      : null;
    const byOrder =
      !byConsignment && match.merchantOrderId
        ? findByOrderId(match.merchantOrderId)
        : null;
    const matched = byConsignment ?? byOrder;
    if (!matched) return null;

    const index = orders.findIndex(
      (o) => normalizeOrderId(o.orderId) === normalizeOrderId(matched.orderId)
    );
    if (index < 0) return null;

    const nowIso = update.timestamp?.trim() || new Date().toISOString();
    const normalizedCourierStatus = normalizePathaoCourierStatus(update.courierStatus);
    const courierStatusLabel = formatPathaoStatusLabel(normalizedCourierStatus);
    const nextMainStatus = mapPathaoStatusToOrderStatus(
      normalizedCourierStatus,
      matched.status
    );

    const updatedBase = applyOrderStatusUpdate(
      matched,
      nextMainStatus,
      matched.estimatedDelivery
    );

    const nextEvent: PathaoTrackingEvent = {
      status: normalizedCourierStatus,
      event: update.event?.trim() || undefined,
      timestamp: nowIso,
      note: update.note?.trim() || courierStatusLabel,
    };

    const existingEvents = matched.pathao?.events ?? [];
    const dedupedEvents = [
      nextEvent,
      ...existingEvents.filter(
        (evt) =>
          !(
            evt.status === nextEvent.status &&
            evt.timestamp === nextEvent.timestamp
          )
      ),
    ].slice(0, 30);

    const nextPathao: PathaoTrackingInfo = {
      consignmentId:
        match.consignmentId?.trim() ||
        matched.pathao?.consignmentId ||
        normalizeOrderId(matched.orderId),
      merchantOrderId:
        matched.pathao?.merchantOrderId ||
        normalizeOrderId(match.merchantOrderId || matched.orderId),
      courierStatus: normalizedCourierStatus,
      courierStatusLabel,
      storeId: matched.pathao?.storeId,
      deliveryFee:
        typeof update.deliveryFee === 'number' && Number.isFinite(update.deliveryFee)
          ? update.deliveryFee
          : matched.pathao?.deliveryFee,
      recipientCity: matched.pathao?.recipientCity,
      recipientZone: matched.pathao?.recipientZone,
      dispatchedAt: matched.pathao?.dispatchedAt ?? nowIso,
      updatedAt: nowIso,
      events: dedupedEvents,
    };

    const nextLabelStatus: ShippingLabelStatus | undefined =
      nextMainStatus === 'Delivered'
        ? 'Delivered'
        : nextMainStatus === 'In Transit' || nextMainStatus === 'Out For Delivery'
        ? 'In transit'
        : undefined;

    const nextOrder: CustomerOrderRecord = {
      ...updatedBase,
      ...(nextMainStatus === 'Delivered'
        ? { fulfillmentStatus: 'Fulfilled' as const }
        : {}),
      ...(updatedBase.labelInfo && nextLabelStatus && updatedBase.labelInfo.status !== 'Voided'
        ? {
            labelInfo: {
              ...updatedBase.labelInfo,
              status: nextLabelStatus,
            },
          }
        : {}),
      pathao: nextPathao,
      updatedAt: nowIso,
    };

    orders = [
      ...orders.slice(0, index),
      nextOrder,
      ...orders.slice(index + 1),
    ];
    persist();
    const syncRes = await syncToGitHub(
      `Pathao webhook ${normalizedCourierStatus} for #${nextOrder.orderId}`
    );
    return {
      order: nextOrder,
      githubSynced: syncRes.synced,
      githubError: syncRes.error,
    };
  };

  const attachRedxDispatch = async (
    orderId: string,
    dispatch: {
      trackingId: string;
      merchantOrderId?: string;
      courierStatus: string;
      deliveryFee?: number;
      storeId?: number;
      deliveryArea?: string;
      deliveryAreaId?: number;
      note?: string;
    }
  ): Promise<{
    order: CustomerOrderRecord;
    githubSynced: boolean;
    githubError?: string;
  } | null> => {
    const targetId = normalizeOrderId(orderId);
    const index = orders.findIndex((o) => normalizeOrderId(o.orderId) === targetId);
    if (index < 0) return null;

    const nowIso = new Date().toISOString();
    const existing = orders[index];
    const normalizedCourierStatus = normalizeRedxCourierStatus(dispatch.courierStatus);
    const courierStatusLabel = formatRedxStatusLabel(normalizedCourierStatus);

    const updatedBase = applyOrderStatusUpdate(
      existing,
      'In Transit',
      existing.estimatedDelivery
    );

    const nextEvent: PathaoTrackingEvent = {
      status: normalizedCourierStatus,
      timestamp: nowIso,
      note:
        dispatch.note?.trim() ||
        `Dispatched to RedX Courier (${dispatch.trackingId})`,
    };

    const existingEvents = existing.redx?.events ?? [];
    const redxInfo: RedXTrackingInfo = {
      trackingId: dispatch.trackingId.trim(),
      merchantOrderId: normalizeOrderId(dispatch.merchantOrderId || existing.orderId),
      courierStatus: normalizedCourierStatus,
      courierStatusLabel,
      storeId: dispatch.storeId,
      deliveryFee:
        typeof dispatch.deliveryFee === 'number' && Number.isFinite(dispatch.deliveryFee)
          ? dispatch.deliveryFee
          : existing.redx?.deliveryFee,
      deliveryArea: dispatch.deliveryArea || existing.redx?.deliveryArea,
      deliveryAreaId: dispatch.deliveryAreaId || existing.redx?.deliveryAreaId,
      dispatchedAt: existing.redx?.dispatchedAt ?? nowIso,
      updatedAt: nowIso,
      events: [nextEvent, ...existingEvents].slice(0, 30),
    };

    const digits = existing.orderId.replace(/[^0-9]/g, '') || '4090';
    const nextLabelInfo: OrderLabelInfo = existing.labelInfo ?? {
      labelId: `#LBL-${digits.slice(-4)}`,
      carrier: 'RedX Standard',
      trackingNumber: dispatch.trackingId.trim(),
      status: 'In transit',
      cost:
        typeof dispatch.deliveryFee === 'number' && Number.isFinite(dispatch.deliveryFee)
          ? dispatch.deliveryFee
          : resolveDefaultDeliveryFee(existing.city),
      createdAt: nowIso,
    };

    const nextOrder: CustomerOrderRecord = {
      ...updatedBase,
      courierProvider: 'redx',
      fulfillmentStatus: 'Fulfilled',
      deliveryMethod: 'RedX Express',
      redx: redxInfo,
      labelInfo: {
        ...nextLabelInfo,
        carrier: 'RedX Standard',
        trackingNumber: dispatch.trackingId.trim(),
        status: 'In transit',
      },
      updatedAt: nowIso,
    };

    orders = [
      ...orders.slice(0, index),
      nextOrder,
      ...orders.slice(index + 1),
    ];
    persist();
    const syncRes = await syncToGitHub(
      `Dispatch #${nextOrder.orderId} via RedX (${redxInfo.trackingId})`
    );
    return {
      order: nextOrder,
      githubSynced: syncRes.synced,
      githubError: syncRes.error,
    };
  };

  const applyRedxWebhookUpdate = async (
    match: { trackingId?: string; merchantOrderId?: string },
    update: {
      courierStatus: string;
      event?: string;
      timestamp?: string;
      note?: string;
      deliveryFee?: number;
    }
  ): Promise<{
    order: CustomerOrderRecord;
    githubSynced: boolean;
    githubError?: string;
  } | null> => {
    const byTracking = match.trackingId
      ? findByRedxTrackingId(match.trackingId)
      : null;
    const byOrder =
      !byTracking && match.merchantOrderId
        ? findByOrderId(match.merchantOrderId)
        : null;
    const matched = byTracking ?? byOrder;
    if (!matched) return null;

    const index = orders.findIndex(
      (o) => normalizeOrderId(o.orderId) === normalizeOrderId(matched.orderId)
    );
    if (index < 0) return null;

    const nowIso = update.timestamp?.trim() || new Date().toISOString();
    const normalizedCourierStatus = normalizeRedxCourierStatus(update.courierStatus);
    const courierStatusLabel = formatRedxStatusLabel(normalizedCourierStatus);
    const nextMainStatus = mapRedxStatusToOrderStatus(
      normalizedCourierStatus,
      matched.status
    );

    const updatedBase = applyOrderStatusUpdate(
      matched,
      nextMainStatus,
      matched.estimatedDelivery
    );

    const nextEvent: PathaoTrackingEvent = {
      status: normalizedCourierStatus,
      event: update.event?.trim() || undefined,
      timestamp: nowIso,
      note: update.note?.trim() || courierStatusLabel,
    };

    const existingEvents = matched.redx?.events ?? [];
    const dedupedEvents = [
      nextEvent,
      ...existingEvents.filter(
        (evt) =>
          !(
            evt.status === nextEvent.status &&
            evt.timestamp === nextEvent.timestamp
          )
      ),
    ].slice(0, 30);

    const nextRedx: RedXTrackingInfo = {
      trackingId:
        match.trackingId?.trim() ||
        matched.redx?.trackingId ||
        normalizeOrderId(matched.orderId),
      merchantOrderId:
        matched.redx?.merchantOrderId ||
        normalizeOrderId(match.merchantOrderId || matched.orderId),
      courierStatus: normalizedCourierStatus,
      courierStatusLabel,
      storeId: matched.redx?.storeId,
      deliveryFee:
        typeof update.deliveryFee === 'number' && Number.isFinite(update.deliveryFee)
          ? update.deliveryFee
          : matched.redx?.deliveryFee,
      deliveryArea: matched.redx?.deliveryArea,
      deliveryAreaId: matched.redx?.deliveryAreaId,
      dispatchedAt: matched.redx?.dispatchedAt ?? nowIso,
      updatedAt: nowIso,
      events: dedupedEvents,
    };

    const nextLabelStatus: ShippingLabelStatus | undefined =
      nextMainStatus === 'Delivered'
        ? 'Delivered'
        : nextMainStatus === 'In Transit' || nextMainStatus === 'Out For Delivery'
        ? 'In transit'
        : undefined;

    const nextOrder: CustomerOrderRecord = {
      ...updatedBase,
      courierProvider: matched.courierProvider || 'redx',
      ...(nextMainStatus === 'Delivered'
        ? { fulfillmentStatus: 'Fulfilled' as const }
        : {}),
      ...(updatedBase.labelInfo && nextLabelStatus && updatedBase.labelInfo.status !== 'Voided'
        ? {
            labelInfo: {
              ...updatedBase.labelInfo,
              status: nextLabelStatus,
            },
          }
        : {}),
      redx: nextRedx,
      updatedAt: nowIso,
    };

    orders = [
      ...orders.slice(0, index),
      nextOrder,
      ...orders.slice(index + 1),
    ];
    persist();
    const syncRes = await syncToGitHub(
      `RedX webhook ${normalizedCourierStatus} for #${nextOrder.orderId}`
    );
    return {
      order: nextOrder,
      githubSynced: syncRes.synced,
      githubError: syncRes.error,
    };
  };

  const applyLoyaltySnapshot = (
    orderId: string,
    snapshot: Partial<
      Pick<
        CustomerOrderRecord,
        | 'subtotal'
        | 'total'
        | 'loyaltyCustomerKey'
        | 'loyaltyPointsEarned'
        | 'loyaltyPointsRedeemed'
        | 'loyaltyDiscount'
        | 'loyaltyEarnStatus'
        | 'loyaltyRedeemStatus'
        | 'loyaltyBalanceAfterOrder'
      >
    >
  ): CustomerOrderRecord | null => {
    const targetId = normalizeOrderId(orderId);
    const index = orders.findIndex((o) => normalizeOrderId(o.orderId) === targetId);
    if (index < 0) return null;

    const existing = orders[index];
    const nextOrder: CustomerOrderRecord = {
      ...existing,
      ...(snapshot.subtotal !== undefined ? { subtotal: Math.max(0, Number(snapshot.subtotal) || 0) } : {}),
      ...(snapshot.total !== undefined ? { total: Math.max(0, Number(snapshot.total) || 0) } : {}),
      ...(snapshot.loyaltyCustomerKey ? { loyaltyCustomerKey: snapshot.loyaltyCustomerKey } : {}),
      ...(snapshot.loyaltyPointsEarned !== undefined
        ? { loyaltyPointsEarned: Math.max(0, Math.floor(Number(snapshot.loyaltyPointsEarned) || 0)) }
        : {}),
      ...(snapshot.loyaltyPointsRedeemed !== undefined
        ? { loyaltyPointsRedeemed: Math.max(0, Math.floor(Number(snapshot.loyaltyPointsRedeemed) || 0)) }
        : {}),
      ...(snapshot.loyaltyDiscount !== undefined
        ? { loyaltyDiscount: Math.max(0, Number(snapshot.loyaltyDiscount) || 0) }
        : {}),
      ...(snapshot.loyaltyEarnStatus ? { loyaltyEarnStatus: snapshot.loyaltyEarnStatus } : {}),
      ...(snapshot.loyaltyRedeemStatus ? { loyaltyRedeemStatus: snapshot.loyaltyRedeemStatus } : {}),
      ...(snapshot.loyaltyBalanceAfterOrder !== undefined
        ? { loyaltyBalanceAfterOrder: Math.max(0, Math.floor(Number(snapshot.loyaltyBalanceAfterOrder) || 0)) }
        : {}),
      updatedAt: new Date().toISOString(),
    };

    orders = [
      ...orders.slice(0, index),
      nextOrder,
      ...orders.slice(index + 1),
    ];
    persist();
    return nextOrder;
  };

  return {
    createOrder,
    createOrderWithError,
    listAllOrders,
    findByOrderId,
    findByConsignmentId,
    findByRedxTrackingId,
    findByCustomerIdentity,
    findByExactPhone,
    updateOrderStatus,
    updateOrderDetails,
    deleteOrder,
    deleteOrders,
    attachPathaoDispatch,
    applyPathaoWebhookUpdate,
    attachRedxDispatch,
    applyRedxWebhookUpdate,
    applyLoyaltySnapshot,
    syncToGitHub,
  };
}

