import { FormEvent, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Layers,
  Percent,
  Plus,
  Search,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import type { CustomerOrderRecord } from '../data/orderStatusCore';
import type { ShopCategoryMeta, ShopProduct } from '../data/shopData';
import { resolveProductPrice } from '../data/shopData';
import {
  type AutomaticDiscountRule,
  type CouponCodeRule,
  type DiscountTargetType,
  type DiscountValueType,
  type FlashCampaignRule,
  type ProductBundleCombo,
  type PromotionLifecycleStatus,
  type PromotionsConfig,
  DEFAULT_FREE_SHIPPING_RULE,
  formatCountdownHms,
  mergePromotionsConfig,
  normalizeCouponCode,
  parsePromotionTimeMs,
  resolveBundleDetails,
  resolveCouponOrderUsage,
  resolveCouponStatus,
  resolveScheduleStatus,
} from '../data/promotionsLogic';
import { formatBdt } from '../data/ordersWorkflowLogic';

export type PromotionsSubtab = 'discounts' | 'coupons' | 'bundles' | 'flash-campaigns';

type PromoFilterTab = 'all' | 'active' | 'scheduled' | 'expired';

interface CmsPromotionsPanelProps {
  subtab: PromotionsSubtab;
  promotions: PromotionsConfig;
  products: ShopProduct[];
  categories: ShopCategoryMeta[];
  orders: CustomerOrderRecord[];
  readOnly?: boolean;
  onChangePromotions: (next: PromotionsConfig) => void;
}

function makePromoId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso.slice(0, 16);
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function toDateInputValue(iso?: string): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso.slice(0, 10);
  return new Date(ms).toISOString().slice(0, 10);
}

function formatShortPromoDate(raw?: string): string {
  if (!raw) return 'No end date';
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return raw;
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatShortPromoDateTime(raw?: string): string {
  if (!raw) return '—';
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return raw;
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function StatusBadge({ status }: { status: PromotionLifecycleStatus }) {
  const toneClass =
    status === 'Active'
      ? 'bg-[#D1F7C4] text-[#008060]'
      : status === 'Scheduled'
      ? 'bg-[#EEF4FF] text-[#005BD3]'
      : status === 'Expired'
      ? 'bg-[#FDE2E1] text-[#8E1F1F]'
      : 'bg-[#F3F4F6] text-[#4B5563]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium whitespace-nowrap ${toneClass}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

function ActiveSwitch({
  checked,
  disabled,
  label,
  onToggle,
  testId,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onToggle: () => void;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      disabled={disabled}
      onClick={onToggle}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        checked ? 'bg-[#008060] border-[#008060]' : 'bg-[#D1D5DB] border-[#D1D5DB]'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export function CmsPromotionsPanel({
  subtab,
  promotions,
  products,
  categories,
  orders,
  readOnly = false,
  onChangePromotions,
}: CmsPromotionsPanelProps) {
  const safePromotions = useMemo(() => mergePromotionsConfig(promotions), [promotions]);
  const [filterTab, setFilterTab] = useState<PromoFilterTab>('all');
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modal state for Discounts
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [editingDiscountId, setEditingDiscountId] = useState<string | null>(null);
  const [discTitle, setDiscTitle] = useState('');
  const [discType, setDiscType] = useState<DiscountValueType>('percentage');
  const [discValue, setDiscValue] = useState('15');
  const [discTarget, setDiscTarget] = useState<DiscountTargetType>('all');
  const [discCategory, setDiscCategory] = useState(categories[0]?.id ?? 'jersey');
  const [discProductIds, setDiscProductIds] = useState<string[]>([]);
  const [discStart, setDiscStart] = useState('');
  const [discEnd, setDiscEnd] = useState('');
  const [discEnabled, setDiscEnabled] = useState(true);
  const [discError, setDiscError] = useState('');

  // Modal state for Coupons
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [coupCode, setCoupCode] = useState('');
  const [coupTitle, setCoupTitle] = useState('');
  const [coupType, setCoupType] = useState<DiscountValueType>('fixed');
  const [coupValue, setCoupValue] = useState('100');
  const [coupMinOrder, setCoupMinOrder] = useState('500');
  const [coupTotalLimit, setCoupTotalLimit] = useState('');
  const [coupPerCustomerLimit, setCoupPerCustomerLimit] = useState('1');
  const [coupExpiry, setCoupExpiry] = useState('');
  const [coupEnabled, setCoupEnabled] = useState(true);
  const [coupError, setCoupError] = useState('');

  // Modal state for Bundles
  const [bundleModalOpen, setBundleModalOpen] = useState(false);
  const [editingBundleId, setEditingBundleId] = useState<string | null>(null);
  const [bundTitle, setBundTitle] = useState('');
  const [bundDesc, setBundDesc] = useState('');
  const [bundProductIds, setBundProductIds] = useState<string[]>([]);
  const [bundPrice, setBundPrice] = useState('');
  const [bundEnabled, setBundEnabled] = useState(true);
  const [bundError, setBundError] = useState('');

  // Modal state for Flash Campaigns
  const [flashModalOpen, setFlashModalOpen] = useState(false);
  const [editingFlashId, setEditingFlashId] = useState<string | null>(null);
  const [flashTitle, setFlashTitle] = useState('');
  const [flashBanner, setFlashBanner] = useState('');
  const [flashType, setFlashType] = useState<DiscountValueType>('percentage');
  const [flashValue, setFlashValue] = useState('20');
  const [flashStart, setFlashStart] = useState('');
  const [flashEnd, setFlashEnd] = useState('');
  const [flashEnabled, setFlashEnabled] = useState(true);
  const [flashError, setFlashError] = useState('');

  // Free shipping threshold local inputs
  const shipRule = safePromotions.freeShippingRule ?? DEFAULT_FREE_SHIPPING_RULE;
  const [shippingThresholdDraft, setShippingThresholdDraft] = useState(
    String(shipRule.thresholdAmount)
  );
  const [shippingFeeDraft, setShippingFeeDraft] = useState(
    String(shipRule.standardShippingFee ?? 80)
  );
  const [shippingSavedNotice, setShippingSavedNotice] = useState(false);

  const nowMs = Date.now();

  const matchesTab = (status: PromotionLifecycleStatus): boolean => {
    if (filterTab === 'all') return true;
    if (filterTab === 'active') return status === 'Active';
    if (filterTab === 'scheduled') return status === 'Scheduled';
    if (filterTab === 'expired') return status === 'Expired' || status === 'Paused';
    return true;
  };

  // ---------- Discounts Handlers ----------
  const openCreateDiscount = () => {
    setEditingDiscountId(null);
    setDiscTitle('');
    setDiscType('percentage');
    setDiscValue('15');
    setDiscTarget('all');
    setDiscCategory(categories[0]?.id ?? 'jersey');
    setDiscProductIds([]);
    setDiscStart('');
    setDiscEnd('');
    setDiscEnabled(true);
    setDiscError('');
    setDiscountModalOpen(true);
  };

  const openEditDiscount = (rule: AutomaticDiscountRule) => {
    setEditingDiscountId(rule.id);
    setDiscTitle(rule.title);
    setDiscType(rule.discountType);
    setDiscValue(String(rule.value));
    setDiscTarget(rule.targetType);
    setDiscCategory(rule.targetCategory || categories[0]?.id || 'jersey');
    setDiscProductIds(rule.targetProductIds ?? []);
    setDiscStart(toDateInputValue(rule.startAt));
    setDiscEnd(toDateInputValue(rule.endAt));
    setDiscEnabled(rule.enabled);
    setDiscError('');
    setDiscountModalOpen(true);
  };

  const handleSaveDiscount = (e: FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const title = discTitle.trim();
    const numericValue = Number(discValue);
    if (!title) {
      setDiscError('Enter a discount title.');
      return;
    }
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      setDiscError('Enter a valid discount value greater than 0.');
      return;
    }
    if (discType === 'percentage' && numericValue > 95) {
      setDiscError('Percentage discount cannot exceed 95%.');
      return;
    }
    if (discTarget === 'products' && discProductIds.length === 0) {
      setDiscError('Select at least one product for this discount.');
      return;
    }

    const nowIso = new Date().toISOString();
    const nextRule: AutomaticDiscountRule = {
      id: editingDiscountId ?? makePromoId('disc'),
      title,
      discountType: discType,
      value: Math.round(numericValue),
      targetType: discTarget,
      ...(discTarget === 'category' ? { targetCategory: discCategory } : {}),
      ...(discTarget === 'products' ? { targetProductIds: discProductIds } : {}),
      ...(discStart ? { startAt: new Date(`${discStart}T00:00:00`).toISOString() } : {}),
      ...(discEnd ? { endAt: new Date(`${discEnd}T23:59:59`).toISOString() } : {}),
      enabled: discEnabled,
      createdAt:
        safePromotions.automaticDiscounts.find((d) => d.id === editingDiscountId)
          ?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    const nextList = editingDiscountId
      ? safePromotions.automaticDiscounts.map((d) =>
          d.id === editingDiscountId ? nextRule : d
        )
      : [nextRule, ...safePromotions.automaticDiscounts];

    onChangePromotions({
      ...safePromotions,
      automaticDiscounts: nextList,
    });
    setDiscountModalOpen(false);
  };

  // ---------- Coupons Handlers ----------
  const openCreateCoupon = () => {
    setEditingCouponId(null);
    setCoupCode('');
    setCoupTitle('');
    setCoupType('fixed');
    setCoupValue('100');
    setCoupMinOrder('500');
    setCoupTotalLimit('');
    setCoupPerCustomerLimit('1');
    setCoupExpiry('');
    setCoupEnabled(true);
    setCoupError('');
    setCouponModalOpen(true);
  };

  const openEditCoupon = (coupon: CouponCodeRule) => {
    setEditingCouponId(coupon.id);
    setCoupCode(coupon.code);
    setCoupTitle(coupon.title ?? '');
    setCoupType(coupon.discountType);
    setCoupValue(String(coupon.value));
    setCoupMinOrder(String(coupon.minOrderAmount));
    setCoupTotalLimit(coupon.totalUsageLimit ? String(coupon.totalUsageLimit) : '');
    setCoupPerCustomerLimit(
      coupon.perCustomerLimit ? String(coupon.perCustomerLimit) : ''
    );
    setCoupExpiry(toDateInputValue(coupon.expiryAt));
    setCoupEnabled(coupon.enabled);
    setCoupError('');
    setCouponModalOpen(true);
  };

  const handleSaveCoupon = (e: FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const code = normalizeCouponCode(coupCode);
    const val = Number(coupValue);
    const minOrder = Math.max(0, Number(coupMinOrder) || 0);
    if (!code || code.length < 3) {
      setCoupError('Enter a coupon code (at least 3 characters, e.g. EID100).');
      return;
    }
    const duplicate = safePromotions.coupons.find(
      (c) => normalizeCouponCode(c.code) === code && c.id !== editingCouponId
    );
    if (duplicate) {
      setCoupError(`Coupon code "${code}" already exists.`);
      return;
    }
    if (!Number.isFinite(val) || val <= 0) {
      setCoupError('Enter a valid discount value greater than 0.');
      return;
    }
    if (coupType === 'percentage' && val > 95) {
      setCoupError('Percentage discount cannot exceed 95%.');
      return;
    }

    const totalLimit =
      coupTotalLimit.trim() && Number(coupTotalLimit) > 0
        ? Math.floor(Number(coupTotalLimit))
        : null;
    const perCustLimit =
      coupPerCustomerLimit.trim() && Number(coupPerCustomerLimit) > 0
        ? Math.floor(Number(coupPerCustomerLimit))
        : null;

    const nowIso = new Date().toISOString();
    const existing = safePromotions.coupons.find((c) => c.id === editingCouponId);
    const nextCoupon: CouponCodeRule = {
      id: editingCouponId ?? makePromoId('coup'),
      code,
      title: coupTitle.trim() || undefined,
      discountType: coupType,
      value: Math.round(val),
      minOrderAmount: Math.round(minOrder),
      totalUsageLimit: totalLimit,
      perCustomerLimit: perCustLimit,
      ...(coupExpiry
        ? { expiryAt: new Date(`${coupExpiry}T23:59:59`).toISOString() }
        : {}),
      enabled: coupEnabled,
      baseUsageCount: existing?.baseUsageCount ?? 0,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    const nextList = editingCouponId
      ? safePromotions.coupons.map((c) => (c.id === editingCouponId ? nextCoupon : c))
      : [nextCoupon, ...safePromotions.coupons];

    onChangePromotions({
      ...safePromotions,
      coupons: nextList,
    });
    setCouponModalOpen(false);
  };

  // ---------- Bundles Handlers ----------
  const bundleDraftRegularPrice = useMemo(() => {
    const map = new Map(products.map((p) => [p.id, p]));
    return bundProductIds.reduce((sum, id) => {
      const p = map.get(id);
      return p ? sum + resolveProductPrice(p, p.variants[0]) : sum;
    }, 0);
  }, [bundProductIds, products]);

  const openCreateBundle = () => {
    setEditingBundleId(null);
    setBundTitle('');
    setBundDesc('');
    setBundProductIds([]);
    setBundPrice('');
    setBundEnabled(true);
    setBundError('');
    setBundleModalOpen(true);
  };

  const openEditBundle = (bundle: ProductBundleCombo) => {
    setEditingBundleId(bundle.id);
    setBundTitle(bundle.title);
    setBundDesc(bundle.description ?? '');
    setBundProductIds(bundle.productIds);
    setBundPrice(String(bundle.bundlePrice));
    setBundEnabled(bundle.enabled);
    setBundError('');
    setBundleModalOpen(true);
  };

  const handleSaveBundle = (e: FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const title = bundTitle.trim();
    const offerPrice = Number(bundPrice);
    if (!title) {
      setBundError('Enter a bundle combo title.');
      return;
    }
    if (bundProductIds.length < 2) {
      setBundError('Select at least 2 products to form a bundle combo.');
      return;
    }
    if (!Number.isFinite(offerPrice) || offerPrice <= 0) {
      setBundError('Enter a valid Bundle Offer Price in ৳.');
      return;
    }

    const nowIso = new Date().toISOString();
    const nextBundle: ProductBundleCombo = {
      id: editingBundleId ?? makePromoId('bundle'),
      title,
      description: bundDesc.trim() || undefined,
      productIds: bundProductIds,
      bundlePrice: Math.round(offerPrice),
      enabled: bundEnabled,
      createdAt:
        safePromotions.bundles.find((b) => b.id === editingBundleId)?.createdAt ??
        nowIso,
      updatedAt: nowIso,
    };

    const nextList = editingBundleId
      ? safePromotions.bundles.map((b) => (b.id === editingBundleId ? nextBundle : b))
      : [nextBundle, ...safePromotions.bundles];

    onChangePromotions({
      ...safePromotions,
      bundles: nextList,
    });
    setBundleModalOpen(false);
  };

  // ---------- Flash Campaign Handlers ----------
  const openCreateFlash = () => {
    const startDefault = new Date();
    const endDefault = new Date(startDefault.getTime() + 24 * 60 * 60 * 1000);
    setEditingFlashId(null);
    setFlashTitle('');
    setFlashBanner('');
    setFlashType('percentage');
    setFlashValue('20');
    setFlashStart(toDatetimeLocalValue(startDefault.toISOString()));
    setFlashEnd(toDatetimeLocalValue(endDefault.toISOString()));
    setFlashEnabled(true);
    setFlashError('');
    setFlashModalOpen(true);
  };

  const openEditFlash = (campaign: FlashCampaignRule) => {
    setEditingFlashId(campaign.id);
    setFlashTitle(campaign.title);
    setFlashBanner(campaign.bannerText);
    setFlashType(campaign.discountType);
    setFlashValue(String(campaign.value));
    setFlashStart(toDatetimeLocalValue(campaign.startAt));
    setFlashEnd(toDatetimeLocalValue(campaign.endAt));
    setFlashEnabled(campaign.enabled);
    setFlashError('');
    setFlashModalOpen(true);
  };

  const handleSaveFlash = (e: FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const title = flashTitle.trim();
    const banner = flashBanner.trim() || `${title} — Limited Time Offer`;
    const val = Number(flashValue);
    const startMs = parsePromotionTimeMs(flashStart);
    const endMs = parsePromotionTimeMs(flashEnd);

    if (!title) {
      setFlashError('Enter a flash campaign title.');
      return;
    }
    if (!Number.isFinite(val) || val < 0) {
      setFlashError('Enter a valid campaign discount value.');
      return;
    }
    if (flashType === 'percentage' && val > 95) {
      setFlashError('Percentage discount cannot exceed 95%.');
      return;
    }
    if (!startMs || !endMs || endMs <= startMs) {
      setFlashError('End date/time must be later than start date/time.');
      return;
    }

    const nowIso = new Date().toISOString();
    const nextCampaign: FlashCampaignRule = {
      id: editingFlashId ?? makePromoId('flash'),
      title,
      bannerText: banner,
      discountType: flashType,
      value: Math.round(val),
      startAt: new Date(startMs).toISOString(),
      endAt: new Date(endMs).toISOString(),
      enabled: flashEnabled,
      createdAt:
        safePromotions.flashCampaigns.find((f) => f.id === editingFlashId)
          ?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    const nextList = editingFlashId
      ? safePromotions.flashCampaigns.map((f) =>
          f.id === editingFlashId ? nextCampaign : f
        )
      : [nextCampaign, ...safePromotions.flashCampaigns];

    onChangePromotions({
      ...safePromotions,
      flashCampaigns: nextList,
    });
    setFlashModalOpen(false);
  };

  const handleSaveShippingRule = (enabledOverride?: boolean) => {
    if (readOnly) return;
    const nextEnabled =
      typeof enabledOverride === 'boolean' ? enabledOverride : shipRule.enabled;
    const threshold = Math.max(0, Math.round(Number(shippingThresholdDraft) || 0));
    const fee = Math.max(0, Math.round(Number(shippingFeeDraft) || 0));
    onChangePromotions({
      ...safePromotions,
      freeShippingRule: {
        enabled: nextEnabled,
        thresholdAmount: threshold,
        standardShippingFee: fee,
      },
    });
    setShippingSavedNotice(true);
    window.setTimeout(() => setShippingSavedNotice(false), 2500);
  };

  // ---------- Computed Filtered Rows & KPIs ----------
  const filteredDiscounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return safePromotions.automaticDiscounts.filter((d) => {
      const status = resolveScheduleStatus(d, nowMs);
      if (!matchesTab(status)) return false;
      if (q && !d.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [safePromotions.automaticDiscounts, filterTab, query, nowMs]);

  const filteredCoupons = useMemo(() => {
    const q = query.trim().toLowerCase();
    return safePromotions.coupons.filter((c) => {
      const status = resolveCouponStatus(c, nowMs);
      if (!matchesTab(status)) return false;
      if (
        q &&
        !c.code.toLowerCase().includes(q) &&
        !(c.title ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [safePromotions.coupons, filterTab, query, nowMs]);

  const filteredBundles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return safePromotions.bundles.filter((b) => {
      const status: PromotionLifecycleStatus = b.enabled ? 'Active' : 'Paused';
      if (!matchesTab(status)) return false;
      if (q && !b.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [safePromotions.bundles, filterTab, query]);

  const filteredFlash = useMemo(() => {
    const q = query.trim().toLowerCase();
    return safePromotions.flashCampaigns.filter((f) => {
      const status = resolveScheduleStatus(f, nowMs);
      if (!matchesTab(status)) return false;
      if (
        q &&
        !f.title.toLowerCase().includes(q) &&
        !f.bannerText.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [safePromotions.flashCampaigns, filterTab, query, nowMs]);

  // ---------- Header Config Per Subtab ----------
  const headerMeta: Record<
    PromotionsSubtab,
    { title: string; subtitle: string; ctaLabel: string; onCta: () => void }
  > = {
    discounts: {
      title: 'Automatic Discounts',
      subtitle:
        'Apply automatic percentage or Taka discounts across products and collections without requiring a promo code.',
      ctaLabel: 'Create discount',
      onCta: openCreateDiscount,
    },
    coupons: {
      title: 'Coupons & Promo Codes',
      subtitle:
        'Create checkout vouchers with minimum order rules, usage limits, and live redemption tracking.',
      ctaLabel: 'Create coupon',
      onCta: openCreateCoupon,
    },
    bundles: {
      title: 'Bundles & Combos',
      subtitle:
        'Package 2 or more store products with special combo pricing synced to Inventory and Hubs.',
      ctaLabel: 'Create bundle',
      onCta: openCreateBundle,
    },
    'flash-campaigns': {
      title: 'Flash Campaigns',
      subtitle:
        'Schedule live countdown sales and configure storefront Free Delivery threshold rules.',
      ctaLabel: 'Create campaign',
      onCta: openCreateFlash,
    },
  };

  const currentMeta = headerMeta[subtab];

  const renderFilterToolbar = (placeholder: string) => (
    <div className="px-4 py-3 border-b border-[#EAEAEA] flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-1.5" role="tablist">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'scheduled', label: 'Scheduled' },
            { id: 'expired', label: 'Expired' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filterTab === tab.id}
            data-testid={`promo-filter-${tab.id}`}
            onClick={() => setFilterTab(tab.id)}
            className={`px-3 py-1 rounded-[7px] text-[12.5px] font-medium transition-colors cursor-pointer ${
              filterTab === tab.id
                ? 'bg-[#EAEAEA] text-[#1A1A1A] font-semibold'
                : 'text-[#616161] hover:text-[#1A1A1A] hover:bg-[#F7F7F7]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="relative w-full sm:w-[260px]">
        <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          data-testid="promo-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="w-full h-8 pl-8 pr-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
        />
      </div>
    </div>
  );

  // KPIs per subtab
  const activeDiscountsCount = safePromotions.automaticDiscounts.filter(
    (d) => resolveScheduleStatus(d, nowMs) === 'Active'
  ).length;
  const scheduledDiscountsCount = safePromotions.automaticDiscounts.filter(
    (d) => resolveScheduleStatus(d, nowMs) === 'Scheduled'
  ).length;
  const storeWideDiscountsCount = safePromotions.automaticDiscounts.filter(
    (d) => d.targetType === 'all'
  ).length;

  const activeCouponsCount = safePromotions.coupons.filter(
    (c) => resolveCouponStatus(c, nowMs) === 'Active'
  ).length;
  const totalCouponRedemptions = safePromotions.coupons.reduce(
    (sum, c) => sum + resolveCouponOrderUsage(c, orders).totalUsed,
    0
  );
  const expiredOrPausedCouponsCount = safePromotions.coupons.filter(
    (c) => resolveCouponStatus(c, nowMs) !== 'Active'
  ).length;

  const activeBundlesCount = safePromotions.bundles.filter((b) => b.enabled).length;
  const resolvedBundleStats = safePromotions.bundles
    .map((b) => resolveBundleDetails(b, products))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  const avgBundleSavingsPercent =
    resolvedBundleStats.length > 0
      ? Math.round(
          resolvedBundleStats.reduce((s, r) => s + r.savingsPercent, 0) /
            resolvedBundleStats.length
        )
      : 0;
  const maxBundleSavingsTaka =
    resolvedBundleStats.length > 0
      ? Math.max(...resolvedBundleStats.map((r) => r.savingsAmount))
      : 0;

  const liveFlashCount = safePromotions.flashCampaigns.filter(
    (f) => resolveScheduleStatus(f, nowMs) === 'Active'
  ).length;
  const scheduledFlashCount = safePromotions.flashCampaigns.filter(
    (f) => resolveScheduleStatus(f, nowMs) === 'Scheduled'
  ).length;

  return (
    <div className="space-y-4" data-testid={`cms-promotions-${subtab}`}>
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            {currentMeta.title}
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#616161]">{currentMeta.subtitle}</p>
        </div>

        {!readOnly && (
          <button
            type="button"
            data-testid={`create-${subtab}-btn`}
            onClick={currentMeta.onCta}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{currentMeta.ctaLabel}</span>
          </button>
        )}
      </div>

      {/* 4-Card KPI Strip */}
      {subtab === 'discounts' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Active discounts</span>
              <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
                Live
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {activeDiscountsCount}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              Auto-applied on product cards
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Total rules</span>
              <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#4B5563] text-[11px] font-medium">
                Catalog
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {safePromotions.automaticDiscounts.length}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              {scheduledDiscountsCount} scheduled upcoming
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Storewide rules</span>
              <span className="px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#005BD3] text-[11px] font-medium">
                Scope
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {storeWideDiscountsCount}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              Across {categories.length} collections
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Tracked products</span>
              <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
                Synced
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {products.length}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              Eligible for automatic markdown
            </p>
          </div>
        </div>
      )}

      {subtab === 'coupons' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Active coupons</span>
              <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
                Checkout
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {activeCouponsCount}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              Redeemable in bag &amp; checkout
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Total redemptions</span>
              <span className="px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#005BD3] text-[11px] font-medium">
                Orders
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {totalCouponRedemptions}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              Tracked across placed orders
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Total codes</span>
              <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#4B5563] text-[11px] font-medium">
                Library
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {safePromotions.coupons.length}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              {expiredOrPausedCouponsCount} paused or expired
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Min-order rules</span>
              <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] text-[11px] font-medium">
                Protected
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {safePromotions.coupons.filter((c) => c.minOrderAmount > 0).length}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              Cart minimum enforcement
            </p>
          </div>
        </div>
      )}

      {subtab === 'bundles' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Active combos</span>
              <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
                Live
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {activeBundlesCount}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              Shown on storefront &amp; product modals
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Avg bundle discount</span>
              <span className="px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#005BD3] text-[11px] font-medium">
                Savings
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {avgBundleSavingsPercent}%
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              Compared to single-item sum
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Best combo savings</span>
              <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
                BDT
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {formatBdt(maxBundleSavingsTaka)}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              Highest single-click customer saving
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#616161]">Total combos</span>
              <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#4B5563] text-[11px] font-medium">
                Hub synced
              </span>
            </div>
            <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
              {safePromotions.bundles.length}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[#616161]">
              Auto-deducts component hub stock
            </p>
          </div>
        </div>
      )}

      {subtab === 'flash-campaigns' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[#616161]">Live flash sales</span>
                <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
                  Active
                </span>
              </div>
              <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
                {liveFlashCount}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#616161]">
                Showing countdown banner live
              </p>
            </div>
            <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[#616161]">Scheduled</span>
                <span className="px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#005BD3] text-[11px] font-medium">
                  Upcoming
                </span>
              </div>
              <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
                {scheduledFlashCount}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#616161]">
                Auto-activates at start time
              </p>
            </div>
            <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[#616161]">Free shipping rule</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                    shipRule.enabled
                      ? 'bg-[#D1F7C4] text-[#008060]'
                      : 'bg-[#F3F4F6] text-[#4B5563]'
                  }`}
                >
                  {shipRule.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
                {formatBdt(shipRule.thresholdAmount)}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#616161]">
                Minimum order for ৳0 delivery
              </p>
            </div>
            <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[#616161]">Total campaigns</span>
                <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#4B5563] text-[11px] font-medium">
                  History
                </span>
              </div>
              <p className="mt-2 text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
                {safePromotions.flashCampaigns.length}
              </p>
              <p className="mt-0.5 text-[11.5px] text-[#616161]">
                Auto-hides banner upon expiry
              </p>
            </div>
          </div>

          {/* Dedicated Free Shipping Threshold Rule Card */}
          <section
            aria-label="Free Shipping Threshold Rule"
            data-testid="free-shipping-rule-card"
            className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-[9px] bg-[#E3F5EE] text-[#008060] flex items-center justify-center shrink-0">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-[14.5px] font-semibold text-[#1A1A1A]">
                      Free Shipping Threshold Rule
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        shipRule.enabled
                          ? 'bg-[#D1F7C4] text-[#008060]'
                          : 'bg-[#F3F4F6] text-[#4B5563]'
                      }`}
                    >
                      {shipRule.enabled ? 'Active on Storefront' : 'Paused'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[#616161]">
                    Automatically unlock Free Delivery (৳0) in Cart Drawer once a customer&apos;s bag reaches your minimum Taka threshold.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[12px] font-medium text-[#4A4A4A]">
                  {shipRule.enabled ? 'Enabled' : 'Disabled'}
                </span>
                <ActiveSwitch
                  checked={shipRule.enabled}
                  disabled={readOnly}
                  label="Enable Free Shipping threshold rule"
                  testId="free-shipping-toggle"
                  onToggle={() => handleSaveShippingRule(!shipRule.enabled)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end pt-3 border-t border-[#EFEFEF]">
              <div>
                <label
                  htmlFor="free-shipping-threshold-input"
                  className="block text-[11.5px] font-medium text-[#303030] mb-1"
                >
                  Minimum Cart Value for Free Delivery (৳)
                </label>
                <input
                  id="free-shipping-threshold-input"
                  data-testid="free-shipping-threshold-input"
                  type="number"
                  min={0}
                  disabled={readOnly}
                  value={shippingThresholdDraft}
                  onChange={(e) => setShippingThresholdDraft(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
              </div>
              <div>
                <label
                  htmlFor="standard-shipping-fee-input"
                  className="block text-[11.5px] font-medium text-[#303030] mb-1"
                >
                  Standard Delivery Fee Below Threshold (৳)
                </label>
                <input
                  id="standard-shipping-fee-input"
                  data-testid="standard-shipping-fee-input"
                  type="number"
                  min={0}
                  disabled={readOnly}
                  value={shippingFeeDraft}
                  onChange={(e) => setShippingFeeDraft(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
              </div>
              <div className="flex items-center gap-2.5 sm:justify-end">
                {shippingSavedNotice && (
                  <span
                    role="status"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#008060]"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Rule updated</span>
                  </span>
                )}
                {!readOnly && (
                  <button
                    type="button"
                    data-testid="save-free-shipping-btn"
                    onClick={() => handleSaveShippingRule()}
                    className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
                  >
                    Save Shipping Rule
                  </button>
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Main Management Table Card */}
      <div className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
        {subtab === 'discounts' && (
          <>
            {renderFilterToolbar('Search discounts...')}
            {filteredDiscounts.length === 0 ? (
              <div className="py-14 px-6 text-center">
                <Percent className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2.5" />
                <p className="text-[14.5px] font-medium text-[#1A1A1A]">
                  No automatic discounts yet
                </p>
                <p className="mt-1 text-[12.5px] text-[#616161]">
                  Create a storewide, collection, or product-specific automatic discount to mark down items live.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                      <th className="py-2.5 px-4 font-medium">Discount</th>
                      <th className="py-2.5 px-4 font-medium">Offer</th>
                      <th className="py-2.5 px-4 font-medium">Applies to</th>
                      <th className="py-2.5 px-4 font-medium">Schedule</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {filteredDiscounts.map((rule) => {
                      const status = resolveScheduleStatus(rule, nowMs);
                      const targetLabel =
                        rule.targetType === 'all'
                          ? 'All products'
                          : rule.targetType === 'category'
                          ? `Collection: ${
                              categories.find((c) => c.id === rule.targetCategory)?.label ??
                              rule.targetCategory
                            }`
                          : `${rule.targetProductIds?.length ?? 0} selected product(s)`;
                      return (
                        <tr
                          key={rule.id}
                          data-testid={`discount-row-${rule.id}`}
                          className="hover:bg-[#FAFAFA]"
                        >
                          <td className="py-3 px-4 font-semibold text-[#1A1A1A]">
                            {rule.title}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#008060] tabular-nums">
                            {rule.discountType === 'percentage'
                              ? `${rule.value}% OFF`
                              : `${formatBdt(rule.value)} OFF`}
                          </td>
                          <td className="py-3 px-4 text-[#4A4A4A]">{targetLabel}</td>
                          <td className="py-3 px-4 text-[#616161] text-[12px] tabular-nums">
                            {rule.startAt || rule.endAt
                              ? `${formatShortPromoDate(rule.startAt)} → ${formatShortPromoDate(
                                  rule.endAt
                                )}`
                              : 'Always on'}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <StatusBadge status={status} />
                              <ActiveSwitch
                                checked={rule.enabled}
                                disabled={readOnly}
                                label={`Toggle ${rule.title}`}
                                testId={`discount-toggle-${rule.id}`}
                                onToggle={() =>
                                  onChangePromotions({
                                    ...safePromotions,
                                    automaticDiscounts: safePromotions.automaticDiscounts.map(
                                      (d) =>
                                        d.id === rule.id
                                          ? {
                                              ...d,
                                              enabled: !d.enabled,
                                              updatedAt: new Date().toISOString(),
                                            }
                                          : d
                                    ),
                                  })
                                }
                              />
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {!readOnly && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Edit ${rule.title}`}
                                  onClick={() => openEditDiscount(rule)}
                                  className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] hover:bg-[#F5F5F5] text-[12px] font-medium text-[#303030] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                {confirmDeleteId === rule.id ? (
                                  <button
                                    type="button"
                                    data-testid={`confirm-delete-${rule.id}`}
                                    onClick={() => {
                                      onChangePromotions({
                                        ...safePromotions,
                                        automaticDiscounts:
                                          safePromotions.automaticDiscounts.filter(
                                            (d) => d.id !== rule.id
                                          ),
                                      });
                                      setConfirmDeleteId(null);
                                    }}
                                    className="h-7 px-2.5 rounded-[6px] bg-[#B91C1C] text-white text-[12px] font-medium cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Delete ${rule.title}`}
                                    onClick={() => setConfirmDeleteId(rule.id)}
                                    className="h-7 w-7 rounded-[6px] border border-red-200 hover:bg-red-50 text-red-700 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {subtab === 'coupons' && (
          <>
            {renderFilterToolbar('Search coupon code or title...')}
            {filteredCoupons.length === 0 ? (
              <div className="py-14 px-6 text-center">
                <Ticket className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2.5" />
                <p className="text-[14.5px] font-medium text-[#1A1A1A]">
                  No coupon codes created yet
                </p>
                <p className="mt-1 text-[12.5px] text-[#616161]">
                  Create promo codes like EID100 or GALLERY20 for checkout redemptions.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                      <th className="py-2.5 px-4 font-medium">Code</th>
                      <th className="py-2.5 px-4 font-medium">Discount</th>
                      <th className="py-2.5 px-4 font-medium">Min order</th>
                      <th className="py-2.5 px-4 font-medium">Times used</th>
                      <th className="py-2.5 px-4 font-medium">Expiry</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {filteredCoupons.map((coupon) => {
                      const status = resolveCouponStatus(coupon, nowMs);
                      const usage = resolveCouponOrderUsage(coupon, orders);
                      return (
                        <tr
                          key={coupon.id}
                          data-testid={`coupon-row-${coupon.code}`}
                          className="hover:bg-[#FAFAFA]"
                        >
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] bg-[#F1F1F1] border border-[#DFDFDF] font-mono text-[12px] font-semibold text-[#1A1A1A]">
                              <Tag className="w-3 h-3 text-[#4A4A4A]" />
                              {coupon.code}
                            </span>
                            {coupon.title && (
                              <p className="text-[11.5px] text-[#616161] mt-0.5">
                                {coupon.title}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#008060] tabular-nums">
                            {coupon.discountType === 'percentage'
                              ? `${coupon.value}% OFF`
                              : `${formatBdt(coupon.value)} OFF`}
                          </td>
                          <td className="py-3 px-4 text-[#4A4A4A] tabular-nums">
                            {coupon.minOrderAmount > 0
                              ? formatBdt(coupon.minOrderAmount)
                              : 'None'}
                          </td>
                          <td
                            data-testid={`coupon-usage-${coupon.code}`}
                            className="py-3 px-4 text-[#1A1A1A] tabular-nums"
                          >
                            <span className="font-semibold">{usage.totalUsed}</span>
                            {coupon.totalUsageLimit
                              ? ` / ${coupon.totalUsageLimit} limit`
                              : ' used'}
                            {coupon.perCustomerLimit && (
                              <span className="block text-[11px] text-[#616161]">
                                Max {coupon.perCustomerLimit}/customer
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#616161] text-[12px] tabular-nums">
                            {coupon.expiryAt
                              ? formatShortPromoDate(coupon.expiryAt)
                              : 'No expiry'}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <StatusBadge status={status} />
                              <ActiveSwitch
                                checked={coupon.enabled}
                                disabled={readOnly}
                                label={`Toggle coupon ${coupon.code}`}
                                testId={`coupon-toggle-${coupon.code}`}
                                onToggle={() =>
                                  onChangePromotions({
                                    ...safePromotions,
                                    coupons: safePromotions.coupons.map((c) =>
                                      c.id === coupon.id
                                        ? {
                                            ...c,
                                            enabled: !c.enabled,
                                            updatedAt: new Date().toISOString(),
                                          }
                                        : c
                                    ),
                                  })
                                }
                              />
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {!readOnly && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Edit ${coupon.code}`}
                                  onClick={() => openEditCoupon(coupon)}
                                  className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] hover:bg-[#F5F5F5] text-[12px] font-medium text-[#303030] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                {confirmDeleteId === coupon.id ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onChangePromotions({
                                        ...safePromotions,
                                        coupons: safePromotions.coupons.filter(
                                          (c) => c.id !== coupon.id
                                        ),
                                      });
                                      setConfirmDeleteId(null);
                                    }}
                                    className="h-7 px-2.5 rounded-[6px] bg-[#B91C1C] text-white text-[12px] font-medium cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Delete ${coupon.code}`}
                                    onClick={() => setConfirmDeleteId(coupon.id)}
                                    className="h-7 w-7 rounded-[6px] border border-red-200 hover:bg-red-50 text-red-700 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {subtab === 'bundles' && (
          <>
            {renderFilterToolbar('Search bundle deals...')}
            {filteredBundles.length === 0 ? (
              <div className="py-14 px-6 text-center">
                <Layers className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2.5" />
                <p className="text-[14.5px] font-medium text-[#1A1A1A]">
                  No bundles or combos configured yet
                </p>
                <p className="mt-1 text-[12.5px] text-[#616161]">
                  Group 2+ products into a one-click combo deal with automatic savings on the storefront.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                      <th className="py-2.5 px-4 font-medium">Bundle title</th>
                      <th className="py-2.5 px-4 font-medium">Included products</th>
                      <th className="py-2.5 px-4 font-medium">Regular total</th>
                      <th className="py-2.5 px-4 font-medium">Bundle price</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {filteredBundles.map((bundle) => {
                      const details = resolveBundleDetails(bundle, products);
                      const status: PromotionLifecycleStatus = bundle.enabled
                        ? 'Active'
                        : 'Paused';
                      return (
                        <tr
                          key={bundle.id}
                          data-testid={`bundle-row-${bundle.id}`}
                          className="hover:bg-[#FAFAFA]"
                        >
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#1A1A1A]">{bundle.title}</p>
                            {bundle.description && (
                              <p className="text-[11.5px] text-[#616161] truncate max-w-[240px]">
                                {bundle.description}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div className="flex -space-x-2">
                                {(details?.products ?? []).slice(0, 3).map((prod) => (
                                  <img
                                    key={prod.id}
                                    src={prod.image}
                                    alt={prod.name}
                                    className="w-7 h-7 rounded-md object-cover border border-white ring-1 ring-[#E3E3E3] bg-[#F7F7F7]"
                                  />
                                ))}
                              </div>
                              <span className="text-[12px] text-[#4A4A4A] truncate max-w-[200px]">
                                {details
                                  ? details.products.map((p) => p.name).join(' + ')
                                  : `${bundle.productIds.length} products`}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#616161] line-through tabular-nums">
                            {details ? formatBdt(details.regularPrice) : '—'}
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <span className="font-semibold text-[#1A1A1A]">
                              {formatBdt(bundle.bundlePrice)}
                            </span>
                            {details && details.savingsAmount > 0 && (
                              <span className="ml-2 px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
                                Save {formatBdt(details.savingsAmount)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <StatusBadge status={status} />
                              <ActiveSwitch
                                checked={bundle.enabled}
                                disabled={readOnly}
                                label={`Toggle bundle ${bundle.title}`}
                                testId={`bundle-toggle-${bundle.id}`}
                                onToggle={() =>
                                  onChangePromotions({
                                    ...safePromotions,
                                    bundles: safePromotions.bundles.map((b) =>
                                      b.id === bundle.id
                                        ? {
                                            ...b,
                                            enabled: !b.enabled,
                                            updatedAt: new Date().toISOString(),
                                          }
                                        : b
                                    ),
                                  })
                                }
                              />
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {!readOnly && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Edit ${bundle.title}`}
                                  onClick={() => openEditBundle(bundle)}
                                  className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] hover:bg-[#F5F5F5] text-[12px] font-medium text-[#303030] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                {confirmDeleteId === bundle.id ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onChangePromotions({
                                        ...safePromotions,
                                        bundles: safePromotions.bundles.filter(
                                          (b) => b.id !== bundle.id
                                        ),
                                      });
                                      setConfirmDeleteId(null);
                                    }}
                                    className="h-7 px-2.5 rounded-[6px] bg-[#B91C1C] text-white text-[12px] font-medium cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Delete ${bundle.title}`}
                                    onClick={() => setConfirmDeleteId(bundle.id)}
                                    className="h-7 w-7 rounded-[6px] border border-red-200 hover:bg-red-50 text-red-700 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {subtab === 'flash-campaigns' && (
          <>
            {renderFilterToolbar('Search flash campaigns...')}
            {filteredFlash.length === 0 ? (
              <div className="py-14 px-6 text-center">
                <Zap className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2.5" />
                <p className="text-[14.5px] font-medium text-[#1A1A1A]">
                  No flash campaigns scheduled
                </p>
                <p className="mt-1 text-[12.5px] text-[#616161]">
                  Launch a time-boxed campaign to display a live HH : MM : SS countdown bar and storewide flash pricing.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                      <th className="py-2.5 px-4 font-medium">Campaign</th>
                      <th className="py-2.5 px-4 font-medium">Discount</th>
                      <th className="py-2.5 px-4 font-medium">Window</th>
                      <th className="py-2.5 px-4 font-medium">Countdown</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {filteredFlash.map((campaign) => {
                      const status = resolveScheduleStatus(campaign, nowMs);
                      const endMs = parsePromotionTimeMs(campaign.endAt) ?? nowMs;
                      const countdown = formatCountdownHms(endMs - nowMs);
                      return (
                        <tr
                          key={campaign.id}
                          data-testid={`flash-row-${campaign.id}`}
                          className="hover:bg-[#FAFAFA]"
                        >
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#1A1A1A]">{campaign.title}</p>
                            <p className="text-[11.5px] text-[#616161] truncate max-w-[260px]">
                              {campaign.bannerText}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-medium text-[#008060] tabular-nums">
                            {campaign.value > 0
                              ? campaign.discountType === 'percentage'
                                ? `${campaign.value}% OFF`
                                : `${formatBdt(campaign.value)} OFF`
                              : 'Banner only'}
                          </td>
                          <td className="py-3 px-4 text-[12px] text-[#616161] tabular-nums">
                            {formatShortPromoDateTime(campaign.startAt)} →{' '}
                            {formatShortPromoDateTime(campaign.endAt)}
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] text-[#1A1A1A] tabular-nums">
                            {status === 'Active' ? countdown.formatted : '—'}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <StatusBadge status={status} />
                              <ActiveSwitch
                                checked={campaign.enabled}
                                disabled={readOnly}
                                label={`Toggle campaign ${campaign.title}`}
                                testId={`flash-toggle-${campaign.id}`}
                                onToggle={() =>
                                  onChangePromotions({
                                    ...safePromotions,
                                    flashCampaigns: safePromotions.flashCampaigns.map((f) =>
                                      f.id === campaign.id
                                        ? {
                                            ...f,
                                            enabled: !f.enabled,
                                            updatedAt: new Date().toISOString(),
                                          }
                                        : f
                                    ),
                                  })
                                }
                              />
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {!readOnly && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Edit ${campaign.title}`}
                                  onClick={() => openEditFlash(campaign)}
                                  className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] hover:bg-[#F5F5F5] text-[12px] font-medium text-[#303030] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                {confirmDeleteId === campaign.id ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onChangePromotions({
                                        ...safePromotions,
                                        flashCampaigns: safePromotions.flashCampaigns.filter(
                                          (f) => f.id !== campaign.id
                                        ),
                                      });
                                      setConfirmDeleteId(null);
                                    }}
                                    className="h-7 px-2.5 rounded-[6px] bg-[#B91C1C] text-white text-[12px] font-medium cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Delete ${campaign.title}`}
                                    onClick={() => setConfirmDeleteId(campaign.id)}
                                    className="h-7 w-7 rounded-[6px] border border-red-200 hover:bg-red-50 text-red-700 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create / Edit Automatic Discount Modal */}
      {discountModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Automatic Discount Rule"
          data-testid="discount-editor-modal"
          className="cms-modal-backdrop fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setDiscountModalOpen(false)}
        >
          <form
            onSubmit={handleSaveDiscount}
            onClick={(e) => e.stopPropagation()}
            className="cms-modal-panel w-full max-w-[520px] max-h-[90vh] overflow-y-auto rounded-[14px] border border-[#E3E3E3] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.22)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#1A1A1A]">
                {editingDiscountId ? 'Edit Automatic Discount' : 'Create Automatic Discount'}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setDiscountModalOpen(false)}
                className="w-8 h-8 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {discError && (
              <p className="px-3 py-2 rounded-[8px] bg-[#FDE2E1] text-[#8E1F1F] text-[12px] font-medium">
                {discError}
              </p>
            )}

            <div>
              <label className="block text-[12px] font-medium text-[#303030] mb-1">
                Discount Title
              </label>
              <input
                type="text"
                data-testid="discount-title-input"
                value={discTitle}
                onChange={(e) => setDiscTitle(e.target.value)}
                placeholder="e.g. Winter Jersey Sale"
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Discount Type
                </label>
                <select
                  data-testid="discount-type-select"
                  value={discType}
                  onChange={(e) => setDiscType(e.target.value as DiscountValueType)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px]"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (৳)</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Value ({discType === 'percentage' ? '%' : '৳'})
                </label>
                <input
                  type="number"
                  min={1}
                  data-testid="discount-value-input"
                  value={discValue}
                  onChange={(e) => setDiscValue(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#303030] mb-1">
                Applies To
              </label>
              <select
                data-testid="discount-target-select"
                value={discTarget}
                onChange={(e) => setDiscTarget(e.target.value as DiscountTargetType)}
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px]"
              >
                <option value="all">All Products</option>
                <option value="category">Specific Category / Collection</option>
                <option value="products">Specific Products</option>
              </select>
            </div>

            {discTarget === 'category' && (
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Select Collection
                </label>
                <select
                  data-testid="discount-category-select"
                  value={discCategory}
                  onChange={(e) => setDiscCategory(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {discTarget === 'products' && (
              <div>
                <span className="block text-[12px] font-medium text-[#303030] mb-1.5">
                  Select Products ({discProductIds.length} selected)
                </span>
                <div className="max-h-44 overflow-y-auto rounded-[8px] border border-[#D4D4D4] divide-y divide-[#F0F0F0]">
                  {products.map((prod) => {
                    const checked = discProductIds.includes(prod.id);
                    return (
                      <label
                        key={prod.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#FAFAFA] cursor-pointer text-[12.5px]"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setDiscProductIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== prod.id)
                                  : [...prev, prod.id]
                              )
                            }
                            className="accent-[#1A1A1A]"
                          />
                          <span className="truncate text-[#1A1A1A]">{prod.name}</span>
                        </span>
                        <span className="text-[#616161] tabular-nums shrink-0">
                          {formatBdt(prod.price)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Start Date (optional)
                </label>
                <input
                  type="date"
                  value={discStart}
                  onChange={(e) => setDiscStart(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  End Date (optional)
                </label>
                <input
                  type="date"
                  value={discEnd}
                  onChange={(e) => setDiscEnd(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-[13px] font-medium text-[#1A1A1A] cursor-pointer">
              <input
                type="checkbox"
                checked={discEnabled}
                onChange={(e) => setDiscEnabled(e.target.checked)}
                className="accent-[#1A1A1A]"
              />
              <span>Active immediately</span>
            </label>

            <div className="pt-2 border-t border-[#EAEAEA] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDiscountModalOpen(false)}
                className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] text-[12.5px] font-medium text-[#303030] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="save-discount-btn"
                className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
              >
                {editingDiscountId ? 'Save Changes' : 'Create Discount'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Coupon Modal */}
      {couponModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Coupon Rule"
          data-testid="coupon-editor-modal"
          className="cms-modal-backdrop fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setCouponModalOpen(false)}
        >
          <form
            onSubmit={handleSaveCoupon}
            onClick={(e) => e.stopPropagation()}
            className="cms-modal-panel w-full max-w-[520px] max-h-[90vh] overflow-y-auto rounded-[14px] border border-[#E3E3E3] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.22)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#1A1A1A]">
                {editingCouponId ? 'Edit Coupon Code' : 'Create Coupon Code'}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setCouponModalOpen(false)}
                className="w-8 h-8 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {coupError && (
              <p className="px-3 py-2 rounded-[8px] bg-[#FDE2E1] text-[#8E1F1F] text-[12px] font-medium">
                {coupError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Coupon Code
                </label>
                <input
                  type="text"
                  data-testid="coupon-code-input"
                  value={coupCode}
                  onChange={(e) => setCoupCode(e.target.value.toUpperCase())}
                  placeholder="e.g. EID100"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] font-mono text-[13px] uppercase"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Internal Label (optional)
                </label>
                <input
                  type="text"
                  value={coupTitle}
                  onChange={(e) => setCoupTitle(e.target.value)}
                  placeholder="e.g. Eid Campaign"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Discount Type
                </label>
                <select
                  data-testid="coupon-type-select"
                  value={coupType}
                  onChange={(e) => setCoupType(e.target.value as DiscountValueType)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px]"
                >
                  <option value="fixed">Fixed Amount (৳)</option>
                  <option value="percentage">Percentage (%)</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Discount Value ({coupType === 'percentage' ? '%' : '৳'})
                </label>
                <input
                  type="number"
                  min={1}
                  data-testid="coupon-value-input"
                  value={coupValue}
                  onChange={(e) => setCoupValue(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px] tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Min Order (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  data-testid="coupon-min-input"
                  value={coupMinOrder}
                  onChange={(e) => setCoupMinOrder(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Total Limit
                </label>
                <input
                  type="number"
                  min={1}
                  data-testid="coupon-total-limit-input"
                  value={coupTotalLimit}
                  onChange={(e) => setCoupTotalLimit(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Per Customer
                </label>
                <input
                  type="number"
                  min={1}
                  data-testid="coupon-customer-limit-input"
                  value={coupPerCustomerLimit}
                  onChange={(e) => setCoupPerCustomerLimit(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#303030] mb-1">
                Expiry Date (optional)
              </label>
              <input
                type="date"
                value={coupExpiry}
                onChange={(e) => setCoupExpiry(e.target.value)}
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px]"
              />
            </div>

            <label className="flex items-center gap-2 text-[13px] font-medium text-[#1A1A1A] cursor-pointer">
              <input
                type="checkbox"
                checked={coupEnabled}
                onChange={(e) => setCoupEnabled(e.target.checked)}
                className="accent-[#1A1A1A]"
              />
              <span>Coupon active for checkout</span>
            </label>

            <div className="pt-2 border-t border-[#EAEAEA] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCouponModalOpen(false)}
                className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] text-[12.5px] font-medium text-[#303030] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="save-coupon-btn"
                className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
              >
                {editingCouponId ? 'Save Changes' : 'Create Coupon'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Bundle Modal */}
      {bundleModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bundle Combo"
          data-testid="bundle-editor-modal"
          className="cms-modal-backdrop fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setBundleModalOpen(false)}
        >
          <form
            onSubmit={handleSaveBundle}
            onClick={(e) => e.stopPropagation()}
            className="cms-modal-panel w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-[14px] border border-[#E3E3E3] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.22)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#1A1A1A]">
                {editingBundleId ? 'Edit Bundle Combo' : 'Create Bundle Combo'}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setBundleModalOpen(false)}
                className="w-8 h-8 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {bundError && (
              <p className="px-3 py-2 rounded-[8px] bg-[#FDE2E1] text-[#8E1F1F] text-[12px] font-medium">
                {bundError}
              </p>
            )}

            <div>
              <label className="block text-[12px] font-medium text-[#303030] mb-1">
                Bundle Title
              </label>
              <input
                type="text"
                data-testid="bundle-title-input"
                value={bundTitle}
                onChange={(e) => setBundTitle(e.target.value)}
                placeholder="e.g. Table Tennis Match Starter Combo"
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#303030] mb-1">
                Short Tagline (optional)
              </label>
              <input
                type="text"
                value={bundDesc}
                onChange={(e) => setBundDesc(e.target.value)}
                placeholder="e.g. Complete bat & 3-star match ball kit"
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px]"
              />
            </div>

            <div>
              <span className="block text-[12px] font-medium text-[#303030] mb-1.5">
                Select 2+ Products ({bundProductIds.length} selected)
              </span>
              <div className="max-h-48 overflow-y-auto rounded-[8px] border border-[#D4D4D4] divide-y divide-[#F0F0F0]">
                {products.map((prod) => {
                  const checked = bundProductIds.includes(prod.id);
                  return (
                    <label
                      key={prod.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#FAFAFA] cursor-pointer text-[12.5px]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          data-testid={`bundle-product-checkbox-${prod.id}`}
                          checked={checked}
                          onChange={() =>
                            setBundProductIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== prod.id)
                                : [...prev, prod.id]
                            )
                          }
                          className="accent-[#1A1A1A]"
                        />
                        <span className="truncate text-[#1A1A1A]">{prod.name}</span>
                      </span>
                      <span className="text-[#616161] tabular-nums shrink-0">
                        {formatBdt(resolveProductPrice(prod, prod.variants[0]))}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-[10px] bg-[#F7F7F7] border border-[#E3E3E3] p-3">
              <div>
                <p className="text-[11px] font-medium text-[#616161]">
                  Regular Combined Price
                </p>
                <p className="text-[16px] font-semibold text-[#1A1A1A] tabular-nums mt-0.5">
                  {formatBdt(bundleDraftRegularPrice)}
                </p>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#303030] mb-1">
                  Bundle Offer Price (৳)
                </label>
                <input
                  type="number"
                  min={1}
                  data-testid="bundle-price-input"
                  value={bundPrice}
                  onChange={(e) => setBundPrice(e.target.value)}
                  placeholder={String(Math.max(100, Math.round(bundleDraftRegularPrice * 0.85)))}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] font-semibold tabular-nums"
                />
                {bundleDraftRegularPrice > 0 && Number(bundPrice) > 0 && (
                  <p className="mt-1 text-[11px] font-medium text-[#008060] tabular-nums">
                    Customer saves{' '}
                    {formatBdt(Math.max(0, bundleDraftRegularPrice - Number(bundPrice)))}
                  </p>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-[13px] font-medium text-[#1A1A1A] cursor-pointer">
              <input
                type="checkbox"
                checked={bundEnabled}
                onChange={(e) => setBundEnabled(e.target.checked)}
                className="accent-[#1A1A1A]"
              />
              <span>Display on live storefront</span>
            </label>

            <div className="pt-2 border-t border-[#EAEAEA] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBundleModalOpen(false)}
                className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] text-[12.5px] font-medium text-[#303030] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="save-bundle-btn"
                className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
              >
                {editingBundleId ? 'Save Changes' : 'Create Bundle'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Flash Campaign Modal */}
      {flashModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Flash Campaign"
          data-testid="flash-editor-modal"
          className="cms-modal-backdrop fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setFlashModalOpen(false)}
        >
          <form
            onSubmit={handleSaveFlash}
            onClick={(e) => e.stopPropagation()}
            className="cms-modal-panel w-full max-w-[520px] max-h-[90vh] overflow-y-auto rounded-[14px] border border-[#E3E3E3] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.22)] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#1A1A1A]">
                {editingFlashId ? 'Edit Flash Campaign' : 'Create Flash Campaign'}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setFlashModalOpen(false)}
                className="w-8 h-8 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {flashError && (
              <p className="px-3 py-2 rounded-[8px] bg-[#FDE2E1] text-[#8E1F1F] text-[12px] font-medium">
                {flashError}
              </p>
            )}

            <div>
              <label className="block text-[12px] font-medium text-[#303030] mb-1">
                Campaign Title
              </label>
              <input
                type="text"
                data-testid="flash-title-input"
                value={flashTitle}
                onChange={(e) => setFlashTitle(e.target.value)}
                placeholder="e.g. Weekend Court Flash Sale"
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#303030] mb-1">
                Top Storefront Banner Text
              </label>
              <input
                type="text"
                data-testid="flash-banner-input"
                value={flashBanner}
                onChange={(e) => setFlashBanner(e.target.value)}
                placeholder="e.g. FLASH SALE · 20% OFF ALL GEAR"
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Campaign Discount Type
                </label>
                <select
                  value={flashType}
                  onChange={(e) => setFlashType(e.target.value as DiscountValueType)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px]"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (৳)</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Value ({flashType === 'percentage' ? '%' : '৳'})
                </label>
                <input
                  type="number"
                  min={0}
                  data-testid="flash-value-input"
                  value={flashValue}
                  onChange={(e) => setFlashValue(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] text-[13px] tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  Start Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  data-testid="flash-start-input"
                  value={flashStart}
                  onChange={(e) => setFlashStart(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] text-[12.5px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#303030] mb-1">
                  End Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  data-testid="flash-end-input"
                  value={flashEnd}
                  onChange={(e) => setFlashEnd(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] text-[12.5px]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-[13px] font-medium text-[#1A1A1A] cursor-pointer">
              <input
                type="checkbox"
                checked={flashEnabled}
                onChange={(e) => setFlashEnabled(e.target.checked)}
                className="accent-[#1A1A1A]"
              />
              <span>Activate countdown banner during schedule window</span>
            </label>

            <div className="pt-2 border-t border-[#EAEAEA] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setFlashModalOpen(false)}
                className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] text-[12.5px] font-medium text-[#303030] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="save-flash-btn"
                className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
              >
                {editingFlashId ? 'Save Changes' : 'Launch Campaign'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
