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
  useTransform,
  useVelocity,
} from 'motion/react';
import { useCms } from '../context/CmsContext';
import {
  PriceRangeFilter,
  ShopCategoryId,
  ShopProduct,
  SortOption,
  isProductInStock,
  queryProducts,
  resolveProductStock,
} from '../data/shopData';
import { resolveEffectiveProductPricing } from '../data/promotionsLogic';
import {
  computeEntranceDangleAngle,
  computeHoverTagAngle,
  computeRestingTagAngle,
  computeScrollTagSwing,
} from '../data/shopMotion';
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
  onOpenProductPage?: (product: ShopProduct) => void;
}

const PRICE_FILTERS: { id: PriceRangeFilter; label: string }[] = [
  { id: 'all', label: 'Any price' },
  { id: 'under-50', label: 'Under ৳50' },
  { id: '50-100', label: '৳50 – ৳100' },
  { id: 'over-100', label: 'Over ৳100' },
];

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'featured', label: 'Featured' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
];

const BARCODE_BARS = [1.5, 1, 2, 1, 1.5, 1, 2, 1, 1.2] as const;

interface HangingPriceTagProps {
  productId: string;
  price: number;
  cardIndex: number;
  restingAngle: number;
  isHovered: boolean;
  isCardVisible: boolean;
  smoothVelocity: MotionValue<number>;
  reducedMotion: boolean;
}

function HangingPriceTag({
  productId,
  price,
  cardIndex,
  restingAngle,
  isHovered,
  isCardVisible,
  smoothVelocity,
  reducedMotion,
}: HangingPriceTagProps) {
  const scrollSwingAngle = useTransform(smoothVelocity, (vel) =>
    computeScrollTagSwing(vel, cardIndex, reducedMotion)
  );
  const entranceAngle = computeEntranceDangleAngle(restingAngle, cardIndex, reducedMotion);
  const targetAngle = computeHoverTagAngle(restingAngle, isHovered, reducedMotion);

  return (
    <div
      className="pointer-events-none absolute top-0 right-4 sm:right-5 z-20 flex flex-col items-center select-none"
      aria-hidden="true"
    >
      {/* Fixed Tack Pin Anchor directly at the cord pivot */}
      <span className="relative z-10 w-2.5 h-2.5 rounded-full bg-[#111111] ring-2 ring-[#F5F4F0] shadow-xs" />

      {/* Outer Scroll-Inertia Pendulum Pivot */}
      <motion.div
        data-testid={`hanging-tag-${productId}`}
        style={{
          transformOrigin: '50% -4px',
          rotate: scrollSwingAngle,
        }}
        className="-mt-1 will-change-transform"
      >
        {/* Inner Entrance Dangle + Hover Swing Pivot */}
        <motion.div
          style={{ transformOrigin: '50% -4px' }}
          initial={{ rotate: entranceAngle }}
          animate={{
            rotate: isCardVisible ? targetAngle : entranceAngle,
            scale: isHovered && !reducedMotion ? 1.05 : 1,
          }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  type: 'spring',
                  stiffness: 200,
                  damping: 10,
                  mass: 0.9,
                }
          }
          className="flex flex-col items-center"
        >
          {/* Dark Hanging String */}
          <div className="w-[1.5px] h-[20px] bg-[#111111]" />

          {/* Chamfered Electric Lime Luggage Price Tag */}
          <div className="relative -mt-1 w-[56px] h-[64px] drop-shadow-[0_8px_14px_rgba(0,0,0,0.18)]">
            <svg
              viewBox="0 0 56 64"
              fill="none"
              className="w-full h-full overflow-visible"
            >
              <path
                d="M9 1H47L55 9V58C55 60.7614 52.7614 63 50 63H6C3.23858 63 1 60.7614 1 58V9L9 1Z"
                fill="#FFFE54"
                stroke="#E6E22E"
                strokeWidth="0.75"
              />
            </svg>

            {/* Eyelet + Price + Barcode Overlay */}
            <div className="absolute inset-0 flex flex-col items-center justify-between pt-2 pb-2 px-1">
              {/* Punched Eyelet Hole */}
              <span className="w-[7px] h-[7px] rounded-full border-[1.5px] border-[#111111] bg-[#F5F4F0]" />

              {/* Price Value */}
              <span className="text-[16px] font-bold leading-none tracking-[-0.03em] text-[#0A0A0A] tabular-nums">
                ৳{price}
              </span>

              {/* Bottom Micro Barcode Stripes */}
              <div className="flex items-end justify-center gap-[1.5px] h-[7px] opacity-80">
                {BARCODE_BARS.map((widthPx, idx) => (
                  <span
                    key={idx}
                    style={{ width: `${widthPx}px` }}
                    className="h-full bg-[#0A0A0A] rounded-[0.5px]"
                  />
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

interface ShopProductCardProps {
  product: ShopProduct;
  categoryLabel: string;
  cardIndex: number;
  isTopPriorityRow: boolean;
  activeVariant: string;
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

function ShopProductCard({
  product,
  categoryLabel,
  cardIndex,
  isTopPriorityRow,
  activeVariant,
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
  const inView = useInView(cardRef, { once: true, amount: 0.06 });
  const isCardVisible = isTopPriorityRow || inView;
  const restingAngle = computeRestingTagAngle(cardIndex);
  const isSizeDock = product.variants.every((v) => v.length <= 3);
  const pricing = resolveEffectiveProductPricing(product, activeVariant, promotions);
  const displayPrice = pricing.finalPrice;
  const inStock = isProductInStock(product);
  const isContainFit = product.imageFit === 'contain';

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
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
        className="group relative pt-3 flex flex-col will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1"
      >
        {/* Hanging Electric Lime Price Tag Protruding Above Card Edge */}
        <HangingPriceTag
          productId={product.id}
          price={displayPrice}
          cardIndex={cardIndex}
          restingAngle={restingAngle}
          isHovered={isHovered}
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
              alt={product.name}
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

          {/* Bottom Dark Translucent Floating Variant & Quick-Add Dock */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-3 right-3 z-20 rounded-xl bg-[#161614]/94 md:group-hover:backdrop-blur-md text-white px-2.5 py-2 border border-white/10 shadow-xl flex items-center justify-between gap-2 opacity-100 translate-y-0 md:opacity-0 md:translate-y-2.5 md:group-hover:opacity-100 md:group-hover:translate-y-0 md:focus-within:opacity-100 md:focus-within:translate-y-0 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
          >
            <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-white/55 px-1 shrink-0">
                {isSizeDock ? 'SIZE' : 'OPT'}
              </span>
              {product.variants.map((variant) => {
                const isActive = activeVariant === variant;
                return (
                  <button
                    key={variant}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectVariant(variant);
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'border-[#FFFE54] bg-[#FFFE54]/18 text-[#FFFE54]'
                        : 'border-white/18 text-white/80 hover:border-white/50 hover:text-white'
                    }`}
                  >
                    {variant}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid={`quick-add-${product.id}`}
              disabled={!inStock}
              onClick={(e) => {
                e.stopPropagation();
                if (!inStock) return;
                onQuickAdd(activeVariant);
              }}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                !inStock
                  ? 'bg-red-500/90 text-white cursor-not-allowed opacity-90'
                  : isJustAdded
                  ? 'bg-white text-[#0A0A0A] cursor-pointer'
                  : 'bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] cursor-pointer'
              }`}
            >
              {!inStock ? (
                <span>Stock Out</span>
              ) : isJustAdded ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Added</span>
                </>
              ) : (
                <span>+ Add</span>
              )}
            </button>
          </div>
        </div>

        {/* Minimal Editorial Card Footer Below Photo */}
        <div className="mt-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <button
              type="button"
              onClick={onOpenQuickView}
              className="text-left text-[17px] sm:text-[18px] font-medium leading-[1.25] tracking-[-0.02em] text-[#0A0A0A] group-hover:text-[#01233E] transition-colors cursor-pointer"
            >
              {product.name}
            </button>
            {pricing.hasDiscount && (
              <span className="text-[12.5px] text-[#0A0A0A]/45 line-through tabular-nums shrink-0">
                ৳{pricing.originalPrice}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[13px] text-[#0A0A0A]/55">
            {categoryLabel} · {product.edition}
          </p>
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
}: ShopPageProps) {
  const { content } = useCms();
  const { title: shopTitle, categories: shopCategories, products: shopProducts } = content.shopPage;
  const [activeCategory, setActiveCategory] = useState<ShopCategoryId | 'all'>('all');
  const [priceRange, setPriceRange] = useState<PriceRangeFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [hoveredProductId, setHoveredProductId] = useState<string | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<ShopProduct | null>(null);
  const [quickViewQuantity, setQuickViewQuantity] = useState(1);

  const prefersReducedMotion = Boolean(useReducedMotion());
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
      setQuickViewProduct(match);
      setQuickViewQuantity(1);
    }
    onClearInitialProduct?.();
  }, [initialProductId, shopProducts, onClearInitialProduct]);

  const visibleProducts = queryProducts(shopProducts, {
    category: activeCategory,
    priceRange,
    sortBy,
    query: searchQuery,
  });

  const getActiveVariant = (product: ShopProduct) =>
    selectedVariants[product.id] ?? product.variants[0];

  const handleSelectVariant = (productId: string, variant: string) => {
    setSelectedVariants((prev) => ({ ...prev, [productId]: variant }));
  };

  const handleQuickAdd = (product: ShopProduct, quantity = 1, explicitVariant?: string) => {
    if (!isProductInStock(product)) return;
    const variant = explicitVariant ?? getActiveVariant(product);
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
  };

  const resetFilters = () => {
    setActiveCategory('all');
    setPriceRange('all');
    setSortBy('featured');
    setSearchQuery('');
  };

  useEffect(() => {
    if (!quickViewProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickViewProduct(null);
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
              <span className="block text-[11px] font-medium uppercase tracking-[0.09em] text-[#0A0A0A]/50 mb-2.5">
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
                  onClick={() => setActiveCategory('all')}
                  className={`h-9 px-4 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategory === 'all'
                      ? 'bg-[#FFFE54] text-[#0A0A0A] border border-transparent'
                      : 'bg-white text-[#0A0A0A]/80 border border-black/15 hover:border-black/40'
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
                      onClick={() => setActiveCategory(cat.id)}
                      className={`h-9 px-4 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFFE54] text-[#0A0A0A] border border-transparent'
                          : 'bg-white text-[#0A0A0A]/80 border border-black/15 hover:border-black/40'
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
                className="block text-[11px] font-medium uppercase tracking-[0.09em] text-[#0A0A0A]/50 mb-2.5"
              >
                Search
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#0A0A0A]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="shop-search-input"
                  type="search"
                  aria-label="Search sports products"
                  placeholder="Jerseys, rackets, gear..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-4 rounded-full bg-[#F8F8F6] text-[13px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/45 border border-black/12 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Price Brackets & Sort Selector */}
          <div className="pt-4 border-t border-black/6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="block text-[11px] font-medium uppercase tracking-[0.09em] text-[#0A0A0A]/50 mb-2.5">
                Price
              </span>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Price filter">
                {PRICE_FILTERS.map((pf) => {
                  const isActive = priceRange === pf.id;
                  return (
                    <button
                      key={pf.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setPriceRange(pf.id)}
                      className={`h-9 px-4 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#FFFE54] text-[#0A0A0A] border border-transparent'
                          : 'bg-white text-[#0A0A0A]/80 border border-black/15 hover:border-black/40'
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
                className="block text-[11px] font-medium uppercase tracking-[0.09em] text-[#0A0A0A]/50 mb-2.5"
              >
                Sort
              </label>
              <div className="relative">
                <select
                  id="shop-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="w-full h-9 pl-4 pr-9 rounded-full bg-white text-[13px] font-medium text-[#0A0A0A] border border-black/15 hover:border-black/40 appearance-none focus:outline-none focus:ring-2 focus:ring-[#01233E] cursor-pointer"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#0A0A0A]/60 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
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
                {categoriesToDisplay.map((category, catIndex) => {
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
                          <span className="text-[12px] font-medium uppercase tracking-[0.08em] text-[#0A0A0A]/45 tabular-nums">
                            {category.number}
                          </span>
                          <h2
                            id={`cat-heading-${category.id}`}
                            className="text-[26px] sm:text-[32px] font-medium leading-[1.1] tracking-[-0.025em] text-[#0A0A0A]"
                          >
                            {category.label}
                          </h2>
                        </div>
                        <p className="text-[13px] sm:text-[14px] text-[#0A0A0A]/55 max-w-[420px]">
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
                            isHovered={hoveredProductId === product.id}
                            isJustAdded={recentlyAddedId === product.id}
                            smoothVelocity={smoothVelocity}
                            reducedMotion={prefersReducedMotion}
                            promotions={content.promotions}
                            onHoverChange={(hovered) => {
                              if (hovered) {
                                setHoveredProductId(product.id);
                              } else {
                                setHoveredProductId((curr) =>
                                  curr === product.id ? null : curr
                                );
                              }
                            }}
                            onSelectVariant={(variant) =>
                              handleSelectVariant(product.id, variant)
                            }
                            onQuickAdd={(variant) =>
                              handleQuickAdd(product, 1, variant)
                            }
                            onOpenQuickView={() => {
                              setQuickViewQuantity(1);
                              setQuickViewProduct(product);
                            }}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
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
              const quickPricing = resolveEffectiveProductPricing(
                activeProduct,
                activeQuickVariant,
                content.promotions
              );
              const activeQuickPrice = quickPricing.finalPrice;
              const stockCount = resolveProductStock(activeProduct);
              const inStock = isProductInStock(activeProduct);
              const maxSelectableQty =
                typeof stockCount === 'number' && stockCount > 0 ? stockCount : 99;
              const effectiveQty = inStock ? Math.min(quickViewQuantity, maxSelectableQty) : 1;
              const isQuickContain = activeProduct.imageFit === 'contain';
              const visibleSpecs = activeProduct.specs.filter((s) => s.trim().length > 0);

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
                    onClick={() => setQuickViewProduct(null)}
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
                      onClick={() => setQuickViewProduct(null)}
                      className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-white/95 hover:bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center shadow-sm border border-black/8 transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <div className="md:col-span-6 bg-[#ECEAE2] h-[250px] sm:h-[300px] md:h-auto md:min-h-[380px] overflow-hidden relative shrink-0">
                  <img
                    src={activeProduct.image}
                    alt={activeProduct.name}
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
                    <p className="text-[12px] text-[#0A0A0A]/55">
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
                        ৳{activeQuickPrice}
                      </p>
                      {quickPricing.hasDiscount && (
                        <>
                          <span className="text-[14px] text-[#0A0A0A]/45 line-through tabular-nums">
                            ৳{quickPricing.originalPrice}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11.5px] font-bold">
                            {quickPricing.discountBadgeLabel}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="mt-3 text-[14px] leading-[1.55] text-[#0A0A0A]/70">
                      {activeProduct.description}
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
                      <span className="block text-[12px] font-medium text-[#0A0A0A]/65 mb-2">
                        Select Option
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {activeProduct.variants.map((variant) => {
                          const isActive = activeQuickVariant === variant;
                          return (
                            <button
                              key={variant}
                              type="button"
                              onClick={() => handleSelectVariant(activeProduct.id, variant)}
                              className={`px-3.5 py-1.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                                isActive
                                  ? 'bg-[#01233E] text-white'
                                  : 'bg-[#F4F6F8] text-[#0A0A0A] hover:bg-black/10'
                              }`}
                            >
                              {variant}
                            </button>
                          );
                        })}
                      </div>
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
                          setQuickViewProduct(null);
                          onOpenProductPage(target);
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
                        handleQuickAdd(activeProduct, effectiveQty, activeQuickVariant);
                        setQuickViewProduct(null);
                        onOpenCart();
                      }}
                      className={`flex-1 h-12 px-5 rounded-full text-[14px] font-medium transition-colors tabular-nums ${
                        inStock
                          ? 'bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] cursor-pointer'
                          : 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
                      }`}
                    >
                      {inStock
                        ? `Add to Bag · ৳${activeQuickPrice * effectiveQty}`
                        : 'Stock Out'}
                    </button>
                  </div>

                  {onAddBundleToCart && (
                    <StorefrontBundlesSection
                      bundles={content.promotions?.bundles ?? []}
                      products={shopProducts}
                      variant="quick-view"
                      filterProductId={activeProduct.id}
                      preferredVariants={{
                        ...selectedVariants,
                        [activeProduct.id]: activeQuickVariant,
                      }}
                      onAddBundleToCart={(payload) => {
                        onAddBundleToCart(payload);
                        setQuickViewProduct(null);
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
