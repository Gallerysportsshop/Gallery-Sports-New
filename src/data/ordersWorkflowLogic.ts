import type {
  CustomerOrderRecord,
  OrderActivityEntry,
  OrderChannel,
  OrderDeliveryMethod,
  OrderFulfillmentStatus,
  OrderLabelInfo,
  OrderPaymentStatus,
  ShippingCarrierName,
  ShippingLabelStatus,
} from './orderStatusCore';
import { generateRandomOrderId, normalizeOrderId } from './orderStatusCore';
import type { HubLocation, ShopProduct } from './shopData';
import { DEFAULT_HUBS, SHOP_ASSETS } from './shopData';
import {
  getHubUnitsForProduct,
  resolveDefaultPrimaryHubId,
  resolveProductSku,
  updateSingleHubStockForProduct,
} from './inventoryWorkflowLogic';

export type { OrderChannel, ShippingCarrierName } from './orderStatusCore';

export type OrderListTab = 'all' | 'unfulfilled' | 'unpaid' | 'open' | 'archived';
export type OrderSortOption = 'date-desc' | 'date-asc' | 'total-desc' | 'total-asc';

export interface OrdersKpiSummary {
  ordersTodayCount: number;
  vsYesterdayLabel: string;
  orderedItemsCount: number;
  avgItemsPerOrder: string;
  unfulfilledCount: number;
  delivered7dCount: number;
  deliveredSlaPercent: number | null;
}

export type DraftOrderStatus = 'Open' | 'Invoice sent' | 'Completed';
export type DraftListTab =
  | 'all'
  | 'open-and-invoice-sent'
  | 'open'
  | 'invoice-sent'
  | 'completed';

export interface DraftOrderLineItem {
  id: string;
  productId?: string;
  name: string;
  variant: string;
  sku: string;
  image?: string;
  price: number;
  quantity: number;
  isCustom?: boolean;
}

export interface DraftOrderRecord {
  id: string;
  draftNumber: string;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  channel: OrderChannel;
  items: DraftOrderLineItem[];
  discountLabel?: string;
  discountAmount: number;
  shippingLabel: string;
  shippingCost: number;
  subtotal: number;
  total: number;
  paymentDueLater: boolean;
  status: DraftOrderStatus;
  notes?: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  convertedOrderId?: string;
}

export interface DraftKpiSummary {
  openDraftsCount: number;
  invoicesSentInOpen: number;
  awaitingReviewCount: number;
  totalDraftValue: number;
  invoicesSentCount: number;
  completedCount: number;
  completedValue: number;
}

export interface ShippingLabelSettings {
  senderName: string;
  senderPhone: string;
  senderAddress: string;
  defaultCarrier: ShippingCarrierName;
  insideDhakaRate: number;
  outsideDhakaRate: number;
  labelFormat: '4x6' | 'A4';
}

export type ShippingLabelTab = 'all' | 'ready-to-print' | 'booked' | 'voided';

export interface ShippingLabelRow {
  labelId: string;
  orderId: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  createdAt: string;
  service: ShippingCarrierName;
  trackingNumber: string;
  status: ShippingLabelStatus;
  cost: number;
  codAmount: number;
  isPaid: boolean;
  itemsSummary: string;
  order: CustomerOrderRecord;
}

export interface ShippingLabelKpiSummary {
  created30dCount: number;
  deliverySpend30d: number;
  avgCost: number;
  readyToPrintCount: number;
  inTransitCount: number;
}

export const ORDER_CHANNELS: readonly OrderChannel[] = [
  'Online Store',
  'WhatsApp',
  'Facebook',
  'Phone Call',
] as const;

export const SHIPPING_CARRIERS: readonly ShippingCarrierName[] = [
  'Pathao Parcel',
  'RedX Standard',
] as const;

export const ORDER_DELIVERY_METHODS: readonly OrderDeliveryMethod[] = [
  'Pathao Express',
  'RedX Express',
  'Inside Dhaka',
  'Outside Dhaka',
  'Hub Pickup',
] as const;

export const DEFAULT_SHIPPING_SETTINGS: ShippingLabelSettings = {
  senderName: 'Gallery Sports® Bangladesh',
  senderPhone: '+880 1753-557125',
  senderAddress: 'Merul Badda & Banani Fulfillment Hub, Dhaka 1212',
  defaultCarrier: 'Pathao Parcel',
  insideDhakaRate: 80,
  outsideDhakaRate: 150,
  labelFormat: '4x6',
};

export const BANGLADESH_DISTRICTS: readonly string[] = [
  'Dhaka',
  'Bagerhat',
  'Bandarban',
  'Barguna',
  'Barishal',
  'Bhola',
  'Bogura',
  'Brahmanbaria',
  'Chandpur',
  'Chapai Nawabganj',
  'Chattogram',
  'Chuadanga',
  'Cox\'s Bazar',
  'Cumilla',
  'Dinajpur',
  'Faridpur',
  'Feni',
  'Gaibandha',
  'Gazipur',
  'Gopalganj',
  'Habiganj',
  'Jamalpur',
  'Jashore',
  'Jhalokathi',
  'Jhenaidah',
  'Joypurhat',
  'Khagrachhari',
  'Khulna',
  'Kishoreganj',
  'Kurigram',
  'Kushtia',
  'Lakshmipur',
  'Lalmonirhat',
  'Madaripur',
  'Magura',
  'Manikganj',
  'Meherpur',
  'Moulvibazar',
  'Munshiganj',
  'Mymensingh',
  'Naogaon',
  'Narail',
  'Narayanganj',
  'Narsingdi',
  'Natore',
  'Netrokona',
  'Nilphamari',
  'Noakhali',
  'Pabna',
  'Panchagarh',
  'Patuakhali',
  'Pirojpur',
  'Rajbari',
  'Rajshahi',
  'Rangamati',
  'Rangpur',
  'Satkhira',
  'Shariatpur',
  'Sherpur',
  'Sirajganj',
  'Sunamganj',
  'Sylhet',
  'Tangail',
  'Thakurgaon',
] as const;

const DISTRICT_ALIASES: Record<string, string> = {
  dhaka: 'Dhaka',
  'dhaka city': 'Dhaka',
  'dhaka metro': 'Dhaka',
  'inside dhaka': 'Dhaka',
  chittagong: 'Chattogram',
  comilla: 'Cumilla',
  jessore: 'Jashore',
  barisal: 'Barishal',
  bogra: 'Bogura',
  coxsbazar: 'Cox\'s Bazar',
  'cox bazar': 'Cox\'s Bazar',
};

export function normalizeDistrictName(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (DISTRICT_ALIASES[lower]) return DISTRICT_ALIASES[lower];
  const exact = BANGLADESH_DISTRICTS.find((d) => d.toLowerCase() === lower);
  return exact ?? trimmed;
}

export function isInsideDhakaDistrict(city?: string): boolean {
  const lower = (city ?? '').trim().toLowerCase();
  if (!lower) return true;
  if (lower.includes('outside dhaka')) return false;
  return (
    lower.includes('dhaka') ||
    lower.includes('gazipur') ||
    lower.includes('narayanganj')
  );
}

export function resolveZoneShippingFee(
  city?: string,
  settings?: Pick<ShippingLabelSettings, 'insideDhakaRate' | 'outsideDhakaRate'>
): {
  isInsideDhaka: boolean;
  hasSelectedDistrict: boolean;
  zoneLabel: 'Inside Dhaka' | 'Outside Dhaka';
  fee: number;
} {
  const insideRate = Math.max(
    0,
    Math.round(
      typeof settings?.insideDhakaRate === 'number' && Number.isFinite(settings.insideDhakaRate)
        ? settings.insideDhakaRate
        : DEFAULT_SHIPPING_SETTINGS.insideDhakaRate
    )
  );
  const outsideRate = Math.max(
    0,
    Math.round(
      typeof settings?.outsideDhakaRate === 'number' && Number.isFinite(settings.outsideDhakaRate)
        ? settings.outsideDhakaRate
        : DEFAULT_SHIPPING_SETTINGS.outsideDhakaRate
    )
  );
  const hasSelectedDistrict = Boolean((city ?? '').trim());
  const isInsideDhaka = isInsideDhakaDistrict(city);
  return {
    isInsideDhaka,
    hasSelectedDistrict,
    zoneLabel: isInsideDhaka ? 'Inside Dhaka' : 'Outside Dhaka',
    fee: isInsideDhaka ? insideRate : outsideRate,
  };
}

export const DEFAULT_DRAFT_ORDERS: DraftOrderRecord[] = [];

export function resolveOrderChannel(order: CustomerOrderRecord): OrderChannel {
  if (
    order.channel === 'Online Store' ||
    order.channel === 'WhatsApp' ||
    order.channel === 'Facebook' ||
    order.channel === 'Phone Call'
  ) {
    return order.channel;
  }
  return 'Online Store';
}

export function resolveOrderPaymentStatus(
  order: CustomerOrderRecord
): OrderPaymentStatus {
  if (
    order.paymentStatus === 'Paid' ||
    order.paymentStatus === 'Pending' ||
    order.paymentStatus === 'Refunded'
  ) {
    return order.paymentStatus;
  }
  if (order.paymentMethod === 'card' || order.status === 'Delivered') {
    return 'Paid';
  }
  return 'Pending';
}

export function resolveOrderFulfillmentStatus(
  order: CustomerOrderRecord
): OrderFulfillmentStatus {
  if (
    order.fulfillmentStatus === 'Unfulfilled' ||
    order.fulfillmentStatus === 'Fulfilled' ||
    order.fulfillmentStatus === 'Partial' ||
    order.fulfillmentStatus === 'Restocked'
  ) {
    return order.fulfillmentStatus;
  }
  const courier = order.pathao?.courierStatus || order.redx?.courierStatus;
  if (courier === 'Partial_Delivery') return 'Partial';
  if (courier === 'Return' || courier === 'Returned' || courier === 'Returning') {
    return 'Restocked';
  }
  if (
    order.status === 'Delivered' ||
    order.status === 'In Transit' ||
    order.status === 'Out For Delivery'
  ) {
    return 'Fulfilled';
  }
  return 'Unfulfilled';
}

export function resolveOrderDeliveryMethod(
  order: CustomerOrderRecord
): OrderDeliveryMethod {
  if (
    order.deliveryMethod === 'Pathao Express' ||
    order.deliveryMethod === 'RedX Express' ||
    order.deliveryMethod === 'Inside Dhaka' ||
    order.deliveryMethod === 'Outside Dhaka' ||
    order.deliveryMethod === 'Hub Pickup'
  ) {
    return order.deliveryMethod;
  }
  if (order.redx?.trackingId && !order.pathao?.consignmentId) return 'RedX Express';
  if (order.pathao?.consignmentId) return 'Pathao Express';
  if (isInsideDhakaDistrict(order.city)) return 'Inside Dhaka';
  return 'Outside Dhaka';
}

export function parseAnyOrderTimestampMs(raw: string | undefined): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function computeOrdersKpiSummary(
  orders: readonly CustomerOrderRecord[],
  now = new Date()
): OrdersKpiSummary {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);
  const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  let ordersTodayCount = 0;
  let ordersYesterdayCount = 0;
  let orderedItemsCount = 0;
  let unfulfilledCount = 0;
  let delivered7dCount = 0;
  let activeRecentCount = 0;

  for (const order of orders) {
    const ts = parseAnyOrderTimestampMs(order.placedAt) ?? parseAnyOrderTimestampMs(order.updatedAt);
    if (ts !== null) {
      if (ts >= startOfToday.getTime()) {
        ordersTodayCount += 1;
      } else if (ts >= startOfYesterday.getTime()) {
        ordersYesterdayCount += 1;
      }
      if (ts >= sevenDaysAgo) {
        activeRecentCount += 1;
      }
    }

    const itemsTotal = (order.items ?? []).reduce(
      (sum, item) => sum + Math.max(1, Number(item.quantity) || 1),
      0
    );
    orderedItemsCount += itemsTotal;

    const ful = resolveOrderFulfillmentStatus(order);
    if (!order.archived && (ful === 'Unfulfilled' || ful === 'Partial')) {
      unfulfilledCount += 1;
    }

    if (!order.archived && order.status === 'Delivered') {
      if (ts === null || ts >= sevenDaysAgo) {
        delivered7dCount += 1;
      }
    }
  }

  const avgItems =
    orders.length > 0 ? (orderedItemsCount / orders.length).toFixed(2) : '0.00';

  const vsYesterdayLabel =
    ordersYesterdayCount > 0
      ? `${ordersTodayCount >= ordersYesterdayCount ? '+' : ''}${Math.round(
          ((ordersTodayCount - ordersYesterdayCount) / ordersYesterdayCount) * 100
        )}%`
      : ordersTodayCount > 0
      ? '+100%'
      : 'Live';

  const denominator = activeRecentCount > 0 ? activeRecentCount : orders.length;
  const deliveredSlaPercent =
    denominator > 0 ? Math.min(100, Math.round((delivered7dCount / denominator) * 1000) / 10) : null;

  return {
    ordersTodayCount,
    vsYesterdayLabel,
    orderedItemsCount,
    avgItemsPerOrder: `${avgItems} avg`,
    unfulfilledCount,
    delivered7dCount,
    deliveredSlaPercent,
  };
}

export function filterAndSortOrders(
  orders: readonly CustomerOrderRecord[],
  options: {
    tab?: OrderListTab;
    channel?: OrderChannel | 'all';
    query?: string;
    sortBy?: OrderSortOption;
  }
): CustomerOrderRecord[] {
  const tab = options.tab ?? 'all';
  const channel = options.channel ?? 'all';
  const q = (options.query ?? '').trim().toLowerCase();
  const qId = normalizeOrderId(options.query ?? '');
  const sortBy = options.sortBy ?? 'date-desc';

  const filtered = orders.filter((order) => {
    const isArchived = Boolean(order.archived);
    const fulfillment = resolveOrderFulfillmentStatus(order);
    const payment = resolveOrderPaymentStatus(order);
    const ordChannel = resolveOrderChannel(order);

    if (tab === 'archived') {
      if (!isArchived) return false;
    } else if (tab === 'unfulfilled') {
      if (isArchived || (fulfillment !== 'Unfulfilled' && fulfillment !== 'Partial')) {
        return false;
      }
    } else if (tab === 'unpaid') {
      if (isArchived || payment !== 'Pending') {
        return false;
      }
    } else if (tab === 'open') {
      if (isArchived || order.status === 'Delivered') {
        return false;
      }
    }

    if (channel !== 'all' && ordChannel !== channel) {
      return false;
    }

    if (q) {
      const hay = `${normalizeOrderId(order.orderId)} ${order.customerName} ${order.email} ${order.phone ?? ''} ${order.city} ${order.pathao?.consignmentId ?? ''} ${order.redx?.trackingId ?? ''} ${ordChannel}`.toLowerCase();
      if (!hay.includes(q) && !normalizeOrderId(order.orderId).includes(qId)) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === 'total-desc') return (Number(b.total) || 0) - (Number(a.total) || 0);
    if (sortBy === 'total-asc') return (Number(a.total) || 0) - (Number(b.total) || 0);
    const tsA =
      parseAnyOrderTimestampMs(a.updatedAt) ?? parseAnyOrderTimestampMs(a.placedAt) ?? 0;
    const tsB =
      parseAnyOrderTimestampMs(b.updatedAt) ?? parseAnyOrderTimestampMs(b.placedAt) ?? 0;
    return sortBy === 'date-asc' ? tsA - tsB : tsB - tsA;
  });

  return sorted;
}

export function buildOrderTabCounts(orders: readonly CustomerOrderRecord[]): Record<OrderListTab, number> {
  return {
    all: orders.length,
    unfulfilled: orders.filter((o) => {
      if (o.archived) return false;
      const ful = resolveOrderFulfillmentStatus(o);
      return ful === 'Unfulfilled' || ful === 'Partial';
    }).length,
    unpaid: orders.filter((o) => !o.archived && resolveOrderPaymentStatus(o) === 'Pending').length,
    open: orders.filter((o) => !o.archived && o.status !== 'Delivered').length,
    archived: orders.filter((o) => Boolean(o.archived)).length,
  };
}

export function buildOrderActivityTimeline(order: CustomerOrderRecord): OrderActivityEntry[] {
  const entries: OrderActivityEntry[] = [...(order.activityLog ?? [])];
  if (entries.length === 0) {
    entries.push({
      id: `placed-${order.orderId}`,
      timestamp: order.placedAt || new Date().toISOString(),
      actor: resolveOrderChannel(order),
      message: `Order #${normalizeOrderId(order.orderId)} placed by ${order.customerName} (${formatBdt(
        order.total
      )}).`,
      tone: 'neutral',
    });
  }

  if (order.whatsappNotification?.sentAt) {
    const exists = entries.some((e) => e.id.startsWith('wa-'));
    if (!exists) {
      entries.push({
        id: `wa-${order.orderId}`,
        timestamp: order.whatsappNotification.sentAt,
        actor: 'WhatsApp',
        message:
          order.whatsappNotification.status === 'sent'
            ? `WhatsApp confirmation sent to +${order.whatsappNotification.recipientDigits}`
            : `WhatsApp confirmation prepared for +${order.whatsappNotification.recipientDigits}`,
        tone: 'success',
      });
    }
  }

  if (order.pathao?.events?.length) {
    order.pathao.events.forEach((evt, idx) => {
      entries.push({
        id: `pathao-${evt.status}-${idx}`,
        timestamp: evt.timestamp,
        actor: 'Pathao Courier',
        message: `${evt.status}${evt.note ? ` — ${evt.note}` : ''}`,
        tone: evt.status.includes('Failed') || evt.status.includes('Cancelled') ? 'danger' : 'success',
      });
    });
  }

  if (order.redx?.events?.length) {
    order.redx.events.forEach((evt, idx) => {
      entries.push({
        id: `redx-${evt.status}-${idx}`,
        timestamp: evt.timestamp,
        actor: 'RedX Courier',
        message: `${evt.status}${evt.note ? ` — ${evt.note}` : ''}`,
        tone:
          evt.status.includes('Failed') ||
          evt.status.includes('Cancelled') ||
          evt.status.includes('Returned')
            ? 'danger'
            : 'success',
      });
    });
  }

  return entries.sort((a, b) => {
    const tA = parseAnyOrderTimestampMs(a.timestamp) ?? 0;
    const tB = parseAnyOrderTimestampMs(b.timestamp) ?? 0;
    return tB - tA;
  });
}

export function formatBdt(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `৳${safe.toLocaleString('en-US')}`;
}

export function isValidAdminBdPhone(raw?: string): boolean {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return false;
  const compact = trimmed.replace(/[\s()-]+/g, '');
  return /^(?:\+?880|0)1[3-9]\d{8}$/.test(compact);
}

export function isNoEmailPlaceholder(raw?: string): boolean {
  return (raw ?? '').trim().toLowerCase() === 'null';
}

export function isValidAdminOptionalEmail(raw?: string): boolean {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || isNoEmailPlaceholder(trimmed)) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function areAllCustomerFieldsFilled(fields: {
  customerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
}): boolean {
  return (
    fields.customerName.trim().length > 0 &&
    isValidAdminBdPhone(fields.phone) &&
    fields.email.trim().length > 0 &&
    isValidAdminOptionalEmail(fields.email) &&
    fields.address.trim().length > 0 &&
    fields.city.trim().length > 0
  );
}

export function resolveOrderItemImage(
  item: { productId?: string; name?: string; image?: string },
  products?: readonly ShopProduct[]
): string {
  const catalog = products ?? [];
  if (item.productId) {
    const byId = catalog.find((p) => p.id === item.productId);
    if (byId?.image?.trim()) return byId.image.trim();
  }
  const cleanName = (item.name ?? '').trim().toLowerCase();
  if (cleanName) {
    const byName = catalog.find((p) => p.name.trim().toLowerCase() === cleanName);
    if (byName?.image?.trim()) return byName.image.trim();
  }
  const raw = (item.image ?? '').trim();
  if (!raw) return '';
  if (/^data:/i.test(raw)) {
    return raw.length > 500 ? raw : '';
  }
  return raw;
}

export function resolveEffectiveDraftOrders(
  draftOrders: readonly DraftOrderRecord[] | undefined
): DraftOrderRecord[] {
  if (Array.isArray(draftOrders)) {
    return [...draftOrders];
  }
  return [...DEFAULT_DRAFT_ORDERS];
}

export function nextDraftNumber(
  drafts: readonly Pick<DraftOrderRecord, 'draftNumber'>[] = []
): string {
  let maxNum = 108;
  for (const draft of drafts) {
    const match = draft.draftNumber.match(/(\d+)/);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `#D${maxNum + 1}`;
}

export function nextLiveOrderId(
  existingOrders: readonly Pick<CustomerOrderRecord, 'orderId'>[] = []
): string {
  return generateRandomOrderId(existingOrders.map((ord) => ord.orderId));
}

export function calculateDraftTotals(params: {
  items: readonly Pick<DraftOrderLineItem, 'price' | 'quantity'>[];
  discountAmount: number;
  shippingCost: number;
}): { subtotal: number; total: number } {
  const subtotal = Math.round(
    params.items.reduce(
      (sum, item) =>
        sum +
        Math.max(0, Number(item.price) || 0) * Math.max(1, Math.floor(Number(item.quantity) || 1)),
      0
    )
  );
  const discount = Math.max(0, Math.min(subtotal, Math.round(Number(params.discountAmount) || 0)));
  const shipping = Math.max(0, Math.round(Number(params.shippingCost) || 0));
  return {
    subtotal,
    total: Math.max(0, subtotal - discount + shipping),
  };
}

export function computeDraftKpis(drafts: readonly DraftOrderRecord[]): DraftKpiSummary {
  let openDraftsCount = 0;
  let invoicesSentInOpen = 0;
  let awaitingReviewCount = 0;
  let totalDraftValue = 0;
  let invoicesSentCount = 0;
  let completedCount = 0;
  let completedValue = 0;

  for (const draft of drafts) {
    const amount = Math.max(0, Number(draft.total) || 0);
    if (draft.status === 'Completed') {
      completedCount += 1;
      completedValue += amount;
    } else {
      openDraftsCount += 1;
      totalDraftValue += amount;
      if (draft.status === 'Invoice sent') {
        invoicesSentInOpen += 1;
        invoicesSentCount += 1;
      } else {
        awaitingReviewCount += 1;
      }
    }
  }

  return {
    openDraftsCount,
    invoicesSentInOpen,
    awaitingReviewCount,
    totalDraftValue,
    invoicesSentCount,
    completedCount,
    completedValue,
  };
}

export function filterDraftOrders(
  drafts: readonly DraftOrderRecord[],
  options: {
    tab?: DraftListTab;
    query?: string;
    sortBy?: 'date-desc' | 'date-asc' | 'total-desc';
  }
): DraftOrderRecord[] {
  const tab = options.tab ?? 'all';
  const q = (options.query ?? '').trim().toLowerCase();
  const sortBy = options.sortBy ?? 'date-desc';

  const filtered = drafts.filter((draft) => {
    if (tab === 'open-and-invoice-sent' && draft.status === 'Completed') return false;
    if (tab === 'open' && draft.status !== 'Open') return false;
    if (tab === 'invoice-sent' && draft.status !== 'Invoice sent') return false;
    if (tab === 'completed' && draft.status !== 'Completed') return false;

    if (q) {
      const hay = `${draft.draftNumber} ${draft.customerName} ${draft.phone} ${draft.email} ${draft.channel} ${draft.items
        .map((i) => i.name)
        .join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === 'total-desc') return b.total - a.total;
    const tA = Date.parse(a.updatedAt || a.createdAt) || 0;
    const tB = Date.parse(b.updatedAt || b.createdAt) || 0;
    return sortBy === 'date-asc' ? tA - tB : tB - tA;
  });
  return sorted;
}

export function buildOrderPayloadFromDraft(
  draft: DraftOrderRecord,
  options: {
    orderId: string;
    markAsPaid: boolean;
    products?: readonly ShopProduct[];
  }
): Omit<CustomerOrderRecord, 'status'> {
  const productById = new Map((options.products ?? []).map((p) => [p.id, p]));
  const items = draft.items.map((line) => {
    const catalog = line.productId ? productById.get(line.productId) : undefined;
    const rawImage = (line.image || catalog?.image || '').trim();
    const safeImage = /^data:/i.test(rawImage) ? '' : rawImage;
    return {
      key: `${line.productId ?? line.id}__${line.variant || 'Standard'}`,
      productId: line.productId || line.id,
      name: line.name,
      category: catalog?.category ?? 'accessories',
      variant: line.variant || 'Standard',
      price: Math.max(0, Math.round(Number(line.price) || 0)),
      image: safeImage,
      quantity: Math.max(1, Math.floor(Number(line.quantity) || 1)),
    };
  });

  const isCod = draft.paymentDueLater && !options.markAsPaid;
  const deliveryMethod: OrderDeliveryMethod = draft.shippingLabel
    .toLowerCase()
    .includes('pathao')
    ? 'Pathao Express'
    : draft.shippingLabel.toLowerCase().includes('redx')
    ? 'RedX Express'
    : draft.shippingLabel.toLowerCase().includes('pickup')
    ? 'Hub Pickup'
    : isInsideDhakaDistrict(draft.city)
    ? 'Inside Dhaka'
    : 'Outside Dhaka';

  return {
    orderId: normalizeOrderId(options.orderId),
    customerName: draft.customerName.trim(),
    email: draft.email.trim(),
    phone: draft.phone.trim(),
    address: draft.address.trim(),
    city: draft.city.trim() || 'Dhaka',
    paymentMethod: isCod ? 'cod' : 'card',
    items,
    subtotal: draft.subtotal,
    shipping: draft.shippingCost,
    total: draft.total,
    placedAt: new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    channel: draft.channel,
    paymentStatus: options.markAsPaid ? 'Paid' : 'Pending',
    fulfillmentStatus: 'Unfulfilled',
    deliveryMethod,
    discountAmount: draft.discountAmount,
    discountLabel: draft.discountLabel,
    notes: draft.notes,
    tags: [...draft.tags],
    archived: false,
  };
}

export function deductHubStockForOrderItems(params: {
  products: readonly ShopProduct[];
  items: readonly {
    productId?: string;
    quantity: number;
    bundleItems?: readonly { productId: string; quantity?: number }[];
  }[];
  hubs?: readonly HubLocation[];
}): ShopProduct[] {
  const hubs = params.hubs && params.hubs.length > 0 ? params.hubs : DEFAULT_HUBS;
  const qtyByProductId: Record<string, number> = {};
  for (const item of params.items) {
    const lineQty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    if (Array.isArray(item.bundleItems) && item.bundleItems.length > 0) {
      for (const comp of item.bundleItems) {
        if (!comp.productId) continue;
        const compQty = Math.max(1, Math.floor(Number(comp.quantity) || 1));
        qtyByProductId[comp.productId] =
          (qtyByProductId[comp.productId] ?? 0) + lineQty * compQty;
      }
    } else if (item.productId) {
      qtyByProductId[item.productId] = (qtyByProductId[item.productId] ?? 0) + lineQty;
    }
  }

  return params.products.map((product) => {
    let remaining = qtyByProductId[product.id] ?? 0;
    if (remaining <= 0) return product;

    const primaryHubId = resolveDefaultPrimaryHubId(product, hubs);
    const orderedHubIds = [
      primaryHubId,
      ...hubs.map((h) => h.id).filter((id) => id !== primaryHubId),
    ];

    let updated = product;
    for (const hubId of orderedHubIds) {
      if (remaining <= 0) break;
      const available = getHubUnitsForProduct(updated, hubId, hubs);
      if (available <= 0) continue;
      const take = Math.min(available, remaining);
      updated = updateSingleHubStockForProduct(updated, hubId, available - take, hubs);
      remaining -= take;
    }

    return updated;
  });
}

export function buildLabelIdForOrder(orderId: string, indexFallback = 0): string {
  const digits = orderId.replace(/[^0-9]/g, '');
  if (digits.length >= 4) {
    return `#LBL-${digits.slice(-4)}`;
  }
  return `#LBL-${4090 + indexFallback}`;
}

export function resolveLabelStatusFromOrder(order: CustomerOrderRecord): ShippingLabelStatus {
  if (order.labelInfo?.status === 'Voided') return 'Voided';
  if (
    order.status === 'Delivered' ||
    order.pathao?.courierStatus === 'Delivered' ||
    order.redx?.courierStatus === 'Delivered'
  ) {
    return 'Delivered';
  }
  if (order.labelInfo?.status) {
    return order.labelInfo.status;
  }
  if (
    order.status === 'In Transit' ||
    order.status === 'Out For Delivery' ||
    (order.pathao?.courierStatus && order.pathao.courierStatus !== 'Order_Created') ||
    (order.redx?.courierStatus && order.redx.courierStatus !== 'Pickup_Pending')
  ) {
    return 'In transit';
  }
  return 'Ready to print';
}

export function deriveShippingLabelsFromOrders(
  orders: readonly CustomerOrderRecord[]
): ShippingLabelRow[] {
  const rows: ShippingLabelRow[] = [];

  orders.forEach((order, idx) => {
    const hasPathao = Boolean(order.pathao?.consignmentId);
    const hasRedx = Boolean(order.redx?.trackingId);
    const hasExplicitLabel = Boolean(order.labelInfo?.labelId);
    if (!hasPathao && !hasRedx && !hasExplicitLabel) return;

    const cleanOrderId = normalizeOrderId(order.orderId);
    const labelId = order.labelInfo?.labelId || buildLabelIdForOrder(cleanOrderId, idx);
    const service: ShippingCarrierName =
      order.labelInfo?.carrier ||
      (hasRedx && !hasPathao ? 'RedX Standard' : 'Pathao Parcel');
    const trackingNumber =
      order.labelInfo?.trackingNumber ||
      order.redx?.trackingId ||
      order.pathao?.consignmentId ||
      `TRK-${cleanOrderId}`;
    const status = resolveLabelStatusFromOrder(order);
    const cost =
      typeof order.labelInfo?.cost === 'number'
        ? order.labelInfo.cost
        : typeof order.redx?.deliveryFee === 'number'
        ? order.redx.deliveryFee
        : typeof order.pathao?.deliveryFee === 'number'
        ? order.pathao.deliveryFee
        : isInsideDhakaDistrict(order.city)
        ? DEFAULT_SHIPPING_SETTINGS.insideDhakaRate
        : DEFAULT_SHIPPING_SETTINGS.outsideDhakaRate;
    const isPaid = resolveOrderPaymentStatus(order) === 'Paid';
    const codAmount = isPaid ? 0 : Math.max(0, Math.round(Number(order.total) || 0));
    const itemsSummary = order.items
      .map((i) => `${i.quantity}x ${i.name} (${i.variant})`)
      .join(', ');

    rows.push({
      labelId,
      orderId: cleanOrderId,
      customerName: order.customerName,
      phone: order.phone || 'N/A',
      address: order.address,
      city: order.city,
      createdAt:
        order.labelInfo?.createdAt ||
        order.redx?.dispatchedAt ||
        order.pathao?.dispatchedAt ||
        order.placedAt,
      service,
      trackingNumber,
      status,
      cost,
      codAmount,
      isPaid,
      itemsSummary,
      order,
    });
  });

  return rows;
}

export function computeShippingLabelKpis(
  labels: readonly ShippingLabelRow[]
): ShippingLabelKpiSummary {
  const nonVoided = labels.filter((l) => l.status !== 'Voided');
  const deliverySpend30d = Math.round(
    nonVoided.reduce((sum, l) => sum + Math.max(0, Number(l.cost) || 0), 0)
  );
  const avgCost = nonVoided.length > 0 ? Math.round(deliverySpend30d / nonVoided.length) : 0;
  const readyToPrintCount = labels.filter((l) => l.status === 'Ready to print').length;
  const inTransitCount = labels.filter((l) => l.status === 'In transit').length;

  return {
    created30dCount: labels.length,
    deliverySpend30d,
    avgCost,
    readyToPrintCount,
    inTransitCount,
  };
}

export function filterShippingLabels(
  labels: readonly ShippingLabelRow[],
  options: {
    tab?: ShippingLabelTab;
    carrier?: ShippingCarrierName | 'all';
    query?: string;
  }
): ShippingLabelRow[] {
  const tab = options.tab ?? 'all';
  const carrier = options.carrier ?? 'all';
  const q = (options.query ?? '').trim().toLowerCase();

  return labels.filter((row) => {
    if (tab === 'ready-to-print' && row.status !== 'Ready to print') return false;
    if (tab === 'booked' && (row.status === 'Ready to print' || row.status === 'Voided')) {
      return false;
    }
    if (tab === 'voided' && row.status !== 'Voided') return false;
    if (carrier !== 'all' && row.service !== carrier) return false;

    if (q) {
      const hay = `${row.labelId} ${row.orderId} ${row.trackingNumber} ${row.customerName} ${row.service}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function buildBulkLabelInfoForOrder(
  order: CustomerOrderRecord,
  carrier: ShippingCarrierName,
  settings: ShippingLabelSettings,
  seqIdx = 0
): OrderLabelInfo {
  const cleanId = normalizeOrderId(order.orderId);
  const isDhaka = isInsideDhakaDistrict(order.city);
  const cost = isDhaka ? settings.insideDhakaRate : settings.outsideDhakaRate;
  const prefix = carrier === 'Pathao Parcel' ? 'PTH' : 'RDX';
  const digits = cleanId.replace(/[^0-9]/g, '') || String(4090 + seqIdx);

  return {
    labelId: buildLabelIdForOrder(cleanId, seqIdx),
    carrier,
    trackingNumber:
      order.redx?.trackingId || order.pathao?.consignmentId || `${prefix}-${digits}90`,
    status: order.status === 'Delivered' ? 'Delivered' : 'Ready to print',
    cost,
    createdAt: new Date().toISOString(),
  };
}

export function createDeterministicBarcodeBars(code: string): boolean[] {
  const clean = (code || 'GALLERYSPORTS').toUpperCase();
  const bars: boolean[] = [true, false, true, true, false];
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean.charCodeAt(i);
    for (let bit = 0; bit < 6; bit += 1) {
      bars.push(((ch >> bit) & 1) === 1);
    }
    bars.push(i % 2 === 0);
  }
  bars.push(true, false, true, true);
  return bars;
}

export function createDeterministicQrMatrix(code: string, size = 15): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const paintFinder = (top: number, left: number) => {
    for (let r = 0; r < 5; r += 1) {
      for (let c = 0; c < 5; c += 1) {
        const isBorder = r === 0 || r === 4 || c === 0 || c === 4;
        const isCenter = r === 2 && c === 2;
        if (top + r < size && left + c < size) {
          grid[top + r][left + c] = isBorder || isCenter;
        }
      }
    }
  };

  paintFinder(0, 0);
  paintFinder(0, size - 5);
  paintFinder(size - 5, 0);

  let hash = 2166136261;
  for (let i = 0; i < code.length; i += 1) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inFinder =
        (r < 6 && c < 6) || (r < 6 && c >= size - 6) || (r >= size - 6 && c < 6);
      if (inFinder) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash & 1) === 1;
    }
  }
  return grid;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[,"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildOrdersCsv(orders: readonly CustomerOrderRecord[]): string {
  const header = [
    'Order ID',
    'Date',
    'Customer',
    'Phone',
    'City',
    'Channel',
    'Total (BDT)',
    'Payment',
    'Fulfillment',
    'Delivery',
    'Pathao Consignment',
    'RedX Tracking ID',
  ];
  const rows = orders.map((order) => [
    `#${normalizeOrderId(order.orderId)}`,
    order.placedAt,
    order.customerName,
    order.phone ?? '',
    order.city,
    resolveOrderChannel(order),
    Math.round(Number(order.total) || 0),
    resolveOrderPaymentStatus(order),
    resolveOrderFulfillmentStatus(order),
    resolveOrderDeliveryMethod(order),
    order.pathao?.consignmentId ?? '',
    order.redx?.trackingId ?? '',
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildDraftsCsv(drafts: readonly DraftOrderRecord[]): string {
  const header = [
    'Draft #',
    'Date',
    'Customer',
    'Phone',
    'Channel',
    'Status',
    'Total (BDT)',
  ];
  const rows = drafts.map((draft) => [
    draft.draftNumber,
    draft.createdAt,
    draft.customerName,
    draft.phone,
    draft.channel,
    draft.status,
    Math.round(Number(draft.total) || 0),
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function suggestProductSkuForDraft(product: ShopProduct): string {
  return resolveProductSku(product);
}
