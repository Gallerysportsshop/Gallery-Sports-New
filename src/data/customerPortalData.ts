import {
  CartItem,
  OrderConfirmation,
  SHOP_PRODUCTS,
  ShopProduct,
  addCartItem,
} from './shopData';
import {
  DEMO_SEED_ORDERS,
  ORDER_STATUS_STEPS,
  applyOrderStatusUpdate,
  buildInitialStageDates,
  formatOrderDayLabel,
  formatOrderStageLabel,
  formatPathaoStatusLabel,
  formatRedxStatusLabel,
  getOrderStatusIndex,
  isPathaoExceptionStatus,
  isRedxExceptionStatus,
  mapPathaoStatusToOrderStatus,
  mapRedxStatusToOrderStatus,
  mergeOrdersWithServer,
  isLikelyPhoneQuery,
  normalizeBdPhoneNumber,
  normalizeOrderId,
  normalizeOrderStatus,
  type CustomerOrderRecord,
  type OrderStatus,
  type PathaoTrackingEvent,
  type PathaoTrackingInfo,
  type PublicTrackOrderSummary,
  type RedXTrackingInfo,
  type WhatsAppNotificationRecord,
} from './orderStatusCore';

export {
  DEMO_SEED_ORDERS,
  ORDER_STATUS_STEPS,
  applyOrderStatusUpdate,
  buildInitialStageDates,
  formatOrderDayLabel,
  formatOrderStageLabel,
  formatPathaoStatusLabel,
  formatRedxStatusLabel,
  getOrderStatusIndex,
  isPathaoExceptionStatus,
  isRedxExceptionStatus,
  mapPathaoStatusToOrderStatus,
  mapRedxStatusToOrderStatus,
  mergeOrdersWithServer,
  isLikelyPhoneQuery,
  normalizeBdPhoneNumber,
  normalizeOrderId,
  normalizeOrderStatus,
  type CustomerOrderRecord,
  type OrderStatus,
  type PathaoTrackingEvent,
  type PathaoTrackingInfo,
  type PublicTrackOrderSummary,
  type RedXTrackingInfo,
  type WhatsAppNotificationRecord,
};

export interface StoredPasswordHash {
  salt: string;
  hash: string;
}

export interface StoredCustomerAccount {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  membershipTier: string;
  memberSince: string;
  passwordHash: StoredPasswordHash;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  membershipTier: string;
  memberSince: string;
  isDemo?: boolean;
}

export interface CustomerAuthFormErrors {
  fullName?: string;
  email?: string;
  password?: string;
}

export interface CustomerProfileFormErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_CHARS_PATTERN = /^[+()0-9\s-]{7,20}$/;

export function isValidEmailIdentifier(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export function isValidPhoneIdentifier(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('@') || !PHONE_CHARS_PATTERN.test(trimmed)) {
    return false;
  }
  const digits = trimmed.replace(/[^0-9]/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function isValidEmailOrPhone(value: string): boolean {
  return isValidEmailIdentifier(value) || isValidPhoneIdentifier(value);
}

export function buildSignedInProfile(
  identifier: string,
  explicitFullName?: string
): CustomerProfile {
  const cleanIdentifier = identifier.trim();
  const isEmail = isValidEmailIdentifier(cleanIdentifier);
  const derivedFromEmail = isEmail
    ? cleanIdentifier
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : '';

  return {
    id: `cust-${Date.now()}`,
    fullName: explicitFullName?.trim() || derivedFromEmail || 'Club Customer',
    email: isEmail ? cleanIdentifier : '',
    phone: isEmail ? '' : cleanIdentifier,
    address: '',
    city: '',
    membershipTier: 'Standard Customer',
    memberSince: new Date().toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    }),
  };
}

export function validateCustomerSignIn(
  emailOrPhone: string,
  password: string
): { isValid: boolean; errors: CustomerAuthFormErrors } {
  const errors: CustomerAuthFormErrors = {};

  if (!emailOrPhone.trim() || !isValidEmailOrPhone(emailOrPhone)) {
    errors.email = 'Please enter a valid email address or phone number.';
  }

  if (!password || password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCustomerSignUp(
  fullName: string,
  emailOrPhone: string,
  password: string
): { isValid: boolean; errors: CustomerAuthFormErrors } {
  const errors: CustomerAuthFormErrors = {};

  if (!fullName.trim() || fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name.';
  }

  if (!emailOrPhone.trim() || !isValidEmailOrPhone(emailOrPhone)) {
    errors.email = 'Please enter a valid email address or phone number.';
  }

  if (!password || password.length < 6) {
    errors.password = 'Create a password with at least 6 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCustomerProfileUpdate(
  values: Pick<CustomerProfile, 'fullName' | 'email' | 'phone' | 'address' | 'city'>
): { isValid: boolean; errors: CustomerProfileFormErrors } {
  const errors: CustomerProfileFormErrors = {};

  if (!values.fullName.trim() || values.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name.';
  }

  if (!values.email.trim() && !values.phone.trim()) {
    errors.email = 'Please enter an email address or phone number.';
  } else if (values.email.trim() && !EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }

  if (values.phone.trim()) {
    const digits = values.phone.replace(/[^0-9]/g, '');
    if (digits.length < 7) {
      errors.phone = 'Enter a valid phone number or leave blank.';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function prependCustomerOrder(
  orders: CustomerOrderRecord[],
  confirmation: OrderConfirmation & { phone?: string }
): CustomerOrderRecord[] {
  const { stageDates, estimatedDelivery } = buildInitialStageDates();
  const nextRecord: CustomerOrderRecord = {
    ...confirmation,
    status: 'Order Placed',
    stageDates,
    estimatedDelivery,
    updatedAt: new Date().toISOString(),
  };
  return [nextRecord, ...orders.filter((o) => o.orderId !== confirmation.orderId)];
}

export function buildReorderItems(
  existingCart: CartItem[],
  orderItems: CartItem[],
  catalog: ShopProduct[]
): CartItem[] {
  return orderItems.reduce((acc, item) => {
    const liveProduct = catalog.find((p) => p.id === item.productId);
    const productForCart: ShopProduct = liveProduct ?? {
      id: item.productId,
      name: item.name,
      category: item.category,
      edition: 'Reorder',
      price: item.price,
      image: item.image,
      variants: [item.variant],
      description: '',
      specs: [],
    };
    return addCartItem(acc, productForCart, item.variant, item.quantity);
  }, existingCart);
}
