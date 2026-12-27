import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  PackageSearch,
  Search,
  Truck,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  type CustomerOrderRecord,
  normalizeOrderId,
} from '../data/customerPortalData';
import { OrderStatusTrackerCard } from './OrderStatusTrackerCard';

interface TrackOrderPageProps {
  recentOrders: CustomerOrderRecord[];
  onTrackOrderById: (
    orderId: string
  ) => Promise<{ ok: true; order: CustomerOrderRecord } | { ok: false; error: string }>;
  onBrowseShop: () => void;
}

export function TrackOrderPage({
  recentOrders,
  onTrackOrderById,
  onBrowseShop,
}: TrackOrderPageProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [queryId, setQueryId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<CustomerOrderRecord | null>(null);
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
      ? 'Enter your Order ID from checkout to check live fulfillment stages and Pathao or RedX delivery updates.'
      : courierStatus.pathaoWebhookActive
      ? 'Enter your Order ID from checkout to check fulfillment stages and live Pathao tracking updates. RedX live tracking is coming soon.'
      : courierStatus.redxWebhookActive
      ? 'Enter your Order ID from checkout to check fulfillment stages and live RedX tracking updates.'
      : 'Enter your Order ID from checkout to check your current order fulfillment stage and delivery updates.';

  const runLookup = async (rawId: string, updateUrl = true) => {
    const cleaned = normalizeOrderId(rawId);
    if (!cleaned) {
      setError('Please enter your Order ID (for example GS-XXXXX).');
      return;
    }
    setLoading(true);
    setError(null);
    setQueryId(cleaned);
    try {
      const result = await onTrackOrderById(cleaned);
      if (result.ok) {
        setTrackedOrder(result.order);
        if (updateUrl && typeof window !== 'undefined') {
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
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const paramId = params.get('orderId');
    if (paramId && paramId.trim()) {
      void runLookup(paramId.trim(), false);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runLookup(queryId);
  };

  return (
    <main
      data-testid="track-order-page"
      className="w-full min-h-[72vh] bg-[#F5F4F0] text-[#0A0A0A] pt-20 md:pt-28 pb-24 px-5 sm:px-8 lg:px-10"
    >
      <div className="max-w-[820px] mx-auto space-y-8">
        {/* Clean Architectural Header */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="text-center max-w-[580px] mx-auto"
        >
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-black/10 text-[12px] font-medium text-[#0A0A0A]/80">
            <Truck className="w-3.5 h-3.5 text-[#01233E]" />
            <span>
              {courierStatus.pathaoWebhookActive && courierStatus.redxWebhookActive
                ? 'Live Courier Updates'
                : courierStatus.pathaoWebhookActive
                ? 'Live Pathao Tracking'
                : courierStatus.redxWebhookActive
                ? 'Live RedX Tracking'
                : 'Order Status Tracking'}
            </span>
          </span>
          <h1 className="mt-4 text-[36px] sm:text-[46px] font-medium leading-[1.08] tracking-[-0.03em] text-[#0A0A0A]">
            Track Your Order
          </h1>
          <p className="mt-3 text-[15px] leading-[1.55] text-[#0A0A0A]/65">
            {trackingDescription}
          </p>
        </motion.div>

        {/* Lookup Form Card */}
        <motion.form
          onSubmit={handleSubmit}
          data-testid="track-order-form"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-3xl bg-white border border-black/8 p-5 sm:p-7 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-4"
        >
          <label
            htmlFor="track-order-id-input"
            className="block text-[13px] font-semibold text-[#0A0A0A]"
          >
            Order ID
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#0A0A0A]/60 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="track-order-id-input"
                data-testid="track-order-input"
                type="text"
                value={queryId}
                onChange={(e) => {
                  setQueryId(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="GS-XXXXX"
                className="w-full h-12 pl-11 pr-4 rounded-2xl bg-[#F5F4F0] border border-black/10 text-[15px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#01233E]/20"
              />
            </div>
            <button
              type="submit"
              data-testid="track-order-submit"
              disabled={loading}
              className="h-12 px-7 rounded-2xl bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[14.5px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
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
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {recentOrders.length > 0 && (
            <div className="pt-3 border-t border-black/8 flex flex-wrap items-center gap-2">
              <span className="text-[12.5px] text-[#0A0A0A]/70">Your recent orders:</span>
              {recentOrders.slice(0, 4).map((ord) => {
                const normalized = normalizeOrderId(ord.orderId);
                return (
                  <button
                    key={normalized}
                    type="button"
                    onClick={() => void runLookup(normalized)}
                    className="h-7 px-3 rounded-full bg-[#F5F4F0] hover:bg-[#01233E] hover:text-white text-[12px] font-medium text-[#0A0A0A] transition-colors cursor-pointer tabular-nums"
                  >
                    #{normalized}
                  </button>
                );
              })}
            </div>
          )}
        </motion.form>

        {/* Live Result or Clean Empty State */}
        {trackedOrder ? (
          <motion.div
            key={trackedOrder.orderId}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-4"
          >
            <OrderStatusTrackerCard order={trackedOrder} />
          </motion.div>
        ) : (
          !error && (
            <div className="rounded-3xl bg-white/70 border border-dashed border-black/15 px-6 py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-black/10 mx-auto flex items-center justify-center text-[#01233E]">
                <PackageSearch className="w-6 h-6" />
              </div>
              <p className="text-[15px] font-medium text-[#0A0A0A]">
                Ready to check your shipment
              </p>
              <p className="text-[13.5px] text-[#0A0A0A]/60 max-w-[380px] mx-auto">
                Your Order ID is shown right after checkout and in your customer portal order history.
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
          )
        )}
      </div>
    </main>
  );
}
