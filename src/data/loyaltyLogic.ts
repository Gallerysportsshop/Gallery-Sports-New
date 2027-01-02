import { normalizeBdPhoneNumber } from './orderStatusCore.ts';

export const LOYALTY_EARN_RATE = 0.01; // 1% of net product amount (excl. shipping)
export const LOYALTY_TAKA_PER_POINT = 1; // 1 point = ৳1

export type LoyaltyEarnStatus = 'pending' | 'credited' | 'voided' | 'reversed';
export type LoyaltyRedeemStatus = 'none' | 'reserved' | 'restored' | 'consumed';

export type LoyaltyLedgerEntryType =
  | 'earn_pending'
  | 'earn_credited'
  | 'earn_void'
  | 'earn_reverse'
  | 'redeem_reserve'
  | 'redeem_restore'
  | 'manual_adjust';

export type LoyaltyLedgerEntryStatus =
  | 'pending'
  | 'completed'
  | 'voided'
  | 'reversed'
  | 'restored';

export interface LoyaltyLedgerEntry {
  id: string;
  customerKey: string;
  orderId?: string;
  type: LoyaltyLedgerEntryType;
  pointsDelta: number;
  resultingBalance: number;
  status: LoyaltyLedgerEntryStatus;
  note: string;
  actor?: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface LoyaltyAccountRecord {
  customerKey: string;
  customerId?: string;
  email: string;
  phone: string;
  fullName: string;
  availablePoints: number;
  pendingPoints: number;
  linkedEmails: string[];
  linkedPhones: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface LoyaltyBalanceSummary {
  customerKey: string;
  availablePoints: number;
  pendingPoints: number;
  takaValue: number;
  history: LoyaltyLedgerEntry[];
  storageReady: boolean;
  storageMode?: 'supabase-postgres' | 'local-file' | 'unconfigured';
  storageWarning?: string;
}

export interface AdminLoyaltyDirectoryEntry {
  customerKey: string;
  customerId?: string;
  email: string;
  phone: string;
  availablePoints: number;
  pendingPoints: number;
  takaValue: number;
}

export function normalizeLoyaltyEmail(raw: string | undefined): string {
  const cleaned = (raw ?? '').trim().toLowerCase();
  if (!cleaned || cleaned === 'null' || !cleaned.includes('@')) return '';
  return cleaned;
}

export function normalizeLoyaltyPhone(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const bdCanonical = normalizeBdPhoneNumber(trimmed);
  if (bdCanonical) return bdCanonical;
  const digits = trimmed.replace(/\D+/g, '');
  if (digits.length >= 7 && digits.length <= 15) return digits;
  return '';
}

export function phonesMatchForLoyalty(a: string | undefined, b: string | undefined): boolean {
  const normA = normalizeLoyaltyPhone(a);
  const normB = normalizeLoyaltyPhone(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  if (normA.length >= 10 && normB.length >= 10) {
    return normA.slice(-10) === normB.slice(-10);
  }
  return false;
}

export function resolveLoyaltyCustomerKey(input: {
  email?: string;
  phone?: string;
  customerId?: string;
  fallbackId?: string;
}): string {
  const email = normalizeLoyaltyEmail(input.email);
  if (email) return `email:${email}`;
  const phone = normalizeLoyaltyPhone(input.phone);
  if (phone) return `phone:${phone}`;
  const custId = (input.customerId ?? '').trim();
  if (custId) return `cust:${custId}`;
  const fallback = (input.fallbackId ?? 'guest').trim();
  return `guest:${fallback}`;
}

export function calculatePointsTakaValue(points: number): number {
  const safe = Number.isFinite(points) ? Math.floor(points) : 0;
  return Math.max(0, safe) * LOYALTY_TAKA_PER_POINT;
}

/**
 * Calculates whole loyalty points earned at 1% of the net product amount paid
 * (after product discounts, coupons, and loyalty point redemption, excluding shipping).
 * Always rounds down to a whole integer >= 0.
 */
export function calculateLoyaltyEarnPoints(netProductAmountPaid: number): number {
  const safe = Number.isFinite(netProductAmountPaid) ? netProductAmountPaid : 0;
  if (safe <= 0) return 0;
  return Math.floor(safe * LOYALTY_EARN_RATE + 1e-9);
}

export function calculateMaxRedeemablePoints(params: {
  availablePoints: number;
  productSubtotalAfterDiscounts: number;
}): number {
  const available = Number.isFinite(params.availablePoints)
    ? Math.max(0, Math.floor(params.availablePoints))
    : 0;
  const maxSubtotal = Number.isFinite(params.productSubtotalAfterDiscounts)
    ? Math.max(0, Math.floor(params.productSubtotalAfterDiscounts))
    : 0;
  return Math.min(available, maxSubtotal);
}

export function formatPointsLabel(points: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(points) ? points : 0));
  return `${safe} ${safe === 1 ? 'point' : 'points'}`;
}

export function formatLoyaltyEarnStatusLabel(
  status?: LoyaltyEarnStatus
): string {
  switch (status) {
    case 'credited':
      return 'credited';
    case 'voided':
      return 'removed';
    case 'reversed':
      return 'reversed';
    case 'pending':
    default:
      return 'pending until delivered';
  }
}

export function formatLoyaltyEntryTypeLabel(type: LoyaltyLedgerEntryType): string {
  switch (type) {
    case 'earn_pending':
      return 'Earned (Pending)';
    case 'earn_credited':
      return 'Earned (Delivered)';
    case 'earn_void':
      return 'Pending Removed';
    case 'earn_reverse':
      return 'Points Reversed';
    case 'redeem_reserve':
      return 'Points Redeemed';
    case 'redeem_restore':
      return 'Points Restored';
    case 'manual_adjust':
      return 'Admin Adjustment';
    default:
      return 'Loyalty Activity';
  }
}

export function sanitizeRedeemPointsInput(
  rawValue: unknown,
  maxAllowed: number
): number {
  const parsed =
    typeof rawValue === 'number'
      ? rawValue
      : typeof rawValue === 'string' && rawValue.trim() !== ''
      ? Number(rawValue.trim())
      : 0;
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  const safeMax = Math.max(0, Math.floor(Number.isFinite(maxAllowed) ? maxAllowed : 0));
  return Math.min(safeMax, Math.floor(parsed));
}
