export const ORDER_STATUS_STEPS = [
  'Order Placed',
  'Order Processing',
  'In Transit',
  'Out For Delivery',
  'Delivered',
] as const;

export type OrderStatus = (typeof ORDER_STATUS_STEPS)[number];

export type CoreShopCategoryId = string;

export interface CoreOrderBundleComponent {
  productId: string;
  name: string;
  variant: string;
  unitPrice: number;
  quantity: number;
}

export interface CoreOrderItem {
  key: string;
  productId: string;
  name: string;
  category: CoreShopCategoryId;
  variant: string;
  price: number;
  originalPrice?: number;
  discountBadge?: string;
  image: string;
  quantity: number;
  bundleId?: string;
  bundleTitle?: string;
  bundleItems?: CoreOrderBundleComponent[];
}

export interface CoreOrderConfirmation {
  orderId: string;
  customerName: string;
  email: string;
  phone?: string;
  address: string;
  area?: string;
  zone?: string;
  city: string;
  pathaoCityId?: number;
  pathaoZoneId?: number;
  pathaoAreaId?: number;
  paymentMethod: 'card' | 'cod';
  items: CoreOrderItem[];
  subtotal: number;
  shipping: number;
  shippingSource?: ShippingFeeSource;
  shippingWeightKg?: number;
  total: number;
  placedAt: string;
  couponCode?: string;
  couponDiscount?: number;
  clientRequestId?: string;
  redeemPoints?: number;
  loyaltyPointsEarned?: number;
  loyaltyPointsRedeemed?: number;
  loyaltyDiscount?: number;
  loyaltyEarnStatus?: 'pending' | 'credited' | 'voided' | 'reversed';
  loyaltyRedeemStatus?: 'none' | 'reserved' | 'restored' | 'consumed';
  loyaltyBalanceAfterOrder?: number;
}

export type ShippingFeeSource = 'pathao-api' | 'fallback';

export interface WhatsAppNotificationRecord {
  status: 'sent' | 'manual' | 'failed';
  mode: 'cloud-api' | 'whatsapp-link';
  recipientDigits: string;
  messageText: string;
  whatsappUrl: string;
  sentAt: string;
  messageId?: string;
  note?: string;
}

export interface PathaoTrackingEvent {
  status: string;
  event?: string;
  timestamp: string;
  note?: string;
}

export interface PathaoTrackingInfo {
  consignmentId: string;
  merchantOrderId: string;
  courierStatus: string;
  courierStatusLabel: string;
  storeId?: number;
  deliveryFee?: number;
  recipientCity?: string;
  recipientZone?: string;
  recipientArea?: string;
  dispatchedAt: string;
  updatedAt: string;
  events: PathaoTrackingEvent[];
}

export interface RedXTrackingInfo {
  trackingId: string;
  merchantOrderId: string;
  courierStatus: string;
  courierStatusLabel: string;
  storeId?: number;
  deliveryFee?: number;
  deliveryArea?: string;
  deliveryAreaId?: number;
  dispatchedAt: string;
  updatedAt: string;
  events: PathaoTrackingEvent[];
}

export type CourierCarrierId = 'pathao' | 'redx';
export type CourierEnvironment = 'production' | 'sandbox';

export interface CourierPublicSettings {
  environment: CourierEnvironment;
  storeId: string;
  pickupPhone: string;
  pickupHubAddress: string;
  webhookUrl: string;
}

export interface LogisticsSettingsConfig {
  pathao: CourierPublicSettings;
  redx: CourierPublicSettings;
}

export const DEFAULT_LOGISTICS_SETTINGS: LogisticsSettingsConfig = {
  pathao: {
    environment: 'production',
    storeId: '119205',
    pickupPhone: '+880 1753-557125',
    pickupHubAddress: 'Merul Badda Fulfillment Hub, Dhaka 1212',
    webhookUrl: 'https://galerynew0.vercel.app/api/webhooks/pathao',
  },
  redx: {
    environment: 'production',
    storeId: '',
    pickupPhone: '+880 1753-557125',
    pickupHubAddress: 'Merul Badda Fulfillment Hub, Dhaka 1212',
    webhookUrl: '/api/webhooks/redx',
  },
};

export type OrderChannel = 'Online Store' | 'WhatsApp' | 'Facebook' | 'Phone Call';
export type OrderPaymentStatus = 'Paid' | 'Pending' | 'Refunded';
export type OrderFulfillmentStatus = 'Unfulfilled' | 'Fulfilled' | 'Partial' | 'Restocked';
export type OrderDeliveryMethod =
  | 'Pathao Express'
  | 'RedX Express'
  | 'Inside Dhaka'
  | 'Outside Dhaka'
  | 'Hub Pickup';

export type ShippingCarrierName =
  | 'Pathao Parcel'
  | 'RedX Standard';

export type ShippingLabelStatus =
  | 'Ready to print'
  | 'In transit'
  | 'Delivered'
  | 'Voided';

export interface OrderLabelInfo {
  labelId: string;
  carrier: ShippingCarrierName;
  trackingNumber: string;
  status: ShippingLabelStatus;
  cost: number;
  createdAt: string;
  printedAt?: string;
}

export interface OrderActivityEntry {
  id: string;
  timestamp: string;
  actor: string;
  message: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
}

export interface CustomerOrderRecord extends CoreOrderConfirmation {
  phone?: string;
  status: OrderStatus;
  stageDates?: Partial<Record<OrderStatus, string>>;
  estimatedDelivery?: string;
  updatedAt?: string;
  whatsappNotification?: WhatsAppNotificationRecord;
  pathao?: PathaoTrackingInfo;
  redx?: RedXTrackingInfo;
  courierProvider?: CourierCarrierId;
  channel?: OrderChannel;
  paymentStatus?: OrderPaymentStatus;
  fulfillmentStatus?: OrderFulfillmentStatus;
  deliveryMethod?: OrderDeliveryMethod;
  discountAmount?: number;
  discountLabel?: string;
  notes?: string;
  tags?: string[];
  archived?: boolean;
  labelInfo?: OrderLabelInfo;
  activityLog?: OrderActivityEntry[];
  loyaltyCustomerKey?: string;
}

export function formatOrderDayLabel(date: Date): string {
  const monthDay = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  const weekday = date.toLocaleDateString('en-US', { weekday: 'long' });
  return `${monthDay} ${weekday}`;
}

export function normalizeOrderId(rawId: string): string {
  return rawId.trim().replace(/^#+/, '').toUpperCase();
}

export interface PublicTrackOrderSummary {
  orderId: string;
  placedAt: string;
  status: OrderStatus;
  total: number;
}

/**
 * Normalizes Bangladesh phone numbers (01..., +8801..., 8801..., 008801...)
 * to their canonical 11-digit 01XXXXXXXXX form for exact matching.
 * Returns '' for partial, malformed, or non-phone inputs.
 */
export function normalizeBdPhoneNumber(rawPhone: string | undefined): string {
  if (!rawPhone) return '';
  const trimmed = rawPhone.trim();
  if (!trimmed || /[a-zA-Z]/.test(trimmed)) return '';
  const digits = trimmed.replace(/\D+/g, '');
  if (/^01\d{9}$/.test(digits)) return digits;
  if (/^8801\d{9}$/.test(digits)) return digits.slice(2);
  if (/^008801\d{9}$/.test(digits)) return digits.slice(4);
  return '';
}

export function isLikelyPhoneQuery(rawQuery: string): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed || /[a-zA-Z]/.test(trimmed)) return false;
  if (!/^[+()\d\s.-]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D+/g, '');
  return digits.length >= 4;
}

const ORDER_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomOrderCode(length = 5): string {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ORDER_ID_ALPHABET[bytes[i] % ORDER_ID_ALPHABET.length];
  }
  return code;
}

export function generateRandomOrderId(existingIds?: Iterable<string>): string {
  const used = new Set<string>();
  if (existingIds) {
    for (const id of existingIds) {
      const normalized = normalizeOrderId(id);
      if (normalized) used.add(normalized);
    }
  }
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = `GS-${randomOrderCode(5)}`;
    if (!used.has(candidate)) {
      return candidate;
    }
  }
  return `GS-${randomOrderCode(6)}`;
}

export function isRandomOrderId(rawId: string): boolean {
  return /^GS-[A-Z0-9]{5,8}$/.test(normalizeOrderId(rawId));
}

export function normalizeOrderStatus(rawStatus: string | undefined): OrderStatus {
  if (!rawStatus) return 'Order Placed';
  if ((ORDER_STATUS_STEPS as readonly string[]).includes(rawStatus)) {
    return rawStatus as OrderStatus;
  }
  if (rawStatus === 'Confirmed') return 'Order Placed';
  if (rawStatus === 'Preparing') return 'Order Processing';
  if (rawStatus === 'Dispatched / In Transit') return 'In Transit';
  return 'Order Placed';
}

export function formatOrderStageLabel(status: OrderStatus): string {
  return status === 'In Transit' ? 'Dispatched / In Transit' : status;
}

export function getOrderStatusIndex(status: string | undefined): number {
  const normalized = normalizeOrderStatus(status);
  const idx = ORDER_STATUS_STEPS.indexOf(normalized);
  return idx >= 0 ? idx : 0;
}

export function buildInitialStageDates(baseDate = new Date()): {
  stageDates: Partial<Record<OrderStatus, string>>;
  estimatedDelivery: string;
} {
  const day0 = new Date(baseDate);
  const day1 = new Date(baseDate);
  day1.setDate(day1.getDate() + 1);
  const day2 = new Date(baseDate);
  day2.setDate(day2.getDate() + 2);

  const stageDates: Partial<Record<OrderStatus, string>> = {
    'Order Placed': formatOrderDayLabel(day0),
    'Order Processing': formatOrderDayLabel(day0),
    'In Transit': formatOrderDayLabel(day1),
    'Out For Delivery': formatOrderDayLabel(day1),
    Delivered: formatOrderDayLabel(day2),
  };

  return {
    stageDates,
    estimatedDelivery: stageDates.Delivered ?? formatOrderDayLabel(day2),
  };
}

export function applyOrderStatusUpdate(
  order: CustomerOrderRecord,
  nextStatus: OrderStatus,
  estimatedDelivery?: string,
  now = new Date()
): CustomerOrderRecord {
  const normalizedNext = normalizeOrderStatus(nextStatus);
  const targetIdx = getOrderStatusIndex(normalizedNext);
  const todayLabel = formatOrderDayLabel(now);
  const existingDates: Partial<Record<OrderStatus, string>> = {
    ...(order.stageDates ?? {}),
  };

  ORDER_STATUS_STEPS.forEach((step, idx) => {
    if (idx <= targetIdx && !existingDates[step]) {
      existingDates[step] = todayLabel;
    }
    if (idx === targetIdx) {
      existingDates[step] = todayLabel;
    }
  });

  return {
    ...order,
    status: normalizedNext,
    stageDates: existingDates,
    estimatedDelivery:
      estimatedDelivery?.trim() ||
      order.estimatedDelivery ||
      existingDates.Delivered ||
      todayLabel,
    updatedAt: now.toISOString(),
  };
}

export function mergeOrdersWithServer(
  localOrders: CustomerOrderRecord[],
  serverOrders: CustomerOrderRecord[]
): CustomerOrderRecord[] {
  const byId = new Map<string, CustomerOrderRecord>();
  localOrders.forEach((order) => {
    byId.set(normalizeOrderId(order.orderId), {
      ...order,
      status: normalizeOrderStatus(order.status),
    });
  });
  serverOrders.forEach((serverOrder) => {
    byId.set(normalizeOrderId(serverOrder.orderId), {
      ...serverOrder,
      status: normalizeOrderStatus(serverOrder.status),
    });
  });
  return Array.from(byId.values());
}

export const DEMO_SEED_ORDERS: CustomerOrderRecord[] = [
  {
    orderId: 'PDL-1042',
    customerName: 'Alex Rivera',
    email: 'alex.rivera@gallerysports.club',
    phone: '+880 1711 550210',
    address: 'House 24, Road 11, Banani',
    city: 'Dhaka',
    paymentMethod: 'card',
    status: 'In Transit',
    placedAt: 'Dec 04, 2026',
    estimatedDelivery: 'Dec 06 Sunday',
    stageDates: {
      'Order Placed': 'Dec 04 Friday',
      'Order Processing': 'Dec 04 Friday',
      'In Transit': 'Dec 05 Saturday',
      'Out For Delivery': 'Dec 06 Sunday',
      Delivered: 'Dec 06 Sunday',
    },
    items: [
      {
        key: 'padelon-navy-match-jersey__L',
        productId: 'padelon-navy-match-jersey',
        name: 'Padelon® Match Pro Jersey',
        category: 'jersey',
        variant: 'L',
        price: 58,
        image: '/src/assets/images/product_jersey_match_1796310424484.jpg',
        quantity: 1,
      },
      {
        key: 'padelon-carbon-grip-pack__3-Pack',
        productId: 'padelon-carbon-grip-pack',
        name: 'Carbon Tack Overgrip Trio',
        category: 'accessories',
        variant: '3-Pack',
        price: 18,
        image: '/src/assets/images/product_accessories_kit_1796310425106.jpg',
        quantity: 2,
      },
    ],
    subtotal: 94,
    shipping: 0,
    total: 94,
  },
];

export function normalizeWhatsAppPhoneDigits(rawPhone: string | undefined): string {
  const digits = (rawPhone ?? '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  // Normalize local Bangladesh 11-digit mobile numbers (01XXXXXXXXX -> 8801XXXXXXXXX)
  if (digits.length === 11 && digits.startsWith('01')) {
    return `88${digits}`;
  }
  return digits;
}

export function buildOrderReceivedWhatsAppMessage(
  order: Pick<
    CustomerOrderRecord,
    'orderId' | 'customerName' | 'items' | 'total' | 'estimatedDelivery' | 'address' | 'city'
  >,
  brandName = 'Gallery Sports'
): string {
  const firstName = order.customerName.trim().split(/\s+/)[0] || 'Customer';
  const orderCode = normalizeOrderId(order.orderId);
  const itemLines = order.items
    .slice(0, 5)
    .map((item) => `• ${item.quantity}x ${item.name} (${item.variant})`)
    .join('\n');
  const moreCount = Math.max(0, order.items.length - 5);
  const extraLine = moreCount > 0 ? `\n• +${moreCount} more item(s)` : '';
  const etaNote = order.estimatedDelivery ? `\nEstimated Delivery: ${order.estimatedDelivery}` : '';
  const shipPlace = [order.address, order.city].filter(Boolean).join(', ');

  return [
    `Order Received — ${brandName} ✅`,
    '',
    `Hi ${firstName}, your order #${orderCode} has been confirmed by our team!`,
    '',
    'Order Summary:',
    `${itemLines}${extraLine}`,
    `Total Amount: ৳${Math.round(Number(order.total) || 0).toLocaleString('en-US')}`,
    shipPlace ? `Delivery Address: ${shipPlace}` : '',
    etaNote ? etaNote.trim() : '',
    '',
    `We are preparing your items now. Track live updates anytime in the ${brandName} Customer Portal.`,
  ]
    .filter((line, idx, arr) => !(line === '' && (arr[idx - 1] === '' || idx === arr.length - 1)))
    .join('\n');
}

export function buildCustomerWhatsAppDirectUrl(
  rawPhone: string | undefined,
  messageText: string
): string {
  const digits = normalizeWhatsAppPhoneDigits(rawPhone);
  if (!digits || digits.length < 7) return '';
  const encodedText = messageText.trim() ? `?text=${encodeURIComponent(messageText.trim())}` : '';
  return `https://wa.me/${digits}${encodedText}`;
}

export function formatBangladeshPhoneForPathao(rawPhone: string | undefined): string {
  const digits = (rawPhone ?? '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00880') && digits.length >= 15) {
    return `0${digits.slice(5)}`;
  }
  if (digits.startsWith('880') && digits.length === 13) {
    return `0${digits.slice(3)}`;
  }
  if (digits.length === 10 && digits.startsWith('1')) {
    return `0${digits}`;
  }
  return digits;
}

const PATHAO_CANONICAL_EVENT_MAP: Record<string, string> = {
  'order.created': 'Order_Created',
  'order.updated': 'Order_Updated',
  'order.pickup-requested': 'Pickup_Requested',
  'order.assigned-for-pickup': 'Assigned_for_Pickup',
  'order.picked': 'Picked',
  'order.pickup-failed': 'Pickup_Failed',
  'order.pickup-cancelled': 'Pickup_Cancelled',
  'order.at-the-sorting-hub': 'At_the_Sorting_Hub',
  'order.in-transit': 'In_Transit',
  'order.received-at-last-mile-hub': 'Received_at_Last_Mile_Hub',
  'order.assigned-for-delivery': 'Assigned_for_Delivery',
  'order.out-for-delivery': 'Out_For_Delivery',
  'order.delivered': 'Delivered',
  'order.partial-delivery': 'Partial_Delivery',
  'order.returned': 'Return',
  'order.return-id-created': 'Return',
  'order.return-in-transit': 'Return',
  'order.returned-to-merchant': 'Return',
  'order.delivery-failed': 'Delivery_Failed',
  'order.on-hold': 'On_Hold',
  'order.paid': 'Payment_Invoice',
  'order.paid-return': 'Return',
  ordercreated: 'Order_Created',
  pickuprequested: 'Pickup_Requested',
  assignedforpickup: 'Assigned_for_Pickup',
  picked: 'Picked',
  pickupfailed: 'Pickup_Failed',
  pickupcancelled: 'Pickup_Cancelled',
  atthesortinghub: 'At_the_Sorting_Hub',
  intransit: 'In_Transit',
  receivedatlastmilehub: 'Received_at_Last_Mile_Hub',
  assignedfordelivery: 'Assigned_for_Delivery',
  outfordelivery: 'Out_For_Delivery',
  delivered: 'Delivered',
  partialdelivery: 'Partial_Delivery',
  return: 'Return',
  returned: 'Return',
  deliveryfailed: 'Delivery_Failed',
  onhold: 'On_Hold',
  paymentinvoice: 'Payment_Invoice',
};

export function normalizePathaoCourierStatus(rawStatus: string | undefined): string {
  const cleaned = (rawStatus ?? '').trim();
  if (!cleaned) return 'Pickup_Requested';
  const lower = cleaned.toLowerCase();
  if (PATHAO_CANONICAL_EVENT_MAP[lower]) {
    return PATHAO_CANONICAL_EVENT_MAP[lower];
  }
  const compact = lower.replace(/[\s_-]+/g, '');
  if (PATHAO_CANONICAL_EVENT_MAP[compact]) {
    return PATHAO_CANONICAL_EVENT_MAP[compact];
  }
  return cleaned.replace(/\s+/g, '_').slice(0, 80);
}

export function formatPathaoStatusLabel(courierStatus: string): string {
  const canonical = normalizePathaoCourierStatus(courierStatus);
  switch (canonical) {
    case 'Order_Created':
      return 'Order Created';
    case 'Pickup_Requested':
      return 'Pickup Requested';
    case 'Assigned_for_Pickup':
      return 'Assigned for Pickup';
    case 'Picked':
      return 'Picked Up';
    case 'Pickup_Failed':
      return 'Pickup Failed';
    case 'Pickup_Cancelled':
      return 'Pickup Cancelled';
    case 'At_the_Sorting_Hub':
      return 'At Sorting Hub';
    case 'In_Transit':
      return 'Dispatched / In Transit';
    case 'Received_at_Last_Mile_Hub':
      return 'At Last-Mile Hub';
    case 'Assigned_for_Delivery':
    case 'Out_For_Delivery':
      return 'Out for Delivery';
    case 'Delivered':
      return 'Delivered';
    case 'Partial_Delivery':
      return 'Partial Delivery';
    case 'Return':
      return 'Return Initiated';
    case 'Delivery_Failed':
      return 'Delivery Failed';
    case 'On_Hold':
      return 'On Hold';
    case 'Payment_Invoice':
      return 'COD Settled / Delivered';
    default:
      return canonical.replace(/[_-]+/g, ' ');
  }
}

export function isPathaoExceptionStatus(courierStatus: string): boolean {
  const canonical = normalizePathaoCourierStatus(courierStatus);
  return [
    'Delivery_Failed',
    'Partial_Delivery',
    'Return',
    'Pickup_Failed',
    'Pickup_Cancelled',
    'On_Hold',
  ].includes(canonical);
}

export function mapPathaoStatusToOrderStatus(
  courierStatus: string,
  currentStatus?: OrderStatus
): OrderStatus {
  const canonical = normalizePathaoCourierStatus(courierStatus);
  if (canonical === 'Delivered' || canonical === 'Payment_Invoice') {
    return 'Delivered';
  }
  if (canonical === 'Assigned_for_Delivery' || canonical === 'Out_For_Delivery') {
    return currentStatus === 'Delivered' ? 'Delivered' : 'Out For Delivery';
  }
  if (
    canonical === 'Order_Created' ||
    canonical === 'Pickup_Requested' ||
    canonical === 'Assigned_for_Pickup' ||
    canonical === 'Picked' ||
    canonical === 'At_the_Sorting_Hub' ||
    canonical === 'In_Transit' ||
    canonical === 'Received_at_Last_Mile_Hub' ||
    canonical === 'On_Hold' ||
    canonical === 'Partial_Delivery' ||
    canonical === 'Return' ||
    canonical === 'Delivery_Failed' ||
    canonical === 'Pickup_Failed' ||
    canonical === 'Pickup_Cancelled'
  ) {
    if (currentStatus === 'Delivered' || currentStatus === 'Out For Delivery') {
      return currentStatus;
    }
    return 'In Transit';
  }
  return currentStatus ? normalizeOrderStatus(currentStatus) : 'In Transit';
}

export type CourierParcelFilterTab =
  | 'all'
  | 'ready'
  | 'in-transit'
  | 'delivered'
  | 'returned';

export interface CarrierLogisticsKpiSummary {
  totalParcels: number;
  totalOrderValueTaka: number;
  inTransitCount: number;
  pendingCodValueTaka: number;
  deliveredCount: number;
  deliveredValueTaka: number;
  readyCount: number;
  returnedCount: number;
}

export function isCarrierReturnedOrder(
  order: CustomerOrderRecord,
  carrier: CourierCarrierId
): boolean {
  if (carrier === 'redx') {
    const status = normalizeRedxCourierStatus(order.redx?.courierStatus || '');
    return (
      status === 'Returning' ||
      status === 'Returned' ||
      status === 'Cancelled' ||
      status === 'Delivery_Failed' ||
      order.archived === true
    );
  }
  const status = normalizePathaoCourierStatus(order.pathao?.courierStatus || '');
  return (
    status === 'Return' ||
    status === 'Delivery_Failed' ||
    status === 'Cancelled' ||
    order.archived === true
  );
}

export function isCarrierDeliveredOrder(
  order: CustomerOrderRecord,
  carrier: CourierCarrierId
): boolean {
  if (order.status === 'Delivered') return true;
  if (carrier === 'redx') {
    return normalizeRedxCourierStatus(order.redx?.courierStatus || '') === 'Delivered';
  }
  return normalizePathaoCourierStatus(order.pathao?.courierStatus || '') === 'Delivered';
}

export function isOrderAssignedToCarrier(
  order: CustomerOrderRecord,
  carrier: CourierCarrierId
): boolean {
  return carrier === 'redx'
    ? Boolean(order.redx?.trackingId)
    : Boolean(order.pathao?.consignmentId);
}

export function isOrderReadyForCarrierDispatch(
  order: CustomerOrderRecord,
  carrier: CourierCarrierId
): boolean {
  if (order.archived || order.status === 'Delivered') return false;
  if (carrier === 'redx') {
    return !order.redx?.trackingId && !order.pathao?.consignmentId;
  }
  return !order.pathao?.consignmentId && !order.redx?.trackingId;
}

export function computeCarrierLogisticsKpis(
  orders: readonly CustomerOrderRecord[],
  carrier: CourierCarrierId,
  isActive: boolean
): CarrierLogisticsKpiSummary {
  if (!isActive) {
    return {
      totalParcels: 0,
      totalOrderValueTaka: 0,
      inTransitCount: 0,
      pendingCodValueTaka: 0,
      deliveredCount: 0,
      deliveredValueTaka: 0,
      readyCount: 0,
      returnedCount: 0,
    };
  }

  let totalParcels = 0;
  let totalOrderValueTaka = 0;
  let inTransitCount = 0;
  let pendingCodValueTaka = 0;
  let deliveredCount = 0;
  let deliveredValueTaka = 0;
  let readyCount = 0;
  let returnedCount = 0;

  for (const order of orders) {
    if (isOrderReadyForCarrierDispatch(order, carrier)) {
      readyCount += 1;
    }
    if (!isOrderAssignedToCarrier(order, carrier)) continue;

    const amount = Math.max(0, Math.round(Number(order.total) || 0));
    totalParcels += 1;
    totalOrderValueTaka += amount;

    if (isCarrierDeliveredOrder(order, carrier)) {
      deliveredCount += 1;
      deliveredValueTaka += amount;
    } else if (isCarrierReturnedOrder(order, carrier)) {
      returnedCount += 1;
    } else {
      inTransitCount += 1;
      if (order.paymentMethod === 'cod' && order.paymentStatus !== 'Paid') {
        pendingCodValueTaka += amount;
      }
    }
  }

  return {
    totalParcels,
    totalOrderValueTaka,
    inTransitCount,
    pendingCodValueTaka,
    deliveredCount,
    deliveredValueTaka,
    readyCount,
    returnedCount,
  };
}

export function filterOrdersForCourierTable(
  orders: readonly CustomerOrderRecord[],
  options: {
    carrier: CourierCarrierId;
    isActive: boolean;
    tab?: CourierParcelFilterTab;
    query?: string;
  }
): CustomerOrderRecord[] {
  if (!options.isActive) return [];
  const tab = options.tab ?? 'all';
  const q = (options.query ?? '').trim().toLowerCase();

  const list = orders.filter((order) => {
    const assigned = isOrderAssignedToCarrier(order, options.carrier);
    const ready = isOrderReadyForCarrierDispatch(order, options.carrier);
    const delivered = assigned && isCarrierDeliveredOrder(order, options.carrier);
    const returned = assigned && isCarrierReturnedOrder(order, options.carrier);
    const inTransit = assigned && !delivered && !returned;

    if (tab === 'all' && !assigned && !ready) return false;
    if (tab === 'ready' && !ready) return false;
    if (tab === 'in-transit' && !inTransit) return false;
    if (tab === 'delivered' && !delivered) return false;
    if (tab === 'returned' && !returned) return false;

    if (!q) return true;
    const tracking =
      options.carrier === 'redx'
        ? order.redx?.trackingId ?? ''
        : order.pathao?.consignmentId ?? '';
    const area =
      options.carrier === 'redx'
        ? order.redx?.deliveryArea ?? order.city
        : [order.pathao?.recipientZone, order.pathao?.recipientCity].filter(Boolean).join(' ') ||
          order.city;
    const hay = `${normalizeOrderId(order.orderId)} ${tracking} ${order.customerName} ${
      order.phone ?? ''
    } ${area}`.toLowerCase();
    return hay.includes(q);
  });

  return [...list].sort((a, b) => {
    const aAssigned = isOrderAssignedToCarrier(a, options.carrier) ? 1 : 0;
    const bAssigned = isOrderAssignedToCarrier(b, options.carrier) ? 1 : 0;
    if (aAssigned !== bAssigned) return bAssigned - aAssigned;
    return (
      Date.parse(b.updatedAt || b.placedAt || '') -
      Date.parse(a.updatedAt || a.placedAt || '')
    );
  });
}


const REDX_CANONICAL_EVENT_MAP: Record<string, string> = {
  'pickup-pending': 'Pickup_Pending',
  pickuppending: 'Pickup_Pending',
  'ready-for-pickup': 'Pickup_Pending',
  readyforpickup: 'Pickup_Pending',
  'pickup-processing': 'Pickup_Processing',
  pickupprocessing: 'Pickup_Processing',
  'picked-up': 'Picked_Up',
  pickedup: 'Picked_Up',
  picked: 'Picked_Up',
  'ready-for-delivery': 'Ready_for_Delivery',
  readyfordelivery: 'Ready_for_Delivery',
  'delivery-in-progress': 'Delivery_in_Progress',
  deliveryinprogress: 'Delivery_in_Progress',
  'out-for-delivery': 'Out_for_Delivery',
  outfordelivery: 'Out_for_Delivery',
  'in-transit': 'In_Transit',
  intransit: 'In_Transit',
  delivered: 'Delivered',
  'agent-hold': 'Agent_Hold',
  agenthold: 'Agent_Hold',
  hold: 'Agent_Hold',
  'on-hold': 'Agent_Hold',
  'agent-returning': 'Returning',
  agentreturning: 'Returning',
  returning: 'Returning',
  returned: 'Returned',
  return: 'Returned',
  'partial-delivery': 'Partial_Delivery',
  partialdelivery: 'Partial_Delivery',
  cancelled: 'Cancelled',
  canceled: 'Cancelled',
  'delivery-failed': 'Delivery_Failed',
  deliveryfailed: 'Delivery_Failed',
};

export function normalizeRedxCourierStatus(rawStatus: string | undefined): string {
  const cleaned = (rawStatus ?? '').trim();
  if (!cleaned) return 'Pickup_Pending';
  const lower = cleaned.toLowerCase();
  if (REDX_CANONICAL_EVENT_MAP[lower]) {
    return REDX_CANONICAL_EVENT_MAP[lower];
  }
  const compact = lower.replace(/[\s_-]+/g, '');
  if (REDX_CANONICAL_EVENT_MAP[compact]) {
    return REDX_CANONICAL_EVENT_MAP[compact];
  }
  if (lower.includes('deliver') && lower.includes('fail')) return 'Delivery_Failed';
  if (lower.includes('out for delivery') || lower.includes('delivery in progress')) {
    return 'Delivery_in_Progress';
  }
  if (lower.includes('delivered')) return 'Delivered';
  if (lower.includes('picked')) return 'Picked_Up';
  if (lower.includes('return')) return 'Returned';
  if (lower.includes('hold')) return 'Agent_Hold';
  if (lower.includes('cancel')) return 'Cancelled';
  return cleaned.replace(/\s+/g, '_').slice(0, 80);
}

export function formatRedxStatusLabel(courierStatus: string): string {
  const canonical = normalizeRedxCourierStatus(courierStatus);
  switch (canonical) {
    case 'Pickup_Pending':
      return 'Pickup Pending';
    case 'Pickup_Processing':
      return 'Pickup Processing';
    case 'Picked_Up':
      return 'Picked Up';
    case 'In_Transit':
      return 'In Transit';
    case 'Ready_for_Delivery':
      return 'At Delivery Hub';
    case 'Delivery_in_Progress':
    case 'Out_for_Delivery':
      return 'Out for Delivery';
    case 'Delivered':
      return 'Delivered';
    case 'Agent_Hold':
      return 'On Hold';
    case 'Returning':
      return 'Returning';
    case 'Returned':
      return 'Returned';
    case 'Partial_Delivery':
      return 'Partial Delivery';
    case 'Cancelled':
      return 'Cancelled';
    case 'Delivery_Failed':
      return 'Delivery Failed';
    default:
      return canonical.replace(/[_-]+/g, ' ');
  }
}

export function isRedxExceptionStatus(courierStatus: string): boolean {
  const canonical = normalizeRedxCourierStatus(courierStatus);
  return [
    'Agent_Hold',
    'Returning',
    'Returned',
    'Partial_Delivery',
    'Cancelled',
    'Delivery_Failed',
  ].includes(canonical);
}

export function mapRedxStatusToOrderStatus(
  courierStatus: string,
  currentStatus?: OrderStatus
): OrderStatus {
  const canonical = normalizeRedxCourierStatus(courierStatus);
  if (canonical === 'Delivered') {
    return 'Delivered';
  }
  if (canonical === 'Delivery_in_Progress' || canonical === 'Out_for_Delivery') {
    return currentStatus === 'Delivered' ? 'Delivered' : 'Out For Delivery';
  }
  if (
    canonical === 'Pickup_Pending' ||
    canonical === 'Pickup_Processing' ||
    canonical === 'Picked_Up' ||
    canonical === 'In_Transit' ||
    canonical === 'Ready_for_Delivery' ||
    canonical === 'Agent_Hold' ||
    canonical === 'Returning' ||
    canonical === 'Returned' ||
    canonical === 'Partial_Delivery' ||
    canonical === 'Cancelled' ||
    canonical === 'Delivery_Failed'
  ) {
    if (currentStatus === 'Delivered' || currentStatus === 'Out For Delivery') {
      return currentStatus;
    }
    return 'In Transit';
  }
  return currentStatus ? normalizeOrderStatus(currentStatus) : 'In Transit';
}


