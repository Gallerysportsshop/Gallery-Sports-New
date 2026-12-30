import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronRight,
  Loader2,
  PackageSearch,
  Search,
  Truck,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  type CustomerOrderRecord,
  type PublicTrackOrderSummary,
  isLikelyPhoneQuery,
  normalizeBdPhoneNumber,
  normalizeOrderId,
} from '../data/customerPortalData';
import { OrderStatusTrackerCard } from './OrderStatusTrackerCard';

interface TrackOrderPageProps {
  onTrackOrderById: (
    orderId: string
  ) => Promise<{ ok: true; order: CustomerOrderRecord } | { ok: false; error: string }>;
  onTrackOrdersByPhone: (
    phone: string
  ) => Promise<
    { ok: true; orders: PublicTrackOrderSummary[] } | { ok: false; error: string }
  >;
  onBrowseShop: () => void;
}

const STATUS_DOT_CLASS: Record<string, string> = {
  'Order Placed': 'bg-[#737373]',
  'Order Processing': 'bg-[#D97706]',
  'In Transit': 'bg-[#2563EB]',
  'Out For Delivery': 'bg-[#0A0A0A]',
  Delivered: 'bg-[#059669]',
};

function formatTrackTotal(total: number): string {
  const safe = Number.isFinite(Number(total)) ? Math.round(Number(total)) : 0;
  return `৳${safe.toLocaleString('en-US')}`;
}

export function TrackOrderPage({
  onTrackOrderById,
  onTrackOrdersByPhone,
  onBrowseShop,
}: TrackOrderPageProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectingOrderId, setSelectingOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<CustomerOrderRecord | null>(null);
  const [phoneMatches, setPhoneMatches] = useState<PublicTrackOrderSummary[]>([]);
  const [selectedPhoneOrderId, setSelectedPhoneOrderId] = useState<string | null>(null);
  const [courierStatus, setCourierStatus] = useState<{
    pathaoWebhookActive: boolean;
    redxWebhookActive: boolean;
  }>({
    pathaoWebhookActive: true,
    redxWebhookActive: false,
  });

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/logistics/public-status', {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as {
          pathaoWebhookActive?: boolean;
          redxWebhookActive?: boolean;
        };
        setCourierStatus({
          pathaoWebhookActive: Boolean(data.pathaoWebhookActive),
          redxWebhookActive: Boolean(data.redxWebhookActive),
        });
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const trackingDescription =
    courierStatus.pathaoWebhookActive && courierStatus.redxWebhookActive
      ? 'Enter your Order ID or phone number to check live fulfillment stages and courier updates.'
      : courierStatus.pathaoWebhookActive
      ? 'Enter your Order ID or phone number for fulfillment stages and live Pathao updates. RedX coming soon.'
      : courierStatus.redxWebhookActive
      ? 'Enter your Order ID or phone number for fulfillment stages and live RedX updates.'
      : 'Enter your Order ID or phone number to check your current fulfillment stage and delivery updates.';

  const loadOrderById = async (
    rawId: string,
    opts?: { updateUrl?: boolean; keepPhoneList?: boolean }
  ) => {
    const cleaned = normalizeOrderId(rawId);
    if (!cleaned) {
      setError('Please enter an Order ID (GS-XXXXX) or phone number (01... / +8801...).');
      return;
    }
    const isListSelection = Boolean(opts?.keepPhoneList);
    if (isListSelection) {
      setSelectingOrderId(cleaned);
    } else {
      setLoading(true);
      setPhoneMatches([]);
      setSelectedPhoneOrderId(null);
      setQuery(cleaned);
    }
    setError(null);
    try {
      const result = await onTrackOrderById(cleaned);
      if (result.ok) {
        setTrackedOrder(result.order);
        if (isListSelection) {
          setSelectedPhoneOrderId(result.order.orderId);
        }
        if (opts?.updateUrl !== false && typeof window !== 'undefined') {
          window.history.replaceState(
            {},
            '',
            `/track-order?orderId=${encodeURIComponent(cleaned)}`
          );
        }
      } else {
        setTrackedOrder(null);
        setError(result.error);
      }
    } finally {
      if (isListSelection) {
        setSelectingOrderId(null);
      } else {
        setLoading(false);
      }
    }
  };

  const runPhoneLookup = async (rawPhone: string) => {
    const normalizedPhone = normalizeBdPhoneNumber(rawPhone);
    if (!normalizedPhone) {
      setTrackedOrder(null);
      setPhoneMatches([]);
      setSelectedPhoneOrderId(null);
      setError(
        'Please enter a valid Bangladesh phone number (for example 01712345678 or +8801712345678).'
      );
      return;
    }

    setLoading(true);
    setError(null);
    setTrackedOrder(null);
    setPhoneMatches([]);
    setSelectedPhoneOrderId(null);

    // Never keep another order's ID or any phone number in the URL bar
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/track-order');
    }

    try {
      const result = await onTrackOrdersByPhone(normalizedPhone);
      if (!result.ok || result.orders.length === 0) {
        setPhoneMatches([]);
        setTrackedOrder(null);
        setError(result.ok ? 'No orders were found for this phone number.' : result.error);
        return;
      }
      setPhoneMatches(result.orders);
      if (result.orders.length === 1) {
        const onlyOrderId = result.orders[0].orderId;
        setSelectedPhoneOrderId(onlyOrderId);
        const detail = await onTrackOrderById(onlyOrderId);
        if (detail.ok) {
          setTrackedOrder(detail.order);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const runLookup = async (rawInput: string, updateUrl = true) => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setError('Please enter your Order ID (GS-XXXXX) or phone number (01... / +8801...).');
      return;
    }
    if (isLikelyPhoneQuery(trimmed)) {
      await runPhoneLookup(trimmed);
      return;
    }
    await loadOrderById(trimmed, { updateUrl, keepPhoneList: false });
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const paramId = params.get('orderId');
    if (paramId && paramId.trim()) {
      void loadOrderById(paramId.trim(), { updateUrl: false, keepPhoneList: false });
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runLookup(query);
  };

  const showEmptyState = !trackedOrder && phoneMatches.length === 0 && !error;

  return (
    <main
      data-testid="track-order-page"
      className="w-full min-h-[76vh] md:min-h-screen bg-[#F5F5F3] text-[#0A0A0A] pt-20 md:pt-[94px] pb-16 md:pb-4 px-5 sm:px-8 lg:px-10"
    >
      <div className="max-w-[900px] mx-auto space-y-3.5 md:space-y-2">
        {/* Clean Architectural Header */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="text-center max-w-[820px] mx-auto"
        >
          <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#555555]">
            <Truck className="w-3.5 h-3.5 text-[#0A0A0A]" aria-hidden="true" />
            <span>
              {courierStatus.pathaoWebhookActive && courierStatus.redxWebhookActive
                ? 'Live Courier Updates'
                : courierStatus.pathaoWebhookActive
                ? 'Live Pathao Tracking'
                : courierStatus.redxWebhookActive
                ? 'Live RedX Tracking'
                : 'Order Status Tracking'}
            </span>
          </p>
          <h1 className="mt-0.5 text-[26px] md:text-[24px] font-medium leading-[1.08] tracking-[-0.03em] text-[#0A0A0A]">
            Track Your Order
          </h1>
          <p className="mt-0.5 text-[12.5px] md:text-[12px] leading-[1.35] text-[#666666]">
            {trackingDescription}
          </p>
        </motion.div>

        {/* Shared Card Column — Exact 436px Gear in Motion width, aligned edges */}
        <div className="w-full max-w-[436px] mx-auto space-y-3 md:space-y-2">
          {/* Exact Gear in Motion Tracker Card (ABOVE Order ID / phone lookup card) */}
          {trackedOrder && (
            <motion.div
              key={trackedOrder.orderId}
              data-testid="track-order-result"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="w-full"
            >
              <OrderStatusTrackerCard order={trackedOrder} />
            </motion.div>
          )}

          {/* Lookup Form Card */}
          <motion.form
            onSubmit={handleSubmit}
            data-testid="track-order-form"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="w-full rounded-[20px] bg-white p-4 md:p-3 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-2 md:space-y-1.5"
          >
            <label
              htmlFor="track-order-id-input"
              className="block text-[12px] font-semibold text-[#0A0A0A]"
            >
              Order ID or Phone Number
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#0A0A0A]/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="track-order-id-input"
                  data-testid="track-order-input"
                  type="text"
                  autoComplete="off"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="GS-XXXXX or 01XXXXXXXXX"
                  className="w-full h-11 md:h-9 pl-9 pr-3 rounded-xl bg-[#F5F4F0] border border-black/10 text-[13.5px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/55 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#01233E]/20"
                />
              </div>
              <button
                type="submit"
                data-testid="track-order-submit"
                disabled={loading}
                className="h-11 md:h-9 px-4 rounded-xl bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Checking...</span>
                  </>
                ) : (
                  <span>Track Order</span>
                )}
              </button>
            </div>

            {error && (
              <div
                role="alert"
                data-testid="track-order-error"
                className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 flex items-start gap-2 text-[12.5px] text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </motion.form>

          {/* Privacy-Safe Serial Order List for Exact Phone Lookup (Newest First) */}
          {phoneMatches.length > 0 && (
            <motion.div
              data-testid="track-order-phone-list"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="w-full rounded-[18px] bg-white p-3 md:p-2.5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] border border-black/5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <p className="text-[11.5px] font-semibold text-[#0A0A0A]">
                  Matching orders ({phoneMatches.length})
                </p>
                <p className="text-[11px] text-[#666666]">
                  {trackedOrder ? 'Tap another to switch' : 'Select an order to track'}
                </p>
              </div>
              <ol
                aria-label="Matching orders sorted newest first"
                className="space-y-1 max-h-[240px] md:max-h-[104px] overflow-y-auto pr-0.5"
              >
                {phoneMatches.map((entry, idx) => {
                  const isActive =
                    selectedPhoneOrderId === entry.orderId ||
                    trackedOrder?.orderId === entry.orderId;
                  const isSelecting = selectingOrderId === entry.orderId;
                  const dotClass = STATUS_DOT_CLASS[entry.status] || 'bg-[#737373]';
                  return (
                    <li key={entry.orderId}>
                      <button
                        type="button"
                        data-testid={`track-phone-order-row-${entry.orderId}`}
                        aria-pressed={isActive}
                        onClick={() =>
                          void loadOrderById(entry.orderId, {
                            updateUrl: false,
                            keepPhoneList: true,
                          })
                        }
                        className={`relative w-full text-left rounded-xl px-2.5 py-2 md:py-1.5 border transition-colors flex items-center gap-2.5 cursor-pointer ${
                          isActive
                            ? 'bg-[#F5F4F0] border-[#0A0A0A]'
                            : 'bg-white hover:bg-[#F5F4F0]/70 border-black/10'
                        }`}
                      >
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[#FFFE54]"
                          />
                        )}
                        <span className="w-4 text-[11px] font-medium text-[#666666] tabular-nums shrink-0 text-right">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-semibold text-[#0A0A0A] tracking-[-0.01em] truncate">
                              {entry.orderId}
                            </span>
                            <span className="text-[12px] font-semibold text-[#0A0A0A] tabular-nums shrink-0">
                              {formatTrackTotal(entry.total)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <span className="text-[11px] text-[#666666] truncate">
                              {entry.placedAt}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0A0A0A]/80 shrink-0">
                              <span
                                aria-hidden="true"
                                className={`w-1.5 h-1.5 rounded-full ${dotClass}`}
                              />
                              <span>{entry.status}</span>
                            </span>
                          </div>
                        </div>
                        {isSelecting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0A0A0A] shrink-0" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-[#0A0A0A]/45 shrink-0" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </motion.div>
          )}

          {/* Clean Empty State */}
          {showEmptyState && (
            <div className="w-full rounded-[24px] bg-white/80 border border-dashed border-black/15 px-6 py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-black/10 mx-auto flex items-center justify-center text-[#01233E]">
                <PackageSearch className="w-6 h-6" />
              </div>
              <p className="text-[15px] font-medium text-[#0A0A0A]">
                Ready to check your shipment
              </p>
              <p className="text-[13.5px] text-[#0A0A0A]/60 max-w-[340px] mx-auto">
                Enter your Order ID or the exact phone number used at checkout to see live delivery progress.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onBrowseShop}
                  className="text-[13.5px] font-medium text-[#01233E] hover:underline cursor-pointer"
                >
                  Continue shopping
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
