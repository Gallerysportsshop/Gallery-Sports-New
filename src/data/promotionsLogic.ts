import type { CustomerOrderRecord } from './orderStatusCore';
import type { ShopProduct } from './shopData';
import { isProductInStock, resolveProductPrice } from './shopData';

export type DiscountValueType = 'percentage' | 'fixed';
export type DiscountTargetType = 'all' | 'category' | 'products';
export type PromotionLifecycleStatus = 'Active' | 'Scheduled' | 'Expired' | 'Paused';

export interface AutomaticDiscountRule {
  id: string;
  title: string;
  discountType: DiscountValueType;
  value: number;
  targetType: DiscountTargetType;
  targetCategory?: string;
  targetProductIds?: string[];
  startAt?: string;
  endAt?: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponCodeRule {
  id: string;
  code: string;
  title?: string;
  discountType: DiscountValueType;
  value: number;
  minOrderAmount: number;
  totalUsageLimit?: number | null;
  perCustomerLimit?: number | null;
  expiryAt?: string;
  enabled: boolean;
  baseUsageCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductBundleCombo {
  id: string;
  title: string;
  description?: string;
  productIds: string[];
  bundlePrice: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FlashCampaignRule {
  id: string;
  title: string;
  bannerText: string;
  discountType: DiscountValueType;
  value: number;
  startAt: string;
  endAt: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FreeShippingRule {
  enabled: boolean;
  thresholdAmount: number;
  standardShippingFee?: number;
}

export interface PromotionsConfig {
  automaticDiscounts: AutomaticDiscountRule[];
  coupons: CouponCodeRule[];
  bundles: ProductBundleCombo[];
  flashCampaigns: FlashCampaignRule[];
  freeShippingRule: FreeShippingRule;
}

export const DEFAULT_FREE_SHIPPING_RULE: FreeShippingRule = {
  enabled: true,
  thresholdAmount: 2000,
  standardShippingFee: 80,
};

export const DEFAULT_PROMOTIONS_CONFIG: PromotionsConfig = {
  automaticDiscounts: [],
  coupons: [],
  bundles: [],
  flashCampaigns: [],
  freeShippingRule: DEFAULT_FREE_SHIPPING_RULE,
};

export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function parsePromotionTimeMs(raw?: string | null): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function mergePromotionsConfig(raw: unknown): PromotionsConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      automaticDiscounts: [],
      coupons: [],
      bundles: [],
      flashCampaigns: [],
      freeShippingRule: { ...DEFAULT_FREE_SHIPPING_RULE },
    };
  }
  const input = raw as Partial<PromotionsConfig>;

  const automaticDiscounts: AutomaticDiscountRule[] = Array.isArray(input.automaticDiscounts)
    ? input.automaticDiscounts
        .filter((d): d is AutomaticDiscountRule => Boolean(d && typeof d === 'object' && d.id))
        .map((d) => ({
          id: String(d.id),
          title: typeof d.title === 'string' && d.title.trim() ? d.title.trim() : 'Store Discount',
          discountType: d.discountType === 'fixed' ? 'fixed' : 'percentage',
          value: Math.max(0, Number(d.value) || 0),
          targetType:
            d.targetType === 'category' || d.targetType === 'products' ? d.targetType : 'all',
          targetCategory: typeof d.targetCategory === 'string' ? d.targetCategory : undefined,
          targetProductIds: Array.isArray(d.targetProductIds)
            ? d.targetProductIds.filter((id): id is string => typeof id === 'string' && Boolean(id))
            : [],
          startAt: typeof d.startAt === 'string' && d.startAt.trim() ? d.startAt.trim() : undefined,
          endAt: typeof d.endAt === 'string' && d.endAt.trim() ? d.endAt.trim() : undefined,
          enabled: typeof d.enabled === 'boolean' ? d.enabled : true,
          createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
          updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
        }))
    : [];

  const coupons: CouponCodeRule[] = Array.isArray(input.coupons)
    ? input.coupons
        .filter((c): c is CouponCodeRule => Boolean(c && typeof c === 'object' && c.id && c.code))
        .map((c) => ({
          id: String(c.id),
          code: normalizeCouponCode(String(c.code)),
          title: typeof c.title === 'string' ? c.title.trim() : undefined,
          discountType: c.discountType === 'fixed' ? 'fixed' : 'percentage',
          value: Math.max(0, Number(c.value) || 0),
          minOrderAmount: Math.max(0, Number(c.minOrderAmount) || 0),
          totalUsageLimit:
            typeof c.totalUsageLimit === 'number' && Number.isFinite(c.totalUsageLimit) && c.totalUsageLimit > 0
              ? Math.floor(c.totalUsageLimit)
              : null,
          perCustomerLimit:
            typeof c.perCustomerLimit === 'number' &&
            Number.isFinite(c.perCustomerLimit) &&
            c.perCustomerLimit > 0
              ? Math.floor(c.perCustomerLimit)
              : null,
          expiryAt: typeof c.expiryAt === 'string' && c.expiryAt.trim() ? c.expiryAt.trim() : undefined,
          enabled: typeof c.enabled === 'boolean' ? c.enabled : true,
          baseUsageCount:
            typeof c.baseUsageCount === 'number' && Number.isFinite(c.baseUsageCount) && c.baseUsageCount >= 0
              ? Math.floor(c.baseUsageCount)
              : 0,
          createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
          updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : new Date().toISOString(),
        }))
    : [];

  const bundles: ProductBundleCombo[] = Array.isArray(input.bundles)
    ? input.bundles
        .filter((b): b is ProductBundleCombo => Boolean(b && typeof b === 'object' && b.id))
        .map((b) => ({
          id: String(b.id),
          title: typeof b.title === 'string' && b.title.trim() ? b.title.trim() : 'Combo Deal',
          description: typeof b.description === 'string' ? b.description.trim() : undefined,
          productIds: Array.isArray(b.productIds)
            ? Array.from(new Set(b.productIds.filter((id): id is string => typeof id === 'string' && Boolean(id))))
            : [],
          bundlePrice: Math.max(0, Math.round(Number(b.bundlePrice) || 0)),
          enabled: typeof b.enabled === 'boolean' ? b.enabled : true,
          createdAt: typeof b.createdAt === 'string' ? b.createdAt : new Date().toISOString(),
          updatedAt: typeof b.updatedAt === 'string' ? b.updatedAt : new Date().toISOString(),
        }))
    : [];

  const flashCampaigns: FlashCampaignRule[] = Array.isArray(input.flashCampaigns)
    ? input.flashCampaigns
        .filter((f): f is FlashCampaignRule => Boolean(f && typeof f === 'object' && f.id))
        .map((f) => ({
          id: String(f.id),
          title: typeof f.title === 'string' && f.title.trim() ? f.title.trim() : 'Flash Sale',
          bannerText: typeof f.bannerText === 'string' ? f.bannerText.trim() : '',
          discountType: f.discountType === 'fixed' ? 'fixed' : 'percentage',
          value: Math.max(0, Number(f.value) || 0),
          startAt: typeof f.startAt === 'string' ? f.startAt : new Date().toISOString(),
          endAt: typeof f.endAt === 'string' ? f.endAt : new Date().toISOString(),
          enabled: typeof f.enabled === 'boolean' ? f.enabled : true,
          createdAt: typeof f.createdAt === 'string' ? f.createdAt : new Date().toISOString(),
          updatedAt: typeof f.updatedAt === 'string' ? f.updatedAt : new Date().toISOString(),
        }))
    : [];

  const rawShip = input.freeShippingRule;
  const freeShippingRule: FreeShippingRule = {
    enabled:
      typeof rawShip?.enabled === 'boolean' ? rawShip.enabled : DEFAULT_FREE_SHIPPING_RULE.enabled,
    thresholdAmount:
      typeof rawShip?.thresholdAmount === 'number' &&
      Number.isFinite(rawShip.thresholdAmount) &&
      rawShip.thresholdAmount >= 0
        ? Math.round(rawShip.thresholdAmount)
        : DEFAULT_FREE_SHIPPING_RULE.thresholdAmount,
    standardShippingFee:
      typeof rawShip?.standardShippingFee === 'number' &&
      Number.isFinite(rawShip.standardShippingFee) &&
      rawShip.standardShippingFee >= 0
        ? Math.round(rawShip.standardShippingFee)
        : DEFAULT_FREE_SHIPPING_RULE.standardShippingFee,
  };

  return {
    automaticDiscounts,
    coupons,
    bundles,
    flashCampaigns,
    freeShippingRule,
  };
}

export function resolveScheduleStatus(
  rule: { enabled: boolean; startAt?: string; endAt?: string },
  nowMs = Date.now()
): PromotionLifecycleStatus {
  const startMs = parsePromotionTimeMs(rule.startAt);
  const endMs = parsePromotionTimeMs(rule.endAt);

  if (endMs !== null && nowMs > endMs) {
    return 'Expired';
  }
  if (!rule.enabled) {
    return 'Paused';
  }
  if (startMs !== null && nowMs < startMs) {
    return 'Scheduled';
  }
  return 'Active';
}

export function resolveCouponStatus(
  coupon: Pick<CouponCodeRule, 'enabled' | 'expiryAt'>,
  nowMs = Date.now()
): PromotionLifecycleStatus {
  const expiryMs = parsePromotionTimeMs(coupon.expiryAt);
  if (expiryMs !== null && nowMs > expiryMs) {
    return 'Expired';
  }
  return coupon.enabled ? 'Active' : 'Paused';
}

export function computeSingleRuleSavings(
  basePrice: number,
  discountType: DiscountValueType,
  value: number
): { discountAmount: number; finalPrice: number; badgeLabel: string } {
  const cleanBase = Math.max(0, Math.round(basePrice));
  const cleanValue = Math.max(0, Number(value) || 0);
  if (cleanBase === 0 || cleanValue === 0) {
    return { discountAmount: 0, finalPrice: cleanBase, badgeLabel: '' };
  }

  if (discountType === 'percentage') {
    const pct = Math.min(100, cleanValue);
    const discountAmount = Math.min(cleanBase, Math.round((cleanBase * pct) / 100));
    const finalPrice = Math.max(0, cleanBase - discountAmount);
    const pctLabel = Number.isInteger(pct) ? String(pct) : pct.toFixed(1).replace(/\.0$/, '');
    return {
      discountAmount,
      finalPrice,
      badgeLabel: discountAmount > 0 ? `-${pctLabel}% OFF` : '',
    };
  }

  const fixed = Math.min(cleanBase, Math.round(cleanValue));
  return {
    discountAmount: fixed,
    finalPrice: Math.max(0, cleanBase - fixed),
    badgeLabel: fixed > 0 ? `-৳${fixed} OFF` : '',
  };
}

export function doesDiscountRuleMatchProduct(
  rule: Pick<AutomaticDiscountRule, 'targetType' | 'targetCategory' | 'targetProductIds'>,
  product: Pick<ShopProduct, 'id' | 'category'>
): boolean {
  if (rule.targetType === 'all') return true;
  if (rule.targetType === 'category') {
    return Boolean(rule.targetCategory && rule.targetCategory === product.category);
  }
  if (rule.targetType === 'products') {
    return Boolean(rule.targetProductIds?.includes(product.id));
  }
  return false;
}

export function resolveActiveFlashCampaign(
  promotions: PromotionsConfig | undefined,
  nowMs = Date.now()
): FlashCampaignRule | null {
  if (!promotions || !Array.isArray(promotions.flashCampaigns)) return null;
  const active = promotions.flashCampaigns.filter(
    (c) => resolveScheduleStatus(c, nowMs) === 'Active'
  );
  if (active.length === 0) return null;
  // Prefer the soonest-ending active campaign
  return [...active].sort((a, b) => {
    const aEnd = parsePromotionTimeMs(a.endAt) ?? Number.MAX_SAFE_INTEGER;
    const bEnd = parsePromotionTimeMs(b.endAt) ?? Number.MAX_SAFE_INTEGER;
    return aEnd - bEnd;
  })[0];
}

export interface EffectiveProductPricing {
  originalPrice: number;
  finalPrice: number;
  discountAmount: number;
  discountBadgeLabel: string;
  appliedRuleTitle: string;
  source: 'automatic' | 'flash' | 'none';
  hasDiscount: boolean;
}

export function resolveEffectiveProductPricing(
  product: Pick<
    ShopProduct,
    'id' | 'category' | 'price' | 'variantPrices' | 'compareAtPrice' | 'discountPercent'
  >,
  variant?: string,
  promotions?: PromotionsConfig,
  nowMs = Date.now()
): EffectiveProductPricing {
  const basePrice = Math.max(0, Math.round(resolveProductPrice(product, variant)));
  const cleanCompareAt =
    typeof product.compareAtPrice === 'number' &&
    Number.isFinite(product.compareAtPrice) &&
    product.compareAtPrice > 0
      ? Math.round(product.compareAtPrice)
      : 0;
  const cleanDiscountPct =
    typeof product.discountPercent === 'number' &&
    Number.isFinite(product.discountPercent) &&
    product.discountPercent > 0
      ? Math.min(99, Math.round(product.discountPercent))
      : 0;

  let bestDiscount = 0;
  let bestFinal = basePrice;
  let bestBadge = '';
  let bestTitle = '';
  let bestSource: 'automatic' | 'flash' | 'none' = 'none';

  if (promotions && basePrice > 0) {
    for (const rule of promotions.automaticDiscounts) {
      if (resolveScheduleStatus(rule, nowMs) !== 'Active') continue;
      if (!doesDiscountRuleMatchProduct(rule, product)) continue;
      const res = computeSingleRuleSavings(basePrice, rule.discountType, rule.value);
      if (res.discountAmount > bestDiscount) {
        bestDiscount = res.discountAmount;
        bestFinal = res.finalPrice;
        bestBadge = res.badgeLabel;
        bestTitle = rule.title;
        bestSource = 'automatic';
      }
    }

    const activeFlash = resolveActiveFlashCampaign(promotions, nowMs);
    if (activeFlash && activeFlash.value > 0) {
      const flashRes = computeSingleRuleSavings(
        basePrice,
        activeFlash.discountType,
        activeFlash.value
      );
      if (flashRes.discountAmount > bestDiscount) {
        bestDiscount = flashRes.discountAmount;
        bestFinal = flashRes.finalPrice;
        bestBadge = flashRes.badgeLabel;
        bestTitle = activeFlash.title;
        bestSource = 'flash';
      }
    }
  }

  const effectiveOriginal =
    cleanCompareAt > bestFinal && cleanCompareAt > basePrice ? cleanCompareAt : basePrice;
  const effectiveDiscountAmount = Math.max(0, effectiveOriginal - bestFinal);
  const hasCompareAtOnly =
    bestDiscount === 0 && cleanCompareAt > basePrice && basePrice > 0;
  const compareAtPct = hasCompareAtOnly
    ? cleanDiscountPct || Math.round(((cleanCompareAt - basePrice) / cleanCompareAt) * 100)
    : 0;

  return {
    originalPrice: effectiveOriginal,
    finalPrice: bestFinal,
    discountAmount: effectiveDiscountAmount,
    discountBadgeLabel: bestBadge || (compareAtPct > 0 ? `-${compareAtPct}% OFF` : ''),
    appliedRuleTitle: bestTitle,
    source: bestSource,
    hasDiscount: effectiveDiscountAmount > 0 && bestFinal < effectiveOriginal,
  };
}

export function formatCountdownHms(remainingMs: number): {
  hours: string;
  minutes: string;
  seconds: string;
  formatted: string;
  isExpired: boolean;
} {
  const safeMs = Math.max(0, Math.floor(remainingMs));
  if (safeMs <= 0) {
    return {
      hours: '00',
      minutes: '00',
      seconds: '00',
      formatted: '00 : 00 : 00',
      isExpired: true,
    };
  }
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const h = String(hours).padStart(2, '0');
  const m = String(minutes).padStart(2, '0');
  const s = String(seconds).padStart(2, '0');
  return {
    hours: h,
    minutes: m,
    seconds: s,
    formatted: `${h} : ${m} : ${s}`,
    isExpired: false,
  };
}

export function resolveCouponOrderUsage(
  coupon: CouponCodeRule,
  orders: readonly CustomerOrderRecord[],
  customerEmail?: string,
  customerPhone?: string
): { totalUsed: number; customerUsed: number } {
  const codeKey = normalizeCouponCode(coupon.code);
  const cleanEmail = (customerEmail ?? '').trim().toLowerCase();
  const cleanPhone = (customerPhone ?? '').replace(/\D+/g, '').slice(-10);

  let orderTotalUsed = 0;
  let customerUsed = 0;

  for (const order of orders) {
    const orderCoupon = normalizeCouponCode(order.couponCode ?? '');
    if (!orderCoupon || orderCoupon !== codeKey) continue;
    orderTotalUsed += 1;

    const orderEmail = (order.email ?? '').trim().toLowerCase();
    const orderPhone = (order.phone ?? '').replace(/\D+/g, '').slice(-10);
    const emailMatches = cleanEmail.length > 0 && orderEmail === cleanEmail;
    const phoneMatches = cleanPhone.length >= 6 && orderPhone === cleanPhone;
    if (emailMatches || phoneMatches) {
      customerUsed += 1;
    }
  }

  return {
    totalUsed: Math.max(0, coupon.baseUsageCount ?? 0) + orderTotalUsed,
    customerUsed,
  };
}

export interface CouponValidationResult {
  valid: boolean;
  error?: string;
  discountAmount: number;
  coupon?: CouponCodeRule;
  normalizedCode: string;
}

export function validateAndApplyCoupon(
  rawCode: string,
  params: {
    subtotal: number;
    promotions?: PromotionsConfig;
    customerEmail?: string;
    customerPhone?: string;
    existingOrders?: readonly CustomerOrderRecord[];
    serverUsageOverride?: { totalUsed: number; customerUsed: number } | null;
    nowMs?: number;
  }
): CouponValidationResult {
  const normalizedCode = normalizeCouponCode(rawCode);
  if (!normalizedCode) {
    return {
      valid: false,
      error: 'Enter a coupon code to apply.',
      discountAmount: 0,
      normalizedCode: '',
    };
  }

  const coupons = params.promotions?.coupons ?? [];
  const coupon = coupons.find((c) => normalizeCouponCode(c.code) === normalizedCode);
  if (!coupon) {
    return {
      valid: false,
      error: `Promo code "${normalizedCode}" was not found.`,
      discountAmount: 0,
      normalizedCode,
    };
  }

  const nowMs = params.nowMs ?? Date.now();
  const status = resolveCouponStatus(coupon, nowMs);
  if (status === 'Expired') {
    return {
      valid: false,
      error: `Promo code "${normalizedCode}" has expired.`,
      discountAmount: 0,
      normalizedCode,
      coupon,
    };
  }
  if (status === 'Paused') {
    return {
      valid: false,
      error: `Promo code "${normalizedCode}" is currently paused.`,
      discountAmount: 0,
      normalizedCode,
      coupon,
    };
  }

  const subtotal = Math.max(0, Math.round(params.subtotal));
  if (subtotal <= 0) {
    return {
      valid: false,
      error: 'Add items to your bag before applying a promo code.',
      discountAmount: 0,
      normalizedCode,
      coupon,
    };
  }

  if (coupon.minOrderAmount > 0 && subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      error: `Minimum order of ৳${coupon.minOrderAmount} required for code "${normalizedCode}".`,
      discountAmount: 0,
      normalizedCode,
      coupon,
    };
  }

  const localUsage = resolveCouponOrderUsage(
    coupon,
    params.existingOrders ?? [],
    params.customerEmail,
    params.customerPhone
  );
  const totalUsed = Math.max(
    localUsage.totalUsed,
    params.serverUsageOverride?.totalUsed ?? 0
  );
  const customerUsed = Math.max(
    localUsage.customerUsed,
    params.serverUsageOverride?.customerUsed ?? 0
  );

  if (
    typeof coupon.totalUsageLimit === 'number' &&
    coupon.totalUsageLimit > 0 &&
    totalUsed >= coupon.totalUsageLimit
  ) {
    return {
      valid: false,
      error: `Promo code "${normalizedCode}" has reached its usage limit.`,
      discountAmount: 0,
      normalizedCode,
      coupon,
    };
  }

  if (
    typeof coupon.perCustomerLimit === 'number' &&
    coupon.perCustomerLimit > 0 &&
    customerUsed >= coupon.perCustomerLimit
  ) {
    return {
      valid: false,
      error: `You have already used "${normalizedCode}" the maximum number of times.`,
      discountAmount: 0,
      normalizedCode,
      coupon,
    };
  }

  const { discountAmount } = computeSingleRuleSavings(
    subtotal,
    coupon.discountType,
    coupon.value
  );

  return {
    valid: true,
    discountAmount,
    coupon,
    normalizedCode,
  };
}

export interface ResolvedBundleDetails {
  bundle: ProductBundleCombo;
  products: ShopProduct[];
  regularPrice: number;
  bundlePrice: number;
  savingsAmount: number;
  savingsPercent: number;
  allInStock: boolean;
}

export function resolveBundleDetails(
  bundle: ProductBundleCombo,
  allProducts: readonly ShopProduct[]
): ResolvedBundleDetails | null {
  const byId = new Map(allProducts.map((p) => [p.id, p]));
  const resolvedProducts = bundle.productIds
    .map((id) => byId.get(id))
    .filter((p): p is ShopProduct => Boolean(p));

  if (resolvedProducts.length < 2) return null;

  const regularPrice = Math.round(
    resolvedProducts.reduce((sum, p) => sum + resolveProductPrice(p, p.variants[0]), 0)
  );
  const bundlePrice = Math.max(0, Math.round(bundle.bundlePrice));
  const savingsAmount = Math.max(0, regularPrice - bundlePrice);
  const savingsPercent =
    regularPrice > 0 ? Math.round((savingsAmount / regularPrice) * 100) : 0;
  const allInStock = resolvedProducts.every((p) => isProductInStock(p));

  return {
    bundle,
    products: resolvedProducts,
    regularPrice,
    bundlePrice,
    savingsAmount,
    savingsPercent,
    allInStock,
  };
}

export function resolveCartSummaryWithPromotions(params: {
  items: readonly {
    price: number;
    originalPrice?: number;
    quantity: number;
  }[];
  promotions?: PromotionsConfig;
  appliedCouponCode?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingFeeOverride?: number;
  existingOrders?: readonly CustomerOrderRecord[];
  serverUsageOverride?: { totalUsed: number; customerUsed: number } | null;
  nowMs?: number;
}): {
  itemCount: number;
  originalSubtotal: number;
  subtotal: number;
  automaticOrBundleSavings: number;
  couponDiscount: number;
  appliedCouponCode: string | null;
  couponError?: string;
  afterDiscountSubtotal: number;
  shipping: number;
  total: number;
  freeShippingEnabled: boolean;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
  isFreeShippingUnlocked: boolean;
} {
  const itemCount = params.items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = Math.round(
    params.items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  );
  const originalSubtotal = Math.round(
    params.items.reduce(
      (sum, item) => sum + (item.originalPrice ?? item.price) * item.quantity,
      0
    )
  );
  const automaticOrBundleSavings = Math.max(0, originalSubtotal - subtotal);

  let couponDiscount = 0;
  let appliedCouponCode: string | null = null;
  let couponError: string | undefined;

  if (params.appliedCouponCode && params.appliedCouponCode.trim()) {
    const res = validateAndApplyCoupon(params.appliedCouponCode, {
      subtotal,
      promotions: params.promotions,
      customerEmail: params.customerEmail,
      customerPhone: params.customerPhone,
      existingOrders: params.existingOrders,
      serverUsageOverride: params.serverUsageOverride,
      nowMs: params.nowMs,
    });
    if (res.valid) {
      couponDiscount = res.discountAmount;
      appliedCouponCode = res.normalizedCode;
    } else {
      couponError = res.error;
    }
  }

  const afterDiscountSubtotal = Math.max(0, subtotal - couponDiscount);
  const shipRule = params.promotions?.freeShippingRule ?? DEFAULT_FREE_SHIPPING_RULE;
  const freeShippingEnabled = Boolean(shipRule.enabled);
  const freeShippingThreshold = Math.max(0, Math.round(shipRule.thresholdAmount));
  const hasExplicitZoneFee =
    typeof params.shippingFeeOverride === 'number' &&
    Number.isFinite(params.shippingFeeOverride) &&
    params.shippingFeeOverride >= 0;
  const baseShippingFee = hasExplicitZoneFee
    ? Math.round(params.shippingFeeOverride!)
    : Math.max(
        0,
        Math.round(
          shipRule.standardShippingFee ?? DEFAULT_FREE_SHIPPING_RULE.standardShippingFee ?? 80
        )
      );

  let shipping = 0;
  let isFreeShippingUnlocked = false;
  let freeShippingRemaining = 0;

  if (subtotal > 0) {
    if (freeShippingEnabled) {
      if (afterDiscountSubtotal >= freeShippingThreshold) {
        shipping = 0;
        isFreeShippingUnlocked = true;
        freeShippingRemaining = 0;
      } else {
        shipping = baseShippingFee;
        isFreeShippingUnlocked = false;
        freeShippingRemaining = Math.max(0, freeShippingThreshold - afterDiscountSubtotal);
      }
    } else {
      shipping = baseShippingFee;
      isFreeShippingUnlocked = false;
      freeShippingRemaining = 0;
    }
  }

  return {
    itemCount,
    originalSubtotal,
    subtotal,
    automaticOrBundleSavings,
    couponDiscount,
    appliedCouponCode,
    couponError,
    afterDiscountSubtotal,
    shipping,
    total: afterDiscountSubtotal + shipping,
    freeShippingEnabled,
    freeShippingThreshold,
    freeShippingRemaining,
    isFreeShippingUnlocked,
  };
}
