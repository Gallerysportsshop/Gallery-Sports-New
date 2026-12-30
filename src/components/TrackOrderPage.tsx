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
  onTrackOrderById: (
    orderId: string
  ) => Promise<{ ok: true; order: CustomerOrderRecord } | { ok: false; error: string }>;
  onBrowseShop: () => void;
}

export function TrackOrderPage({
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
      className="w-full min-h-[76vh] md:min-h-screen bg-[#F5F5F3] text-[#0A0A0A] pt-20 md:pt-[114px] pb-16 md:pb-5 px-5 sm:px-8 lg:px-10"
    >
      <div className="max-w-[900px] mx-auto space-y-4 md:space-y-3">
        {/* Clean Architectural Header */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="text-center max-w-[820px] mx-auto"
        >
          <p className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#555555]">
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
          <h1 className="mt-1 md:mt-0.5 text-[28px] sm:text-[28px] font-medium leading-[1.08] tracking-[-0.03em] text-[#0A0A0A]">
            Track Your Order
          </h1>
          <p className="mt-1 text-[13px] md:text-[12.5px] leading-[1.38] text-[#666666]">
            {trackingDescription}
          </p>
        </motion.div>

        {/* Shared Card Column — Exact 436px Gear in Motion width, aligned edges */}
        <div className="w-full max-w-[436px] mx-auto space-y-3.5 md:space-y-2.5">
          {/* Exact Gear in Motion Tracker Card (ABOVE Order ID card) */}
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
            className="w-full rounded-[20px] bg-white p-4 md:p-3.5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] space-y-2.5 md:space-y-1.5"
          >
            <label
              htmlFor="track-order-id-input"
              className="block text-[12px] font-semibold text-[#0A0A0A]"
            >
              Order ID
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#0A0A0A]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                  className="w-full h-11 md:h-10 pl-10 pr-3.5 rounded-xl bg-[#F5F4F0] border border-black/10 text-[14px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#01233E]/20"
                />
              </div>
              <button
                type="submit"
                data-testid="track-order-submit"
                disabled={loading}
                className="h-11 md:h-10 px-5 rounded-xl bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[13.5px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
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
          </motion.form>

          {/* Clean Empty State */}
          {!trackedOrder && !error && (
            <div className="w-full rounded-[24px] bg-white/80 border border-dashed border-black/15 px-6 py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-black/10 mx-auto flex items-center justify-center text-[#01233E]">
                <PackageSearch className="w-6 h-6" />
              </div>
              <p className="text-[15px] font-medium text-[#0A0A0A]">
                Ready to check your shipment
              </p>
              <p className="text-[13.5px] text-[#0A0A0A]/60 max-w-[340px] mx-auto">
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
          )}
        </div>
      </div>
    </main>
  );
}
