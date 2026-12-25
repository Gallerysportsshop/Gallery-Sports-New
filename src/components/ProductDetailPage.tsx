import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Check,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  Ruler,
  Share2,
  ShieldCheck,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import {
  APPAREL_SIZE_CHART,
  BOTTOMS_SIZE_CHART,
  type ProductReviewItem,
  addProductReviewRecord,
  buildProductPath,
  computeReviewSummary,
  loadAllProductReviews,
  requiresExplicitSizeSelection,
  saveAllProductReviews,
  shouldShowApparelSizeGuide,
  validateProductReviewInput,
} from '../data/productReviewsLogic';
import {
  DEFAULT_FREE_SHIPPING_RULE,
  resolveEffectiveProductPricing,
} from '../data/promotionsLogic';
import { DEFAULT_SHIPPING_SETTINGS } from '../data/ordersWorkflowLogic';
import {
  DEFAULT_WHATSAPP_ORDER_NUMBER,
  type ShopProduct,
  buildWhatsAppTeamKitsUrl,
  formatTakaPrice,
  isProductInStock,
  resolveProductStock,
} from '../data/shopData';
import {
  type AddBundlePayload,
  StorefrontBundlesSection,
} from './StorefrontBundlesSection';

interface ProductDetailPageProps {
  productId: string;
  initialSelection?: {
    variant?: string;
    quantity?: number;
  };
  onBackToShop: () => void;
  onSelectProduct: (product: ShopProduct) => void;
  onAddToCart: (
    product: ShopProduct,
    variant: string,
    quantity?: number,
    pricingOverride?: { price: number; originalPrice?: number; discountBadge?: string }
  ) => void;
  onAddBundleToCart?: (payload: AddBundlePayload) => void;
  onOpenCart: () => void;
}

function resolveInitialVariant(
  product: ShopProduct | null,
  initialVariant?: string
): string {
  if (!product) return '';
  if (typeof initialVariant === 'string') {
    if (initialVariant === '' && requiresExplicitSizeSelection(product)) {
      return '';
    }
    if (product.variants.includes(initialVariant)) {
      return initialVariant;
    }
  }
  if (requiresExplicitSizeSelection(product)) {
    return '';
  }
  return product.variants[0] ?? 'Standard';
}

function clampInitialQuantity(
  product: ShopProduct | null,
  rawQty?: number
): number {
  if (!product) return 1;
  const stockCount = resolveProductStock(product);
  const maxSelectableQty =
    isProductInStock(product) && typeof stockCount === 'number' && stockCount > 0
      ? Math.min(20, stockCount)
      : 20;
  const candidate =
    typeof rawQty === 'number' && Number.isFinite(rawQty) ? Math.round(rawQty) : 1;
  return Math.min(maxSelectableQty, Math.max(1, candidate));
}

export function ProductDetailPage({
  productId,
  initialSelection,
  onBackToShop,
  onSelectProduct,
  onAddToCart,
  onAddBundleToCart,
  onOpenCart,
}: ProductDetailPageProps) {
  const { content } = useCms();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { products, categories } = content.shopPage;

  const product = useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [products, productId]
  );

  const [selectedVariant, setSelectedVariant] = useState<string>(() =>
    resolveInitialVariant(product, initialSelection?.variant)
  );
  const [quantity, setQuantity] = useState<number>(() =>
    clampInitialQuantity(product, initialSelection?.quantity)
  );
  const [sizeError, setSizeError] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [sizeUnit, setSizeUnit] = useState<'in' | 'cm'>('in');
  const [sizeTab, setSizeTab] = useState<'tops' | 'bottoms'>('tops');

  // Local customer reviews state
  const [reviewsMap, setReviewsMap] = useState<Record<string, ProductReviewItem[]>>(() =>
    loadAllProductReviews()
  );
  const [reviewerName, setReviewerName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewFit, setReviewFit] = useState<ProductReviewItem['sizeFit']>('True to size');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSaved, setReviewSaved] = useState(false);

  useEffect(() => {
    setSelectedVariant(resolveInitialVariant(product, initialSelection?.variant));
    setQuantity(clampInitialQuantity(product, initialSelection?.quantity));
    setSizeError(false);
    setCopiedLink(false);
    setReviewError(null);
    setReviewSaved(false);
    if (product && /short|legging|pant|trouser/i.test(product.name)) {
      setSizeTab('bottoms');
    } else {
      setSizeTab('tops');
    }
  }, [product?.id, initialSelection?.variant, initialSelection?.quantity]);

  if (!product) {
    return (
      <main
        data-testid="product-detail-not-found"
        className="w-full min-h-[65vh] bg-[#F5F4F0] text-[#0A0A0A] pt-24 md:pt-32 pb-20 px-6 flex items-center justify-center"
      >
        <div className="max-w-[460px] w-full rounded-3xl bg-white border border-black/10 p-8 text-center shadow-sm">
          <h1 className="text-[26px] font-medium tracking-[-0.025em]">
            Product not found
          </h1>
          <p className="mt-2 text-[14.5px] text-[#0A0A0A]/65">
            This item may have been removed or the link may be outdated.
          </p>
          <button
            type="button"
            onClick={onBackToShop}
            className="mt-6 h-11 px-6 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[14px] font-medium cursor-pointer transition-colors"
          >
            Back to Shop
          </button>
        </div>
      </main>
    );
  }

  const categoryMeta = categories.find((c) => c.id === product.category);
  const needsExplicitSize = requiresExplicitSizeSelection(product);
  const activeVariant = product.variants.includes(selectedVariant)
    ? selectedVariant
    : needsExplicitSize
    ? ''
    : product.variants[0] ?? 'Standard';
  const pricing = resolveEffectiveProductPricing(
    product,
    activeVariant || product.variants[0],
    content.promotions
  );
  const inStock = isProductInStock(product);
  const stockCount = resolveProductStock(product);
  const maxSelectableQty =
    inStock && typeof stockCount === 'number' && stockCount > 0
      ? Math.min(20, stockCount)
      : 20;
  const effectiveQty = inStock ? Math.min(quantity, maxSelectableQty) : 1;
  const isContain = product.imageFit === 'contain';
  const visibleSpecs = product.specs.filter((s) => s.trim().length > 0);
  const showSizeGuide = shouldShowApparelSizeGuide(product);

  const shippingRates = content.shopPage.shippingSettings ?? DEFAULT_SHIPPING_SETTINGS;
  const insideDhakaRate = shippingRates.insideDhakaRate;
  const outsideDhakaRate = shippingRates.outsideDhakaRate;
  const freeShippingRule = content.promotions?.freeShippingRule ?? DEFAULT_FREE_SHIPPING_RULE;

  const productReviews = reviewsMap[product.id] ?? [];
  const reviewSummary = computeReviewSummary(productReviews);

  const relatedProducts = products
    .filter((p) => p.id !== product.id && p.category === product.category)
    .slice(0, 3);
  const fallbackRelated =
    relatedProducts.length > 0
      ? relatedProducts
      : products.filter((p) => p.id !== product.id).slice(0, 3);

  const sharePath = buildProductPath(product.id);
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${sharePath}`
      : `https://gallerysports.shop${sharePath}`;

  const whatsappUrl = buildWhatsAppTeamKitsUrl(
    content.hero.whatsappNumber || DEFAULT_WHATSAPP_ORDER_NUMBER,
    `Hello Gallery Sports, I would like to order "${product.name}" (Option: ${
      activeVariant || 'Not selected yet'
    }, Qty: ${effectiveQty}). Link: ${shareUrl}`
  );

  const handleCopyShareLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleAdd = (openBag = true) => {
    if (!inStock) return;
    if (needsExplicitSize && !activeVariant) {
      setSizeError(true);
      if (typeof document !== 'undefined') {
        const sizeEl = document.getElementById('pdp-size-selector');
        sizeEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    onAddToCart(
      product,
      activeVariant,
      effectiveQty,
      pricing.hasDiscount
        ? {
            price: pricing.finalPrice,
            originalPrice: pricing.originalPrice,
            discountBadge: pricing.discountBadgeLabel,
          }
        : undefined
    );
    if (openBag) {
      onOpenCart();
    }
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateProductReviewInput({
      authorName: reviewerName,
      rating: reviewRating,
      comment: reviewComment,
    });
    if (!validation.ok) {
      setReviewError(validation.error);
      setReviewSaved(false);
      return;
    }
    const nextMap = addProductReviewRecord(reviewsMap, {
      productId: product.id,
      authorName: reviewerName,
      rating: reviewRating,
      comment: reviewComment,
      sizeFit: showSizeGuide ? reviewFit : undefined,
    });
    setReviewsMap(nextMap);
    saveAllProductReviews(nextMap);
    setReviewerName('');
    setReviewRating(5);
    setReviewComment('');
    setReviewError(null);
    setReviewSaved(true);
    setTimeout(() => setReviewSaved(false), 3000);
  };

  return (
    <main
      data-testid="product-detail-page"
      className="w-full bg-[#F5F4F0] text-[#0A0A0A] pt-20 md:pt-28 pb-28 md:pb-24"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-10">
        {/* Top Breadcrumb & Share Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-2 text-[13px] text-[#0A0A0A]/75">
            <button
              type="button"
              data-testid="pdp-back-to-shop"
              onClick={onBackToShop}
              className="inline-flex items-center gap-1.5 font-medium text-[#0A0A0A] hover:text-[#01233E] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Shop</span>
            </button>
            <span>/</span>
            <span>{categoryMeta?.label ?? product.category}</span>
            <span className="hidden sm:inline">/</span>
            <span className="hidden sm:inline text-[#0A0A0A]/85 truncate max-w-[260px]">
              {product.name}
            </span>
          </div>

          <button
            type="button"
            data-testid="pdp-share-link-btn"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white border border-black/10 hover:bg-[#FFFE54] text-[12.5px] font-medium text-[#0A0A0A] transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#008060]" />
                <span>Link copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Copy link</span>
              </>
            )}
          </button>
        </div>

        {/* Main 2-Column Split: Gallery Left + Sticky Purchase Module Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Stage: Product Photography */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 lg:sticky lg:top-28"
          >
            <div className="relative aspect-[4/5] w-full rounded-3xl overflow-hidden bg-[#ECEAE2] border border-black/6 shadow-sm">
              <img
                src={product.image}
                alt={product.name}
                referrerPolicy="no-referrer"
                style={
                  isContain
                    ? { objectPosition: 'center center', transform: 'none' }
                    : {
                        objectPosition: product.objectPosition ?? 'center center',
                        transformOrigin: product.objectPosition ?? 'center center',
                        transform: product.imageTransform ?? 'none',
                      }
                }
                className={`w-full h-full ${isContain ? 'object-contain p-8' : 'object-cover'}`}
              />
              {pricing.hasDiscount && (
                <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#D1F7C4] text-[#008060] text-[12px] font-bold shadow-xs">
                  {pricing.discountBadgeLabel}
                </span>
              )}
            </div>
          </motion.div>

          {/* Right Contiguous Purchase Module */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 rounded-3xl bg-white border border-black/8 p-6 sm:p-8 shadow-[0_2px_16px_rgba(0,0,0,0.03)] space-y-6"
          >
            <div>
              <p className="text-[12.5px] font-medium uppercase tracking-[0.06em] text-[#0A0A0A]/70">
                {categoryMeta?.label ?? product.category} · {product.edition}
              </p>
              <h1 className="mt-2 text-[28px] sm:text-[34px] font-medium leading-[1.12] tracking-[-0.028em] text-[#0A0A0A]">
                {product.name}
              </h1>

              {/* Price & Rating Summary Row */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span
                    data-testid="pdp-price"
                    className="inline-flex items-center px-3.5 py-1 rounded-xl bg-[#FFFE54] text-[22px] font-semibold tabular-nums text-[#0A0A0A]"
                  >
                    {formatTakaPrice(pricing.finalPrice)}
                  </span>
                  {pricing.hasDiscount && (
                    <span className="text-[15px] text-[#0A0A0A]/65 line-through tabular-nums">
                      {formatTakaPrice(pricing.originalPrice)}
                    </span>
                  )}
                </div>

                <a
                  href="#pdp-reviews"
                  data-testid="pdp-review-summary"
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0A0A0A]/80 hover:text-[#0A0A0A]"
                >
                  <Star
                    className={`w-4 h-4 ${
                      reviewSummary.count > 0
                        ? 'fill-[#F59E0B] text-[#F59E0B]'
                        : 'text-black/35'
                    }`}
                  />
                  {reviewSummary.count > 0 ? (
                    <>
                      <span className="tabular-nums">{reviewSummary.averageRating.toFixed(1)}</span>
                      <span className="text-[#0A0A0A]/70">
                        ({reviewSummary.count} review{reviewSummary.count === 1 ? '' : 's'})
                      </span>
                    </>
                  ) : (
                    <span className="text-[#0A0A0A]/70 hover:underline">
                      No reviews yet · Write a review
                    </span>
                  )}
                </a>
              </div>

              <p className="mt-4 text-[14.5px] leading-[1.6] text-[#0A0A0A]/75">
                {product.description}
              </p>
            </div>

            {/* Variant / Size Selection + Size Guide Trigger */}
            <div id="pdp-size-selector" className="pt-5 border-t border-black/8">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span
                  className={`text-[12.5px] font-semibold ${
                    sizeError ? 'text-red-600' : 'text-[#0A0A0A]'
                  }`}
                >
                  {needsExplicitSize ? 'Size' : 'Option'}:{' '}
                  <span
                    className={`font-normal ${
                      sizeError
                        ? 'text-red-600'
                        : activeVariant
                        ? 'text-[#0A0A0A]/75'
                        : 'text-[#0A0A0A]/70'
                    }`}
                  >
                    {activeVariant || 'Select a size'}
                  </span>
                </span>
                {showSizeGuide && (
                  <button
                    type="button"
                    data-testid="pdp-size-guide-btn"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#01233E] hover:underline cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Size guide</span>
                  </button>
                )}
              </div>

              <div
                data-testid="pdp-variants"
                className={`flex flex-wrap gap-2 rounded-2xl transition-all ${
                  sizeError ? 'ring-2 ring-red-500 bg-red-50/80 p-2' : ''
                }`}
              >
                {product.variants.map((variant) => {
                  const active = variant === activeVariant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      aria-pressed={active}
                      data-testid={`pdp-variant-${variant}`}
                      onClick={() => {
                        setSelectedVariant(variant);
                        setSizeError(false);
                      }}
                      className={`min-w-[48px] h-10 px-4 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer border ${
                        active
                          ? 'bg-[#01233E] text-white border-[#01233E]'
                          : sizeError
                          ? 'bg-white text-[#0A0A0A] border-red-400 hover:border-[#01233E]'
                          : 'bg-[#F5F4F0] text-[#0A0A0A] border-transparent hover:border-black/20'
                      }`}
                    >
                      {variant}
                    </button>
                  );
                })}
              </div>

              {sizeError && (
                <p
                  role="alert"
                  data-testid="pdp-size-error"
                  className="mt-2 text-[12.5px] font-medium text-red-600"
                >
                  Please select a size before adding to bag.
                </p>
              )}
            </div>

            {/* Live Stock Status */}
            <div
              data-testid="pdp-stock-status"
              className="flex items-center gap-2.5 text-[13.5px] font-medium"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  inStock ? 'bg-emerald-500' : 'bg-red-500'
                }`}
                aria-hidden="true"
              />
              {inStock ? (
                <span className="text-emerald-700">
                  In stock
                  {typeof stockCount === 'number' ? ` · ${stockCount} available` : ''}
                </span>
              ) : (
                <span className="text-red-600">Currently out of stock</span>
              )}
            </div>

            {/* Quantity & Primary Actions */}
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div
                  className={`inline-flex items-center rounded-full border border-black/15 h-12 px-1 ${
                    !inStock ? 'opacity-45 pointer-events-none' : ''
                  }`}
                >
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={!inStock || effectiveQty <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center text-[14px] font-medium tabular-nums">
                    {effectiveQty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={!inStock || effectiveQty >= maxSelectableQty}
                    onClick={() =>
                      setQuantity((q) => Math.min(maxSelectableQty, q + 1))
                    }
                    className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="pdp-add-to-bag"
                  disabled={!inStock}
                  onClick={() => handleAdd(true)}
                  className={`flex-1 h-12 px-6 rounded-full text-[14.5px] font-medium transition-colors tabular-nums ${
                    inStock
                      ? 'bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] cursor-pointer'
                      : 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
                  }`}
                >
                  {inStock
                    ? `Add to Bag · ${formatTakaPrice(pricing.finalPrice * effectiveQty)}`
                    : 'Out of Stock'}
                </button>
              </div>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 rounded-full border border-black/15 bg-white hover:bg-[#F5F4F0] text-[#0A0A0A] text-[13.5px] font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#008060]" />
                <span>Order or ask on WhatsApp</span>
              </a>
            </div>

            {/* Key Specs */}
            {visibleSpecs.length > 0 && (
              <div className="pt-5 border-t border-black/8">
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#0A0A0A]/75 mb-3">
                  Key Highlights
                </h2>
                <ul className="space-y-2 text-[14px] text-[#0A0A0A]/85">
                  {visibleSpecs.map((spec, idx) => (
                    <li key={`${spec}-${idx}`} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#01233E] shrink-0 mt-0.5" />
                      <span>{spec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Trust, Delivery Charge/Time, COD & Exchange Info (sourced from store config & policies) */}
            <div
              data-testid="pdp-delivery-exchange-info"
              className="pt-5 border-t border-black/8 space-y-3"
            >
              <div className="rounded-2xl bg-[#F5F4F0] p-4 space-y-2.5 text-[13.5px] text-[#0A0A0A]/85">
                <div className="flex items-start gap-2.5">
                  <Truck className="w-4 h-4 text-[#01233E] shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[#0A0A0A]">
                      Delivery Charge &amp; Estimated Time
                    </p>
                    <p>
                      Inside Dhaka Metro: <span className="font-medium text-[#0A0A0A]">{formatTakaPrice(insideDhakaRate)}</span> · 24 to 48 hours
                    </p>
                    <p>
                      Outside Dhaka: <span className="font-medium text-[#0A0A0A]">{formatTakaPrice(outsideDhakaRate)}</span> · 48 to 72 hours
                    </p>
                    {freeShippingRule.enabled && freeShippingRule.thresholdAmount > 0 && (
                      <p className="text-[#008060] font-medium">
                        Free nationwide delivery on orders of {formatTakaPrice(freeShippingRule.thresholdAmount)} or more.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-black/8">
                  <ShieldCheck className="w-4 h-4 text-[#01233E] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#0A0A0A]">Cash on Delivery (COD)</p>
                    <p>Available nationwide across Bangladesh. Inspect outer seal and item before paying.</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-black/8">
                  <RefreshCw className="w-4 h-4 text-[#01233E] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#0A0A0A]">7-Day Exchange Policy</p>
                    <p>
                      Size exchange or replacement within 7 days if unused, unwashed, with original tags &amp; packaging. Instant doorstep return for damaged or wrong items at no extra charge.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {onAddBundleToCart && (
              <StorefrontBundlesSection
                bundles={content.promotions?.bundles ?? []}
                products={products}
                variant="quick-view"
                filterProductId={product.id}
                preferredVariants={activeVariant ? { [product.id]: activeVariant } : {}}
                onAddBundleToCart={onAddBundleToCart}
                onOpenCart={onOpenCart}
              />
            )}
          </motion.div>
        </div>

        {/* Customer Reviews Section */}
        <section
          id="pdp-reviews"
          data-testid="pdp-reviews-section"
          className="mt-16 rounded-3xl bg-white border border-black/8 p-6 sm:p-8 shadow-[0_2px_14px_rgba(0,0,0,0.03)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Summary & List */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="text-[24px] font-medium tracking-[-0.025em] text-[#0A0A0A]">
                  Customer Reviews
                </h2>
                <p className="mt-1 text-[14px] text-[#0A0A0A]/70">
                  {reviewSummary.count > 0
                    ? `${reviewSummary.averageRating.toFixed(1)} out of 5 based on ${reviewSummary.count} review${reviewSummary.count === 1 ? '' : 's'}.`
                    : 'No reviews yet for this product. Share your experience after ordering.'}
                </p>
              </div>

              {reviewSummary.count > 0 && (
                <div className="flex items-center gap-6 rounded-2xl bg-[#F5F4F0] p-4">
                  <div className="text-center shrink-0">
                    <p className="text-[36px] font-semibold leading-none tabular-nums">
                      {reviewSummary.averageRating.toFixed(1)}
                    </p>
                    <div className="mt-1.5 flex items-center justify-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${
                            star <= Math.round(reviewSummary.averageRating)
                              ? 'fill-[#F59E0B] text-[#F59E0B]'
                              : 'text-black/15'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex-1 space-y-1.5">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = reviewSummary.breakdown[star] ?? 0;
                      const pct =
                        reviewSummary.count > 0
                          ? Math.round((count / reviewSummary.count) * 100)
                          : 0;
                      return (
                        <div key={star} className="flex items-center gap-2 text-[12px] tabular-nums">
                          <span className="w-4 text-[#0A0A0A]/70">{star}</span>
                          <div className="flex-1 h-2 rounded-full bg-black/8 overflow-hidden">
                            <div
                              className="h-full bg-[#01233E] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-7 text-right text-[#0A0A0A]/75">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {productReviews.length > 0 && (
                <div className="divide-y divide-black/8">
                  {productReviews.map((review) => (
                    <article key={review.id} className="py-4 first:pt-0 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold text-[#0A0A0A]">
                            {review.authorName}
                          </span>
                          {review.sizeFit && (
                            <span className="px-2 py-0.5 rounded-full bg-[#F5F4F0] text-[12px] font-medium text-[#0A0A0A]/75">
                              {review.sizeFit}
                            </span>
                          )}
                        </div>
                        <span className="text-[12.5px] text-[#0A0A0A]/70 tabular-nums">
                          {review.createdAt}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= review.rating
                                ? 'fill-[#F59E0B] text-[#F59E0B]'
                                : 'text-black/15'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[14px] leading-[1.55] text-[#0A0A0A]/80">
                        {review.comment}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Right Write a Review Form */}
            <form
              onSubmit={handleSubmitReview}
              data-testid="pdp-review-form"
              className="lg:col-span-5 rounded-2xl bg-[#F5F4F0] p-5 space-y-4 self-start"
            >
              <h3 className="text-[16px] font-semibold text-[#0A0A0A]">
                Write a review
              </h3>

              <div>
                <span className="block text-[12px] font-medium text-[#0A0A0A]/75 mb-1.5">
                  Rating
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`Rate ${star} out of 5 stars`}
                      onClick={() => setReviewRating(star)}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 transition-colors ${
                          star <= reviewRating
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
                  htmlFor="pdp-reviewer-name"
                  className="block text-[12px] font-medium text-[#0A0A0A]/75 mb-1"
                >
                  Your name
                </label>
                <input
                  id="pdp-reviewer-name"
                  data-testid="pdp-reviewer-name"
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="e.g. Sajid Rahman"
                  className="w-full h-10 rounded-xl bg-white border border-black/10 px-3 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#01233E]/20"
                />
              </div>

              {showSizeGuide && (
                <div>
                  <span className="block text-[12px] font-medium text-[#0A0A0A]/75 mb-1">
                    How did it fit?
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Runs small', 'True to size', 'Runs large'] as const).map((fit) => (
                      <button
                        key={fit}
                        type="button"
                        onClick={() => setReviewFit(fit)}
                        className={`h-8 rounded-lg text-[12px] font-medium border cursor-pointer transition-colors ${
                          reviewFit === fit
                            ? 'bg-[#01233E] text-white border-[#01233E]'
                            : 'bg-white text-[#0A0A0A]/80 border-black/15 hover:text-[#0A0A0A]'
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
                  htmlFor="pdp-review-comment"
                  className="block text-[12px] font-medium text-[#0A0A0A]/75 mb-1"
                >
                  Your review
                </label>
                <textarea
                  id="pdp-review-comment"
                  data-testid="pdp-review-comment"
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share fabric feel, sizing accuracy, or delivery experience..."
                  className="w-full rounded-xl bg-white border border-black/10 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#01233E]/20"
                />
              </div>

              {reviewError && (
                <p role="alert" className="text-[12px] font-medium text-red-600">
                  {reviewError}
                </p>
              )}
              {reviewSaved && (
                <p className="text-[12px] font-medium text-[#008060]">
                  Thank you! Your review has been posted.
                </p>
              )}

              <button
                type="submit"
                data-testid="pdp-review-submit"
                className="w-full h-10 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] text-white text-[13.5px] font-medium transition-colors cursor-pointer"
              >
                Post review
              </button>
            </form>
          </div>
        </section>

        {/* Related Gear */}
        {fallbackRelated.length > 0 && (
          <section className="mt-16">
            <div className="flex items-end justify-between gap-4 mb-6">
              <h2 className="text-[24px] sm:text-[28px] font-medium tracking-[-0.025em] text-[#0A0A0A]">
                You might also like
              </h2>
              <button
                type="button"
                onClick={onBackToShop}
                className="text-[13.5px] font-medium text-[#01233E] hover:underline cursor-pointer"
              >
                View all gear
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {fallbackRelated.map((item) => {
                const itemPrice = resolveEffectiveProductPricing(
                  item,
                  item.variants[0],
                  content.promotions
                );
                const itemContain = item.imageFit === 'contain';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectProduct(item)}
                    className="group text-left cursor-pointer"
                  >
                    <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#ECEAE2]">
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full transition-transform duration-500 group-hover:scale-105 ${
                          itemContain ? 'object-contain p-5' : 'object-cover'
                        }`}
                      />
                    </div>
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <span className="text-[16px] font-medium text-[#0A0A0A] group-hover:text-[#01233E] truncate">
                        {item.name}
                      </span>
                      <span className="text-[14.5px] font-semibold tabular-nums shrink-0">
                        {formatTakaPrice(itemPrice.finalPrice)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Buy Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-black/10 px-4 py-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] text-[#0A0A0A]/70 truncate">
            {activeVariant || 'Select a size'}
          </p>
          <p className="text-[16px] font-semibold tabular-nums">
            {formatTakaPrice(pricing.finalPrice * effectiveQty)}
          </p>
        </div>
        <button
          type="button"
          data-testid="pdp-mobile-add-to-bag"
          disabled={!inStock}
          onClick={() => handleAdd(true)}
          className={`h-11 px-6 rounded-full text-[14px] font-medium shrink-0 ${
            inStock
              ? 'bg-[#FFFE54] text-[#0A0A0A]'
              : 'bg-[#E5E7EB] text-[#6B7280]'
          }`}
        >
          {!inStock
            ? 'Stock Out'
            : needsExplicitSize && !activeVariant
            ? 'Select a size'
            : 'Add to Bag'}
        </button>
      </div>

      {/* Size Guide Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {sizeGuideOpen && (
              <div
                className="fixed inset-0 z-[80] flex items-center justify-center p-4"
                role="dialog"
                aria-modal="true"
                aria-label="Size Guide"
                data-testid="pdp-size-guide-modal"
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setSizeGuideOpen(false)}
                  className="fixed inset-0 bg-[#011729]/60 backdrop-blur-xs"
                />
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 12 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="relative z-10 w-full max-w-[540px] rounded-3xl bg-white text-[#0A0A0A] p-6 shadow-2xl space-y-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-[20px] font-semibold tracking-[-0.02em]">
                        Size Guide
                      </h3>
                      <p className="text-[13px] text-[#0A0A0A]/70">
                        Standard athletic fit measurements. Size up for a looser feel.
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Close size guide"
                      onClick={() => setSizeGuideOpen(false)}
                      className="w-9 h-9 rounded-full bg-[#F5F4F0] hover:bg-black/10 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="inline-flex p-0.5 rounded-lg bg-[#F5F4F0]">
                      <button
                        type="button"
                        onClick={() => setSizeTab('tops')}
                        className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium cursor-pointer ${
                          sizeTab === 'tops' ? 'bg-[#01233E] text-white' : 'text-[#0A0A0A]/75'
                        }`}
                      >
                        Jerseys &amp; Tops
                      </button>
                      <button
                        type="button"
                        onClick={() => setSizeTab('bottoms')}
                        className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium cursor-pointer ${
                          sizeTab === 'bottoms' ? 'bg-[#01233E] text-white' : 'text-[#0A0A0A]/75'
                        }`}
                      >
                        Shorts &amp; Leggings
                      </button>
                    </div>

                    <div className="inline-flex p-0.5 rounded-lg bg-[#F5F4F0]">
                      {(['in', 'cm'] as const).map((unit) => (
                        <button
                          key={unit}
                          type="button"
                          onClick={() => setSizeUnit(unit)}
                          className={`px-2.5 py-1 rounded-md text-[12.5px] font-medium uppercase cursor-pointer ${
                            sizeUnit === unit ? 'bg-white text-[#0A0A0A] shadow-xs' : 'text-[#0A0A0A]/75'
                          }`}
                        >
                          {unit}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-black/10">
                    {sizeTab === 'tops' ? (
                      <table className="w-full text-left text-[13px] tabular-nums">
                        <thead className="bg-[#F5F4F0] text-[#0A0A0A]/70">
                          <tr>
                            <th className="py-2.5 px-4 font-semibold">Size</th>
                            <th className="py-2.5 px-4 font-semibold">Chest</th>
                            <th className="py-2.5 px-4 font-semibold">Length</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/8">
                          {APPAREL_SIZE_CHART.map((row) => (
                            <tr key={row.size}>
                              <td className="py-2.5 px-4 font-semibold">{row.size}</td>
                              <td className="py-2.5 px-4">
                                {sizeUnit === 'in' ? row.chestIn : row.chestCm}
                              </td>
                              <td className="py-2.5 px-4">
                                {sizeUnit === 'in' ? row.lengthIn : row.lengthCm}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full text-left text-[13px] tabular-nums">
                        <thead className="bg-[#F5F4F0] text-[#0A0A0A]/70">
                          <tr>
                            <th className="py-2.5 px-4 font-semibold">Size</th>
                            <th className="py-2.5 px-4 font-semibold">Waist</th>
                            <th className="py-2.5 px-4 font-semibold">Short / Full Length</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/8">
                          {BOTTOMS_SIZE_CHART.map((row) => (
                            <tr key={row.size}>
                              <td className="py-2.5 px-4 font-semibold">{row.size}</td>
                              <td className="py-2.5 px-4">
                                {sizeUnit === 'in' ? row.waistIn : row.waistCm}
                              </td>
                              <td className="py-2.5 px-4">
                                {sizeUnit === 'in' ? row.lengthIn : row.lengthCm}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </main>
  );
}
