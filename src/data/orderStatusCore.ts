export const ORDER_STATUS_STEPS = [
  'Order Placed',
  'Order Processing',
  'In Transit',
  'Out For Delivery',
  'Delivered',
] as const;

export type OrderStatus = (typeof ORDER_STATUS_STEPS)[number];

export type CoreShopCategoryId = string;

export interface CoreOrderItem {
  key: string;
  productId: string;
  name: string;
  category: CoreShopCategoryId;
  variant: string;
  price: number;
  image: string;
  quantity: number;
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

export interface CustomerOrderRecord extends CoreOrderConfirmation {
  phone?: string;
  status: OrderStatus;
  stageDates?: Partial<Record<OrderStatus, string>>;
  estimatedDelivery?: string;
  updatedAt?: string;
  whatsappNotification?: WhatsAppNotificationRecord;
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
  return 'Order Placed';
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

