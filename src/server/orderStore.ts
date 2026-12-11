import fs from 'node:fs';
import path from 'node:path';
import { ORDERS_DB } from '../data/ordersDb.ts';
import {
  ORDER_STATUS_STEPS,
  applyOrderStatusUpdate,
  buildInitialStageDates,
  formatPathaoStatusLabel,
  mapPathaoStatusToOrderStatus,
  normalizeOrderId,
  normalizeOrderStatus,
  normalizePathaoCourierStatus,
  type CoreShopCategoryId as ShopCategoryId,
  type CustomerOrderRecord,
  type OrderStatus,
  type PathaoTrackingEvent,
  type PathaoTrackingInfo,
  type WhatsAppNotificationRecord,
} from '../data/orderStatusCore.ts';

const VALID_SHOP_CATEGORIES: readonly ShopCategoryId[] = [
  'jersey',
  'accessories',
  'indoor',
  'outdoor',
];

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

export function sanitizeNewOrderPayload(raw: unknown): CustomerOrderRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const payload = raw as Record<string, unknown>;

  const rawOrderId = typeof payload.orderId === 'string' ? normalizeOrderId(payload.orderId) : '';
  const customerName = typeof payload.customerName === 'string' ? payload.customerName.trim().slice(0, 120) : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().slice(0, 160) : '';
  const phone = typeof payload.phone === 'string' ? payload.phone.trim().slice(0, 40) : '';
  const address = typeof payload.address === 'string' ? payload.address.trim().slice(0, 240) : '';
  const city = typeof payload.city === 'string' ? payload.city.trim().slice(0, 80) : '';
  const paymentMethod = payload.paymentMethod === 'cod' ? 'cod' : 'card';
  const placedAt =
    typeof payload.placedAt === 'string' && payload.placedAt.trim()
      ? payload.placedAt.trim().slice(0, 40)
      : new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });

  if (!rawOrderId || !customerName || !address || !city || (!email && !phone)) {
    return null;
  }

  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  if (rawItems.length === 0) return null;

  const items = rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 50)
    .map((item) => ({
      key: String(item.key ?? `${item.productId ?? 'item'}__${item.variant ?? 'default'}`).slice(0, 120),
      productId: String(item.productId ?? 'item').slice(0, 80),
      name: String(item.name ?? 'Sports Product').slice(0, 160),
      category: sanitizeShopCategory(item.category),
      variant: String(item.variant ?? 'Standard').slice(0, 60),
      price: Math.max(0, Number(item.price) || 0),
      image: String(item.image ?? '').slice(0, 300),
      quantity: Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1))),
    }));

  if (items.length === 0) return null;

  const subtotal = Math.max(0, Number(payload.subtotal) || 0);
  const shipping = Math.max(0, Number(payload.shipping) || 0);
  const total = Math.max(0, Number(payload.total) || subtotal + shipping);
  const { stageDates, estimatedDelivery } = buildInitialStageDates();

  return {
    orderId: rawOrderId,
    customerName,
    email,
    phone,
    address,
    city,
    paymentMethod,
    items,
    subtotal,
    shipping,
    total,
    placedAt,
    status: 'Order Placed',
    stageDates,
    estimatedDelivery,
    updatedAt: new Date().toISOString(),
  };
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

  const createOrder = (rawPayload: unknown): CustomerOrderRecord | null => {
    const sanitized = sanitizeNewOrderPayload(rawPayload);
    if (!sanitized) return null;
    orders = [
      sanitized,
      ...orders.filter((o) => normalizeOrderId(o.orderId) !== sanitized.orderId),
    ];
    persist();
    return sanitized;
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

  const findByCustomerIdentity = (
    email?: string,
    phone?: string
  ): CustomerOrderRecord[] => {
    const cleanEmail = (email ?? '').trim().toLowerCase();
    const cleanDigits = normalizePhoneDigits(phone);
    if (!cleanEmail && !cleanDigits) return [];

    return orders.filter((order) => {
      const emailMatch =
        cleanEmail.length > 0 && order.email.trim().toLowerCase() === cleanEmail;
      const phoneMatch =
        cleanDigits.length >= 7 &&
        normalizePhoneDigits(order.phone) === cleanDigits;
      return emailMatch || phoneMatch;
    });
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
      dispatchedAt: existing.pathao?.dispatchedAt ?? nowIso,
      updatedAt: nowIso,
      events: [nextEvent, ...existingEvents].slice(0, 30),
    };

    const nextOrder: CustomerOrderRecord = {
      ...updatedBase,
      pathao: pathaoInfo,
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

    const nextOrder: CustomerOrderRecord = {
      ...updatedBase,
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

  return {
    createOrder,
    listAllOrders,
    findByOrderId,
    findByConsignmentId,
    findByCustomerIdentity,
    updateOrderStatus,
    attachPathaoDispatch,
    applyPathaoWebhookUpdate,
    syncToGitHub,
  };
}

