import { useState } from 'react';
import { Check, Layers, Plus, ShoppingBag } from 'lucide-react';
import {
  type BundleCartComponent,
  type ShopProduct,
  formatTakaPrice,
  resolveProductPrice,
} from '../data/shopData';
import {
  type ProductBundleCombo,
  resolveBundleDetails,
} from '../data/promotionsLogic';
import { buildProductImageAlt } from '../data/pageSeo';
import { ScrollReveal, StaggerGroup, StaggerItem } from './ScrollReveal';

export interface AddBundlePayload {
  bundleId: string;
  bundleTitle: string;
  bundlePrice: number;
  regularPrice: number;
  image: string;
  components: BundleCartComponent[];
}

interface StorefrontBundlesSectionProps {
  bundles: readonly ProductBundleCombo[];
  products: readonly ShopProduct[];
  variant?: 'home' | 'shop' | 'quick-view';
  filterProductId?: string;
  preferredVariants?: Record<string, string>;
  onAddBundleToCart: (payload: AddBundlePayload) => void;
  onOpenCart?: () => void;
}

export function StorefrontBundlesSection({
  bundles,
  products,
  variant = 'home',
  filterProductId,
  preferredVariants,
  onAddBundleToCart,
  onOpenCart,
}: StorefrontBundlesSectionProps) {
  const [bundleVariantMap, setBundleVariantMap] = useState<Record<string, string>>({});
  const [justAddedBundleId, setJustAddedBundleId] = useState<string | null>(null);

  const resolvedCombos = bundles
    .filter((b) => b.enabled)
    .map((b) => resolveBundleDetails(b, products))
    .filter((d): d is NonNullable<typeof d> => Boolean(d))
    .filter((d) =>
      filterProductId ? d.products.some((p) => p.id === filterProductId) : true
    );

  if (resolvedCombos.length === 0) return null;

  const resolveItemVariant = (bundleId: string, product: ShopProduct) =>
    bundleVariantMap[`${bundleId}:${product.id}`] ??
    preferredVariants?.[product.id] ??
    product.variants[0] ??
    'Standard';

  const handleAddCombo = (combo: NonNullable<ReturnType<typeof resolveBundleDetails>>) => {
    if (!combo.allInStock) return;
    const components: BundleCartComponent[] = combo.products.map((product) => {
      const selectedVar = resolveItemVariant(combo.bundle.id, product);
      return {
        productId: product.id,
        name: product.name,
        variant: selectedVar,
        unitPrice: resolveProductPrice(product, selectedVar),
        quantity: 1,
      };
    });

    const regularPrice = components.reduce((s, c) => s + c.unitPrice, 0);

    onAddBundleToCart({
      bundleId: combo.bundle.id,
      bundleTitle: combo.bundle.title,
      bundlePrice: combo.bundlePrice,
      regularPrice,
      image: combo.products[0]?.image ?? '',
      components,
    });

    setJustAddedBundleId(combo.bundle.id);
    window.setTimeout(() => {
      setJustAddedBundleId((curr) => (curr === combo.bundle.id ? null : curr));
    }, 1300);

    if (variant === 'quick-view' && onOpenCart) {
      onOpenCart();
    }
  };

  if (variant === 'quick-view') {
    return (
      <div
        data-testid="quick-view-combo-deals"
        className="mt-5 pt-5 border-t border-black/10 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#01233E]">
            <Layers className="w-3.5 h-3.5" />
            <span>Frequently Bought Together</span>
          </span>
          <span className="text-[11px] font-medium text-[#008060] bg-[#D1F7C4] px-2 py-0.5 rounded-full">
            Combo Deals
          </span>
        </div>

        <div className="space-y-3">
          {resolvedCombos.map((combo) => {
            const dynamicRegular = combo.products.reduce(
              (s, p) => s + resolveProductPrice(p, resolveItemVariant(combo.bundle.id, p)),
              0
            );
            const dynamicSavings = Math.max(0, dynamicRegular - combo.bundlePrice);
            const isAdded = justAddedBundleId === combo.bundle.id;

            return (
              <div
                key={combo.bundle.id}
                data-testid={`quickview-combo-card-${combo.bundle.id}`}
                className="rounded-2xl border border-black/10 bg-[#F8F8F6] p-3.5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-semibold text-[#0A0A0A]">
                      {combo.bundle.title}
                    </p>
                    {combo.bundle.description && (
                      <p className="text-[12px] text-[#0A0A0A]/60 mt-0.5">
                        {combo.bundle.description}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className="text-[15px] font-bold text-[#0A0A0A]">
                      {formatTakaPrice(combo.bundlePrice)}
                    </span>
                    {dynamicRegular > combo.bundlePrice && (
                      <span className="block text-[12px] text-[#0A0A0A]/70 line-through">
                        {formatTakaPrice(dynamicRegular)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  {combo.products.map((product) => {
                    const activeVar = resolveItemVariant(combo.bundle.id, product);
                    return (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-2 bg-white rounded-xl px-2.5 py-2 border border-black/6"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={product.image}
                            alt={buildProductImageAlt(product)}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-lg object-cover bg-[#ECEAE2] shrink-0"
                          />
                          <span className="text-[12px] font-medium text-[#0A0A0A] truncate">
                            {product.name}
                          </span>
                        </div>
                        <select
                          aria-label={`Select option for ${product.name}`}
                          value={activeVar}
                          onChange={(e) =>
                            setBundleVariantMap((prev) => ({
                              ...prev,
                              [`${combo.bundle.id}:${product.id}`]: e.target.value,
                            }))
                          }
                          className="h-7 px-2 rounded-lg border border-black/15 bg-[#F8F8F6] text-[11.5px] font-medium text-[#0A0A0A] cursor-pointer shrink-0"
                        >
                          {product.variants.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  data-testid={`quickview-add-combo-${combo.bundle.id}`}
                  disabled={!combo.allInStock}
                  onClick={() => handleAddCombo(combo)}
                  className={`w-full h-10 px-4 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors tabular-nums ${
                    !combo.allInStock
                      ? 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
                      : isAdded
                      ? 'bg-[#01233E] text-white cursor-pointer'
                      : 'bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] cursor-pointer'
                  }`}
                >
                  {!combo.allInStock ? (
                    <span>Stock Out</span>
                  ) : isAdded ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Combo Added to Cart</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>
                        {dynamicSavings > 0
                          ? `Add Combo to Cart (Save ৳${dynamicSavings})`
                          : `Add Combo to Cart · ৳${combo.bundlePrice}`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <section
      data-testid={variant === 'shop' ? 'shop-combo-deals-section' : 'home-combo-deals-section'}
      className={
        variant === 'shop'
          ? 'mt-8 rounded-3xl bg-white border border-black/8 p-5 sm:p-7 shadow-[0_2px_14px_rgba(0,0,0,0.03)]'
          : 'w-full bg-[#F5F4F0] py-16 md:py-20 px-6 md:px-10'
      }
    >
      <div className={variant === 'shop' ? '' : 'max-w-[1200px] mx-auto'}>
        <ScrollReveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1F7C4] text-[#008060] text-[12px] font-semibold">
              <Layers className="w-3.5 h-3.5" />
              <span>Frequently Bought Together</span>
            </span>
            <h2 className="mt-3 text-[28px] sm:text-[38px] font-medium leading-[1.1] tracking-[-0.025em] text-[#0A0A0A]">
              Bundle &amp; Combo Deals
            </h2>
            <p className="mt-1.5 text-[14px] text-[#0A0A0A]/65">
              Pair curated court gear sets together and unlock instant combo savings.
            </p>
          </div>
        </ScrollReveal>

        <StaggerGroup staggerDelay={0.075} className="mt-7 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {resolvedCombos.map((combo) => {
            const dynamicRegular = combo.products.reduce(
              (s, p) => s + resolveProductPrice(p, resolveItemVariant(combo.bundle.id, p)),
              0
            );
            const dynamicSavings = Math.max(0, dynamicRegular - combo.bundlePrice);
            const isAdded = justAddedBundleId === combo.bundle.id;

            return (
              <StaggerItem key={combo.bundle.id}>
              <article
                data-testid={`combo-deal-card-${combo.bundle.id}`}
                className="h-full rounded-2xl border border-black/10 bg-white p-5 flex flex-col justify-between gap-4 shadow-[0_2px_12px_rgba(0,0,0,0.03)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_16px_32px_-12px_rgba(1,24,44,0.12)]"
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0A0A0A]">
                          {combo.bundle.title}
                        </h3>
                        {dynamicSavings > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[12px] font-semibold tabular-nums">
                            Save {formatTakaPrice(dynamicSavings)}
                          </span>
                        )}
                      </div>
                      {combo.bundle.description && (
                        <p className="mt-1 text-[13.5px] text-[#0A0A0A]/75">
                          {combo.bundle.description}
                        </p>
                      )}
                    </div>

                    <div className="text-right tabular-nums shrink-0">
                      <span className="inline-block px-3 py-1 rounded-xl bg-[#FFFE54] text-[16px] font-bold text-[#0A0A0A]">
                        {formatTakaPrice(combo.bundlePrice)}
                      </span>
                      {dynamicRegular > combo.bundlePrice && (
                        <span className="block mt-1 text-[12.5px] text-[#0A0A0A]/70 line-through">
                          Regular {formatTakaPrice(dynamicRegular)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Included Items + Option Selectors */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {combo.products.map((product, idx) => {
                      const activeVar = resolveItemVariant(combo.bundle.id, product);
                      return (
                        <div
                          key={product.id}
                          className="relative rounded-xl border border-black/8 bg-[#FAF9F6] p-2.5 flex items-center gap-2.5"
                        >
                          {idx > 0 && (
                            <span
                              aria-hidden="true"
                              className="hidden sm:flex absolute -left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border border-black/10 items-center justify-center text-[#0A0A0A]/60 shadow-2xs"
                            >
                              <Plus className="w-3 h-3" />
                            </span>
                          )}
                          <img
                            src={product.image}
                            alt={buildProductImageAlt(product)}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-lg object-cover bg-[#ECEAE2] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-medium text-[#0A0A0A] truncate">
                              {product.name}
                            </p>
                            <div className="mt-1 flex items-center gap-1.5">
                              <select
                                aria-label={`Choose option for ${product.name}`}
                                value={activeVar}
                                onChange={(e) =>
                                  setBundleVariantMap((prev) => ({
                                    ...prev,
                                    [`${combo.bundle.id}:${product.id}`]: e.target.value,
                                  }))
                                }
                                className="h-6 px-1.5 rounded-md border border-black/15 bg-white text-[11px] font-medium text-[#0A0A0A] cursor-pointer max-w-full"
                              >
                                {product.variants.map((v) => (
                                  <option key={v} value={v}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                              <span className="text-[12px] text-[#0A0A0A]/75 tabular-nums">
                                {formatTakaPrice(resolveProductPrice(product, activeVar))}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 border-t border-black/8 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[12.5px] text-[#0A0A0A]/65 tabular-nums">
                    {combo.products.length} items included ·{' '}
                    {combo.allInStock ? 'All items in stock' : 'One or more items out of stock'}
                  </span>
                  <button
                    type="button"
                    data-testid={`add-combo-${combo.bundle.id}`}
                    disabled={!combo.allInStock}
                    onClick={() => handleAddCombo(combo)}
                    className={`h-10 px-5 rounded-full text-[13px] font-semibold inline-flex items-center gap-2 transition-colors tabular-nums shrink-0 ${
                      !combo.allInStock
                        ? 'bg-[#E5E7EB] text-[#6B7280] cursor-not-allowed'
                        : isAdded
                        ? 'bg-[#01233E] text-white cursor-pointer'
                        : 'bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] cursor-pointer'
                    }`}
                  >
                    {!combo.allInStock ? (
                      <span>Stock Out</span>
                    ) : isAdded ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Added Combo!</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>
                          {dynamicSavings > 0
                            ? `Add Combo to Cart (Save ৳${dynamicSavings})`
                            : `Add Combo to Cart · ৳${combo.bundlePrice}`}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </article>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </div>
    </section>
  );
}
