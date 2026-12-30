import {
  type CustomerOrderRecord,
  normalizeOrderStatus,
  normalizePathaoCourierStatus,
  normalizeRedxCourierStatus,
} from './orderStatusCore';

export type GearInMotionStatusKey =
  | 'confirmed'
  | 'preparing'
  | 'packing'
  | 'packed'
  | 'ready_for_pickup'
  | 'picked_up'
  | 'out_for_delivery'
  | 'delivered';

export interface DeliveryMotionStageMeta {
  index: number; // 0..5
  stepNumber: number; // 1..6
  statusKey: GearInMotionStatusKey;
  /** Exact `name` string from attached app.js */
  title: string;
  /** Exact `description` string from attached app.js */
  description: string;
  /** Exact `summary` string from attached app.js */
  footerSummary: string;
  /** Exact `ms` duration from attached app.js */
  ms: number;
}

/**
 * Exact stage definitions copied verbatim from the approved reference
 * "Gallery Sports — Gear in Motion" (app.js lines 4-11).
 */
export const DELIVERY_MOTION_STAGES: readonly DeliveryMotionStageMeta[] = [
  {
    index: 0,
    stepNumber: 1,
    statusKey: 'preparing',
    title: 'Preparing your order',
    description: 'Your gear is being checked and carefully placed in its parcel.',
    footerSummary: 'Preparing your order',
    ms: 4600,
  },
  {
    index: 1,
    stepNumber: 2,
    statusKey: 'packing',
    title: 'Sealing the parcel',
    description: 'Your Gallery Sports parcel is being sealed and labeled.',
    footerSummary: 'Packing your order',
    ms: 4000,
  },
  {
    index: 2,
    stepNumber: 3,
    statusKey: 'ready_for_pickup',
    title: 'Ready for pickup',
    description: 'Your parcel is moving through our dispatch line.',
    footerSummary: 'Ready for pickup',
    ms: 4900,
  },
  {
    index: 3,
    stepNumber: 4,
    statusKey: 'picked_up',
    title: 'Rider collecting parcel',
    description: 'The delivery rider is collecting your parcel from our fulfillment hub.',
    footerSummary: 'Rider collecting parcel',
    ms: 6000,
  },
  {
    index: 4,
    stepNumber: 5,
    statusKey: 'out_for_delivery',
    title: 'Out for delivery',
    description: 'Your rider is on the road. Your delivery will stay in progress until it is completed.',
    footerSummary: 'Your delivery is on its way!',
    ms: Number.POSITIVE_INFINITY,
  },
  {
    index: 5,
    stepNumber: 6,
    statusKey: 'delivered',
    title: 'Delivered',
    description: 'Your parcel has been handed to you. Enjoy your new Gallery Sports gear!',
    footerSummary: 'Delivered successfully',
    ms: Number.POSITIVE_INFINITY,
  },
] as const;

export const GEAR_IN_MOTION_STATUS_MAP: Readonly<Record<GearInMotionStatusKey, number>> = {
  confirmed: 0,
  preparing: 0,
  packing: 1,
  packed: 2,
  ready_for_pickup: 2,
  picked_up: 3,
  out_for_delivery: 4,
  delivered: 5,
};

/** Exact timeline state labels from attached app.js line 15. */
export type TimelineItemState = 'Complete' | 'Current' | 'Pending';

export function getTimelineItemState(
  stageIndex: number,
  activeStageIndex: number
): TimelineItemState {
  if (stageIndex < activeStageIndex) return 'Complete';
  if (stageIndex === activeStageIndex) return 'Current';
  return 'Pending';
}

/**
 * Maps existing backend/admin order status and live Pathao/RedX courier events
 * into the 6-stage "Gear in Motion" experience without changing any stored values.
 */
export function resolveDeliveryMotionStageIndex(
  order: Pick<CustomerOrderRecord, 'status' | 'pathao' | 'redx'>
): number {
  const status = normalizeOrderStatus(order.status);
  const pathaoCode = order.pathao?.courierStatus
    ? normalizePathaoCourierStatus(order.pathao.courierStatus)
    : null;
  const redxCode = order.redx?.courierStatus
    ? normalizeRedxCourierStatus(order.redx.courierStatus)
    : null;

  if (
    status === 'Delivered' ||
    pathaoCode === 'Delivered' ||
    pathaoCode === 'Payment_Invoice' ||
    redxCode === 'delivered'
  ) {
    return 5;
  }

  if (
    status === 'Out For Delivery' ||
    pathaoCode === 'Assigned_for_Delivery' ||
    pathaoCode === 'Out_For_Delivery' ||
    redxCode === 'delivery-in-progress'
  ) {
    return 4;
  }

  if (status === 'In Transit') {
    if (
      pathaoCode === 'Assigned_for_Pickup' ||
      pathaoCode === 'Picked' ||
      pathaoCode === 'At_the_Sorting_Hub' ||
      pathaoCode === 'In_Transit' ||
      pathaoCode === 'Received_at_Last_Mile_Hub'
    ) {
      return 3;
    }
    if (
      pathaoCode === 'Order_Created' ||
      pathaoCode === 'Pickup_Requested' ||
      !order.pathao?.consignmentId
    ) {
      return redxCode && redxCode !== 'pickup-pending' ? 3 : 2;
    }
    return 3;
  }

  if (status === 'Order Processing') {
    return 1;
  }

  return 0;
}

export function resolveGearInMotionStatusKey(
  order: Pick<CustomerOrderRecord, 'status' | 'pathao' | 'redx'>
): GearInMotionStatusKey {
  const idx = resolveDeliveryMotionStageIndex(order);
  return DELIVERY_MOTION_STAGES[idx]?.statusKey ?? 'preparing';
}

export function resolveDeliveryMotionStage(
  order: Pick<CustomerOrderRecord, 'status' | 'pathao' | 'redx'>
): DeliveryMotionStageMeta {
  const idx = resolveDeliveryMotionStageIndex(order);
  return DELIVERY_MOTION_STAGES[idx] ?? DELIVERY_MOTION_STAGES[0];
}
