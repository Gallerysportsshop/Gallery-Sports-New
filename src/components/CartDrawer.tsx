import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Gift,
  Minus,
  Plus,
  Printer,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CartItem,
  CheckoutFormErrors,
  CheckoutFormValues,
  DEFAULT_ADMIN_PRODUCT_STOCK,
  OrderConfirmation,
  ShopProduct,
  calculateCartWeightKg,
  formatTakaPrice,
  resolveCartItemMaxStock,
  validateCheckoutField,
  validateCheckoutForm,
} from '../data/shopData';
import {
  type CustomerOrderRecord,
  buildInitialStageDates,
  generateRandomOrderId,
  normalizeOrderId,
} from '../data/orderStatusCore';
import {
  BANGLADESH_DISTRICTS,
  DEFAULT_SHIPPING_SETTINGS,
  type ShippingLabelSettings,
  normalizeDistrictName,
  resolveZoneShippingFee,
} from '../data/ordersWorkflowLogic';
import {
  type PromotionsConfig,
  normalizeCouponCode,
  resolveCartSummaryWithPromotions,
  validateAndApplyCoupon,
} from '../data/promotionsLogic';
import { type CartDrawerSeoStep, buildProductImageAlt } from '../data/pageSeo';
import { normalizeOptionText } from '../data/cmsData';
import {
  type LoyaltyBalanceSummary,
  calculateLoyaltyEarnPoints,
  calculateMaxRedeemablePoints,
  formatLoyaltyEarnStatusLabel,
  formatPointsLabel,
  sanitizeRedeemPointsInput,
} from '../data/loyaltyLogic';
import { OrderInvoiceModal } from './CmsPrintableDocuments';
import { OrderStatusTrackerCard } from './OrderStatusTrackerCard';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  products?: readonly ShopProduct[];
  shippingSettings?: ShippingLabelSettings;
  initialContact?: Partial<CheckoutFormValues>;
  customerToken?: string | null;
  customerLoyalty?: LoyaltyBalanceSummary | null;
  onRefreshLoyalty?: () => Promise<void> | void;
  promotions?: PromotionsConfig;
  existingOrders?: readonly CustomerOrderRecord[];
  onClose: () => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onOrderComplete?: (
    confirmation: OrderConfirmation
  ) =>
    | Promise<{ ok: true; order: CustomerOrderRecord } | { ok: false; error: string }>
    | { ok: true; order: CustomerOrderRecord }
    | { ok: false; error: string }
    | void;
  onBrowseShop?: () => void;
  onOpenSearch?: () => void;
  onOpenCustomerPortal?: () => void;
  onOpenTrackOrder?: (orderId: string) => void;
  onTrackOrderById?: (
    orderId: string
  ) => Promise<{ ok: true; order: CustomerOrderRecord } | { ok: false; error: string }>;
  onDrawerStepChange?: (step: CartDrawerSeoStep) => void;
}

type DrawerStep = 'cart' | 'checkout' | 'confirmed';

type CheckoutLocationMode = 'loading' | 'pathao' | 'manual';

interface PathaoCityOption {
  id: number;
  name: string;
}

interface PathaoZoneOption {
  id: number;
  name: string;
}

interface PathaoAreaOption {
  id: number;
  name: string;
  homeDeliveryAvailable?: boolean;
}

const MANUAL_DISTRICT_OPTION_VALUE = '__manual_fallback__';

export function CartDrawer({
  isOpen,
  items,
  products,
  shippingSettings,
  initialContact,
  customerToken,
  customerLoyalty,
  onRefreshLoyalty,
  promotions,
  existingOrders = [],
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onOrderComplete,
  onBrowseShop,
  onOpenSearch,
  onOpenCustomerPortal,
  onOpenTrackOrder,
  onTrackOrderById,
  onDrawerStepChange,
}: CartDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('cart');
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);
  const [liveTrackedOrder, setLiveTrackedOrder] = useState<CustomerOrderRecord | null>(null);
  const [formValues, setFormValues] = useState<CheckoutFormValues>({
    fullName: initialContact?.fullName ?? '',
    email: initialContact?.email ?? '',
    phone: initialContact?.phone ?? '',
    address: initialContact?.address ?? '',
    area: '',
    zone: '',
    city: normalizeDistrictName(initialContact?.city ?? ''),
    cityId: undefined,
    zoneId: undefined,
    areaId: undefined,
    notes: '',
    paymentMethod: 'cod',
  });
  const [errors, setErrors] = useState<CheckoutFormErrors>({});
  const [touchedFields, setTouchedFields] = useState<Partial<Record<keyof CheckoutFormErrors, boolean>>>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [stockError, setStockError] = useState<string | null>(null);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [submitOrderError, setSubmitOrderError] = useState<string | null>(null);
  const [locationMode, setLocationMode] = useState<CheckoutLocationMode>('loading');
  const [pathaoCities, setPathaoCities] = useState<PathaoCityOption[]>([]);
  const [pathaoZones, setPathaoZones] = useState<PathaoZoneOption[]>([]);
  const [pathaoAreas, setPathaoAreas] = useState<PathaoAreaOption[]>([]);
  const [zonesLoading, setZonesLoading] = useState(false);
  const [areasLoading, setAreasLoading] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [citiesFetchFailed, setCitiesFetchFailed] = useState(false);
  const [manualUserOverride, setManualUserOverride] = useState(false);
  const [priceQuote, setPriceQuote] = useState<{
    status: 'idle' | 'loading' | 'ready' | 'fallback';
    cityId?: number;
    zoneId?: number;
    weightKg?: number;
    finalPrice?: number;
  }>({ status: 'idle' });
  const citiesAbortRef = useRef<AbortController | null>(null);
  const zonesAbortRef = useRef<AbortController | null>(null);
  const areasAbortRef = useRef<AbortController | null>(null);
  const priceAbortRef = useRef<AbortController | null>(null);
  const citiesLoadedOnceRef = useRef(false);
  const submittingOrderRef = useRef(false);
  const pendingRequestIdRef = useRef<string | null>(null);
  const formValuesRef = useRef(formValues);
  formValuesRef.current = formValues;

  const resetValidationState = () => {
    setErrors({});
    setTouchedFields({});
    setHasSubmitted(false);
    setStockError(null);
    setSubmitOrderError(null);
  };

  const getVisibleError = (field: keyof CheckoutFormErrors): string | undefined => {
    if (!touchedFields[field] && !hasSubmitted) return undefined;
    return errors[field];
  };
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [couponServerUsage, setCouponServerUsage] = useState<{
    totalUsed: number;
    customerUsed: number;
  } | null>(null);
  const [couponStatusError, setCouponStatusError] = useState<string | null>(null);
  const [isCheckingCoupon, setIsCheckingCoupon] = useState(false);
  const [redeemPointsInput, setRedeemPointsInput] = useState('');
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  const effectiveShippingSettings = shippingSettings ?? DEFAULT_SHIPPING_SETTINGS;
  const zoneShipping = resolveZoneShippingFee(formValues.city, effectiveShippingSettings);
  const cartWeightKg = useMemo(() => calculateCartWeightKg(items, products), [items, products]);
  const districtOptions =
    formValues.city && !BANGLADESH_DISTRICTS.includes(formValues.city)
      ? [formValues.city, ...BANGLADESH_DISTRICTS]
      : BANGLADESH_DISTRICTS;

  const hasCurrentPathaoQuote =
    locationMode === 'pathao' &&
    Boolean(formValues.cityId && formValues.zoneId) &&
    priceQuote.cityId === formValues.cityId &&
    priceQuote.zoneId === formValues.zoneId &&
    priceQuote.weightKg === cartWeightKg;

  const isPriceCalculating =
    step === 'checkout' &&
    locationMode === 'pathao' &&
    Boolean(formValues.cityId && formValues.zoneId) &&
    (!hasCurrentPathaoQuote || priceQuote.status === 'loading');

  const isDeliveryReady =
    locationMode === 'manual'
      ? zoneShipping.hasSelectedDistrict
      : locationMode === 'pathao'
      ? hasCurrentPathaoQuote &&
        (priceQuote.status === 'ready' || priceQuote.status === 'fallback')
      : false;

  const activeShippingFeeOverride =
    locationMode === 'pathao'
      ? hasCurrentPathaoQuote && priceQuote.status === 'ready' && typeof priceQuote.finalPrice === 'number'
        ? priceQuote.finalPrice
        : zoneShipping.hasSelectedDistrict
        ? zoneShipping.fee
        : 0
      : zoneShipping.hasSelectedDistrict
      ? zoneShipping.fee
      : 0;

  const activeShippingSource: 'pathao-api' | 'fallback' =
    locationMode === 'pathao' && hasCurrentPathaoQuote && priceQuote.status === 'ready'
      ? 'pathao-api'
      : 'fallback';

  const summary = resolveCartSummaryWithPromotions({
    items,
    promotions,
    appliedCouponCode: appliedCouponCode || undefined,
    customerEmail: formValues.email,
    customerPhone: formValues.phone,
    shippingFeeOverride: activeShippingFeeOverride,
    existingOrders,
    serverUsageOverride: couponServerUsage,
  });

  const netProductSubtotalBeforeLoyalty = Math.max(
    0,
    summary.subtotal - (summary.couponDiscount || 0)
  );
  const availableLoyaltyPoints = customerToken
    ? Math.max(0, Math.floor(customerLoyalty?.availablePoints ?? 0))
    : 0;
  const maxRedeemablePoints =
    customerToken && customerLoyalty?.storageReady !== false
      ? calculateMaxRedeemablePoints({
          availablePoints: availableLoyaltyPoints,
          productSubtotalAfterDiscounts: netProductSubtotalBeforeLoyalty,
        })
      : 0;
  const appliedRedeemPoints =
    customerToken && customerLoyalty?.storageReady !== false
      ? sanitizeRedeemPointsInput(redeemPointsInput, maxRedeemablePoints)
      : 0;
  const loyaltyDiscount = appliedRedeemPoints;
  const netProductPaidAfterLoyalty = Math.max(
    0,
    netProductSubtotalBeforeLoyalty - loyaltyDiscount
  );
  const estimatedPointsEarned = calculateLoyaltyEarnPoints(netProductPaidAfterLoyalty);
  const displayedGrandTotal = Math.max(0, summary.total - loyaltyDiscount);

  useEffect(() => {
    if (!isOpen || !initialContact) return;
    setFormValues((prev) => ({
      ...prev,
      fullName: prev.fullName || initialContact.fullName || '',
      email: prev.email || initialContact.email || '',
      phone: prev.phone || initialContact.phone || '',
      address: prev.address || initialContact.address || '',
      city: prev.city || normalizeDistrictName(initialContact.city ?? ''),
    }));
  }, [isOpen, initialContact]);

  const switchToManualFallback = useCallback(
    (notice: string, opts?: { fromUserChoice?: boolean; failed?: boolean }) => {
      zonesAbortRef.current?.abort();
      areasAbortRef.current?.abort();
      setZonesLoading(false);
      setAreasLoading(false);
      setPathaoZones([]);
      setPathaoAreas([]);
      setLocationMode('manual');
      setLocationNotice(notice);
      setManualUserOverride(Boolean(opts?.fromUserChoice));
      if (typeof opts?.failed === 'boolean') {
        setCitiesFetchFailed(opts.failed);
      }
      setFormValues((prev) => ({
        ...prev,
        city: opts?.fromUserChoice ? '' : normalizeDistrictName(prev.city),
        cityId: undefined,
        zone: '',
        zoneId: undefined,
        areaId: undefined,
      }));
      setErrors((prev) => {
        const next = { ...prev };
        delete next.zone;
        delete next.area;
        if (opts?.fromUserChoice) delete next.city;
        return next;
      });
      setTouchedFields((prev) => {
        const next = { ...prev };
        delete next.zone;
        delete next.area;
        if (opts?.fromUserChoice) delete next.city;
        return next;
      });
    },
    []
  );

  const loadPathaoZones = useCallback(
    async (cityId: number) => {
      zonesAbortRef.current?.abort();
      areasAbortRef.current?.abort();
      const controller = new AbortController();
      zonesAbortRef.current = controller;
      setZonesLoading(true);
      setAreasLoading(false);
      setPathaoZones([]);
      setPathaoAreas([]);

      try {
        const res = await fetch(`/api/pathao/zones?cityId=${encodeURIComponent(String(cityId))}`, {
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          zones?: PathaoZoneOption[];
        };
        if (controller.signal.aborted) return;
        const list = Array.isArray(data.zones)
          ? data.zones.filter((z) => typeof z?.id === 'number' && typeof z?.name === 'string' && z.name.trim())
          : [];
        if (!res.ok || !data.ok || list.length === 0) {
          switchToManualFallback(
            'Could not load zones for this city. Enter your district and area below to complete your COD order.',
            { failed: true }
          );
          return;
        }
        setPathaoZones(list);
      } catch {
        if (controller.signal.aborted) return;
        switchToManualFallback(
          'Could not load zones right now. Enter your district and area below to complete your COD order.',
          { failed: true }
        );
      } finally {
        if (!controller.signal.aborted) {
          setZonesLoading(false);
        }
      }
    },
    [switchToManualFallback]
  );

  const loadPathaoAreas = useCallback(async (zoneId: number) => {
    areasAbortRef.current?.abort();
    const controller = new AbortController();
    areasAbortRef.current = controller;
    setAreasLoading(true);
    setPathaoAreas([]);

    try {
      const res = await fetch(`/api/pathao/areas?zoneId=${encodeURIComponent(String(zoneId))}`, {
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        areas?: PathaoAreaOption[];
      };
      if (controller.signal.aborted) return;
      const list = Array.isArray(data.areas)
        ? data.areas.filter((a) => typeof a?.id === 'number' && typeof a?.name === 'string' && a.name.trim())
        : [];
      if (!res.ok || !data.ok) {
        // Keep city/zone dropdowns working and allow manual area entry
        setPathaoAreas([]);
        return;
      }
      setPathaoAreas(list);
    } catch {
      if (controller.signal.aborted) return;
      setPathaoAreas([]);
    } finally {
      if (!controller.signal.aborted) {
        setAreasLoading(false);
      }
    }
  }, []);

  const loadPathaoCities = useCallback(
    async (force = false) => {
      if (!force && citiesLoadedOnceRef.current && pathaoCities.length > 0) {
        setLocationMode('pathao');
        setLocationNotice(null);
        setManualUserOverride(false);
        setCitiesFetchFailed(false);
        return;
      }

      citiesAbortRef.current?.abort();
      const controller = new AbortController();
      citiesAbortRef.current = controller;
      setLocationMode('loading');
      setLocationNotice(null);
      setCitiesFetchFailed(false);
      setManualUserOverride(false);

      try {
        const res = await fetch('/api/pathao/cities', {
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          cities?: PathaoCityOption[];
        };
        if (controller.signal.aborted) return;
        const list = Array.isArray(data.cities)
          ? data.cities.filter((c) => typeof c?.id === 'number' && typeof c?.name === 'string' && c.name.trim())
          : [];
        if (!res.ok || !data.ok || list.length === 0) {
          citiesLoadedOnceRef.current = false;
          setPathaoCities([]);
          setCitiesFetchFailed(true);
          setLocationMode('manual');
          setLocationNotice(
            'Live city list is temporarily unavailable. Select your district and enter your area below to complete your COD order.'
          );
          return;
        }
        citiesLoadedOnceRef.current = true;
        setPathaoCities(list);
        setLocationMode('pathao');
        setLocationNotice(null);
        setCitiesFetchFailed(false);

        const currentForm = formValuesRef.current;
        const initialCityName = currentForm.cityId ? '' : currentForm.city.trim();
        const matchedCity = initialCityName
          ? list.find((c) => c.name.trim().toLowerCase() === initialCityName.toLowerCase())
          : undefined;
        if (matchedCity) {
          setFormValues((prev) => ({
            ...prev,
            city: matchedCity.name,
            cityId: matchedCity.id,
            zone: '',
            zoneId: undefined,
            area: '',
            areaId: undefined,
          }));
          void loadPathaoZones(matchedCity.id);
        }
      } catch {
        if (controller.signal.aborted) return;
        citiesLoadedOnceRef.current = false;
        setPathaoCities([]);
        setCitiesFetchFailed(true);
        setLocationMode('manual');
        setLocationNotice(
          'Live city list is temporarily unavailable. Select your district and enter your area below to complete your COD order.'
        );
      }
    },
    [loadPathaoZones, pathaoCities.length]
  );

  useEffect(() => {
    if (!isOpen || step !== 'checkout') return;
    if (manualUserOverride) return;
    if (citiesLoadedOnceRef.current && pathaoCities.length > 0 && locationMode === 'pathao') {
      return;
    }
    if (locationMode === 'manual' && citiesFetchFailed) return;
    void loadPathaoCities(false);
  }, [
    isOpen,
    step,
    manualUserOverride,
    pathaoCities.length,
    locationMode,
    citiesFetchFailed,
    loadPathaoCities,
  ]);

  useEffect(() => {
    if (!isOpen || step !== 'checkout' || locationMode !== 'pathao') return;
    const cityId = formValues.cityId;
    const zoneId = formValues.zoneId;
    if (!cityId || !zoneId) {
      priceAbortRef.current?.abort();
      setPriceQuote({ status: 'idle' });
      return;
    }

    if (
      priceQuote.cityId === cityId &&
      priceQuote.zoneId === zoneId &&
      priceQuote.weightKg === cartWeightKg &&
      (priceQuote.status === 'ready' || priceQuote.status === 'fallback')
    ) {
      return;
    }

    priceAbortRef.current?.abort();
    const controller = new AbortController();
    priceAbortRef.current = controller;
    setPriceQuote({ status: 'loading', cityId, zoneId, weightKg: cartWeightKg });

    const productById = new Map<string, ShopProduct>();
    for (const p of products ?? []) {
      productById.set(p.id, p);
    }
    const payloadItems = items.map((item) => {
      const prod = productById.get(item.productId);
      const rawW = Number(prod?.weight);
      const unitKg =
        Number.isFinite(rawW) && rawW > 0
          ? prod?.weightUnit === 'g'
            ? rawW / 1000
            : rawW
          : 0.5;
      return {
        productId: item.productId,
        quantity: item.quantity,
        weightKg: Math.round(unitKg * 100) / 100,
      };
    });

    void fetch('/api/pathao/price-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        recipientCityId: cityId,
        recipientZoneId: zoneId,
        itemWeight: cartWeightKg,
        items: payloadItems,
      }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          finalPrice?: number;
        };
        if (controller.signal.aborted) return;
        if (
          res.ok &&
          data.ok &&
          typeof data.finalPrice === 'number' &&
          Number.isFinite(data.finalPrice) &&
          data.finalPrice >= 0
        ) {
          setPriceQuote({
            status: 'ready',
            cityId,
            zoneId,
            weightKg: cartWeightKg,
            finalPrice: Math.round(data.finalPrice),
          });
          return;
        }
        setPriceQuote({ status: 'fallback', cityId, zoneId, weightKg: cartWeightKg });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setPriceQuote({ status: 'fallback', cityId, zoneId, weightKg: cartWeightKg });
      });

    return () => controller.abort();
  }, [
    isOpen,
    step,
    locationMode,
    formValues.cityId,
    formValues.zoneId,
    cartWeightKg,
    items,
    products,
    priceQuote.cityId,
    priceQuote.zoneId,
    priceQuote.weightKg,
    priceQuote.status,
  ]);

  useEffect(() => {
    if (!isOpen) {
      resetValidationState();
      citiesAbortRef.current?.abort();
      zonesAbortRef.current?.abort();
      areasAbortRef.current?.abort();
      priceAbortRef.current?.abort();
      setInvoiceModalOpen(false);
      // Reset back to cart step if reopening after confirmation
      if (step === 'confirmed') {
        const t = setTimeout(() => {
          setStep('cart');
          setConfirmation(null);
          setLiveTrackedOrder(null);
          setRedeemPointsInput('');
          pendingRequestIdRef.current = null;
        }, 250);
        return () => clearTimeout(t);
      }
      return;
    }
    if (customerToken && onRefreshLoyalty) {
      void onRefreshLoyalty();
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (invoiceModalOpen) {
          setInvoiceModalOpen(false);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, step, onClose, customerToken, onRefreshLoyalty, invoiceModalOpen]);

  useEffect(() => {
    return () => {
      citiesAbortRef.current?.abort();
      zonesAbortRef.current?.abort();
      areasAbortRef.current?.abort();
      priceAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!onDrawerStepChange) return;
    onDrawerStepChange(isOpen ? step : 'closed');
  }, [isOpen, step, onDrawerStepChange]);

  useEffect(() => {
    if (!onDrawerStepChange) return;
    return () => onDrawerStepChange('closed');
  }, [onDrawerStepChange]);

  useEffect(() => {
    if (!appliedCouponCode) return;
    const cleanEmail = formValues.email.trim();
    const cleanPhone = formValues.phone.trim();
    if (!cleanEmail && !cleanPhone) return;

    const controller = new AbortController();
    const params = new URLSearchParams({ code: appliedCouponCode });
    if (cleanEmail) params.set('email', cleanEmail);
    if (cleanPhone) params.set('phone', cleanPhone);

    void fetch(`/api/orders/coupon-usage?${params.toString()}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as {
          totalUsed?: number;
          customerUsed?: number;
        };
        if (typeof data.totalUsed === 'number') {
          setCouponServerUsage({
            totalUsed: data.totalUsed,
            customerUsed: Number(data.customerUsed ?? 0),
          });
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, [appliedCouponCode, formValues.email, formValues.phone]);

  const handleApplyCoupon = async () => {
    const clean = normalizeCouponCode(couponInput);
    if (!clean) {
      setCouponStatusError('Enter a promo code first.');
      return;
    }

    setIsCheckingCoupon(true);
    let serverUsage: { totalUsed: number; customerUsed: number } | null = null;
    try {
      const params = new URLSearchParams({ code: clean });
      if (formValues.email.trim()) params.set('email', formValues.email.trim());
      if (formValues.phone.trim()) params.set('phone', formValues.phone.trim());
      const res = await fetch(`/api/orders/coupon-usage?${params.toString()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as {
          totalUsed?: number;
          customerUsed?: number;
        };
        if (typeof data.totalUsed === 'number') {
          serverUsage = {
            totalUsed: data.totalUsed,
            customerUsed: Number(data.customerUsed ?? 0),
          };
        }
      }
    } catch {
      // Fallback to local validation if offline
    } finally {
      setIsCheckingCoupon(false);
    }

    const result = validateAndApplyCoupon(clean, {
      subtotal: summary.subtotal,
      promotions,
      customerEmail: formValues.email,
      customerPhone: formValues.phone,
      existingOrders,
      serverUsageOverride: serverUsage,
    });

    if (!result.valid) {
      setCouponStatusError(result.error ?? `Promo code "${clean}" cannot be applied.`);
      setAppliedCouponCode('');
      setCouponServerUsage(null);
      return;
    }

    setAppliedCouponCode(result.normalizedCode);
    setCouponServerUsage(serverUsage);
    setCouponStatusError(null);
    setCouponInput(result.normalizedCode);
  };

  const handleRemoveCoupon = () => {
    setAppliedCouponCode('');
    setCouponServerUsage(null);
    setCouponStatusError(null);
    setCouponInput('');
  };

  const handleFieldChange = (field: keyof CheckoutFormValues, value: string) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    const errorKey = field as keyof CheckoutFormErrors;
    if (touchedFields[errorKey] || hasSubmitted) {
      setErrors((prev) => ({
        ...prev,
        [errorKey]: validateCheckoutField(field, value),
      }));
    }
  };

  const handleFieldBlur = (field: keyof CheckoutFormValues) => {
    const errorKey = field as keyof CheckoutFormErrors;
    setTouchedFields((prev) => ({ ...prev, [errorKey]: true }));
    const rawValue = formValues[field];
    const valueStr = typeof rawValue === 'string' ? rawValue : '';
    const fieldError =
      field === 'area' && locationMode === 'pathao' && pathaoAreas.length === 0
        ? undefined
        : validateCheckoutField(field, valueStr);
    setErrors((prev) => ({ ...prev, [errorKey]: fieldError }));
  };

  const handlePathaoCityChange = (rawValue: string) => {
    if (rawValue === MANUAL_DISTRICT_OPTION_VALUE) {
      switchToManualFallback(
        'Switched to manual district entry. Select your district and enter your area below.',
        { fromUserChoice: true }
      );
      return;
    }

    const selectedCity = rawValue
      ? pathaoCities.find((c) => String(c.id) === rawValue)
      : undefined;

    setFormValues((prev) => ({
      ...prev,
      city: selectedCity?.name ?? '',
      cityId: selectedCity?.id,
      zone: '',
      zoneId: undefined,
      area: '',
      areaId: undefined,
    }));
    setPathaoZones([]);
    setPathaoAreas([]);
    setPriceQuote({ status: 'idle' });
    zonesAbortRef.current?.abort();
    areasAbortRef.current?.abort();
    priceAbortRef.current?.abort();

    setErrors((prev) => {
      const next = { ...prev };
      delete next.zone;
      delete next.area;
      if (touchedFields.city || hasSubmitted) {
        next.city = validateCheckoutField('city', selectedCity?.name ?? '');
      }
      return next;
    });
    setTouchedFields((prev) => {
      const next = { ...prev };
      delete next.zone;
      delete next.area;
      return next;
    });

    if (selectedCity) {
      void loadPathaoZones(selectedCity.id);
    }
  };

  const handlePathaoZoneChange = (rawValue: string) => {
    const selectedZone = rawValue
      ? pathaoZones.find((z) => String(z.id) === rawValue)
      : undefined;

    setFormValues((prev) => ({
      ...prev,
      zone: selectedZone?.name ?? '',
      zoneId: selectedZone?.id,
      area: '',
      areaId: undefined,
    }));
    setPathaoAreas([]);
    setPriceQuote({ status: 'idle' });
    areasAbortRef.current?.abort();
    priceAbortRef.current?.abort();

    setErrors((prev) => {
      const next = { ...prev };
      delete next.area;
      if (touchedFields.zone || hasSubmitted) {
        next.zone = validateCheckoutField('zone', selectedZone?.name ?? '');
      }
      return next;
    });
    setTouchedFields((prev) => {
      const next = { ...prev };
      delete next.area;
      return next;
    });

    if (selectedZone) {
      void loadPathaoAreas(selectedZone.id);
    }
  };

  const handlePathaoAreaChange = (rawValue: string) => {
    const selectedArea = rawValue
      ? pathaoAreas.find((a) => String(a.id) === rawValue)
      : undefined;

    setFormValues((prev) => ({
      ...prev,
      area: selectedArea?.name ?? '',
      areaId: selectedArea?.id,
    }));

    if (touchedFields.area || hasSubmitted) {
      setErrors((prev) => ({
        ...prev,
        area: validateCheckoutField('area', selectedArea?.name ?? ''),
      }));
    }
  };

  const createClientRequestId = () => {
    if (
      typeof globalThis.crypto !== 'undefined' &&
      typeof globalThis.crypto.randomUUID === 'function'
    ) {
      return `chk_${globalThis.crypto.randomUUID().replace(/-/g, '')}`;
    }
    return `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingOrderRef.current) return;
    setHasSubmitted(true);
    setSubmitOrderError(null);
    const isPathaoMode = locationMode === 'pathao';
    const validationValues: CheckoutFormValues = {
      ...formValues,
      zone: isPathaoMode ? formValues.zone ?? '' : undefined,
      area: isPathaoMode
        ? pathaoAreas.length > 0
          ? formValues.area ?? ''
          : undefined
        : formValues.area ?? '',
    };
    const validation = validateCheckoutForm(validationValues);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    if (products && products.length > 0) {
      const overStockItem = items.find((item) => {
        const maxStock = resolveCartItemMaxStock(item, products);
        return maxStock !== null && item.quantity > maxStock;
      });
      if (overStockItem) {
        const maxStock = resolveCartItemMaxStock(overStockItem, products) ?? 0;
        setStockError(
          `${overStockItem.name} only has ${maxStock} unit${maxStock === 1 ? '' : 's'} left in stock. Please reduce the quantity in your bag.`
        );
        return;
      }
    }
    setStockError(null);

    if (appliedCouponCode && summary.couponError) {
      setCouponStatusError(summary.couponError);
      return;
    }

    const cleanCity = formValues.city.trim();
    const cleanZone = formValues.zone?.trim() ?? '';
    const cleanArea = formValues.area?.trim() ?? '';
    const clientRequestId = pendingRequestIdRef.current ?? createClientRequestId();
    pendingRequestIdRef.current = clientRequestId;

    const deliveryMethod =
      activeShippingSource === 'pathao-api'
        ? 'Pathao Express'
        : zoneShipping.isInsideDhaka
        ? 'Inside Dhaka'
        : 'Outside Dhaka';

    const displayItems = [...items];
    const requestConfirmation: OrderConfirmation = {
      orderId: generateRandomOrderId(),
      clientRequestId,
      customerName: formValues.fullName.trim(),
      email: formValues.email.trim(),
      phone: formValues.phone.trim(),
      address: formValues.address.trim(),
      ...(cleanArea ? { area: cleanArea } : {}),
      ...(cleanZone ? { zone: cleanZone } : {}),
      city: cleanCity,
      ...(isPathaoMode && formValues.cityId ? { pathaoCityId: formValues.cityId } : {}),
      ...(isPathaoMode && formValues.zoneId ? { pathaoZoneId: formValues.zoneId } : {}),
      ...(isPathaoMode && formValues.areaId ? { pathaoAreaId: formValues.areaId } : {}),
      ...(formValues.notes?.trim() ? { notes: formValues.notes.trim() } : {}),
      paymentMethod: 'cod',
      channel: 'Online Store',
      paymentStatus: 'Pending',
      fulfillmentStatus: 'Unfulfilled',
      deliveryMethod,
      items: displayItems,
      subtotal: summary.subtotal,
      shipping: summary.shipping,
      shippingSource: activeShippingSource,
      shippingWeightKg: cartWeightKg,
      total: displayedGrandTotal,
      ...(appliedRedeemPoints > 0 ? { redeemPoints: appliedRedeemPoints } : {}),
      ...(summary.appliedCouponCode && summary.couponDiscount > 0
        ? {
            couponCode: summary.appliedCouponCode,
            couponDiscount: summary.couponDiscount,
            discountAmount: summary.couponDiscount,
            discountLabel: `Code: ${summary.appliedCouponCode}`,
          }
        : {}),
      placedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    };

    if (!onOrderComplete) {
      setSubmitOrderError('Order service is unavailable right now. Please try again.');
      return;
    }

    submittingOrderRef.current = true;
    setIsSubmittingOrder(true);
    try {
      const result = await onOrderComplete(requestConfirmation);
      if (!result || !result.ok) {
        setSubmitOrderError(
          result && !result.ok
            ? result.error
            : 'Unable to confirm your order right now. Please try again.'
        );
        return;
      }

      const serverOrder = result.order;
      const confirmedPayload: OrderConfirmation = {
        ...requestConfirmation,
        orderId: normalizeOrderId(serverOrder.orderId),
        placedAt: serverOrder.placedAt || requestConfirmation.placedAt,
        subtotal: serverOrder.subtotal,
        shipping: serverOrder.shipping,
        total: serverOrder.total,
        loyaltyPointsEarned: serverOrder.loyaltyPointsEarned,
        loyaltyPointsRedeemed: serverOrder.loyaltyPointsRedeemed,
        loyaltyDiscount: serverOrder.loyaltyDiscount,
        loyaltyEarnStatus: serverOrder.loyaltyEarnStatus,
        loyaltyRedeemStatus: serverOrder.loyaltyRedeemStatus,
        loyaltyBalanceAfterOrder: serverOrder.loyaltyBalanceAfterOrder,
        items: displayItems,
      };
      pendingRequestIdRef.current = null;
      setConfirmation(confirmedPayload);
      setLiveTrackedOrder(serverOrder);
      resetValidationState();
      handleRemoveCoupon();
      setRedeemPointsInput('');
      onClearCart();
      setStep('confirmed');
    } catch {
      setSubmitOrderError(
        'Network error while saving your order. Please check your connection and try again.'
      );
    } finally {
      submittingOrderRef.current = false;
      setIsSubmittingOrder(false);
    }
  };

  const confirmedOrderRecord = useMemo<CustomerOrderRecord | null>(() => {
    if (!confirmation) return null;
    const targetId = normalizeOrderId(confirmation.orderId);
    if (liveTrackedOrder && normalizeOrderId(liveTrackedOrder.orderId) === targetId) {
      return liveTrackedOrder;
    }
    const existingMatch = existingOrders?.find(
      (ord) => normalizeOrderId(ord.orderId) === targetId
    );
    if (existingMatch) {
      return existingMatch;
    }
    const { stageDates, estimatedDelivery } = buildInitialStageDates();
    return {
      ...confirmation,
      orderId: targetId,
      status: 'Order Placed',
      stageDates,
      estimatedDelivery,
    };
  }, [confirmation, liveTrackedOrder, existingOrders]);

  // Poll live order status while the confirmation screen stays open so scene/text/timeline advance automatically
  useEffect(() => {
    if (!isOpen || step !== 'confirmed' || !confirmation || !onTrackOrderById) return;
    if (confirmedOrderRecord?.status === 'Delivered') return;
    let active = true;
    const orderId = confirmation.orderId;

    const poll = async () => {
      try {
        const res = await onTrackOrderById(orderId);
        if (active && res.ok) {
          setLiveTrackedOrder(res.order);
        }
      } catch {
        // Keep current optimistic/cached order state silently
      }
    };

    const initialTimer = window.setTimeout(() => {
      void poll();
    }, 2000);
    const intervalId = window.setInterval(() => {
      void poll();
    }, 12000);

    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [isOpen, step, confirmation, onTrackOrderById, confirmedOrderRecord?.status]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[70] flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag and Checkout">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />

          {/* Slide-over Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-[460px] h-full bg-white text-[#0A0A0A] shadow-2xl flex flex-col will-change-transform"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-black/10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {step === 'checkout' && (
                  <button
                    type="button"
                    aria-label="Back to shopping bag"
                    onClick={() => setStep('cart')}
                    className="w-9 h-9 rounded-full bg-[#F4F6F8] hover:bg-[#FFFE54] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h2 className="text-[22px] font-medium tracking-[-0.025em]">
                  {step === 'cart' && `Your Bag (${summary.itemCount})`}
                  {step === 'checkout' && 'Checkout Details'}
                  {step === 'confirmed' && 'Order Confirmed'}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close bag drawer"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#F4F6F8] hover:bg-black/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div
              className={`flex-1 overflow-y-auto ${
                step === 'confirmed' ? 'px-3 sm:px-4 py-5 bg-[#F5F5F3]' : 'px-6 py-6'
              }`}
            >
              {step === 'confirmed' && confirmation && confirmedOrderRecord ? (
                <div className="space-y-4 pb-2" data-testid="checkout-order-confirmation">
                  <div className="px-2 pt-1 text-center">
                    <div className="w-10 h-10 rounded-full bg-[#FFFE54] text-[#0A0A0A] mx-auto flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <p
                      data-testid="checkout-confirm-order-id"
                      className="mt-2.5 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#0A0A0A]/65 tabular-nums"
                    >
                      Order #{confirmedOrderRecord.orderId} · {confirmation.placedAt}
                    </p>
                    <h3
                      data-testid="checkout-confirm-heading"
                      className="mt-1 text-[22px] font-medium leading-[1.18] tracking-[-0.025em] text-[#0A0A0A]"
                    >
                      Thank you, {confirmation.customerName}.
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-[1.5] text-[#0A0A0A]/70">
                      {confirmation.email ? (
                        <>
                          Receipt prepared for{' '}
                          <span className="font-medium text-[#0A0A0A]">{confirmation.email}</span> ·
                          shipping to{' '}
                        </>
                      ) : (
                        <>Shipping to </>
                      )}
                      <span className="font-medium text-[#0A0A0A]">
                        {confirmation.address}, {confirmation.city}
                      </span>
                      .
                    </p>
                  </div>

                  {/* Exact full Gear in Motion animation UI (live real order stage) */}
                  <OrderStatusTrackerCard order={confirmedOrderRecord} />

                  {/* Clear Customer Actions */}
                  <div className="flex flex-col sm:flex-row gap-2.5 px-1">
                    {(onOpenTrackOrder || onOpenCustomerPortal) && (
                      <button
                        type="button"
                        data-testid="checkout-confirm-track-order"
                        onClick={() => {
                          onClose();
                          if (onOpenTrackOrder) {
                            onOpenTrackOrder(confirmedOrderRecord.orderId);
                          } else if (onOpenCustomerPortal) {
                            onOpenCustomerPortal();
                          }
                        }}
                        className="flex-1 h-11 px-4 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Track order
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="checkout-confirm-continue-shopping"
                      onClick={() => (onBrowseShop ? onBrowseShop() : onClose())}
                      className="flex-1 h-11 px-4 rounded-full bg-white hover:bg-[#ECECE9] border border-black/15 text-[#0A0A0A] text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Continue shopping
                    </button>
                    <button
                      type="button"
                      data-testid="checkout-confirm-close"
                      onClick={onClose}
                      className="h-11 px-4 rounded-full bg-transparent hover:bg-black/5 text-[#0A0A0A]/75 text-[13.5px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Close
                    </button>
                  </div>

                  <div className="rounded-2xl bg-white border border-black/8 p-4 sm:p-5 space-y-3 mx-1">
                    <p className="text-[13px] font-medium text-[#0A0A0A]">Order Summary</p>
                    <div className="space-y-2.5">
                      {confirmation.items.map((item) => (
                        <div key={item.key} className="flex items-center gap-3 text-[13px]">
                          <div className="w-11 h-11 rounded-lg bg-[#F4F6F8] overflow-hidden shrink-0 border border-black/5">
                            <img
                              src={item.image}
                              alt={buildProductImageAlt({
                                name: item.name,
                                variant: item.variant,
                              })}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[#0A0A0A] font-medium truncate">{item.name}</p>
                            <p className="text-[12px] text-[#0A0A0A]/70 truncate">
                              {item.variant} · Qty: {item.quantity}
                            </p>
                          </div>
                          <span className="font-medium tabular-nums shrink-0">
                            {formatTakaPrice(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-black/10 space-y-1.5 text-[13px] tabular-nums">
                      <div className="flex items-center justify-between text-[#0A0A0A]/75">
                        <span>Subtotal</span>
                        <span>{formatTakaPrice(confirmation.subtotal)}</span>
                      </div>
                      {confirmation.couponCode && (confirmation.couponDiscount ?? 0) > 0 && (
                        <div className="flex items-center justify-between text-[#008060] font-medium">
                          <span>Promo Code ({confirmation.couponCode})</span>
                          <span>-{formatTakaPrice(confirmation.couponDiscount ?? 0)}</span>
                        </div>
                      )}
                      {(confirmation.loyaltyPointsRedeemed ?? 0) > 0 && (
                        <div
                          data-testid="confirm-loyalty-redeemed"
                          className="flex items-center justify-between text-[#008060] font-medium"
                        >
                          <span>
                            Points redeemed: -{confirmation.loyaltyPointsRedeemed}{' '}
                            {confirmation.loyaltyPointsRedeemed === 1 ? 'point' : 'points'} (
                            {formatTakaPrice(confirmation.loyaltyDiscount ?? confirmation.loyaltyPointsRedeemed ?? 0)}{' '}
                            discount)
                          </span>
                          <span>
                            -{formatTakaPrice(confirmation.loyaltyDiscount ?? confirmation.loyaltyPointsRedeemed ?? 0)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-[#0A0A0A]/75">
                        <span>Delivery ({resolveZoneShippingFee(confirmation.city, effectiveShippingSettings).zoneLabel})</span>
                        <span>
                          {confirmation.shipping === 0
                            ? `FREE (${formatTakaPrice(0)})`
                            : formatTakaPrice(confirmation.shipping)}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-black/10 flex items-center justify-between text-[15px] font-medium">
                        <span>
                          {confirmation.paymentMethod === 'cod'
                            ? 'Grand Total (Cash on Delivery)'
                            : 'Total Paid (Card)'}
                        </span>
                        <span>{formatTakaPrice(confirmation.total)}</span>
                      </div>
                      <div
                        data-testid="confirm-loyalty-summary"
                        className="mt-2.5 pt-2.5 border-t border-black/10 space-y-1 text-[12px] text-[#0A0A0A]/80"
                      >
                        <p>
                          Points earned from this order:{' '}
                          <span className="font-semibold text-[#0A0A0A]">
                            +{Math.max(0, Math.floor(confirmedOrderRecord.loyaltyPointsEarned ?? confirmation.loyaltyPointsEarned ?? 0))}{' '}
                            {(confirmedOrderRecord.loyaltyPointsEarned ?? confirmation.loyaltyPointsEarned ?? 0) === 1 ? 'point' : 'points'}
                          </span>{' '}
                          <span className="text-[#0A0A0A]/60">
                            ({formatLoyaltyEarnStatusLabel(confirmedOrderRecord.loyaltyEarnStatus ?? confirmation.loyaltyEarnStatus)})
                          </span>
                        </p>
                        {typeof (confirmedOrderRecord.loyaltyBalanceAfterOrder ?? confirmation.loyaltyBalanceAfterOrder) === 'number' && (
                          <p>
                            Total loyalty balance:{' '}
                            <span className="font-semibold text-[#0A0A0A]">
                              {formatPointsLabel(
                                (confirmedOrderRecord.loyaltyBalanceAfterOrder ?? confirmation.loyaltyBalanceAfterOrder) as number
                              )}
                            </span>
                          </p>
                        )}
                      </div>
                      <div className="pt-2">
                        <button
                          type="button"
                          data-testid="checkout-confirm-print-invoice"
                          onClick={() => setInvoiceModalOpen(true)}
                          className="w-full h-9 px-3.5 rounded-xl border border-black/15 bg-[#F4F6F8] hover:bg-[#FFFE54] text-[#0A0A0A] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Invoice</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <div className="w-14 h-14 rounded-full bg-[#F4F6F8] flex items-center justify-center text-[#0A0A0A]/60">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <h3 className="mt-4 text-[20px] font-medium tracking-[-0.02em]">
                    Your bag is empty
                  </h3>
                  <p className="mt-1.5 text-[14px] text-[#0A0A0A]/70 max-w-[260px]">
                    Explore jerseys, court accessories, indoor sets, and outdoor match gear.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => (onBrowseShop ? onBrowseShop() : onClose())}
                      className="px-5 py-2.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[14px] font-medium transition-colors cursor-pointer"
                    >
                      Browse products
                    </button>
                    {onOpenSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSearch();
                        }}
                        className="px-5 py-2.5 rounded-full bg-[#F4F6F8] hover:bg-black/10 text-[#0A0A0A] text-[14px] font-medium transition-colors cursor-pointer"
                      >
                        Quick Search
                      </button>
                    )}
                  </div>
                </div>
              ) : step === 'cart' ? (
                <div className="space-y-5">
                  {/* Dynamic Free Delivery Progress Strip */}
                  <div
                    data-testid="free-shipping-progress-card"
                    className="rounded-2xl bg-[#F4F6F8] p-4"
                  >
                    <p className="text-[13px] text-[#0A0A0A]/80 tabular-nums">
                      {!summary.freeShippingEnabled
                        ? zoneShipping.hasSelectedDistrict
                          ? `Delivery fee (${
                              zoneShipping.isInsideDhaka
                                ? 'Inside Dhaka, Gazipur & Narayanganj'
                                : zoneShipping.zoneLabel
                            }): ${formatTakaPrice(summary.shipping)}`
                          : 'Delivery charge is calculated at checkout based on city, zone, and weight.'
                        : summary.isFreeShippingUnlocked
                        ? `Free Delivery unlocked (${formatTakaPrice(0)})!`
                        : `Add ${formatTakaPrice(summary.freeShippingRemaining)} more to unlock Free Delivery (orders of ${formatTakaPrice(summary.freeShippingThreshold)} or more)!`}
                    </p>
                    {summary.freeShippingEnabled && (
                      <div className="mt-2.5 h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                        <div
                          className="h-full bg-[#FFFE54] rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              summary.freeShippingThreshold > 0
                                ? Math.round(
                                    (summary.afterDiscountSubtotal / summary.freeShippingThreshold) *
                                      100
                                  )
                                : 100
                            )}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Line Items */}
                  <div className="divide-y divide-black/10">
                    {items.map((item) => {
                      const maxStock = products
                        ? resolveCartItemMaxStock(item, products)
                        : DEFAULT_ADMIN_PRODUCT_STOCK;
                      const atStockLimit = item.quantity >= maxStock;
                      return (
                        <div key={item.key} className="py-4 flex gap-4">
                          <div className="w-20 h-20 rounded-xl bg-[#F4F6F8] overflow-hidden shrink-0">
                            <img
                              src={item.image}
                              alt={buildProductImageAlt({
                                name: item.name,
                                variant: item.variant,
                              })}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h4 className="text-[15px] font-medium tracking-[-0.01em] truncate">
                                    {item.name}
                                  </h4>
                                  {item.discountBadge && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[12px] font-semibold">
                                      {item.discountBadge}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[12.5px] text-[#0A0A0A]/70 mt-0.5">
                                  {normalizeOptionText(`Option: ${item.variant.trim()}`)}
                                </p>
                                {item.bundleItems && item.bundleItems.length > 0 && (
                                  <p className="text-[12px] text-[#0A0A0A]/70 mt-0.5">
                                    Combo includes {item.bundleItems.length} products
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove ${item.name} (${item.variant})`}
                                onClick={() => onRemoveItem(item.key)}
                                className="text-[#0A0A0A]/65 hover:text-red-600 p-1 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <div className="inline-flex items-center rounded-full border border-black/15 bg-white">
                                  <button
                                    type="button"
                                    aria-label={`Decrease quantity of ${item.name}`}
                                    onClick={() => {
                                      setStockError(null);
                                      onUpdateQuantity(item.key, -1);
                                    }}
                                    className="w-7 h-7 flex items-center justify-center text-[#0A0A0A] hover:bg-black/5 rounded-l-full cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="px-2.5 text-[13px] font-medium tabular-nums">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Increase quantity of ${item.name}`}
                                    disabled={atStockLimit}
                                    title={
                                      atStockLimit
                                        ? `Maximum available stock (${maxStock}) reached`
                                        : undefined
                                    }
                                    onClick={() => {
                                      if (atStockLimit) return;
                                      onUpdateQuantity(item.key, 1);
                                    }}
                                    className="w-7 h-7 flex items-center justify-center text-[#0A0A0A] hover:bg-black/5 rounded-r-full cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                {atStockLimit && (
                                  <span
                                    data-testid={`cart-stock-limit-${item.productId}`}
                                    className="text-[12px] font-medium text-[#0A0A0A]/70 tabular-nums"
                                  >
                                    Max {maxStock}
                                  </span>
                                )}
                              </div>

                              <div className="text-right tabular-nums">
                                {item.originalPrice && item.originalPrice > item.price && (
                                  <span className="mr-1.5 text-[12px] text-[#0A0A0A]/65 line-through">
                                    {formatTakaPrice(item.originalPrice * item.quantity)}
                                  </span>
                                )}
                                <span className="text-[15px] font-medium">
                                  {formatTakaPrice(item.price * item.quantity)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <form id="shop-checkout-form" onSubmit={handlePlaceOrder} noValidate className="space-y-4">
                  {/* Itemised Order Summary */}
                  <div
                    data-testid="checkout-order-summary"
                    className="rounded-2xl bg-[#F4F6F8] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-[13px] font-medium text-[#0A0A0A]">
                        Order Summary ({summary.itemCount} {summary.itemCount === 1 ? 'item' : 'items'})
                      </p>
                      <button
                        type="button"
                        onClick={() => setStep('cart')}
                        className="text-[12px] font-medium text-[#01233E] hover:underline cursor-pointer"
                      >
                        Edit bag
                      </button>
                    </div>
                    <div className="divide-y divide-black/10">
                      {items.map((item) => (
                        <div key={item.key} className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-white overflow-hidden shrink-0 border border-black/5">
                            <img
                              src={item.image}
                              alt={buildProductImageAlt({
                                name: item.name,
                                variant: item.variant,
                              })}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[13px] font-medium text-[#0A0A0A] truncate">
                              {item.name}
                            </p>
                            <p className="text-[12px] text-[#0A0A0A]/70 truncate">
                              {item.variant} · Qty: {item.quantity}
                            </p>
                          </div>
                          <div className="text-right tabular-nums shrink-0">
                            {item.originalPrice && item.originalPrice > item.price && (
                              <span className="block text-[12px] text-[#0A0A0A]/65 line-through">
                                {formatTakaPrice(item.originalPrice * item.quantity)}
                              </span>
                            )}
                            <span className="text-[13px] font-medium text-[#0A0A0A]">
                              {formatTakaPrice(item.price * item.quantity)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {stockError && (
                    <p
                      data-testid="checkout-stock-error"
                      className="text-[12px] text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5"
                    >
                      {stockError}
                    </p>
                  )}

                  <div>
                    <label htmlFor="checkout-name" className="block text-[13px] font-medium mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      placeholder="Enter your full name"
                      value={formValues.fullName}
                      onChange={(e) => handleFieldChange('fullName', e.target.value)}
                      onBlur={() => handleFieldBlur('fullName')}
                      aria-invalid={getVisibleError('fullName') ? true : undefined}
                      className={`w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border focus:outline-none focus:ring-2 ${
                        getVisibleError('fullName')
                          ? 'border-red-500 focus:ring-red-500'
                          : 'border-black/5 focus:ring-[#01233E]'
                      }`}
                    />
                    {getVisibleError('fullName') && (
                      <p className="mt-1 text-[12px] text-red-600">{getVisibleError('fullName')}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="checkout-email" className="block text-[13px] font-medium mb-1.5">
                        Email
                      </label>
                      <input
                        id="checkout-email"
                        type="email"
                        placeholder="you@example.com"
                        value={formValues.email}
                        onChange={(e) => handleFieldChange('email', e.target.value)}
                        onBlur={() => handleFieldBlur('email')}
                        aria-invalid={getVisibleError('email') ? true : undefined}
                        className={`w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border focus:outline-none focus:ring-2 ${
                          getVisibleError('email')
                            ? 'border-red-500 focus:ring-red-500'
                            : 'border-black/5 focus:ring-[#01233E]'
                        }`}
                      />
                      {getVisibleError('email') && (
                        <p data-testid="checkout-email-error" className="mt-1 text-[12px] text-red-600">
                          {getVisibleError('email')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="checkout-phone" className="block text-[13px] font-medium mb-1.5">
                        Phone Number
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        inputMode="numeric"
                        placeholder="01711223344"
                        value={formValues.phone}
                        onChange={(e) => handleFieldChange('phone', e.target.value)}
                        onBlur={() => handleFieldBlur('phone')}
                        aria-invalid={getVisibleError('phone') ? true : undefined}
                        className={`w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border focus:outline-none focus:ring-2 ${
                          getVisibleError('phone')
                            ? 'border-red-500 focus:ring-red-500'
                            : 'border-black/5 focus:ring-[#01233E]'
                        }`}
                      />
                      {getVisibleError('phone') && (
                        <p data-testid="checkout-phone-error" className="mt-1 text-[12px] text-red-600">
                          {getVisibleError('phone')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="checkout-address" className="block text-[13px] font-medium mb-1.5">
                      Full Street Address
                    </label>
                    <input
                      id="checkout-address"
                      type="text"
                      placeholder="House, road, flat, or landmark"
                      value={formValues.address}
                      onChange={(e) => handleFieldChange('address', e.target.value)}
                      onBlur={() => handleFieldBlur('address')}
                      aria-invalid={getVisibleError('address') ? true : undefined}
                      className={`w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border focus:outline-none focus:ring-2 ${
                        getVisibleError('address')
                          ? 'border-red-500 focus:ring-red-500'
                          : 'border-black/5 focus:ring-[#01233E]'
                      }`}
                    />
                    {getVisibleError('address') && (
                      <p className="mt-1 text-[12px] text-red-600">{getVisibleError('address')}</p>
                    )}
                  </div>

                  {locationMode === 'loading' ? (
                    <div className="space-y-3.5" data-testid="checkout-location-loading">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label htmlFor="checkout-city" className="block text-[13px] font-medium mb-1.5">
                            City
                          </label>
                          <select
                            id="checkout-city"
                            data-testid="checkout-district-select"
                            disabled
                            value=""
                            className="w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] text-[#0A0A0A]/55 border border-black/5 cursor-wait"
                          >
                            <option value="">Loading cities...</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="checkout-zone" className="block text-[13px] font-medium mb-1.5">
                            Zone
                          </label>
                          <select
                            id="checkout-zone"
                            data-testid="checkout-zone-select"
                            disabled
                            value=""
                            className="w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] text-[#0A0A0A]/55 border border-black/5 cursor-not-allowed"
                          >
                            <option value="">Select a city first</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label htmlFor="checkout-area" className="block text-[13px] font-medium mb-1.5">
                          Area
                        </label>
                        <select
                          id="checkout-area"
                          data-testid="checkout-area-select"
                          disabled
                          value=""
                          className="w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] text-[#0A0A0A]/55 border border-black/5 cursor-not-allowed"
                        >
                          <option value="">Select a zone first</option>
                        </select>
                      </div>
                    </div>
                  ) : locationMode === 'pathao' ? (
                    <div className="space-y-3.5" data-testid="checkout-location-pathao">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label htmlFor="checkout-city" className="block text-[13px] font-medium mb-1.5">
                            City
                          </label>
                          <select
                            id="checkout-city"
                            data-testid="checkout-district-select"
                            value={formValues.cityId ? String(formValues.cityId) : ''}
                            onChange={(e) => handlePathaoCityChange(e.target.value)}
                            onBlur={() => handleFieldBlur('city')}
                            aria-invalid={getVisibleError('city') ? true : undefined}
                            className={`w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border focus:outline-none focus:ring-2 ${
                              getVisibleError('city')
                                ? 'border-red-500 focus:ring-red-500'
                                : 'border-black/5 focus:ring-[#01233E]'
                            }`}
                          >
                            <option value="">Select your city</option>
                            {pathaoCities.map((city) => (
                              <option key={city.id} value={String(city.id)}>
                                {city.name}
                              </option>
                            ))}
                            <option value={MANUAL_DISTRICT_OPTION_VALUE}>
                              My district is not listed
                            </option>
                          </select>
                          {getVisibleError('city') && (
                            <p className="mt-1 text-[12px] text-red-600">{getVisibleError('city')}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="checkout-zone" className="block text-[13px] font-medium mb-1.5">
                            Zone
                          </label>
                          <select
                            id="checkout-zone"
                            data-testid="checkout-zone-select"
                            disabled={!formValues.cityId || zonesLoading}
                            value={formValues.zoneId ? String(formValues.zoneId) : ''}
                            onChange={(e) => handlePathaoZoneChange(e.target.value)}
                            onBlur={() => handleFieldBlur('zone')}
                            aria-invalid={getVisibleError('zone') ? true : undefined}
                            className={`w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border focus:outline-none focus:ring-2 disabled:opacity-65 disabled:cursor-not-allowed ${
                              getVisibleError('zone')
                                ? 'border-red-500 focus:ring-red-500'
                                : 'border-black/5 focus:ring-[#01233E]'
                            }`}
                          >
                            <option value="">
                              {!formValues.cityId
                                ? 'Select a city first'
                                : zonesLoading
                                ? 'Loading zones...'
                                : 'Select your zone'}
                            </option>
                            {pathaoZones.map((zone) => (
                              <option key={zone.id} value={String(zone.id)}>
                                {zone.name}
                              </option>
                            ))}
                          </select>
                          {getVisibleError('zone') && (
                            <p data-testid="checkout-zone-error" className="mt-1 text-[12px] text-red-600">
                              {getVisibleError('zone')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="checkout-area" className="block text-[13px] font-medium mb-1.5">
                          Area
                          {formValues.zoneId && !areasLoading && pathaoAreas.length === 0 && (
                            <span className="text-[#0A0A0A]/50 font-normal"> (Optional)</span>
                          )}
                        </label>
                        {formValues.zoneId && !areasLoading && pathaoAreas.length === 0 ? (
                          <input
                            id="checkout-area"
                            data-testid="checkout-area-input"
                            type="text"
                            placeholder="Enter area or landmark (optional)"
                            value={formValues.area ?? ''}
                            onChange={(e) => handleFieldChange('area', e.target.value)}
                            className="w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                          />
                        ) : (
                          <select
                            id="checkout-area"
                            data-testid="checkout-area-select"
                            disabled={!formValues.zoneId || areasLoading}
                            value={formValues.areaId ? String(formValues.areaId) : ''}
                            onChange={(e) => handlePathaoAreaChange(e.target.value)}
                            onBlur={() => handleFieldBlur('area')}
                            aria-invalid={getVisibleError('area') ? true : undefined}
                            className={`w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border focus:outline-none focus:ring-2 disabled:opacity-65 disabled:cursor-not-allowed ${
                              getVisibleError('area')
                                ? 'border-red-500 focus:ring-red-500'
                                : 'border-black/5 focus:ring-[#01233E]'
                            }`}
                          >
                            <option value="">
                              {!formValues.zoneId
                                ? 'Select a zone first'
                                : areasLoading
                                ? 'Loading areas...'
                                : 'Select your area'}
                            </option>
                            {pathaoAreas.map((area) => (
                              <option key={area.id} value={String(area.id)}>
                                {area.name}
                              </option>
                            ))}
                          </select>
                        )}
                        {getVisibleError('area') && (
                          <p data-testid="checkout-area-error" className="mt-1 text-[12px] text-red-600">
                            {getVisibleError('area')}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3" data-testid="checkout-location-manual">
                      {locationNotice && (
                        <div
                          data-testid="checkout-location-notice"
                          className="rounded-xl bg-[#F4F6F8] border border-black/10 px-3.5 py-2.5 text-[12px] text-[#0A0A0A]/75 flex flex-wrap items-center justify-between gap-2"
                        >
                          <span>{locationNotice}</span>
                          {manualUserOverride && pathaoCities.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setManualUserOverride(false);
                                setLocationNotice(null);
                                setLocationMode('pathao');
                                setFormValues((prev) => ({
                                  ...prev,
                                  city: '',
                                  cityId: undefined,
                                  zone: '',
                                  zoneId: undefined,
                                  areaId: undefined,
                                }));
                              }}
                              className="text-[#01233E] font-medium hover:underline cursor-pointer shrink-0"
                            >
                              Use city list
                            </button>
                          ) : citiesFetchFailed ? (
                            <button
                              type="button"
                              onClick={() => void loadPathaoCities(true)}
                              className="text-[#01233E] font-medium hover:underline cursor-pointer shrink-0"
                            >
                              Retry city list
                            </button>
                          ) : null}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label htmlFor="checkout-city" className="block text-[13px] font-medium mb-1.5">
                            District / City
                          </label>
                          <select
                            id="checkout-city"
                            data-testid="checkout-district-select"
                            value={formValues.city}
                            onChange={(e) => handleFieldChange('city', e.target.value)}
                            onBlur={() => handleFieldBlur('city')}
                            aria-invalid={getVisibleError('city') ? true : undefined}
                            className={`w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border focus:outline-none focus:ring-2 ${
                              getVisibleError('city')
                                ? 'border-red-500 focus:ring-red-500'
                                : 'border-black/5 focus:ring-[#01233E]'
                            }`}
                          >
                            <option value="">Select your district</option>
                            {districtOptions.map((district) => (
                              <option key={district} value={district}>
                                {district}
                              </option>
                            ))}
                          </select>
                          {getVisibleError('city') && (
                            <p className="mt-1 text-[12px] text-red-600">{getVisibleError('city')}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="checkout-area" className="block text-[13px] font-medium mb-1.5">
                            Zone / Area / Thana
                          </label>
                          <input
                            id="checkout-area"
                            data-testid="checkout-area-input"
                            type="text"
                            placeholder="e.g. Mirpur 10, Banani, Dhanmondi"
                            value={formValues.area ?? ''}
                            onChange={(e) => handleFieldChange('area', e.target.value)}
                            onBlur={() => handleFieldBlur('area')}
                            aria-invalid={getVisibleError('area') ? true : undefined}
                            className={`w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border focus:outline-none focus:ring-2 ${
                              getVisibleError('area')
                                ? 'border-red-500 focus:ring-red-500'
                                : 'border-black/5 focus:ring-[#01233E]'
                            }`}
                          />
                          {getVisibleError('area') && (
                            <p data-testid="checkout-area-error" className="mt-1 text-[12px] text-red-600">
                              {getVisibleError('area')}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor="checkout-notes" className="block text-[13px] font-medium mb-1.5">
                      Delivery Instruction / Note <span className="text-[#0A0A0A]/50 font-normal">(Optional)</span>
                    </label>
                    <input
                      id="checkout-notes"
                      data-testid="checkout-notes-input"
                      type="text"
                      placeholder="e.g. Call before arriving, leave at reception"
                      value={formValues.notes ?? ''}
                      onChange={(e) => handleFieldChange('notes', e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#F4F6F8] text-[14px] border border-black/5 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                    />
                  </div>

                  <div>
                    <span className="block text-[13px] font-medium mb-2">Payment Method</span>
                    <div className="grid grid-cols-1 gap-2.5">
                      <button
                        type="button"
                        data-testid="payment-method-cod"
                        aria-pressed={true}
                        onClick={() => handleFieldChange('paymentMethod', 'cod')}
                        className="h-11 rounded-xl text-[13px] font-medium border bg-[#01233E] text-white border-[#01233E] cursor-pointer"
                      >
                        Cash on Delivery
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>

            {/* Footer Totals & Primary CTA */}
            {step === 'confirmed' ? (
              <div className="p-6 border-t border-black/10">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full h-12 rounded-full bg-[#FFFE54] hover:bg-[#FFFE54] text-[#0A0A0A] text-[14px] font-medium transition-colors cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            ) : (
              items.length > 0 && (
                <div className="p-6 border-t border-black/10 bg-[#F4F6F8]/60 space-y-4">
                  {/* Promo / Coupon Code Input */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="cart-coupon-input"
                      className="flex items-center gap-1.5 text-[12px] font-medium text-[#0A0A0A]/75"
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>Promo / Coupon Code</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="cart-coupon-input"
                        data-testid="coupon-code-input"
                        type="text"
                        placeholder="Promo code"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                          if (couponStatusError) setCouponStatusError(null);
                        }}
                        className="flex-1 h-9 px-3 rounded-xl bg-white border border-black/15 text-[13px] font-medium uppercase tracking-wide text-[#0A0A0A] placeholder:normal-case placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                      />
                      {summary.appliedCouponCode ? (
                        <button
                          type="button"
                          data-testid="remove-coupon-btn"
                          onClick={handleRemoveCoupon}
                          className="h-9 px-3.5 rounded-xl border border-black/15 bg-white hover:bg-black/5 text-[12.5px] font-medium text-[#0A0A0A] cursor-pointer shrink-0"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="apply-coupon-btn"
                          disabled={isCheckingCoupon}
                          onClick={() => void handleApplyCoupon()}
                          className="h-9 px-4 rounded-xl bg-[#0A0A0A] hover:bg-[#01233E] text-white text-[12.5px] font-medium cursor-pointer shrink-0 disabled:opacity-60"
                        >
                          {isCheckingCoupon ? 'Checking...' : 'Apply'}
                        </button>
                      )}
                    </div>
                    {(couponStatusError || summary.couponError) && (
                      <p
                        data-testid="coupon-error-msg"
                        className="text-[12px] text-red-600 font-medium"
                      >
                        {couponStatusError ?? summary.couponError}
                      </p>
                    )}
                    {summary.appliedCouponCode && summary.couponDiscount > 0 && (
                      <p
                        data-testid="coupon-applied-msg"
                        className="text-[12px] text-[#008060] font-medium"
                      >
                        Code &ldquo;{summary.appliedCouponCode}&rdquo; applied (-
                        {formatTakaPrice(summary.couponDiscount)})
                      </p>
                    )}
                  </div>

                  {/* Loyalty Points Redemption */}
                  {step === 'checkout' && (
                    <div
                      data-testid="checkout-loyalty-box"
                      className="rounded-xl bg-white border border-black/10 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#0A0A0A]">
                          <Gift className="w-3.5 h-3.5" />
                          <span>Loyalty Points</span>
                        </span>
                        {customerToken && customerLoyalty?.storageReady !== false ? (
                          <span className="text-[#0A0A0A]/70 tabular-nums">
                            Available: {formatPointsLabel(availableLoyaltyPoints)} ({formatTakaPrice(availableLoyaltyPoints)})
                          </span>
                        ) : !customerToken ? (
                          onOpenCustomerPortal && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenCustomerPortal();
                              }}
                              className="text-[12px] font-medium text-[#01233E] underline underline-offset-2 cursor-pointer"
                            >
                              Sign in to redeem
                            </button>
                          )
                        ) : (
                          <span className="text-[#0A0A0A]/55">Temporarily unavailable</span>
                        )}
                      </div>

                      {customerToken && customerLoyalty?.storageReady !== false && (
                        maxRedeemablePoints > 0 ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={maxRedeemablePoints}
                              step={1}
                              data-testid="checkout-loyalty-redeem-input"
                              placeholder={`0 – ${maxRedeemablePoints}`}
                              value={redeemPointsInput}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === '') {
                                  setRedeemPointsInput('');
                                  return;
                                }
                                const clamped = sanitizeRedeemPointsInput(raw, maxRedeemablePoints);
                                setRedeemPointsInput(String(clamped));
                              }}
                              className="flex-1 h-9 px-3 rounded-xl bg-white border border-black/15 text-[13px] font-medium text-[#0A0A0A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                            />
                            <button
                              type="button"
                              data-testid="checkout-loyalty-use-max"
                              onClick={() => setRedeemPointsInput(String(maxRedeemablePoints))}
                              className="h-9 px-3 rounded-xl border border-black/15 bg-[#F4F6F8] hover:bg-[#FFFE54] text-[12px] font-medium text-[#0A0A0A] cursor-pointer shrink-0"
                            >
                              Use max
                            </button>
                            {appliedRedeemPoints > 0 && (
                              <button
                                type="button"
                                onClick={() => setRedeemPointsInput('')}
                                className="h-9 px-2.5 rounded-xl border border-black/15 bg-white hover:bg-black/5 text-[12px] font-medium text-[#0A0A0A]/75 cursor-pointer shrink-0"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        ) : (
                          <p className="text-[11.5px] text-[#0A0A0A]/60">
                            No points available to redeem on this order yet. 1 point = ৳1 discount.
                          </p>
                        )
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5 text-[14px] tabular-nums">
                    <div className="flex items-center justify-between text-[#0A0A0A]/75">
                      <span>Subtotal</span>
                      <span>{formatTakaPrice(summary.subtotal)}</span>
                    </div>
                    {summary.automaticOrBundleSavings > 0 && (
                      <div className="flex items-center justify-between text-[#008060] text-[13px]">
                        <span>Deal &amp; Combo Savings</span>
                        <span>-{formatTakaPrice(summary.automaticOrBundleSavings)}</span>
                      </div>
                    )}
                    {summary.appliedCouponCode && summary.couponDiscount > 0 && (
                      <div
                        data-testid="cart-coupon-discount-row"
                        className="flex items-center justify-between text-[#008060] font-medium"
                      >
                        <span>Coupon (Code: {summary.appliedCouponCode})</span>
                        <span>- {formatTakaPrice(summary.couponDiscount)}</span>
                      </div>
                    )}
                    {appliedRedeemPoints > 0 && (
                      <div
                        data-testid="cart-loyalty-discount-row"
                        className="flex items-center justify-between text-[#008060] font-medium"
                      >
                        <span>
                          Points redeemed (-{appliedRedeemPoints} {appliedRedeemPoints === 1 ? 'pt' : 'pts'})
                        </span>
                        <span>- {formatTakaPrice(loyaltyDiscount)}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[#0A0A0A]/75">
                      <span>
                        {step === 'checkout' && isDeliveryReady
                          ? activeShippingSource === 'pathao-api'
                            ? 'Delivery'
                            : `Delivery (${
                                zoneShipping.isInsideDhaka
                                  ? 'Inside Dhaka, Gazipur & Narayanganj'
                                  : zoneShipping.zoneLabel
                              })`
                          : 'Delivery'}
                      </span>
                      <span data-testid="cart-shipping-value">
                        {step === 'checkout'
                          ? isPriceCalculating
                            ? 'Calculating...'
                            : !isDeliveryReady
                            ? locationMode === 'pathao'
                              ? formValues.cityId
                                ? 'Select zone'
                                : 'Select city & zone'
                              : 'Select district'
                            : summary.shipping === 0
                            ? `FREE (${formatTakaPrice(0)})`
                            : formatTakaPrice(summary.shipping)
                          : summary.isFreeShippingUnlocked
                          ? `FREE (${formatTakaPrice(0)})`
                          : 'Calculated at checkout'}
                      </span>
                    </div>
                    {step === 'checkout' && isDeliveryReady && activeShippingSource === 'fallback' && !summary.isFreeShippingUnlocked && (
                      <p className="text-[11.5px] text-[#0A0A0A]/60 text-right">
                        Estimated fallback rate applied
                      </p>
                    )}
                    <div className="pt-2 border-t border-black/10 flex items-center justify-between text-[16px] font-medium text-[#0A0A0A]">
                      <span>{step === 'checkout' ? 'Grand Total' : 'Total'}</span>
                      <span
                        data-testid="cart-total-value"
                        className={
                          step === 'checkout' && (!isDeliveryReady || isPriceCalculating)
                            ? 'text-[13.5px] font-normal text-[#0A0A0A]/70'
                            : undefined
                        }
                      >
                        {step === 'checkout' && (!isDeliveryReady || isPriceCalculating)
                          ? 'Pending (excl. delivery)'
                          : formatTakaPrice(displayedGrandTotal)}
                      </span>
                    </div>
                    {step === 'checkout' && (
                      <p
                        data-testid="checkout-loyalty-earn-preview"
                        className="text-[11.5px] text-[#0A0A0A]/65 text-right"
                      >
                        Points earned from this order: +{estimatedPointsEarned}{' '}
                        {estimatedPointsEarned === 1 ? 'point' : 'points'} (pending until delivered)
                      </p>
                    )}
                  </div>

                  {step === 'cart' ? (
                    <button
                      key="proceed-to-checkout-btn"
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        resetValidationState();
                        setStep('checkout');
                      }}
                      className="group w-full h-[52px] pl-5 pr-1.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFE54] text-[#0A0A0A] text-[14px] font-medium flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span>Proceed to Checkout</span>
                      <span className="w-10 h-10 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </button>
                  ) : (
                    <div className="space-y-2.5">
                      {submitOrderError && (
                        <p
                          role="alert"
                          data-testid="checkout-submit-error"
                          className="text-[12.5px] leading-[1.45] text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 font-medium"
                        >
                          {submitOrderError}
                        </p>
                      )}
                      <button
                        key="complete-order-btn"
                        type="submit"
                        form="shop-checkout-form"
                        disabled={!isDeliveryReady || isPriceCalculating || isSubmittingOrder}
                        className={`group w-full h-[52px] pl-5 pr-1.5 rounded-full text-[14px] font-medium flex items-center justify-between transition-colors ${
                          isDeliveryReady && !isPriceCalculating && !isSubmittingOrder
                            ? 'bg-[#FFFE54] hover:bg-[#FFFE54] text-[#0A0A0A] cursor-pointer'
                            : 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
                        }`}
                      >
                        <span>
                          {isSubmittingOrder
                            ? 'Placing order...'
                            : isPriceCalculating
                            ? 'Calculating delivery...'
                            : isDeliveryReady
                            ? `Complete Order · ${formatTakaPrice(displayedGrandTotal)}`
                            : locationMode === 'pathao'
                            ? formValues.cityId
                              ? 'Select zone to complete order'
                              : 'Select city & zone to complete order'
                            : 'Select district to complete order'}
                        </span>
                        <span
                          className={`w-10 h-10 rounded-full flex items-center justify-center transition-transform duration-200 ${
                            isDeliveryReady && !isPriceCalculating && !isSubmittingOrder
                              ? 'bg-[#0A0A0A] text-white group-hover:translate-x-0.5'
                              : 'bg-black/15 text-[#6B7280]'
                          }`}
                        >
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )
            )}
          </motion.aside>
          {invoiceModalOpen && confirmedOrderRecord && (
            <OrderInvoiceModal
              order={confirmedOrderRecord}
              fallbackLoyaltyBalance={customerLoyalty?.availablePoints}
              onClose={() => setInvoiceModalOpen(false)}
            />
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
