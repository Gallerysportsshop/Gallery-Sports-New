import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Package, Search, ShoppingBag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import {
  ShopCategoryId,
  ShopProduct,
  calculateCartTotals,
  filterProducts,
  formatTakaPrice,
  isProductInStock,
  resolveProductStock,
} from '../data/shopData';
import type { CartItem } from '../data/shopData';
import { resolveEffectiveProductPricing } from '../data/promotionsLogic';
import { buildProductImageAlt } from '../data/pageSeo';
import { requiresExplicitSizeSelection } from '../data/productReviewsLogic';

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

interface ProductSearchModalProps {
  isOpen: boolean;
  cart: CartItem[];
  onClose: () => void;
  onAddToCart: (
    product: ShopProduct,
    variant: string,
    quantity?: number,
    pricingOverride?: { price: number; originalPrice?: number; discountBadge?: string }
  ) => void;
  onOpenCart: () => void;
  onOpenShopPage: () => void;
  onApplySearchToShop?: (query: string) => void;
}

export function ProductSearchModal({
  isOpen,
  cart,
  onClose,
  onAddToCart,
  onOpenCart,
  onOpenShopPage,
  onApplySearchToShop,
}: ProductSearchModalProps) {
  const { content } = useCms();
  const { categories, products } = content.shopPage;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ShopCategoryId | 'all'>('all');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [activeSizeWarningId, setActiveSizeWarningId] = useState<string | null>(null);
  const sizeWarningTimerRef = useRef<number | null>(null);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const inputRef = useRef<HTMLInputElement | null>(null);

  const clearSizeWarning = () => {
    if (sizeWarningTimerRef.current !== null) {
      window.clearTimeout(sizeWarningTimerRef.current);
      sizeWarningTimerRef.current = null;
    }
    setActiveSizeWarningId(null);
  };

  const showSizeWarning = (productId: string) => {
    if (sizeWarningTimerRef.current !== null) {
      window.clearTimeout(sizeWarningTimerRef.current);
    }
    setActiveSizeWarningId(productId);
    sizeWarningTimerRef.current = window.setTimeout(() => {
      sizeWarningTimerRef.current = null;
      setActiveSizeWarningId(null);
    }, 4000);
  };

  useEffect(() => {
    if (!isOpen) {
      clearSizeWarning();
      return;
    }
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (sizeWarningTimerRef.current !== null) {
        window.clearTimeout(sizeWarningTimerRef.current);
        sizeWarningTimerRef.current = null;
      }
    };
  }, []);

  const results = filterProducts(products, category, query);
  const totals = calculateCartTotals(cart);

  const getSelectedVariant = (product: ShopProduct): string => {
    const picked = selectedVariants[product.id];
    if (picked && product.variants.includes(picked)) {
      return picked;
    }
    return '';
  };

  const handleAdd = (product: ShopProduct) => {
    if (!isProductInStock(product)) return;
    const picked = getSelectedVariant(product);
    if (requiresExplicitSizeSelection(product) && !picked) {
      showSizeWarning(product.id);
      return;
    }
    clearSizeWarning();
    const variant = picked || (product.variants[0] ?? 'Standard');
    const pricing = resolveEffectiveProductPricing(product, variant, content.promotions);
    onAddToCart(
      product,
      variant,
      1,
      pricing.hasDiscount
        ? {
            price: pricing.finalPrice,
            originalPrice: pricing.originalPrice,
            discountBadge: pricing.discountBadgeLabel,
          }
        : undefined
    );
    setJustAddedId(product.id);
    setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1100);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-start justify-center p-4 sm:p-6 pt-16 sm:pt-24"
          role="dialog"
          aria-modal="true"
          aria-label="Search Products"
          data-testid="product-search-modal"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#011729]/65"
          />

          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-[820px] max-h-[82vh] rounded-3xl bg-white text-[#0A0A0A] shadow-2xl border border-black/10 flex flex-col overflow-hidden"
          >
            {/* Search Input Header */}
            <div className="p-5 sm:p-6 border-b border-black/10 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[20px] sm:text-[22px] font-medium tracking-[-0.025em]">
                    Search Products
                  </h2>
                  <p className="text-[13.5px] text-[#0A0A0A]/75">
                    Browse jerseys, court accessories, indoor &amp; outdoor gear directly
                  </p>
                </div>

                <button
                  type="button"
                  aria-label="Close product search"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-[#F4F6F8] hover:bg-black/10 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[#0A0A0A]/70 absolute left-4 pointer-events-none" />
                <label htmlFor="navbar-product-search-input" className="sr-only">
                  Search sports products
                </label>
                <input
                  id="navbar-product-search-input"
                  ref={inputRef}
                  type="text"
                  placeholder="Search products..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && query.trim() && onApplySearchToShop) {
                      e.preventDefault();
                      onClose();
                      onApplySearchToShop(query.trim());
                    }
                  }}
                  className="w-full h-12 pl-11 pr-20 rounded-2xl bg-[#F4F6F8] text-[15px] text-[#0A0A0A] placeholder:text-[#0A0A0A]/60 border border-black/10 focus:outline-none focus:ring-2 focus:ring-[#01233E]"
                />
                {query.trim() && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-3 px-2.5 py-1 rounded-lg bg-white text-[12px] font-medium text-[#0A0A0A]/75 hover:text-[#0A0A0A] border border-black/10 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Category Filter Tabs */}
              <div
                role="tablist"
                aria-label="Filter search by category"
                className="flex flex-wrap items-center gap-2"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={category === 'all'}
                  onClick={() => setCategory('all')}
                  className={`h-8 px-3.5 rounded-full text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    category === 'all'
                      ? 'bg-[#FFFE54] text-[#0A0A0A]'
                      : 'bg-[#F4F6F8] text-[#0A0A0A]/75 hover:text-[#0A0A0A]'
                  }`}
                >
                  All ({products.length})
                </button>
                {categories.map((cat) => {
                  const isActive = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setCategory(cat.id)}
                      className={`h-8 px-3.5 rounded-full text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#FFFE54] text-[#0A0A0A]'
                          : 'bg-[#F4F6F8] text-[#0A0A0A]/75 hover:text-[#0A0A0A]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Search Results */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {results.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="w-12 h-12 rounded-full bg-[#F4F6F8] mx-auto flex items-center justify-center text-[#0A0A0A]/70">
                    <Search className="w-5 h-5" />
                  </div>
                  <h3 className="mt-4 text-[18px] font-medium">
                    No matching products found
                  </h3>
                  <p className="mt-1 text-[14px] text-[#0A0A0A]/75">
                    Try another keyword or clear your category filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setCategory('all');
                    }}
                    className="mt-5 h-10 px-5 rounded-full bg-[#FFFE54] text-[#0A0A0A] text-[13px] font-medium cursor-pointer"
                  >
                    Reset Search
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {results.map((product) => {
                    const selectedVariant = getSelectedVariant(product);
                    const defaultPriceVariant = getSmallestVariant(product.variants);
                    const sizeError = activeSizeWarningId === product.id;
                    const pricing = resolveEffectiveProductPricing(
                      product,
                      selectedVariant || defaultPriceVariant,
                      content.promotions
                    );
                    const inStock = isProductInStock(product);
                    const stockCount = resolveProductStock(product);
                    const isAdded = justAddedId === product.id;
                    const categoryLabel =
                      categories.find((c) => c.id === product.category)?.label ??
                      product.category;
                    const imgBroken = brokenImages[product.id];
                    const isContainFit = product.imageFit === 'contain';

                    return (
                      <article
                        key={product.id}
                        data-testid={`search-result-${product.id}`}
                        className="rounded-2xl border border-black/10 bg-[#FAF9F6] p-3.5 flex gap-3.5 items-start"
                      >
                        <div className="w-20 h-24 rounded-xl bg-[#ECEAE2] overflow-hidden shrink-0 flex items-center justify-center">
                          {imgBroken || !product.image ? (
                            <div className="w-full h-full flex items-center justify-center text-[#0A0A0A]/40">
                              <Package className="w-6 h-6" />
                            </div>
                          ) : (
                            <img
                              src={product.image}
                              alt={buildProductImageAlt(product, categoryLabel)}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((prev) => ({
                                  ...prev,
                                  [product.id]: true,
                                }))
                              }
                              style={
                                isContainFit
                                  ? {
                                      objectPosition: 'center center',
                                      transform: 'none',
                                    }
                                  : {
                                      objectPosition:
                                        product.objectPosition ?? 'center center',
                                      transformOrigin:
                                        product.objectPosition ?? 'center center',
                                      transform: product.imageTransform ?? 'none',
                                    }
                              }
                              className={
                                isContainFit
                                  ? 'w-full h-full object-contain p-1.5'
                                  : 'w-full h-full object-cover'
                              }
                            />
                          )}
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[12px] text-[#0A0A0A]/70 truncate">
                                {categoryLabel} · {product.edition}
                              </p>
                              {pricing.hasDiscount && (
                                <span className="px-1.5 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-bold shrink-0">
                                  {pricing.discountBadgeLabel}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-baseline justify-between gap-2">
                              <h3 className="text-[15px] font-medium text-[#0A0A0A] leading-snug">
                                {product.name}
                              </h3>
                              <span
                                data-testid={`search-price-${product.id}`}
                                className="text-[15px] font-semibold text-[#0A0A0A] tabular-nums shrink-0 inline-flex items-baseline gap-1.5"
                              >
                                {pricing.hasDiscount && (
                                  <span className="text-[12px] font-normal text-[#0A0A0A]/65 line-through">
                                    {formatTakaPrice(pricing.originalPrice)}
                                  </span>
                                )}
                                <span>{formatTakaPrice(pricing.finalPrice)}</span>
                              </span>
                            </div>
                          </div>

                          {/* Variant Options */}
                          {!(
                            product.variants.length === 1 &&
                            product.variants[0].trim().toLowerCase() === 'standard'
                          ) && (
                            <div
                              className={`flex flex-wrap gap-1 rounded-lg transition-all ${
                                sizeError ? 'ring-2 ring-red-500 bg-red-50/90 p-1 -m-1' : ''
                              }`}
                            >
                              {product.variants.map((variant) => {
                                const selected = selectedVariant === variant;
                                return (
                                  <button
                                    key={variant}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => {
                                      setSelectedVariants((prev) => ({
                                        ...prev,
                                        [product.id]: variant,
                                      }));
                                      if (activeSizeWarningId === product.id) {
                                        clearSizeWarning();
                                      }
                                    }}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                      selected
                                        ? 'bg-[#01233E] text-white border-[#01233E]'
                                        : sizeError
                                        ? 'bg-white text-[#0A0A0A] border-red-400 hover:border-[#01233E]'
                                        : 'bg-white text-[#0A0A0A]/85 border-black/15 hover:border-[#01233E]'
                                    }`}
                                  >
                                    {variant}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {sizeError && (
                            <p
                              role="alert"
                              data-testid={`search-size-error-${product.id}`}
                              className="text-[11.5px] font-medium text-red-600"
                            >
                              Please select a size first.
                            </p>
                          )}

                          <div className="pt-1 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              data-testid={`search-add-${product.id}`}
                              disabled={!inStock}
                              onClick={() => handleAdd(product)}
                              className={`h-8 px-3.5 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                                !inStock
                                  ? 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
                                  : isAdded
                                  ? 'bg-[#01233E] text-white cursor-pointer'
                                  : 'bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] cursor-pointer'
                              }`}
                            >
                              {!inStock ? (
                                <span>Out of stock</span>
                              ) : isAdded ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                  <span>Add to Cart</span>
                                </>
                              )}
                            </button>

                            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium shrink-0">
                              <span className="relative flex h-2 w-2" aria-hidden="true">
                                <span
                                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                                    inStock ? 'bg-emerald-400' : 'bg-red-400'
                                  }`}
                                />
                                <span
                                  className={`relative inline-flex rounded-full h-2 w-2 ${
                                    inStock ? 'bg-emerald-500' : 'bg-red-500'
                                  }`}
                                />
                              </span>
                              <span className={inStock ? 'text-emerald-700' : 'text-red-600'}>
                                {inStock
                                  ? typeof stockCount === 'number'
                                    ? `In stock (${stockCount})`
                                    : 'In stock'
                                  : 'Out of stock'}
                              </span>
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Action Strip */}
            <div className="px-5 sm:px-6 py-4 border-t border-black/10 bg-[#F4F6F8]/80 flex flex-wrap items-center justify-between gap-3">
              <div className="text-[13.5px] text-[#0A0A0A]/80 tabular-nums">
                {totals.itemCount === 0
                  ? `${results.length} products available`
                  : `${totals.itemCount} item${totals.itemCount > 1 ? 's' : ''} in cart · Subtotal ${formatTakaPrice(totals.subtotal)}`}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onApplySearchToShop) {
                      onApplySearchToShop(query.trim());
                    } else {
                      onOpenShopPage();
                    }
                  }}
                  className="h-9 px-4 rounded-full bg-white hover:bg-black/5 text-[#0A0A0A] text-[13px] font-medium border border-black/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {query.trim() ? 'Show in Shop' : 'Open Full Shop'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCart();
                  }}
                  className="h-9 px-4 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] text-white text-[13px] font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#FFFE54]" />
                  <span>View Cart ({totals.itemCount})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
