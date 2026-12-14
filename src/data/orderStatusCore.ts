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
  city: string;
  paymentMethod: 'card' | 'cod';
  items: CoreOrderItem[];
  subtotal: number;
  shipping: number;
  total: number;
  placedAt: string;
  couponCode?: string;
  couponDiscount?: number;
}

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
  dispatchedAt: string;
  updatedAt: string;
  events: PathaoTrackingEvent[];
}

export type OrderChannel = 'Online Store' | 'WhatsApp' | 'Facebook' | 'Phone Call';
export type OrderPaymentStatus = 'Paid' | 'Pending' | 'Refunded';
export type OrderFulfillmentStatus = 'Unfulfilled' | 'Fulfilled' | 'Partial' | 'Restocked';
export type OrderDeliveryMethod =
  | 'Pathao Express'
  | 'Inside Dhaka'
  | 'Outside Dhaka'
  | 'Hub Pickup';

export type ShippingCarrierName =
  | 'Pathao Parcel'
  | 'Steadfast Standard'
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

