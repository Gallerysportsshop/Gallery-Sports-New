import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Minus, Plus, Search, ShoppingBag, X } from 'lucide-react';
import {
  AnimatePresence,
  MotionValue,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useVelocity,
} from 'motion/react';
import { useCms } from '../context/CmsContext';
import { usePageTransition } from './PageTransitionCurtain';
import { useSmoothScroll } from './SmoothScrollManager';
import {
  PriceRangeFilter,
  ShopCategoryId,
  ShopProduct,
  SortOption,
  buildDynamicPriceFilters,
  formatTakaPrice,
  isProductInStock,
  queryProducts,
  resolveProductStock,
} from '../data/shopData';
import { resolveEffectiveProductPricing } from '../data/promotionsLogic';
import { buildProductImageAlt, stripMarkdownText } from '../data/pageSeo';
import { requiresExplicitSizeSelection } from '../data/productReviewsLogic';
import {
  HangingPriceTag,
  type HangingPriceTagHandle,
} from './HangingPriceTag';
import {
  type AddBundlePayload,
  StorefrontBundlesSection,
} from './StorefrontBundlesSection';

interface ShopPageProps {
  cartCount: number;
  initialProductId?: string | null;
  onClearInitialProduct?: () => void;
  onAddToCart: (
    product: ShopProduct,
    variant: string,
    quantity?: number,
    pricingOverride?: { price: number; originalPrice?: number; discountBadge?: string }
  ) => void;
  onAddBundleToCart?: (payload: AddBundlePayload) => void;
  onOpenCart: () => void;
  onOpenProductPage?: (
    product: ShopProduct,
    initialSelection?: { variant?: string; quantity?: number }
  ) => void;
  onActiveCategoryChange?: (categoryLabel: string | null) => void;
}

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'featured', label: 'Featured' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
];



interface ShopProductCardProps {
  product: ShopProduct;
  categoryLabel: string;
  cardIndex: number;
  isTopPriorityRow: boolean;
  activeVariant: string;
  sizeError: boolean;
  isHovered: boolean;
  isJustAdded: boolean;
  smoothVelocity: MotionValue<number>;
  reducedMotion: boolean;
  promotions?: import('../data/promotionsLogic').PromotionsConfig;
  onHoverChange: (hovered: boolean) => void;
  onSelectVariant: (variant: string) => void;
  onQuickAdd: (variant: string) => void;
  onOpenQuickView: () => void;
}

const SIZE_VARIANT_ORDER = [
  'xxs',
  'xs',
  's',
  'm',
  'l',
  'xl',
  'xxl',
  'xxxl',
  '2xl',
  '3xl',
  '4xl',
  'small',
  'medium',
  'large',
];

function getSmallestVariant(variants: readonly string[]): string | undefined {
  if (variants.length === 0) return undefined;
  let best = variants[0];
  let bestRank = SIZE_VARIANT_ORDER.indexOf(best.trim().toLowerCase());
  for (let i = 1; i < variants.length; i += 1) {
    const candidate = variants[i];
    const rank = SIZE_VARIANT_ORDER.indexOf(candidate.trim().toLowerCase());
    if (rank !== -1 && (bestRank === -1 || rank < bestRank)) {
      best = candidate;
      bestRank = rank;
    }
  }
  return best;
}

function ShopProductCard({
  product,
  categoryLabel,
  cardIndex,
  isTopPriorityRow,
  activeVariant,
  sizeError,
  isHovered,
  isJustAdded,
  smoothVelocity,
  reducedMotion,
  promotions,
  onHoverChange,
  onSelectVariant,
  onQuickAdd,
  onOpenQuickView,
}: ShopProductCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const tagRef = useRef<HangingPriceTagHandle | null>(null);
  const inView = useInView(cardRef, { once: true, amount: 0.06 });
  const isCardVisible = isTopPriorityRow || inView;
  const isOnlyStandardVariant =
    product.variants.length === 1 &&
    product.variants[0].trim().toLowerCase() === 'standard';
  const isNamedSizeDock = product.variants.every((v) =>
    SIZE_VARIANT_ORDER.includes(v.trim().toLowerCase())
  );
  const needsExplicitSize = requiresExplicitSizeSelection(product);
  const defaultPriceVariant = getSmallestVariant(product.variants);
  const pricing = resolveEffectiveProductPricing(
    product,
    activeVariant || defaultPriceVariant,
    promotions
  );
  const displayPrice = pricing.finalPrice;
  const inStock = isProductInStock(product);
  const stockCount = resolveProductStock(product);
  const isContainFit = product.imageFit === 'contain';

  const handleCardMouseEnter = (e: React.MouseEvent<HTMLElement>) => {
    onHoverChange(true);
    const rect = e.currentTarget.getBoundingClientRect();
    const enteredFromLeft = e.clientX - rect.left < rect.width / 2;
    tagRef.current?.kick(enteredFromLeft ? 1 : -1);
  };

  return (
    <motion.div
      ref={cardRef}
      initial={reducedMotion ? false : { opacity: 0, y: 28, scale: 0.965 }}
      animate={
        isCardVisible
          ? { opacity: 1, y: 0, scale: 1 }
          : reducedMotion
          ? { opacity: 1, y: 0, scale: 1 }
          : { opacity: 0, y: 28, scale: 0.965 }
      }
      transition={
        reducedMotion
          ? { duration: 0 }
          : {
              duration: 0.52,
              delay: (cardIndex % 3) * 0.07,
              ease: [0.16, 1, 0.3, 1],
            }
      }
    >
      <motion.article
        data-testid={`product-card-${product.id}`}
        whileHover={reducedMotion ? undefined : { scale: 1.022, y: -5 }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : { duration: 0.32, ease: [0.16, 1, 0.3, 1] }
        }
        onMouseEnter={handleCardMouseEnter}
        onMouseLeave={() => onHoverChange(false)}
        className="group relative pt-3 flex flex-col will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1"
      >
        {/* Physical Hanging Pendulum Price Tag Protruding Above Card Edge */}
        <HangingPriceTag
          ref={tagRef}
          productId={product.id}
          price={displayPrice}
          originalPrice={pricing.hasDiscount ? pricing.originalPrice : undefined}
          cardIndex={cardIndex}
          isCardVisible={isCardVisible}
          smoothVelocity={smoothVelocity}
          reducedMotion={reducedMotion}
        />

        {/* Tall 4:5 Portrait Product Container */}
        <div
          onClick={onOpenQuickView}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenQuickView();
            }
          }}
          aria-label={`View details for ${product.name}`}
          className="relative w-full aspect-[4/5] rounded-2xl overflow-hidden bg-[#ECEAE2] shadow-[0_4px_18px_rgba(0,0,0,0.05)] group-hover:shadow-[0_20px_42px_-10px_rgba(1,24,44,0.16),0_8px_18px_-4px_rgba(0,0,0,0.08)] transition-shadow duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01233E]"
        >
          {/* Product Image with Smooth Zoom */}
          <div className="w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]">
            <img
              src={product.image}
              alt={buildProductImageAlt(product, categoryLabel)}
              referrerPolicy="no-referrer"
              style={
                isContainFit
                  ? {
                      objectPosition: 'center center',
                      transform: 'none',
                    }
                  : {
                      objectPosition: product.objectPosition ?? 'center center',
                      transformOrigin: product.objectPosition ?? 'center center',
                      transform: product.imageTransform ?? 'none',
                    }
              }
              className={
                isContainFit
                  ? 'w-full h-full object-contain p-3'
                  : 'w-full h-full object-cover'
              }
            />
          </div>

          {pricing.hasDiscount && (
            <span
              data-testid={`product-discount-badge-${product.id}`}
              className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-bold shadow-xs"
            >
              {pricing.discountBadgeLabel}
            </span>
          )}

          {/* Electric Lime Hover Aura Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-400"
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(255, 254, 84, 0.34) 0%, rgba(255, 254, 84, 0.08) 52%, transparent 76%)',
            }}
          />
        </div>

        {/* Always-Visible Card Footer Below Photo (Works on Desktop & Touch Without Hover) */}
        <div className="mt-3.5 flex flex-col gap-2">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <button
                type="button"
                onClick={onOpenQuickView}
                className="text-left text-[17px] sm:text-[18px] font-medium leading-[1.25] tracking-[-0.02em] text-[#0A0A0A] group-hover:text-[#01233E] transition-colors cursor-pointer"
              >
                {product.name}
              </button>
              <div className="flex items-baseline gap-1.5 shrink-0 tabular-nums">
                {pricing.hasDiscount && (
                  <span className="text-[12.5px] text-[#0A0A0A]/70 line-through">
                    {formatTakaPrice(pricing.originalPrice)}
                  </span>
                )}
                <span
                  data-testid={`card-price-${product.id}`}
                  className="text-[15.5px] sm:text-[16px] font-semibold text-[#0A0A0A]"
                >
                  {formatTakaPrice(displayPrice)}
                </span>
              </div>
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[13px]">
              <p className="text-[#0A0A0A]/70 truncate">
                {categoryLabel} · {product.edition}
              </p>
              <span
                data-testid={`card-stock-${product.id}`}
                className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 ${
                  inStock ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${
                    inStock ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />
                {inStock
                  ? typeof stockCount === 'number'
                    ? `In stock (${stockCount})`
                    : 'In stock'
                  : 'Stock out'}
              </span>
            </div>
          </div>

          <div
            data-testid={`card-actions-${product.id}`}
            className="flex flex-wrap items-center justify-between gap-2 pt-0.5"
          >
            {!isOnlyStandardVariant && (
              <div
                data-testid={`card-variants-${product.id}`}
                className={`flex flex-wrap items-center gap-1.5 rounded-lg transition-all ${
                  sizeError
                    ? 'ring-2 ring-red-500 bg-red-50/90 px-1.5 py-1'
                    : ''
                }`}
              >
                {(isNamedSizeDock || needsExplicitSize) && (
                  <span
                    className={`text-[11.5px] font-semibold uppercase tracking-[0.06em] shrink-0 ${
                      sizeError ? 'text-red-600' : 'text-[#0A0A0A]/75'
                    }`}
                  >
                    Size
                  </span>
                )}
                {product.variants.map((variant) => {
                  const isActive = activeVariant === variant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      aria-pressed={isActive}
                      data-testid={`card-variant-${product.id}-${variant}`}
                      onClick={() => onSelectVariant(variant)}
                      className={`min-w-[32px] h-7 px-2 rounded-md text-[12px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'border-[#01233E] bg-[#01233E] text-white'
                          : sizeError
                          ? 'border-red-400 bg-white text-[#0A0A0A] hover:border-[#01233E]'
                          : 'border-black/15 bg-white text-[#0A0A0A]/85 hover:border-[#01233E]'
                      }`}
                    >
                      {variant}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              data-testid={`quick-add-${product.id}`}
              disabled={!inStock}
              onClick={() => {
                if (!inStock) return;
                onQuickAdd(activeVariant);
              }}
              className={`h-8 px-3.5 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 ml-auto ${
                !inStock
                  ? 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
                  : isJustAdded
                  ? 'bg-[#01233E] text-white cursor-pointer'
                  : 'bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] cursor-pointer'
              }`}
            >
              {!inStock ? (
                <span>Stock Out</span>
              ) : isJustAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Added</span>
                </>
              ) : (
                <span>+ Add</span>
              )}
            </button>
          </div>

          {sizeError && (
            <p
              role="alert"
              data-testid={`card-size-error-${product.id}`}
              className="text-[12px] font-medium text-red-600"
            >
              Please select a size first.
            </p>
          )}
        </div>
      </motion.article>
    </motion.div>
  );
}

export function ShopPage({
  cartCount,
  initialProductId,
  onClearInitialProduct,
  onAddToCart,
  onAddBundleToCart,
  onOpenCart,
  onOpenProductPage,
  onActiveCategoryChange,
}: ShopPageProps) {
  const { content } = useCms();
  const { title: shopTitle, categories: shopCategories, products: shopProducts } = content.shopPage;
  const [activeCategory, setActiveCategory] = useState<ShopCategoryId | 'all'>('all');
  const [priceRange, setPriceRange] = useState<PriceRangeFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [activeSizeWarningId, setActiveSizeWarningId] = useState<string | null>(null);
  const [quickViewSizeError, setQuickViewSizeError] = useState(false);
  const sizeWarningTimerRef = useRef<number | null>(null);
  const [hoveredProductId, setHoveredProductId] = useState<string | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<ShopProduct | null>(null);
  const [quickViewQuantity, setQuickViewQuantity] = useState(1);

  const clearSizeWarning = () => {
    if (sizeWarningTimerRef.current !== null) {
      window.clearTimeout(sizeWarningTimerRef.current);
      sizeWarningTimerRef.current = null;
    }
    setActiveSizeWarningId(null);
    setQuickViewSizeError(false);
  };

  const showSizeWarning = (productId: string, inQuickView: boolean) => {
    if (sizeWarningTimerRef.current !== null) {
      window.clearTimeout(sizeWarningTimerRef.current);
    }
    setActiveSizeWarningId(inQuickView ? null : productId);
    setQuickViewSizeError(inQuickView);
    sizeWarningTimerRef.current = window.setTimeout(() => {
      sizeWarningTimerRef.current = null;
      setActiveSizeWarningId(null);
      setQuickViewSizeError(false);
    }, 4000);
  };

  const closeQuickView = () => {
    setQuickViewProduct(null);
    clearSizeWarning();
  };

  useEffect(() => {
    return () => {
      if (sizeWarningTimerRef.current !== null) {
        window.clearTimeout(sizeWarningTimerRef.current);
        sizeWarningTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!onActiveCategoryChange) return;
    if (activeCategory === 'all') {
      onActiveCategoryChange(null);
      return;
    }
    const matched = shopCategories.find((c) => c.id === activeCategory);
    onActiveCategoryChange(matched?.label ?? null);
  }, [activeCategory, shopCategories, onActiveCategoryChange]);

  useEffect(() => {
    if (!onActiveCategoryChange) return;
    return () => onActiveCategoryChange(null);
  }, [onActiveCategoryChange]);

  const prefersReducedMotion = Boolean(useReducedMotion());
  const { triggerTransition } = usePageTransition();
  const { scrollTo } = useSmoothScroll();

  const handleCategoryTabClick = (nextCategory: ShopCategoryId | 'all') => {
    if (nextCategory === activeCategory) return;
    clearSizeWarning();
    triggerTransition(() => {
      setActiveCategory(nextCategory);
      scrollTo(0, { immediate: true });
    });
  };
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, {
    stiffness: 150,
    damping: 13,
    mass: 0.75,
  });

  useEffect(() => {
    if (!initialProductId) return;
    const match = shopProducts.find((p) => p.id === initialProductId);
    if (match) {
      clearSizeWarning();
      setQuickViewProduct(match);
      setQuickViewQuantity(1);
    }
    onClearInitialProduct?.();
  }, [initialProductId, shopProducts, onClearInitialProduct]);

  const dynamicPriceFilters = buildDynamicPriceFilters(shopProducts);
  const activePriceFilter =
    dynamicPriceFilters.find((pf) => pf.id === priceRange) ?? dynamicPriceFilters[0];

  const visibleProducts = queryProducts(shopProducts, {
    category: activeCategory,
    priceRange: activePriceFilter,
    sortBy,
    query: searchQuery,
  });

  const isGlobalPriceSorted = sortBy === 'price-asc' || sortBy === 'price-desc';

  const getActiveVariant = (product: ShopProduct) => {
    const picked = selectedVariants[product.id];
    if (picked && product.variants.includes(picked)) {
      return picked;
    }
    if (requiresExplicitSizeSelection(product)) {
      return '';
    }
    return product.variants[0] ?? 'Standard';
  };

  const handleSelectVariant = (productId: string, variant: string) => {
    setSelectedVariants((prev) => ({ ...prev, [productId]: variant }));
    if (activeSizeWarningId === productId || (quickViewProduct?.id === productId && quickViewSizeError)) {
      clearSizeWarning();
    }
  };

  const handleQuickAdd = (product: ShopProduct, quantity = 1, explicitVariant?: string): boolean => {
    if (!isProductInStock(product)) return false;
    const variant = explicitVariant ?? getActiveVariant(product);
    if (requiresExplicitSizeSelection(product) && !variant) {
      showSizeWarning(product.id, quickViewProduct?.id === product.id);
      return false;
    }
    clearSizeWarning();
    const pricing = resolveEffectiveProductPricing(product, variant, content.promotions);
    onAddToCart(
      product,
      variant,
      quantity,
      pricing.hasDiscount
        ? {
            price: pricing.finalPrice,
            originalPrice: pricing.originalPrice,
            discountBadge: pricing.discountBadgeLabel,
          }
        : undefined
    );
    setRecentlyAddedId(product.id);
    setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === product.id ? null : curr));
    }, 1100);
    return true;
  };

  const resetFilters = () => {
    clearSizeWarning();
    setActiveCategory('all');
    setPriceRange('all');
    setSortBy('featured');
    setSearchQuery('');
  };

  useEffect(() => {
    if (!quickViewProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeQuickView();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickViewProduct]);

  const categoriesToDisplay =
    activeCategory === 'all'
      ? shopCategories
      : shopCategories.filter((cat) => cat.id === activeCategory);

  return (
    <main className="w-full bg-[#F5F4F0] text-[#0A0A0A] pt-20 md:pt-28 pb-24">
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-10">
        {/* Storefront Title Header Row (SRIFUL Showcase Architecture, PADELON Font Preserved) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div className="flex flex-wrap items-baseline gap-3.5">
            <h1 className="text-[44px] sm:text-[56px] lg:text-[68px] font-medium leading-[0.98] tracking-[-0.03em] text-[#0A0A0A]">
              {shopTitle}
            </h1>
            <span
              data-testid="product-count-badge"
              className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#FFFE54] text-[#0A0A0A] text-[12px] font-semibold tracking-[0.04em] uppercase tabular-nums"
            >
              {visibleProducts.length} OF {shopProducts.length}
            </span>
          </div>

          <button
            type="button"
            data-testid="open-cart-button"
            onClick={onOpenCart}
            className="inline-flex items-center self-start sm:self-auto gap-2.5 h-11 px-5 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] text-white text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <ShoppingBag className="w-4 h-4 text-[#FFFE54]" />
            <span>Bag ({cartCount})</span>
          </button>
        </motion.div>

        {/* Structured White Filter Box Card */}
        <motion.section
          aria-label="Product filters"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
          className="mt-5 rounded-2xl bg-white border border-black/8 p-5 sm:p-6 shadow-[0_2px_14px_rgba(0,0,0,0.03)] space-y-5"
        >
          {/* Row 1: Collection Tabs & Search */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div>
              <span className="block text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]/75 mb-2.5">
                Collection
              </span>
              <div
                role="tablist"
                aria-label="Product categories"
                className="flex flex-wrap items-center gap-2"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === 'all'}
                  onClick={() => handleCategoryTabClick('all')}
                  className={`h-9 px-4 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategory === 'all'
                      ? 'bg-[#FFFE54] text-[#0A0A0A] border border-transparent'
                      : 'bg-white text-[#0A0A0A]/85 border border-black/20 hover:border-black/45'
                  }`}
                >
                  All
                </button>
                {shopCategories.map((cat) => {
                  const isSelected = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => handleCategoryTabClick(cat.id)}
                      className={`h-9 px-4 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFFE54] text-[#0A0A0A] border border-transparent'
                          : 'bg-white text-[#0A0A0A]/85 border border-black/20 hover:border-black/45'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="w-full lg:w-[270px]">
              <label
                htmlFor="shop-search-input"
                className="block text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]/75 mb-2.5"
              >
                Search
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#0A0A0A]/65 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="shop-search-input"
                  type="search"
                  aria-label="Search sports products"
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-4 rounded-full bg-[#F8F8F6] text-[13.5px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/60 border border-black/15 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Dynamic Price Brackets & Sort Selector */}
          <div className="pt-4 border-t border-black/6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="block text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]/75 mb-2.5">
                Price
              </span>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Price filter">
                {dynamicPriceFilters.map((pf) => {
                  const isActive = activePriceFilter.id === pf.id;
                  return (
                    <button
                      key={pf.id}
                      type="button"
                      data-testid={`price-filter-${pf.id}`}
                      aria-pressed={isActive}
                      onClick={() => setPriceRange(pf.id)}
                      className={`h-9 px-4 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#FFFE54] text-[#0A0A0A] border border-transparent'
                          : 'bg-white text-[#0A0A0A]/85 border border-black/20 hover:border-black/45'
                      }`}
                    >
                      {pf.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:min-w-[200px]">
              <label
                htmlFor="shop-sort-select"
                className="block text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]/75 mb-2.5"
              >
                Sort
              </label>
              <div className="relative">
                <select
                  id="shop-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full h-9 pl-4 pr-9 rounded-full bg-white text-[13px] font-medium text-[#0A0A0A] border border-black/20 hover:border-black/45 appearance-none focus:outline-none focus:ring-2 focus:ring-[#01233E] cursor-pointer"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#0A0A0A]/75 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>
        </motion.section>

        {/* Separated Category Product Showcase Sections */}
        <section id="shop-catalog" className="mt-8 md:mt-9">
          {visibleProducts.length === 0 ? (
            <div className="rounded-3xl bg-white border border-black/8 py-20 px-6 text-center">
              <h3 className="text-[24px] font-medium tracking-[-0.02em]">
                No matching products found
              </h3>
              <p className="mt-2 text-[14px] text-[#0A0A0A]/60">
                Try adjusting your price range, search query, or switching to All collections.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-6 h-10 px-6 rounded-full bg-[#FFFE54] hover:bg-[#FFFE54] text-[#0A0A0A] text-[13px] font-medium transition-colors cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={`${activeCategory}-${priceRange}-${sortBy}-${searchQuery.trim()}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.24, ease: [0.16, 1, 0.3, 1] }
                }
                className="space-y-14 md:space-y-18"
              >
                {isGlobalPriceSorted ? (
                  <section
                    aria-label="Sorted products"
                    data-testid="shop-sorted-grid"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-black/10">
                      <div className="flex items-baseline gap-3">
                        <h2 className="text-[26px] sm:text-[32px] font-medium leading-[1.1] tracking-[-0.025em] text-[#0A0A0A]">
                          {activeCategory === 'all'
                            ? 'All Products'
                            : shopCategories.find((c) => c.id === activeCategory)?.label ?? 'Products'}
                        </h2>
                        <span className="text-[13px] font-medium text-[#0A0A0A]/70 tabular-nums">
                          {visibleProducts.length} item{visibleProducts.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <p className="text-[14px] text-[#0A0A0A]/75">
                        Sorted by price: {sortBy === 'price-asc' ? 'low to high' : 'high to low'}
                      </p>
                    </div>

                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
                      {visibleProducts.map((product, index) => {
                        const categoryLabel =
                          shopCategories.find((c) => c.id === product.category)?.label ??
                          product.category;
                        return (
                          <ShopProductCard
                            key={product.id}
                            product={product}
                            categoryLabel={categoryLabel}
                            cardIndex={index}
                            isTopPriorityRow={index < 3}
                            activeVariant={getActiveVariant(product)}
                            sizeError={activeSizeWarningId === product.id}
                            isHovered={hoveredProductId === product.id}
                            isJustAdded={recentlyAddedId === product.id}
                            smoothVelocity={smoothVelocity}
                            reducedMotion={prefersReducedMotion}
                            promotions={content.promotions}
                            onHoverChange={(hovered) => {
                              if (hovered) {
                                setHoveredProductId(product.id);
                                if (activeSizeWarningId && activeSizeWarningId !== product.id) {
                                  clearSizeWarning();
                                }
                              } else {
                                setHoveredProductId((curr) =>
                                  curr === product.id ? null : curr
                                );
                                if (activeSizeWarningId === product.id) {
                                  clearSizeWarning();
                                }
                              }
                            }}
                            onSelectVariant={(variant) =>
                              handleSelectVariant(product.id, variant)
                            }
                            onQuickAdd={(variant) =>
                              handleQuickAdd(product, 1, variant)
                            }
                            onOpenQuickView={() => {
                              clearSizeWarning();
                              setQuickViewQuantity(1);
                              setQuickViewProduct(product);
                            }}
                          />
                        );
                      })}
                    </div>
                  </section>
                ) : (
                  categoriesToDisplay.map((category, catIndex) => {
                    const items = visibleProducts.filter((p) => p.category === category.id);
                    if (items.length === 0) return null;

                    return (
                      <section
                        key={category.id}
                        aria-labelledby={`cat-heading-${category.id}`}
                        data-testid={`shop-section-${category.id}`}
                      >
                        {/* Clean Separated Category Header */}
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-black/10">
                          <div className="flex items-baseline gap-3">
                            <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]/70 tabular-nums">
                              {category.number}
                            </span>
                            <h2
                              id={`cat-heading-${category.id}`}
                              className="text-[26px] sm:text-[32px] font-medium leading-[1.1] tracking-[-0.025em] text-[#0A0A0A]"
                            >
                              {category.label}
                            </h2>
                          </div>
                          <p className="text-[14px] text-[#0A0A0A]/75 max-w-[420px]">
                            {category.description}
                          </p>
                        </div>

                        {/* 3-Column Portrait Showcase Grid */}
                        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-10">
                          {items.map((product, index) => (
                            <ShopProductCard
                              key={product.id}
                              product={product}
                              categoryLabel={category.label}
                              cardIndex={index}
                              isTopPriorityRow={catIndex === 0 && index < 3}
                              activeVariant={getActiveVariant(product)}
                              sizeError={activeSizeWarningId === product.id}
                              isHovered={hoveredProductId === product.id}
                              isJustAdded={recentlyAddedId === product.id}
                              smoothVelocity={smoothVelocity}
                              reducedMotion={prefersReducedMotion}
                              promotions={content.promotions}
                              onHoverChange={(hovered) => {
                                if (hovered) {
                                  setHoveredProductId(product.id);
                                  if (activeSizeWarningId && activeSizeWarningId !== product.id) {
                                    clearSizeWarning();
                                  }
                                } else {
                                  setHoveredProductId((curr) =>
                                    curr === product.id ? null : curr
                                  );
                                  if (activeSizeWarningId === product.id) {
                                    clearSizeWarning();
                                  }
                                }
                              }}
                              onSelectVariant={(variant) =>
                                handleSelectVariant(product.id, variant)
                              }
                              onQuickAdd={(variant) =>
                                handleQuickAdd(product, 1, variant)
                              }
                              onOpenQuickView={() => {
                                clearSizeWarning();
                                setQuickViewQuantity(1);
                                setQuickViewProduct(product);
                              }}
                            />
                          ))}
                        </div>
                      </section>
                    );
                  })
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </section>

        {onAddBundleToCart && (content.promotions?.bundles?.length ?? 0) > 0 && (
          <StorefrontBundlesSection
            bundles={content.promotions?.bundles ?? []}
            products={shopProducts}
            variant="shop"
            preferredVariants={selectedVariants}
            onAddBundleToCart={onAddBundleToCart}
            onOpenCart={onOpenCart}
          />
        )}
      </div>

      {/* Floating Bag Button when items > 0 */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {cartCount > 0 && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.95 }}
                transition={{ duration: 0.22 }}
                onClick={onOpenCart}
                data-testid="floating-cart-button"
                className="fixed bottom-6 right-6 z-40 h-12 pl-5 pr-2 rounded-full bg-[#0A0A0A] text-white shadow-xl flex items-center gap-3 text-[14px] font-medium hover:bg-[#01233E] transition-colors cursor-pointer tabular-nums"
              >
                <span>View Bag</span>
                <span className="h-8 min-w-8 px-2.5 rounded-full bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center text-[13px] font-semibold">
                  {cartCount}
                </span>
              </motion.button>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Product Detail / Quick-View Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {quickViewProduct && (() => {
              const activeProduct =
                shopProducts.find((p) => p.id === quickViewProduct.id) ?? quickViewProduct;
              const activeQuickVariant = getActiveVariant(activeProduct);
              const quickNeedsExplicitSize = requiresExplicitSizeSelection(activeProduct);
              const quickPricing = resolveEffectiveProductPricing(
                activeProduct,
                activeQuickVariant || activeProduct.variants[0],
                content.promotions
              );
              const activeQuickPrice = quickPricing.finalPrice;
              const stockCount = resolveProductStock(activeProduct);
              const inStock = isProductInStock(activeProduct);
              const maxSelectableQty =
                typeof stockCount === 'number' && stockCount > 0 ? stockCount : 99;
              const effectiveQty = inStock ? Math.min(quickViewQuantity, maxSelectableQty) : 1;
              const isQuickContain = activeProduct.imageFit === 'contain';
              const visibleSpecs = activeProduct.specs
                .map((s) => stripMarkdownText(s))
                .filter((s) => s.length > 0);
              const quickCategoryLabel = shopCategories.find(
                (c) => c.id === activeProduct.category
              )?.label;
              const cleanQuickDescription = stripMarkdownText(activeProduct.description);

              return (
                <div
                  className="fixed inset-0 z-[65] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
                  role="dialog"
                  aria-modal="true"
                  aria-label={activeProduct.name}
                >
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={closeQuickView}
                    className="fixed inset-0 bg-black/50 backdrop-blur-xs"
                  />

                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 12 }}
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    className="relative z-10 my-auto w-full max-w-[840px] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-white text-[#0A0A0A] shadow-2xl grid grid-cols-1 md:grid-cols-12"
                  >
                    <button
                      type="button"
                      aria-label="Close product details"
                      onClick={closeQuickView}
                      className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-white/95 hover:bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center shadow-sm border border-black/8 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <div className="md:col-span-6 bg-[#ECEAE2] h-[250px] sm:h-[300px] md:h-auto md:min-h-[380px] overflow-hidden relative shrink-0">
                  <img
                    src={activeProduct.image}
                    alt={buildProductImageAlt(activeProduct, quickCategoryLabel)}
                    referrerPolicy="no-referrer"
                    style={
                      isQuickContain
                        ? {
                            objectPosition: 'center center',
                            transform: 'none',
                          }
                        : {
                            objectPosition: activeProduct.objectPosition ?? 'center center',
                            transformOrigin: activeProduct.objectPosition ?? 'center center',
                            transform: activeProduct.imageTransform ?? 'none',
                          }
                    }
                    className={
                      isQuickContain
                        ? 'w-full h-full object-contain p-4'
                        : 'w-full h-full object-cover'
                    }
                  />
                </div>

                <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div>
                    <p className="text-[13px] text-[#0A0A0A]/75">
                      {shopCategories.find((c) => c.id === activeProduct.category)?.label} ·{' '}
                      {activeProduct.edition}
                    </p>
                    <h3 className="mt-1.5 text-[24px] sm:text-[28px] font-medium leading-[1.15] tracking-[-0.025em]">
                      {activeProduct.name}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <p
                        data-testid="quick-view-price"
                        className="inline-flex items-center px-3 py-1 rounded-lg bg-[#FFFE54] text-[18px] font-semibold tabular-nums"
                      >
                        {formatTakaPrice(activeQuickPrice)}
                      </p>
                      {quickPricing.hasDiscount && (
                        <>
                          <span className="text-[14px] text-[#0A0A0A]/70 line-through tabular-nums">
                            {formatTakaPrice(quickPricing.originalPrice)}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[12px] font-bold">
                            {quickPricing.discountBadgeLabel}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="mt-3 text-[14.5px] leading-[1.6] text-[#0A0A0A]/80">
                      {cleanQuickDescription}
                    </p>

                    {visibleSpecs.length > 0 && (
                      <ul
                        data-testid="quick-view-specs"
                        className="mt-4 space-y-1.5 text-[13px] text-[#0A0A0A]/80"
                      >
                        {visibleSpecs.map((spec, idx) => (
                          <li key={`${spec}-${idx}`} className="flex items-center gap-2">
                            <Check className="w-3.5 h-3.5 text-[#01233E] shrink-0" />
                            <span>{spec}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Option Selection */}
                    <div className="mt-5">
                      <span
                        className={`block text-[12px] font-medium mb-2 ${
                          quickViewSizeError ? 'text-red-600' : 'text-[#0A0A0A]/65'
                        }`}
                      >
                        {quickNeedsExplicitSize
                          ? activeQuickVariant
                            ? `Selected Size: ${activeQuickVariant}`
                            : 'Select Size (required)'
                          : 'Select Option'}
                      </span>
                      <div
                        data-testid="quick-view-variants"
                        className={`flex flex-wrap gap-2 rounded-xl transition-all ${
                          quickViewSizeError
                            ? 'ring-2 ring-red-500 bg-red-50/80 p-2'
                            : ''
                        }`}
                      >
                        {activeProduct.variants.map((variant) => {
                          const isActive = activeQuickVariant === variant;
                          return (
                            <button
                              key={variant}
                              type="button"
                              aria-pressed={isActive}
                              data-testid={`quick-view-variant-${variant}`}
                              onClick={() => handleSelectVariant(activeProduct.id, variant)}
                              className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer border ${
                                isActive
                                  ? 'bg-[#01233E] text-white border-[#01233E]'
                                  : quickViewSizeError
                                  ? 'bg-white text-[#0A0A0A] border-red-400 hover:border-[#01233E]'
                                  : 'bg-[#F4F6F8] text-[#0A0A0A] border-transparent hover:bg-black/10'
                              }`}
                            >
                              {variant}
                            </button>
                          );
                        })}
                      </div>
                      {quickViewSizeError && (
                        <p
                          role="alert"
                          data-testid="quick-view-size-error"
                          className="mt-2 text-[12.5px] font-medium text-red-600"
                        >
                          Please select a size before adding to bag.
                        </p>
                      )}
                    </div>

                    {/* Stock Availability Indicator */}
                    <div
                      data-testid="quick-view-stock-status"
                      className="mt-4 flex items-center gap-2.5 text-[13.5px] font-medium"
                    >
                      <span
                        data-testid="quick-view-stock-dot"
                        className="relative flex h-2.5 w-2.5 shrink-0"
                        aria-hidden="true"
                      >
                        <span
                          className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                            inStock ? 'bg-emerald-400' : 'bg-red-400'
                          }`}
                        />
                        <span
                          className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                            inStock ? 'bg-emerald-500' : 'bg-red-500'
                          }`}
                        />
                      </span>
                      {inStock ? (
                        <span className="text-emerald-700">
                          In Stock
                          {typeof stockCount === 'number' ? ` (${stockCount} units available)` : ''}
                        </span>
                      ) : (
                        <span className="text-red-600">Stock Out</span>
                      )}
                    </div>

                    {onOpenProductPage && (
                      <button
                        type="button"
                        data-testid="quick-view-full-page-btn"
                        onClick={() => {
                          const target = activeProduct;
                          const selection = {
                            variant: activeQuickVariant,
                            quantity: effectiveQty,
                          };
                          closeQuickView();
                          onOpenProductPage(target, selection);
                        }}
                        className="mt-3 text-[13px] font-medium text-[#01233E] hover:underline cursor-pointer"
                      >
                        View full page, size guide &amp; reviews →
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <div
                      className={`inline-flex items-center rounded-full border border-black/15 h-12 px-1 ${
                        !inStock ? 'opacity-45 pointer-events-none' : ''
                      }`}
                    >
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={!inStock || effectiveQty <= 1}
                        onClick={() => setQuickViewQuantity((q) => Math.max(1, q - 1))}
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
                          setQuickViewQuantity((q) => Math.min(maxSelectableQty, q + 1))
                        }
                        className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      data-testid="quick-view-add-to-bag"
                      disabled={!inStock}
                      onClick={() => {
                        if (!inStock) return;
                        const added = handleQuickAdd(activeProduct, effectiveQty, activeQuickVariant);
                        if (!added) return;
                        closeQuickView();
                        onOpenCart();
                      }}
                      className={`flex-1 h-12 px-5 rounded-full text-[14px] font-medium transition-colors tabular-nums ${
                        inStock
                          ? 'bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] cursor-pointer'
                          : 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
                      }`}
                    >
                      {inStock
                        ? `Add to Bag · ${formatTakaPrice(activeQuickPrice * effectiveQty)}`
                        : 'Stock Out'}
                    </button>
                  </div>

                  {onAddBundleToCart && (
                    <StorefrontBundlesSection
                      bundles={content.promotions?.bundles ?? []}
                      products={shopProducts}
                      variant="quick-view"
                      filterProductId={activeProduct.id}
                      preferredVariants={
                        activeQuickVariant
                          ? {
                              ...selectedVariants,
                              [activeProduct.id]: activeQuickVariant,
                            }
                          : selectedVariants
                      }
                      onAddBundleToCart={(payload) => {
                        onAddBundleToCart(payload);
                        closeQuickView();
                      }}
                      onOpenCart={onOpenCart}
                    />
                  )}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>,
      document.body
    )}
    </main>
  );
}
