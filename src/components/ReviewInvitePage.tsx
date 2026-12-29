import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  ImagePlus,
  Loader2,
  ShoppingBag,
  Star,
  Trash2,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ALLOWED_REVIEW_PHOTO_MIME_TYPES,
  MAX_REVIEW_PHOTO_BYTES,
  PHOTO_REVIEW_DISCOUNT_CONFIG,
  type ProductReviewItem,
  shouldShowApparelSizeGuide,
  validateProductReviewInput,
} from '../data/productReviewsLogic';
import { buildProductImageAlt } from '../data/pageSeo';

interface ReviewInviteItem {
  productId: string;
  name: string;
  category: string;
  variant: string;
  image: string;
  alreadyReviewed: boolean;
}

interface ReviewInviteDetails {
  orderId: string;
  firstName: string;
  deliveredAt?: string;
  items: ReviewInviteItem[];
}

interface ReviewInvitePageProps {
  onGoToShop: () => void;
  onGoToTrackOrder: () => void;
}

export function ReviewInvitePage({
  onGoToShop,
  onGoToTrackOrder,
}: ReviewInvitePageProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const token = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('token')?.trim() ?? '';
  }, []);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [invite, setInvite] = useState<ReviewInviteDetails | null>(null);
  const [selectedProductId, setSelectedProductId] = useState('');

  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [sizeFit, setSizeFit] = useState<ProductReviewItem['sizeFit']>('True to size');
  const [comment, setComment] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedProductIds, setSubmittedProductIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    if (!token) {
      setLoading(false);
      setLoadError(
        'A valid delivery review link is required to write a review. Please open the link sent after your order was delivered.'
      );
      return;
    }

    setLoading(true);
    setLoadError(null);
    fetch(`/api/reviews/invite?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const payload = (await res.json().catch(() => ({}))) as {
          invite?: ReviewInviteDetails;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !payload.invite) {
          setLoadError(payload.error || 'This review link is invalid or unavailable.');
          setInvite(null);
          return;
        }
        setInvite(payload.invite);
        setAuthorName(payload.invite.firstName || '');
        const firstPending =
          payload.invite.items.find((item) => !item.alreadyReviewed) ??
          payload.invite.items[0];
        setSelectedProductId(firstPending?.productId ?? '');
      })
      .catch(() => {
        if (!active) return;
        setLoadError('Could not verify your review link right now. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const itemsWithStatus = useMemo(() => {
    if (!invite) return [];
    return invite.items.map((item) => ({
      ...item,
      reviewed: item.alreadyReviewed || submittedProductIds.includes(item.productId),
    }));
  }, [invite, submittedProductIds]);

  const activeItem =
    itemsWithStatus.find((i) => i.productId === selectedProductId) ?? itemsWithStatus[0] ?? null;

  const allDone =
    itemsWithStatus.length > 0 && itemsWithStatus.every((item) => item.reviewed);

  const showFitOption = activeItem
    ? shouldShowApparelSizeGuide({
        name: activeItem.name,
        category: activeItem.category,
        variants: [activeItem.variant],
      })
    : false;

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      !(ALLOWED_REVIEW_PHOTO_MIME_TYPES as readonly string[]).includes(file.type)
    ) {
      setPhotoError('Please choose a JPG, PNG, or WebP image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_REVIEW_PHOTO_BYTES) {
      setPhotoError('Photo must be 1.5 MB or smaller.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.onerror = () => {
      setPhotoError('Could not read the selected image.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoDataUrl(undefined);
    setPhotoError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem || activeItem.reviewed) return;

    const validation = validateProductReviewInput({
      authorName,
      rating,
      comment,
      photoUrl: photoDataUrl,
    });
    if (!validation.ok) {
      setSubmitError(validation.error);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/reviews/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          productId: activeItem.productId,
          authorName: authorName.trim(),
          rating,
          comment: comment.trim(),
          sizeFit: showFitOption ? sizeFit : undefined,
          photoUrl: photoDataUrl,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        review?: ProductReviewItem;
        error?: string;
      };
      if (!res.ok) {
        setSubmitError(payload.error || 'Could not submit your review.');
        return;
      }

      const nextSubmitted = [...submittedProductIds, activeItem.productId];
      setSubmittedProductIds(nextSubmitted);
      setComment('');
      setRating(5);
      handleRemovePhoto();

      const nextPending = itemsWithStatus.find(
        (item) => !item.reviewed && item.productId !== activeItem.productId
      );
      if (nextPending) {
        setSelectedProductId(nextPending.productId);
      }
    } catch {
      setSubmitError('Network error while submitting your review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main
      data-testid="review-invite-page"
      className="w-full min-h-[76vh] bg-[#F5F4F0] text-[#0A0A0A] pt-24 md:pt-28 pb-24 px-5 sm:px-8"
    >
      <div className="max-w-[700px] mx-auto space-y-6">
        <div className="text-center space-y-2.5">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#01233E] text-[#FFFE54] text-[12px] font-semibold">
            <BadgeCheck className="w-3.5 h-3.5" />
            <span>Verified Buyer Review</span>
          </span>
          <h1 className="text-[32px] sm:text-[40px] font-medium leading-[1.1] tracking-[-0.03em] text-[#0A0A0A]">
            Share Your Feedback
          </h1>
          {invite && (
            <p className="text-[14.5px] text-[#0A0A0A]/70">
              Delivered Order <span className="font-semibold text-[#01233E]">#{invite.orderId}</span>
              {invite.deliveredAt ? ` · ${invite.deliveredAt}` : ''}
            </p>
          )}
        </div>

        {loading ? (
          <div className="rounded-3xl bg-white border border-black/8 p-12 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-[#01233E] mx-auto" />
            <p className="mt-3 text-[14px] text-[#0A0A0A]/70">
              Verifying your delivered order...
            </p>
          </div>
        ) : loadError ? (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-white border border-black/8 p-8 text-center space-y-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 mx-auto flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-[20px] font-semibold text-[#0A0A0A]">
              Unable to open review form
            </h2>
            <p className="text-[14px] text-[#0A0A0A]/70 max-w-[440px] mx-auto">
              {loadError}
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onGoToTrackOrder}
                className="h-11 px-6 rounded-full bg-[#01233E] text-white text-[14px] font-medium cursor-pointer"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={onGoToShop}
                className="h-11 px-6 rounded-full bg-[#FFFE54] text-[#0A0A0A] text-[14px] font-medium cursor-pointer"
              >
                Back to Shop
              </button>
            </div>
          </motion.div>
        ) : allDone ? (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            data-testid="review-invite-complete"
            className="rounded-3xl bg-white border border-black/8 p-8 sm:p-10 text-center space-y-4"
          >
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="text-[24px] font-medium text-[#0A0A0A]">
              Thank you for your verified review!
            </h2>
            <p className="text-[14.5px] text-[#0A0A0A]/70 max-w-[440px] mx-auto">
              All products from Order #{invite?.orderId} have been reviewed and will appear with a Verified Buyer badge on each product page.
            </p>
            <button
              type="button"
              onClick={onGoToShop}
              className="mt-2 h-11 px-7 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[14px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Continue Shopping</span>
            </button>
          </motion.div>
        ) : (
          <div className="rounded-3xl bg-white border border-black/8 p-5 sm:p-8 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-6">
            {/* Product selector when order has multiple items */}
            {itemsWithStatus.length > 1 && (
              <div className="space-y-2">
                <p className="text-[12.5px] font-semibold uppercase tracking-[0.05em] text-[#0A0A0A]/70">
                  Select a product to review
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {itemsWithStatus.map((item) => {
                    const isSelected = activeItem?.productId === item.productId;
                    return (
                      <button
                        key={item.productId}
                        type="button"
                        onClick={() => {
                          setSelectedProductId(item.productId);
                          setSubmitError(null);
                        }}
                        className={`flex items-center gap-3 p-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#01233E] bg-[#01233E]/5'
                            : 'border-black/10 hover:border-black/25 bg-white'
                        }`}
                      >
                        <img
                          src={item.image}
                          alt={buildProductImageAlt(item)}
                          className="w-12 h-12 rounded-xl object-cover bg-[#F5F4F0] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-medium text-[#0A0A0A] truncate">
                            {item.name}
                          </p>
                          <p className="text-[12px] text-[#0A0A0A]/65 truncate">
                            {item.reviewed ? 'Reviewed' : item.variant}
                          </p>
                        </div>
                        {item.reviewed && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeItem && (
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#F5F4F0]">
                <img
                  src={activeItem.image}
                  alt={buildProductImageAlt(activeItem)}
                  className="w-16 h-16 rounded-xl object-cover bg-white border border-black/8 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[#0A0A0A] leading-snug">
                    {activeItem.name}
                  </p>
                  <p className="text-[13px] text-[#0A0A0A]/65">
                    {`Option: ${activeItem.variant.trim()}`}
                  </p>
                </div>
              </div>
            )}

            {activeItem?.reviewed ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-[13.5px] text-emerald-800 flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>You have already submitted a verified review for this product.</span>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                data-testid="review-invite-form"
                className="space-y-5"
              >
                <div>
                  <span className="block text-[13px] font-medium text-[#0A0A0A] mb-1.5">
                    Your rating
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate ${star} out of 5 stars`}
                        onClick={() => setRating(star)}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-7 h-7 transition-colors ${
                            star <= rating
                              ? 'fill-[#F59E0B] text-[#F59E0B]'
                              : 'text-black/20 hover:text-[#F59E0B]/60'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="invite-reviewer-name"
                    className="block text-[13px] font-medium text-[#0A0A0A] mb-1.5"
                  >
                    Display name
                  </label>
                  <input
                    id="invite-reviewer-name"
                    data-testid="invite-reviewer-name"
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g. Sajid Rahman"
                    className="w-full h-11 rounded-xl bg-[#F5F4F0] border border-black/10 px-3.5 text-[14px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#01233E]/20"
                  />
                </div>

                {showFitOption && (
                  <div>
                    <span className="block text-[13px] font-medium text-[#0A0A0A] mb-1.5">
                      How did it fit?
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(['Runs small', 'True to size', 'Runs large'] as const).map((fit) => (
                        <button
                          key={fit}
                          type="button"
                          onClick={() => setSizeFit(fit)}
                          className={`h-10 rounded-xl text-[13px] font-medium border cursor-pointer transition-colors ${
                            sizeFit === fit
                              ? 'bg-[#01233E] text-white border-[#01233E]'
                              : 'bg-white text-[#0A0A0A]/80 border-black/15 hover:border-[#01233E]'
                          }`}
                        >
                          {fit}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="invite-review-comment"
                    className="block text-[13px] font-medium text-[#0A0A0A] mb-1.5"
                  >
                    Your review
                  </label>
                  <textarea
                    id="invite-review-comment"
                    data-testid="invite-review-comment"
                    rows={4}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share fabric feel, product quality, sizing, or delivery experience..."
                    className="w-full rounded-xl bg-[#F5F4F0] border border-black/10 px-3.5 py-2.5 text-[14px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#01233E]/20"
                  />
                </div>

                {/* Optional Photo Upload */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[#0A0A0A]">
                      Add a photo <span className="text-[#0A0A0A]/55 font-normal">(optional · JPG, PNG, or WebP, max 1.5 MB)</span>
                    </span>
                    {PHOTO_REVIEW_DISCOUNT_CONFIG.enabled &&
                      PHOTO_REVIEW_DISCOUNT_CONFIG.amount !== null &&
                      PHOTO_REVIEW_DISCOUNT_CONFIG.label && (
                        <span className="text-[12px] font-medium text-[#008060]">
                          {PHOTO_REVIEW_DISCOUNT_CONFIG.label}
                        </span>
                      )}
                  </div>

                  {photoDataUrl ? (
                    <div className="relative inline-block">
                      <img
                        src={photoDataUrl}
                        alt="Review upload preview"
                        className="w-28 h-28 rounded-2xl object-cover border border-black/10"
                      />
                      <button
                        type="button"
                        aria-label="Remove photo"
                        onClick={handleRemovePhoto}
                        className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center cursor-pointer shadow-sm"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="invite-review-photo-btn"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full h-20 rounded-2xl border border-dashed border-black/20 bg-[#F5F4F0] hover:bg-[#ECEAE2] text-[#0A0A0A]/75 text-[13.5px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4 text-[#01233E]" />
                      <span>Upload a product photo</span>
                    </button>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />

                  {photoError && (
                    <p role="alert" className="text-[12.5px] text-red-600">
                      {photoError}
                    </p>
                  )}
                </div>

                {submitError && (
                  <p role="alert" className="text-[13px] font-medium text-red-600">
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  data-testid="invite-review-submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#01233E] text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <span>Submit Verified Review</span>
                  )}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
