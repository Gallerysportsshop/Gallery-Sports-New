import { useEffect, useState } from 'react';
import { BadgeCheck, Star, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { CustomerOrderRecord } from '../data/orderStatusCore';
import { buildProductImageAlt } from '../data/pageSeo';

interface PendingInviteItem {
  productId: string;
  name: string;
  category: string;
  variant: string;
  image: string;
  alreadyReviewed: boolean;
}

interface PendingInviteOrder {
  orderId: string;
  firstName: string;
  deliveredAt?: string;
  token: string;
  items: PendingInviteItem[];
}

interface DeliveredReviewPopupProps {
  customerOrders: readonly CustomerOrderRecord[];
  suppress?: boolean;
  onOpenReviewLink: (relativePath: string) => void;
}

const DISMISS_SESSION_KEY = 'gallery_sports_review_popup_dismissed_v1';

export function DeliveredReviewPopup({
  customerOrders,
  suppress = false,
  onOpenReviewLink,
}: DeliveredReviewPopupProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [pendingInvite, setPendingInvite] = useState<PendingInviteOrder | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (suppress || typeof window === 'undefined') return;
    if (window.sessionStorage.getItem(DISMISS_SESSION_KEY) === '1') return;

    const candidates = customerOrders
      .filter((ord) => ord && ord.orderId && (ord.email || ord.phone))
      .slice(0, 10)
      .map((ord) => ({
        orderId: ord.orderId,
        email: ord.email,
        phone: ord.phone,
      }));

    if (candidates.length === 0) return;

    let active = true;
    fetch('/api/reviews/pending', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orders: candidates }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { pending?: PendingInviteOrder[] };
      })
      .then((data) => {
        if (!active || !data?.pending || data.pending.length === 0) return;
        const firstOrder = data.pending[0];
        if (!firstOrder.items.some((item) => !item.alreadyReviewed)) return;
        setPendingInvite(firstOrder);
        setOpen(true);
      })
      .catch(() => {
        // Silently ignore network errors for optional review prompt
      });

    return () => {
      active = false;
    };
  }, [customerOrders, suppress]);

  const handleDismiss = () => {
    setOpen(false);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
    }
  };

  const handleReviewNow = () => {
    if (!pendingInvite) return;
    setOpen(false);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
    }
    onOpenReviewLink(`/review?token=${encodeURIComponent(pendingInvite.token)}`);
  };

  const unreviewedItems = pendingInvite
    ? pendingInvite.items.filter((i) => !i.alreadyReviewed)
    : [];

  return (
    <AnimatePresence>
      {open && pendingInvite && unreviewedItems.length > 0 && (
        <motion.div
          role="dialog"
          aria-modal="false"
          aria-label="Review your delivered order"
          data-testid="delivered-review-popup"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: 16, scale: 0.96 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-5 right-5 z-[65] w-[calc(100%-2.5rem)] max-w-[380px] rounded-3xl bg-[#01233E] text-white p-5 shadow-[0_20px_50px_rgba(1,23,41,0.35)] border border-white/15 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#FFFE54]">
                <BadgeCheck className="w-3.5 h-3.5" />
                <span>Order #{pendingInvite.orderId} Delivered</span>
              </span>
              <h3 className="text-[18px] font-medium leading-snug">
                How was your gear?
              </h3>
            </div>
            <button
              type="button"
              aria-label="Dismiss review popup"
              onClick={handleDismiss}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-white/8 p-3">
            <img
              src={unreviewedItems[0].image}
              alt={buildProductImageAlt(unreviewedItems[0])}
              className="w-12 h-12 rounded-xl object-cover bg-white shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[13.5px] font-medium text-white truncate">
                {unreviewedItems[0].name}
              </p>
              <p className="text-[12px] text-white/70">
                {unreviewedItems.length > 1
                  ? `+ ${unreviewedItems.length - 1} more item${unreviewedItems.length - 1 === 1 ? '' : 's'} ready to review`
                  : 'Leave a Verified Buyer review'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              data-testid="delivered-review-popup-cta"
              onClick={handleReviewNow}
              className="flex-1 h-10 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#01233E] text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Star className="w-3.5 h-3.5 fill-[#01233E]" />
              <span>Write Review</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="h-10 px-4 rounded-full bg-white/10 hover:bg-white/20 text-white text-[13px] font-medium transition-colors cursor-pointer"
            >
              Maybe later
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
