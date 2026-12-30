import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  Minus,
  PackagePlus,
  Plus,
  Search,
  Tag,
  Truck,
  UserPlus,
  X,
} from 'lucide-react';
import type { CustomerOrderRecord } from '../data/orderStatusCore';
import {
  buildCustomerWhatsAppDirectUrl,
  normalizeOrderId,
} from '../data/orderStatusCore';
import { OrderStatusTrackerCard } from './OrderStatusTrackerCard';
import {
  DEFAULT_SHIPPING_SETTINGS,
  type DraftOrderLineItem,
  type DraftOrderRecord,
  ORDER_CHANNELS,
  type OrderChannel,
  type ShippingLabelSettings,
  areAllCustomerFieldsFilled,
  calculateDraftTotals,
  formatBdt,
  isNoEmailPlaceholder,
  isValidAdminBdPhone,
  isValidAdminOptionalEmail,
  nextDraftNumber,
  suggestProductSkuForDraft,
} from '../data/ordersWorkflowLogic';
import { resolveProductPrice, type ShopProduct } from '../data/shopData';
import { SELVO_EASE } from './CmsMotionPrimitives';

interface CustomerDirectoryOption {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  orderCount: number;
}

interface CmsCreateOrderEditorProps {
  products: readonly ShopProduct[];
  existingDrafts: readonly DraftOrderRecord[];
  existingOrders: readonly CustomerOrderRecord[];
  initialDraft?: DraftOrderRecord | null;
  shippingSettings?: ShippingLabelSettings;
  adminToken?: string;
  brandName?: string;
  onBack: () => void;
  onSaveDraft: (draft: DraftOrderRecord) => void;
  onConvertToOrder: (params: {
    draft: DraftOrderRecord;
    markAsPaid: boolean;
    deferNavigation?: boolean;
  }) => Promise<{ ok: boolean; orderId?: string; order?: CustomerOrderRecord; error?: string }>;
  onViewCreatedOrder?: (orderId: string) => void;
  onCreateAnotherOrder?: () => void;
}

export function CmsCreateOrderEditor({
  products,
  existingDrafts,
  existingOrders,
  initialDraft,
  shippingSettings = DEFAULT_SHIPPING_SETTINGS,
  adminToken,
  brandName = 'Gallery Sports',
  onBack,
  onSaveDraft,
  onConvertToOrder,
  onViewCreatedOrder,
  onCreateAnotherOrder,
}: CmsCreateOrderEditorProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [draftId] = useState<string>(
    () => initialDraft?.id ?? `draft-${Date.now()}`
  );
  const [draftNumber] = useState<string>(
    () => initialDraft?.draftNumber ?? nextDraftNumber(existingDrafts)
  );
  const [status, setStatus] = useState<DraftOrderRecord['status']>(
    initialDraft?.status ?? 'Open'
  );

  const [items, setItems] = useState<DraftOrderLineItem[]>(
    () => initialDraft?.items ?? []
  );
  const [discountLabel, setDiscountLabel] = useState(
    initialDraft?.discountLabel ?? ''
  );
  const [discountAmount, setDiscountAmount] = useState<number>(
    initialDraft?.discountAmount ?? 0
  );
  const [discountInputText, setDiscountInputText] = useState<string>(() =>
    initialDraft?.discountAmount ? String(initialDraft.discountAmount) : '0'
  );
  const [shippingLabel, setShippingLabel] = useState(
    initialDraft?.shippingLabel ?? `Inside Dhaka (${formatBdt(shippingSettings.insideDhakaRate)})`
  );
  const [shippingCost, setShippingCost] = useState<number>(
    initialDraft?.shippingCost ?? shippingSettings.insideDhakaRate
  );
  const [paymentDueLater, setPaymentDueLater] = useState<boolean>(
    initialDraft?.paymentDueLater ?? true
  );
  const [notes, setNotes] = useState(initialDraft?.notes ?? '');
  const [editingNotes, setEditingNotes] = useState(false);

  const [customerName, setCustomerName] = useState(
    initialDraft?.customerName ?? ''
  );
  const [email, setEmail] = useState(initialDraft?.email ?? '');
  const [phone, setPhone] = useState(initialDraft?.phone ?? '');
  const [address, setAddress] = useState(initialDraft?.address ?? '');
  const [city, setCity] = useState(initialDraft?.city ?? 'Dhaka');
  const [channel, setChannel] = useState<OrderChannel>(
    initialDraft?.channel ?? 'WhatsApp'
  );
  const [tags, setTags] = useState<string[]>(initialDraft?.tags ?? []);
  const [tagInput, setTagInput] = useState('');

  // UI toggles & pickers
  const [productSearch, setProductSearch] = useState('');
  const [showCatalogPicker, setShowCatalogPicker] = useState(false);
  const [showCustomItemForm, setShowCustomItemForm] = useState(false);
  const [customItemName, setCustomItemName] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState('500');
  const [customItemQty, setCustomItemQty] = useState('1');

  const [showDiscountEditor, setShowDiscountEditor] = useState(false);
  const [showShippingEditor, setShowShippingEditor] = useState(false);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [editingCustomerFields, setEditingCustomerFields] = useState(
    !initialDraft?.customerName
  );
  const [customerSearch, setCustomerSearch] = useState('');
  const [directoryCustomers, setDirectoryCustomers] = useState<
    CustomerDirectoryOption[]
  >([]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [invoiceReadyUrl, setInvoiceReadyUrl] = useState<string | null>(null);
  const [draftSavedBanner, setDraftSavedBanner] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<CustomerOrderRecord | null>(null);

  type CustomerFieldKey = 'name' | 'phone' | 'email' | 'address' | 'city';
  const catalogBoxRef = useRef<HTMLDivElement | null>(null);
  const customerEditBoxRef = useRef<HTMLDivElement | null>(null);
  const customerFieldRefs = {
    name: useRef<HTMLInputElement | null>(null),
    phone: useRef<HTMLInputElement | null>(null),
    email: useRef<HTMLInputElement | null>(null),
    address: useRef<HTMLInputElement | null>(null),
    city: useRef<HTMLInputElement | null>(null),
  };
  const pendingFocusFieldRef = useRef<CustomerFieldKey | null>(null);

  const reopenCustomerField = (field: CustomerFieldKey) => {
    pendingFocusFieldRef.current = field;
    setEditingCustomerFields(true);
  };

  useEffect(() => {
    if (!editingCustomerFields) return;
    const field = pendingFocusFieldRef.current;
    if (!field) return;
    pendingFocusFieldRef.current = null;
    const target = customerFieldRefs[field].current;
    if (target) {
      target.focus();
      target.select();
    }
  }, [editingCustomerFields]);

  useEffect(() => {
    if (!createdOrder) return;
    if (createdOrder.status === 'Delivered') return;
    const normalizedId = normalizeOrderId(createdOrder.orderId);
    if (!normalizedId) return;

    let cancelled = false;
    const pollStatus = async () => {
      try {
        const res = await fetch(
          `/api/orders/track?orderId=${encodeURIComponent(normalizedId)}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as {
          order?: CustomerOrderRecord;
        };
        if (!cancelled && data.order && data.order.orderId) {
          setCreatedOrder((prev) => {
            if (!prev) return data.order!;
            const sameStatus = prev.status === data.order!.status;
            const sameUpdatedAt = (prev.updatedAt ?? '') === (data.order!.updatedAt ?? '');
            const sameCourier =
              (prev.pathao?.courierStatus ?? '') === (data.order!.pathao?.courierStatus ?? '') &&
              (prev.pathao?.updatedAt ?? '') === (data.order!.pathao?.updatedAt ?? '') &&
              (prev.pathao?.consignmentId ?? '') === (data.order!.pathao?.consignmentId ?? '') &&
              (prev.redx?.courierStatus ?? '') === (data.order!.redx?.courierStatus ?? '') &&
              (prev.redx?.updatedAt ?? '') === (data.order!.redx?.updatedAt ?? '') &&
              (prev.redx?.trackingId ?? '') === (data.order!.redx?.trackingId ?? '');
            const sameEta =
              (prev.estimatedDelivery ?? '') === (data.order!.estimatedDelivery ?? '');
            if (sameStatus && sameUpdatedAt && sameCourier && sameEta) return prev;
            return data.order!;
          });
        }
      } catch {
        // Keep displaying the last known order state silently
      }
    };

    const initialTimer = window.setTimeout(() => {
      void pollStatus();
    }, 2000);
    const interval = window.setInterval(() => {
      void pollStatus();
    }, 12000);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [createdOrder?.orderId, createdOrder?.status]);

  useEffect(() => {
    if (!showCatalogPicker) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        catalogBoxRef.current &&
        !catalogBoxRef.current.contains(event.target as Node)
      ) {
        setShowCatalogPicker(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [showCatalogPicker]);

  useEffect(() => {
    if (!adminToken) return;
    let active = true;
    fetch('/api/admin/customers', {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { customers?: Array<Record<string, unknown>> } | null) => {
        if (!active || !data?.customers) return;
        const parsed: CustomerDirectoryOption[] = data.customers.map((c, idx) => ({
          id: String(c.id ?? `cust-${idx}`),
          fullName: String(c.fullName ?? 'Customer'),
          email: String(c.email ?? ''),
          phone: String(c.phone ?? ''),
          address: String(c.address ?? ''),
          city: String(c.city ?? 'Dhaka'),
          orderCount: 0,
        }));
        setDirectoryCustomers(parsed);
      })
      .catch(() => {
        // Fallback smoothly to order-derived customers
      });
    return () => {
      active = false;
    };
  }, [adminToken]);

  const customerOptions = useMemo<CustomerDirectoryOption[]>(() => {
    const map = new Map<string, CustomerDirectoryOption>();
    for (const c of directoryCustomers) {
      const key = `${c.fullName.toLowerCase()}__${c.phone}`;
      map.set(key, c);
    }
    for (const ord of existingOrders) {
      const key = `${ord.customerName.toLowerCase()}__${ord.phone ?? ''}`;
      const existing = map.get(key);
      if (existing) {
        existing.orderCount += 1;
      } else {
        map.set(key, {
          id: `ord-${ord.orderId}`,
          fullName: ord.customerName,
          email: ord.email,
          phone: ord.phone ?? '',
          address: ord.address,
          city: ord.city,
          orderCount: 1,
        });
      }
    }
    const q = customerSearch.trim().toLowerCase();
    const list = Array.from(map.values());
    if (!q) return list.slice(0, 10);
    return list
      .filter((c) =>
        `${c.fullName} ${c.phone} ${c.email} ${c.city}`.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [directoryCustomers, existingOrders, customerSearch]);

  const matchingCatalogProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const sku = suggestProductSkuForDraft(p);
      return `${p.name} ${sku} ${p.category} ${p.edition}`.toLowerCase().includes(q);
    });
  }, [products, productSearch]);

  const totals = useMemo(
    () =>
      calculateDraftTotals({
        items,
        discountAmount,
        shippingCost,
      }),
    [items, discountAmount, shippingCost]
  );

  const totalUnits = useMemo(
    () => items.reduce((sum, item) => sum + Math.max(1, item.quantity), 0),
    [items]
  );

  const buildCurrentDraftRecord = (
    overrideStatus?: DraftOrderRecord['status']
  ): DraftOrderRecord => {
    const nowIso = new Date().toISOString();
    return {
      id: draftId,
      draftNumber,
      customerName: customerName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      city: city.trim() || 'Dhaka',
      channel,
      items,
      discountLabel: discountLabel.trim() || undefined,
      discountAmount: Math.max(0, Math.round(discountAmount)),
      shippingLabel: shippingLabel.trim() || 'Standard Courier',
      shippingCost: Math.max(0, Math.round(shippingCost)),
      subtotal: totals.subtotal,
      total: totals.total,
      paymentDueLater,
      status: overrideStatus ?? status,
      notes: notes.trim() || undefined,
      tags,
      createdAt: initialDraft?.createdAt ?? nowIso,
      updatedAt: nowIso,
      convertedOrderId: initialDraft?.convertedOrderId,
    };
  };

  const handleAddCatalogProduct = (product: ShopProduct, variantOverride?: string) => {
    const variant = variantOverride || product.variants[0] || 'Standard';
    const price = resolveProductPrice(product, variant);
    const sku = suggestProductSkuForDraft(product);
    setItems((prev) => {
      const existingIdx = prev.findIndex(
        (i) => i.productId === product.id && i.variant === variant
      );
      if (existingIdx >= 0) {
        return prev.map((line, idx) =>
          idx === existingIdx ? { ...line, quantity: line.quantity + 1 } : line
        );
      }
      return [
        ...prev,
        {
          id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          name: product.name,
          variant,
          sku,
          image: product.image,
          price,
          quantity: 1,
        },
      ];
    });
    setErrorMsg(null);
  };

  const handleAddCustomItem = () => {
    const name = customItemName.trim();
    const price = Math.max(0, Math.round(Number(customItemPrice) || 0));
    const quantity = Math.max(1, Math.floor(Number(customItemQty) || 1));
    if (!name) {
      setErrorMsg('Please enter a name for the custom item.');
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        name,
        variant: 'Custom item',
        sku: 'GS-CUSTOM',
        price,
        quantity,
        isCustom: true,
      },
    ]);
    setCustomItemName('');
    setCustomItemPrice('500');
    setCustomItemQty('1');
    setShowCustomItemForm(false);
    setErrorMsg(null);
  };

  const handleSaveDraftClick = () => {
    if (items.length === 0) {
      setErrorMsg('Add at least one product or custom item before saving the draft.');
      return;
    }
    const nextDraft = buildCurrentDraftRecord();
    onSaveDraft(nextDraft);
    setDraftSavedBanner(`Draft ${nextDraft.draftNumber} saved (${formatBdt(nextDraft.total)}).`);
    setErrorMsg(null);
  };

  const handleSendInvoiceClick = () => {
    if (items.length === 0) {
      setErrorMsg('Add at least one item before sending an invoice.');
      return;
    }
    const nextDraft = buildCurrentDraftRecord('Invoice sent');
    setStatus('Invoice sent');
    onSaveDraft(nextDraft);

    const itemLines = nextDraft.items
      .map((i) => `• ${i.name} (${i.variant}) × ${i.quantity} — ${formatBdt(i.price * i.quantity)}`)
      .join('\n');
    const message = [
      `Invoice ${nextDraft.draftNumber} — ${brandName}`,
      `Customer: ${nextDraft.customerName}`,
      itemLines,
      nextDraft.discountAmount > 0
        ? `Discount: -${formatBdt(nextDraft.discountAmount)}`
        : null,
      `Delivery (${nextDraft.shippingLabel}): ${formatBdt(nextDraft.shippingCost)}`,
      `Total Payable: ${formatBdt(nextDraft.total)}`,
      'Reply to confirm payment & dispatch.',
    ]
      .filter(Boolean)
      .join('\n');

    setInvoiceReadyUrl(buildCustomerWhatsAppDirectUrl(nextDraft.phone, message));
    setDraftSavedBanner(`Invoice ${nextDraft.draftNumber} saved and WhatsApp message prepared.`);
    setErrorMsg(null);
  };

  const handleCreateOrCollect = async (markAsPaid: boolean) => {
    if (items.length === 0) {
      setErrorMsg('Please add at least one product or custom item before creating an order.');
      return;
    }
    if (!customerName.trim()) {
      setErrorMsg('Please enter or select a customer name.');
      setEditingCustomerFields(true);
      return;
    }
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    if (!trimmedPhone) {
      setErrorMsg('Please enter a customer phone number (01XXXXXXXXX or +8801XXXXXXXXX).');
      setEditingCustomerFields(true);
      return;
    }
    if (!isValidAdminBdPhone(trimmedPhone)) {
      setErrorMsg('Please enter a valid Bangladesh phone number (01XXXXXXXXX or +8801XXXXXXXXX).');
      setEditingCustomerFields(true);
      return;
    }
    if (trimmedEmail && !isValidAdminOptionalEmail(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address, type "Null", or leave email blank.');
      reopenCustomerField('email');
      return;
    }
    if (!address.trim()) {
      setErrorMsg('Please enter a street address.');
      setEditingCustomerFields(true);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    const draft = buildCurrentDraftRecord();
    const res = await onConvertToOrder({
      draft,
      markAsPaid,
      deferNavigation: Boolean(onViewCreatedOrder),
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not create customer order.');
      return;
    }
    if (res.order && onViewCreatedOrder) {
      setCreatedOrder(res.order);
    }
  };

  const addTag = () => {
    const clean = tagInput.trim().toLowerCase().replace(/\s+/g, '-');
    if (!clean || tags.includes(clean)) {
      setTagInput('');
      return;
    }
    setTags((prev) => [...prev, clean]);
    setTagInput('');
  };

  if (createdOrder) {
    const cleanOrderId = normalizeOrderId(createdOrder.orderId);
    return (
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: SELVO_EASE }}
        className="max-w-[760px] mx-auto space-y-5 py-2"
        data-testid="cms-custom-order-success"
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#303030] hover:text-[#1A1A1A] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Orders</span>
          </button>
          <span className="text-[12px] font-medium text-[#616161] tabular-nums">
            Order #{cleanOrderId}
          </span>
        </div>

        <div className="rounded-[20px] bg-[#F5F5F3] border border-[#E5E5E5] px-4 sm:px-6 py-6 sm:py-8 space-y-5">
          <div className="text-center space-y-1.5">
            <div className="w-10 h-10 rounded-full bg-[#1A1A1A] text-[#FFFE54] flex items-center justify-center mx-auto">
              <Check className="w-5 h-5 stroke-[2.5]" />
            </div>
            <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#1A1A1A]">
              Order #{cleanOrderId} created
            </h1>
            <p className="text-[13px] text-[#616161]">
              {createdOrder.customerName} ·{' '}
              {createdOrder.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card'} (
              {createdOrder.paymentStatus ?? 'Pending'}) ·{' '}
              <span className="font-semibold text-[#1A1A1A] tabular-nums">
                {formatBdt(createdOrder.total)}
              </span>
            </p>
          </div>

          <div className="flex justify-center">
            <OrderStatusTrackerCard order={createdOrder} />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {onViewCreatedOrder && (
              <button
                type="button"
                data-testid="cms-custom-order-view-details"
                onClick={() => onViewCreatedOrder(createdOrder.orderId)}
                className="h-10 px-5 rounded-full bg-[#1A1A1A] hover:bg-[#303030] text-white text-[13px] font-semibold transition-colors cursor-pointer"
              >
                View order details
              </button>
            )}
            <button
              type="button"
              data-testid="cms-custom-order-back-orders"
              onClick={onBack}
              className="h-10 px-5 rounded-full border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[#1A1A1A] text-[13px] font-semibold transition-colors cursor-pointer"
            >
              Back to Orders
            </button>
            <button
              type="button"
              data-testid="cms-custom-order-create-another"
              onClick={() => {
                if (onCreateAnotherOrder) {
                  onCreateAnotherOrder();
                } else {
                  setCreatedOrder(null);
                }
              }}
              className="h-10 px-5 rounded-full border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[#1A1A1A] text-[13px] font-semibold transition-colors cursor-pointer"
            >
              Create another order
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: SELVO_EASE }}
      className="max-w-[1120px] mx-auto space-y-4"
      data-testid="cms-create-order-editor"
    >
      {/* Top Bar matching Create Order.jpg */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            data-testid="create-order-back-btn"
            onClick={onBack}
            aria-label="Back to orders"
            className="w-8 h-8 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] flex items-center justify-center text-[#1A1A1A] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            {initialDraft ? `Edit ${draftNumber}` : 'Create order'}
          </h1>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ECECEC] text-[#4A4A4A] text-[11.5px] font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-[#616161]" />
            {initialDraft ? `${draftNumber} · ${status}` : 'Unsaved draft'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="create-order-discard-btn"
            onClick={onBack}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] cursor-pointer"
          >
            Discard
          </button>
          <button
            type="button"
            data-testid="create-order-save-draft-btn"
            onClick={handleSaveDraftClick}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] cursor-pointer"
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={submitting}
            data-testid="create-order-submit-btn"
            onClick={() => void handleCreateOrCollect(!paymentDueLater)}
            className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Create order</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-2.5 text-[12.5px] text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {draftSavedBanner && (
        <div className="rounded-[10px] border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[12.5px] text-emerald-900 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#008060]" />
            {draftSavedBanner}
          </span>
          {invoiceReadyUrl && (
            <a
              href={invoiceReadyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#008060] text-white text-[12px] font-medium hover:bg-[#00664D]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Open WhatsApp Invoice</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* 70 / 30 Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left ~70% (7 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Products Card */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold text-[#1A1A1A]">Products</h2>
              <button
                type="button"
                data-testid="create-order-add-custom-btn"
                onClick={() => setShowCustomItemForm((v) => !v)}
                className="text-[12.5px] font-medium text-[#4A4A4A] hover:text-[#1A1A1A] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add custom item</span>
              </button>
            </div>

            <div ref={catalogBoxRef} className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="create-order-product-search"
                    value={productSearch}
                    onChange={(e) => {
                      setProductSearch(e.target.value);
                      setShowCatalogPicker(true);
                    }}
                    onFocus={() => setShowCatalogPicker(true)}
                    placeholder="Search products by title, SKU, or category..."
                    className="w-full h-9 pl-8 pr-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] placeholder:text-[#8A8A8A]"
                  />
                </div>
                <button
                  type="button"
                  data-testid="create-order-browse-catalog-btn"
                  onClick={() => setShowCatalogPicker((v) => !v)}
                  className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#1A1A1A] cursor-pointer"
                >
                  {showCatalogPicker ? 'Hide catalog' : 'Browse'}
                </button>
              </div>

              {showCatalogPicker && (
                <div
                  data-testid="create-order-catalog-picker"
                  className="rounded-[10px] border border-[#E3E3E3] bg-[#FAFAFA] p-2.5 max-h-[240px] overflow-y-auto divide-y divide-[#EAEAEA]"
                >
                {matchingCatalogProducts.length === 0 ? (
                  <p className="py-4 text-center text-[12px] text-[#616161]">
                    No catalog products matched "{productSearch}".
                  </p>
                ) : (
                  matchingCatalogProducts.map((product) => (
                    <div
                      key={product.id}
                      className="py-2 px-1.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-9 h-9 rounded-[6px] object-cover border border-[#E3E3E3] bg-white shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-medium text-[#1A1A1A] truncate">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-[#616161] truncate">
                            {suggestProductSkuForDraft(product)} · {formatBdt(product.price)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`catalog-add-product-${product.id}`}
                        onClick={() => handleAddCatalogProduct(product)}
                        className="h-7 px-2.5 rounded-[7px] border border-[#D4D4D4] bg-white hover:bg-[#1A1A1A] hover:text-white text-[11.5px] font-medium text-[#1A1A1A] shrink-0 cursor-pointer transition-colors"
                      >
                        + Add
                      </button>
                    </div>
                  ))
                )}
                </div>
              )}
            </div>

            {showCustomItemForm && (
              <div className="rounded-[10px] border border-[#E3E3E3] bg-[#FAFAFA] p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className="sm:col-span-6">
                  <label className="block text-[11px] font-medium text-[#616161] mb-1">
                    Custom item name
                  </label>
                  <input
                    type="text"
                    value={customItemName}
                    onChange={(e) => setCustomItemName(e.target.value)}
                    placeholder="e.g., Custom Jersey Name Print"
                    className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] bg-white text-[12.5px]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-medium text-[#616161] mb-1">
                    Price (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={customItemPrice}
                    onChange={(e) => setCustomItemPrice(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] bg-white text-[12.5px] tabular-nums"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-medium text-[#616161] mb-1">
                    Qty
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={customItemQty}
                    onChange={(e) => setCustomItemQty(e.target.value)}
                    className="w-full h-8 px-2 rounded-[7px] border border-[#D4D4D4] bg-white text-[12.5px] tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2 flex gap-1">
                  <button
                    type="button"
                    onClick={handleAddCustomItem}
                    className="flex-1 h-8 px-2.5 rounded-[7px] bg-[#1A1A1A] text-white text-[12px] font-medium cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}

            {/* Selected Line Items */}
            {items.length === 0 ? (
              <div className="py-10 text-center rounded-[10px] border border-dashed border-[#D4D4D4] bg-[#FAFAFA]">
                <PackagePlus className="w-7 h-7 text-[#8A8A8A] mx-auto mb-1.5" />
                <p className="text-[13px] font-medium text-[#1A1A1A]">No items added yet</p>
                <p className="text-[12px] text-[#616161]">
                  Search catalog products above or click Browse to build the order.
                </p>
              </div>
            ) : (
              <div className="rounded-[10px] border border-[#EAEAEA] overflow-hidden">
                <div className="bg-[#FAFAFA] px-3 py-2 border-b border-[#EAEAEA] grid grid-cols-12 text-[11.5px] font-medium text-[#616161]">
                  <span className="col-span-6">Product</span>
                  <span className="col-span-3 text-center">Quantity</span>
                  <span className="col-span-2 text-right">Total</span>
                  <span className="col-span-1" />
                </div>
                <div className="divide-y divide-[#EFEFEF]">
                  {items.map((line) => {
                    const catalogMatch = line.productId
                      ? products.find((p) => p.id === line.productId)
                      : undefined;
                    return (
                      <div
                        key={line.id}
                        data-testid={`draft-line-item-${line.id}`}
                        className="px-3 py-2.5 grid grid-cols-12 items-center gap-2"
                      >
                        <div className="col-span-6 flex items-center gap-2.5 min-w-0">
                          {line.image ? (
                            <img
                              src={line.image}
                              alt={line.name}
                              className="w-10 h-10 rounded-[7px] object-cover border border-[#E3E3E3] shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-[7px] bg-[#EFEFEF] flex items-center justify-center text-[11px] font-semibold text-[#616161] shrink-0">
                              GS
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-[#1A1A1A] truncate">
                              {line.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#616161]">
                              {catalogMatch && catalogMatch.variants.length > 1 ? (
                                <select
                                  aria-label={`Variant for ${line.name}`}
                                  value={line.variant}
                                  onChange={(e) => {
                                    const nextVar = e.target.value;
                                    const nextPrice = resolveProductPrice(catalogMatch, nextVar);
                                    setItems((prev) =>
                                      prev.map((item) =>
                                        item.id === line.id
                                          ? { ...item, variant: nextVar, price: nextPrice }
                                          : item
                                      )
                                    );
                                  }}
                                  className="rounded border border-[#D4D4D4] bg-white px-1.5 py-0.5 text-[11px] text-[#303030]"
                                >
                                  {catalogMatch.variants.map((v) => (
                                    <option key={v} value={v}>
                                      {v}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span>{line.variant}</span>
                              )}
                              <span>· {line.sku}</span>
                              <span className="text-[#005BD3] font-medium">
                                · {formatBdt(line.price)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="col-span-3 flex items-center justify-center">
                          <div className="inline-flex items-center rounded-[7px] border border-[#D4D4D4] bg-white h-8">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${line.name}`}
                              onClick={() =>
                                setItems((prev) =>
                                  prev.map((i) =>
                                    i.id === line.id
                                      ? { ...i, quantity: Math.max(1, i.quantity - 1) }
                                      : i
                                  )
                                )
                              }
                              className="w-7 h-full flex items-center justify-center text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center text-[12.5px] font-medium text-[#1A1A1A] tabular-nums">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${line.name}`}
                              data-testid={`increase-qty-${line.id}`}
                              onClick={() =>
                                setItems((prev) =>
                                  prev.map((i) =>
                                    i.id === line.id ? { ...i, quantity: i.quantity + 1 } : i
                                  )
                                )
                              }
                              className="w-7 h-full flex items-center justify-center text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="col-span-2 text-right text-[13px] font-semibold text-[#1A1A1A] tabular-nums">
                          {formatBdt(line.price * line.quantity)}
                        </div>

                        <div className="col-span-1 flex justify-end">
                          <button
                            type="button"
                            aria-label={`Remove ${line.name}`}
                            onClick={() =>
                              setItems((prev) => prev.filter((i) => i.id !== line.id))
                            }
                            className="w-7 h-7 rounded-[6px] hover:bg-[#F5F5F5] flex items-center justify-center text-[#8A8A8A] hover:text-[#1A1A1A] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Payment Card */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
            <h2 className="text-[14px] font-semibold text-[#1A1A1A]">Payment</h2>

            <div className="rounded-[10px] border border-[#EAEAEA] divide-y divide-[#EFEFEF] text-[13px]">
              <div className="px-3.5 py-2.5 flex items-center justify-between">
                <span className="text-[#4A4A4A]">
                  Subtotal{' '}
                  <span className="text-[#8A8A8A]">
                    · {totalUnits} item{totalUnits === 1 ? '' : 's'}
                  </span>
                </span>
                <span className="font-medium text-[#1A1A1A] tabular-nums">
                  {formatBdt(totals.subtotal)}
                </span>
              </div>

              <div className="px-3.5 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowDiscountEditor((v) => !v)}
                    className="text-[13px] font-medium text-[#005BD3] hover:underline cursor-pointer"
                  >
                    Add discount
                  </button>
                  <span className="text-[12.5px] text-[#616161]">
                    {discountAmount > 0
                      ? discountLabel || 'Manual discount'
                      : 'No discount'}
                  </span>
                  <span
                    className={`font-medium tabular-nums ${
                      discountAmount > 0 ? 'text-[#008060]' : 'text-[#616161]'
                    }`}
                  >
                    {discountAmount > 0 ? `-${formatBdt(discountAmount)}` : '৳0'}
                  </span>
                </div>

                {showDiscountEditor && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                    <input
                      type="text"
                      value={discountLabel}
                      onChange={(e) => setDiscountLabel(e.target.value)}
                      placeholder="Promo label (e.g. VIP10)"
                      className="sm:col-span-7 h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12px]"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      data-testid="create-order-discount-amount"
                      value={discountInputText}
                      onFocus={(e) => {
                        if (discountInputText === '0') {
                          setDiscountInputText('');
                        }
                        e.currentTarget.select();
                      }}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/[^\d]/g, '');
                        if (!digitsOnly) {
                          setDiscountInputText('');
                          setDiscountAmount(0);
                          return;
                        }
                        const normalized = digitsOnly.replace(/^0+(?=\d)/, '');
                        setDiscountInputText(normalized);
                        setDiscountAmount(Math.max(0, Number(normalized) || 0));
                      }}
                      onBlur={() => {
                        if (!discountInputText.trim()) {
                          setDiscountInputText('0');
                          setDiscountAmount(0);
                        }
                      }}
                      placeholder="0"
                      className="sm:col-span-5 h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12px] tabular-nums"
                    />
                  </div>
                )}
              </div>

              <div className="px-3.5 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowShippingEditor((v) => !v)}
                    className="text-[13px] font-medium text-[#005BD3] hover:underline cursor-pointer"
                  >
                    Add shipping or delivery
                  </button>
                  <span className="text-[12.5px] text-[#616161] truncate">
                    {shippingLabel}
                  </span>
                  <span className="font-medium text-[#1A1A1A] tabular-nums">
                    {formatBdt(shippingCost)}
                  </span>
                </div>

                {showShippingEditor && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        {
                          label: `Inside Dhaka (${formatBdt(
                            shippingSettings.insideDhakaRate
                          )})`,
                          cost: shippingSettings.insideDhakaRate,
                        },
                        {
                          label: `Outside Dhaka (${formatBdt(
                            shippingSettings.outsideDhakaRate
                          )})`,
                          cost: shippingSettings.outsideDhakaRate,
                        },
                        { label: 'Hub Pickup (৳0)', cost: 0 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setShippingLabel(preset.label);
                            setShippingCost(preset.cost);
                          }}
                          className="px-2.5 py-1 rounded-[6px] border border-[#D4D4D4] bg-[#FAFAFA] hover:bg-[#EFEFEF] text-[11.5px] font-medium text-[#303030] cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        value={shippingLabel}
                        onChange={(e) => setShippingLabel(e.target.value)}
                        placeholder="Delivery label"
                        className="sm:col-span-7 h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12px]"
                      />
                      <input
                        type="number"
                        min={0}
                        value={shippingCost}
                        onChange={(e) =>
                          setShippingCost(Math.max(0, Number(e.target.value) || 0))
                        }
                        placeholder="Fee ৳"
                        className="sm:col-span-5 h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12px] tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="px-3.5 py-3 flex items-center justify-between bg-[#FAFAFA]">
                <span className="font-semibold text-[#1A1A1A]">Total</span>
                <span
                  data-testid="create-order-total"
                  className="text-[18px] font-bold text-[#1A1A1A] tabular-nums"
                >
                  {formatBdt(totals.total)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-[12.5px] text-[#303030] cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentDueLater}
                  onChange={(e) => setPaymentDueLater(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-[#D4D4D4] accent-[#1A1A1A]"
                />
                <span>Payment due later (COD / Net terms)</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="create-order-send-invoice-btn"
                  onClick={handleSendInvoiceClick}
                  className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#1A1A1A] cursor-pointer"
                >
                  Send invoice
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  data-testid="create-order-collect-payment-btn"
                  onClick={() => void handleCreateOrCollect(true)}
                  className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Collect payment</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right ~30% (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Notes */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[13.5px] font-semibold text-[#1A1A1A]">Notes</h2>
              <button
                type="button"
                onClick={() => setEditingNotes((v) => !v)}
                className="text-[12px] font-medium text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
              >
                {editingNotes ? 'Done' : 'Edit'}
              </button>
            </div>
            {editingNotes ? (
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Urgent gift order or jersey customization notes..."
                className="w-full rounded-[8px] border border-[#D4D4D4] p-2.5 text-[12.5px] text-[#1A1A1A] resize-y"
              />
            ) : (
              <div className="rounded-[8px] border border-[#EAEAEA] bg-[#FAFAFA] px-3 py-2 text-[12.5px] text-[#4A4A4A]">
                {notes.trim() || 'Add internal order note or jersey print instructions.'}
              </div>
            )}
          </div>

          {/* Customer */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[13.5px] font-semibold text-[#1A1A1A]">Customer</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCustomerPicker((v) => !v)}
                  className="text-[12px] font-medium text-[#005BD3] hover:underline cursor-pointer"
                >
                  {showCustomerPicker ? 'Hide list' : 'Select existing'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCustomerFields((v) => !v)}
                  className="text-[12px] font-medium text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
                >
                  {editingCustomerFields ? 'Collapse' : 'Edit'}
                </button>
              </div>
            </div>

            {showCustomerPicker && (
              <div className="rounded-[8px] border border-[#E3E3E3] bg-[#FAFAFA] p-2 space-y-1.5">
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customer by name or phone..."
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] bg-white text-[12px]"
                />
                <div className="max-h-[150px] overflow-y-auto divide-y divide-[#EAEAEA]">
                  {customerOptions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCustomerName(c.fullName);
                        setEmail(c.email);
                        setPhone(c.phone);
                        setAddress(c.address);
                        setCity(c.city || 'Dhaka');
                        setShowCustomerPicker(false);
                        setEditingCustomerFields(false);
                      }}
                      className="w-full text-left py-1.5 px-2 hover:bg-white rounded-[6px] cursor-pointer"
                    >
                      <p className="text-[12.5px] font-medium text-[#1A1A1A]">{c.fullName}</p>
                      <p className="text-[11px] text-[#616161]">
                        {c.phone || c.email} · {c.city}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {customerName.trim() && !editingCustomerFields ? (
              <div className="space-y-2.5" data-testid="create-order-customer-summary">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-[8px] bg-[#EEF4FF] text-[#005BD3] text-[12px] font-semibold flex items-center justify-center shrink-0">
                    {customerName
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() ?? '')
                      .join('')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      data-testid="create-order-summary-name"
                      aria-label="Edit customer name"
                      onClick={() => reopenCustomerField('name')}
                      className="block w-full text-left text-[13px] font-semibold text-[#005BD3] hover:underline truncate cursor-pointer"
                    >
                      {customerName}
                    </button>
                    <button
                      type="button"
                      data-testid="create-order-summary-phone-top"
                      aria-label="Edit customer phone"
                      onClick={() => reopenCustomerField('phone')}
                      className="block text-left text-[11.5px] text-[#616161] hover:text-[#1A1A1A] hover:underline cursor-pointer"
                    >
                      {phone || 'No phone'}
                    </button>
                  </div>
                </div>
                <div className="border-t border-[#EFEFEF] pt-2 text-[12px] text-[#4A4A4A] space-y-1">
                  <p className="font-semibold text-[#1A1A1A]">Contact information</p>
                  <button
                    type="button"
                    data-testid="create-order-summary-email"
                    aria-label="Edit customer email"
                    onClick={() => reopenCustomerField('email')}
                    className={`block w-full text-left break-all hover:underline cursor-pointer ${
                      email && !isNoEmailPlaceholder(email) ? 'text-[#005BD3]' : 'text-[#8A8A8A]'
                    }`}
                  >
                    {isNoEmailPlaceholder(email)
                      ? 'Null (no email)'
                      : email || 'No email provided'}
                  </button>
                  <button
                    type="button"
                    data-testid="create-order-summary-phone"
                    aria-label="Edit customer phone"
                    onClick={() => reopenCustomerField('phone')}
                    className="block text-left tabular-nums hover:text-[#1A1A1A] hover:underline cursor-pointer"
                  >
                    {phone || 'N/A'}
                  </button>
                </div>
                <div className="border-t border-[#EFEFEF] pt-2 text-[12px] text-[#4A4A4A] space-y-0.5">
                  <p className="font-semibold text-[#1A1A1A]">Shipping address</p>
                  <button
                    type="button"
                    data-testid="create-order-summary-address"
                    aria-label="Edit customer street address"
                    onClick={() => reopenCustomerField('address')}
                    className="block w-full text-left hover:text-[#1A1A1A] hover:underline cursor-pointer"
                  >
                    {address || 'No street address'}
                  </button>
                  <button
                    type="button"
                    data-testid="create-order-summary-city"
                    aria-label="Edit customer city"
                    onClick={() => reopenCustomerField('city')}
                    className="block text-left hover:text-[#1A1A1A] hover:underline cursor-pointer"
                  >
                    {city || 'Dhaka'}, Bangladesh
                  </button>
                </div>
              </div>
            ) : (
              <div
                ref={customerEditBoxRef}
                data-testid="create-order-customer-edit"
                onBlur={(e) => {
                  const nextTarget = e.relatedTarget as Node | null;
                  if (nextTarget && e.currentTarget.contains(nextTarget)) {
                    return;
                  }
                  if (
                    areAllCustomerFieldsFilled({
                      customerName,
                      phone,
                      email,
                      address,
                      city,
                    })
                  ) {
                    setEditingCustomerFields(false);
                  }
                }}
                className="space-y-2"
              >
                <div className="flex items-center gap-1.5 text-[11.5px] text-[#616161]">
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Customer &amp; delivery details</span>
                </div>
                <input
                  ref={customerFieldRefs.name}
                  type="text"
                  data-testid="create-order-customer-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer full name *"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
                />
                <input
                  ref={customerFieldRefs.phone}
                  type="tel"
                  data-testid="create-order-customer-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone (e.g. +880 1711 004821)"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
                />
                <input
                  ref={customerFieldRefs.email}
                  type="text"
                  inputMode="email"
                  data-testid="create-order-customer-email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder='Email address (or "Null" if none)'
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
                />
                <input
                  ref={customerFieldRefs.address}
                  type="text"
                  data-testid="create-order-customer-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street address"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
                />
                <input
                  ref={customerFieldRefs.city}
                  type="text"
                  data-testid="create-order-customer-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City (e.g. Dhaka)"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
                />
              </div>
            )}
          </div>

          {/* Channel & Market */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-2.5">
            <h2 className="text-[13.5px] font-semibold text-[#1A1A1A] flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-[#616161]" />
              <span>Channel &amp; Market</span>
            </h2>
            <select
              aria-label="Order sales channel"
              data-testid="create-order-channel-select"
              value={channel}
              onChange={(e) => setChannel(e.target.value as OrderChannel)}
              className="w-full h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A]"
            >
              {ORDER_CHANNELS.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>
            <div className="rounded-[8px] border border-[#EAEAEA] bg-[#FAFAFA] px-3 py-2 text-[12px] text-[#303030]">
              Bangladesh (BDT ৳)
            </div>
            <p className="text-[11px] text-[#616161]">
              Prices &amp; Pathao BDT delivery zones applied automatically
            </p>
          </div>

          {/* Tags */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-2.5">
            <h2 className="text-[13.5px] font-semibold text-[#1A1A1A] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#616161]" />
              <span>Tags</span>
            </h2>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="Add order tags..."
                className="flex-1 h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] text-[12px]"
              />
              <button
                type="button"
                aria-label="Add order tag"
                onClick={addTag}
                className="w-8 h-8 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#EFEFEF] text-[11.5px] font-medium text-[#303030]"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      aria-label={`Remove tag ${tag}`}
                      onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                      className="text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
