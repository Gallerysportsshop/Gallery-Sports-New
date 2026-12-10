import fs from 'node:fs';
import path from 'node:path';
import {
  DEMO_SEED_ORDERS,
  ORDER_STATUS_STEPS,
  applyOrderStatusUpdate,
  buildInitialStageDates,
  normalizeOrderId,
  normalizeOrderStatus,
  type CoreShopCategoryId as ShopCategoryId,
  type CustomerOrderRecord,
  type OrderStatus,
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

export interface OrderStoreOptions {
  storageFilePath?: string;
  initialOrders?: CustomerOrderRecord[];
}

export function normalizePhoneDigits(phone: string | undefined): string {
  if (!phone) return '';
  return phone.replace(/[^0-9]/g, '');
}

export function isValidOrderStatusInput(status: unknown): status is OrderStatus {
  return typeof status === 'string' && (ORDER_STATUS_STEPS as readonly string[]).includes(status);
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

  let orders: CustomerOrderRecord[] = (
    options.initialOrders ?? DEMO_SEED_ORDERS
  ).map((order) => ({
    ...order,
    orderId: normalizeOrderId(order.orderId),
    status: normalizeOrderStatus(order.status),
  }));

  if (storagePath && fs.existsSync(storagePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(storagePath, 'utf8')) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        orders = parsed.map((order: CustomerOrderRecord) => ({
          ...order,
          orderId: normalizeOrderId(order.orderId),
          status: normalizeOrderStatus(order.status),
        }));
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
        order.items.some((i) => i.name.toLowerCase().includes(q))
    );
  };

  const findByOrderId = (orderId: string): CustomerOrderRecord | null => {
    const targetId = normalizeOrderId(orderId);
    if (!targetId) return null;
    return orders.find((o) => normalizeOrderId(o.orderId) === targetId) ?? null;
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

  return {
    createOrder,
    listAllOrders,
    findByOrderId,
    findByCustomerIdentity,
    updateOrderStatus,
  };
}
