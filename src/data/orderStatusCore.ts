export const ORDER_STATUS_STEPS = [
  'Order Placed',
  'Order Processing',
  'In Transit',
  'Out For Delivery',
  'Delivered',
] as const;

export type OrderStatus = (typeof ORDER_STATUS_STEPS)[number];

export type CoreShopCategoryId = 'jersey' | 'accessories' | 'indoor' | 'outdoor';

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

export interface CustomerOrderRecord extends CoreOrderConfirmation {
  phone?: string;
  status: OrderStatus;
  stageDates?: Partial<Record<OrderStatus, string>>;
  estimatedDelivery?: string;
  updatedAt?: string;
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
