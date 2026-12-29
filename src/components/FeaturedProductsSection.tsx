import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useVelocity,
  type MotionValue,
} from 'motion/react';
import { useCms } from '../context/CmsContext';
import { nextSlideIndex, prevSlideIndex } from '../data/padelonData';
import {
  ShopProduct,
  getFeaturedProducts,
  getSmallestVariant,
} from '../data/shopData';
import {
  resolveEffectiveProductPricing,
  type PromotionsConfig,
} from '../data/promotionsLogic';
import { buildProductImageAlt } from '../data/pageSeo';
import {
  HangingPriceTag,
  type HangingPriceTagHandle,
} from './HangingPriceTag';
import { ScrollReveal } from './ScrollReveal';

interface FeaturedProductCardProps {
  product: ShopProduct;
  cardIndex: number;
  promotions?: PromotionsConfig;
  smoothVelocity: MotionValue<number>;
  prefersReducedMotion: boolean;
  onSelect: () => void;
}

function FeaturedProductCard({
  product,
  cardIndex,
  promotions,
  smoothVelocity,
  prefersReducedMotion,
  onSelect,
}: FeaturedProductCardProps) {
  const tagRef = useRef<HangingPriceTagHandle | null>(null);
  const pricing = resolveEffectiveProductPricing(
    product,
    getSmallestVariant(product.variants),
    promotions
  );
  const isContain = product.imageFit === 'contain';

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const enteredFromLeft = e.clientX - rect.left < rect.width / 2;
    tagRef.current?.kick(enteredFromLeft ? 1 : -1);
  };

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onClick={onSelect}
      className="relative shrink-0 w-[84%] sm:w-[calc(50%-10px)] lg:w-[calc(33.3333%-13.33px)] pt-3 group cursor-pointer"
    >
      {/* Physical Hanging Pendulum Price Tag */}
      <HangingPriceTag
        ref={tagRef}
        productId={`featured-${product.id}`}
        price={pricing.finalPrice}
        originalPrice={pricing.hasDiscount ? pricing.originalPrice : undefined}
        cardIndex={cardIndex}
        isCardVisible={true}
        smoothVelocity={smoothVelocity}
        reducedMotion={prefersReducedMotion}
        pinRingClassName="ring-white"
        eyeletFillClassName="bg-white"
        placementClassName="top-0 right-6"
      />

      <button
        type="button"
        data-testid={`featured-card-${product.id}`}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        aria-label={`View ${product.name}`}
        className="relative w-full h-[400px] md:h-[430px] rounded-2xl overflow-hidden bg-[#ECEAE2] text-left cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:shadow-[0_20px_38px_-14px_rgba(1,24,44,0.18)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#01233E]"
      >
        <img
          src={product.image}
          alt={buildProductImageAlt(product)}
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
          className={`w-full h-full transition-transform duration-500 group-hover:scale-105 ${
            isContain ? 'object-contain p-5' : 'object-cover'
          }`}
        />

        {pricing.hasDiscount && (
          <span className="absolute top-4 left-4 z-10 px-2.5 py-1 rounded-full bg-[#D1F7C4] text-[#008060] text-[11.5px] font-bold shadow-sm">
            {pricing.discountBadgeLabel}
          </span>
        )}
      </button>
    </div>
  );
}

interface FeaturedProductsSectionProps {
  onSelectProduct: (product: ShopProduct) => void;
  onBrowseShop: () => void;
}

export function FeaturedProductsSection({
  onSelectProduct,
  onBrowseShop,
}: FeaturedProductsSectionProps) {
  const { content } = useCms();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const featuredProducts = getFeaturedProducts(content.shopPage.products);
  const headerBadge = content.featuredProductsHeader?.badge?.trim() || 'Featured Gear';
  const headerTitle = content.featuredProductsHeader?.title?.trim() || 'Featured Products';

  const [startIndex, setStartIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, {
    stiffness: 180,
    damping: 26,
    mass: 0.4,
  });

  const safeStartIndex =
    featuredProducts.length > 0 ? startIndex % featuredProducts.length : 0;

  useEffect(() => {
    if (featuredProducts.length <= 1 || isPaused || prefersReducedMotion) {
      return;
    }
    const timer = window.setInterval(() => {
      setStartIndex((prev) => nextSlideIndex(prev, featuredProducts.length));
    }, 3600);
    return () => window.clearInterval(timer);
  }, [featuredProducts.length, isPaused, prefersReducedMotion]);

  const handleNext = () => {
    if (featuredProducts.length === 0) return;
    setStartIndex((prev) => nextSlideIndex(prev, featuredProducts.length));
  };

  const handlePrev = () => {
    if (featuredProducts.length === 0) return;
    setStartIndex((prev) => prevSlideIndex(prev, featuredProducts.length));
  };

  const extendedProducts =
    featuredProducts.length === 0
      ? []
      : featuredProducts.length === 1
      ? featuredProducts
      : featuredProducts.length === 2
      ? [...featuredProducts, ...featuredProducts, ...featuredProducts]
      : [...featuredProducts, ...featuredProducts.slice(0, 3)];

  return (
    <section
      id="featured-products"
      data-testid="featured-products-section"
      className="w-full bg-white py-20 md:py-24 px-6 md:px-10 overflow-hidden"
    >
      <div className="max-w-[1200px] mx-auto">
        {/* Centered Header */}
        <ScrollReveal className="text-center max-w-[560px] mx-auto">
          <span className="inline-block px-3.5 py-1 rounded-full border border-black/12 text-[12px] font-normal text-[#0A0A0A]/80">
            {headerBadge}
          </span>
          <h2 className="mt-4 text-[38px] md:text-[52px] font-medium leading-[1.08] tracking-[-0.03em] text-[#0A0A0A] text-balance">
            {headerTitle}
          </h2>
        </ScrollReveal>

        {featuredProducts.length === 0 ? (
          <div
            data-testid="featured-products-empty"
            className="mt-12 max-w-[560px] mx-auto rounded-3xl border border-black/10 bg-[#F4F6F8] px-6 py-10 text-center"
          >
            <p className="text-[15px] leading-[1.55] text-[#0A0A0A]/75">
              No featured products are selected yet. Tick &ldquo;Featured Product&rdquo; inside the Admin Portal to showcase products here.
            </p>
            <button
              type="button"
              onClick={onBrowseShop}
              className="mt-5 inline-flex items-center gap-2.5 h-11 px-6 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[14px] font-medium transition-colors cursor-pointer"
            >
              <span>Browse Shop</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            {/* Auto-Sliding Product Carousel Track */}
            <div
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
              onFocus={() => setIsPaused(true)}
              onBlur={() => setIsPaused(false)}
              className="mt-12 overflow-hidden [--featured-step:calc(84%+20px)] sm:[--featured-step:calc(50%+10px)] lg:[--featured-step:calc(33.3333%+6.67px)]"
            >
              <motion.div
                className={`flex gap-5 ${featuredProducts.length === 1 ? 'justify-center' : ''}`}
                animate={{
                  x:
                    featuredProducts.length <= 1
                      ? 0
                      : `calc(-${safeStartIndex} * var(--featured-step))`,
                }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 220, damping: 28 }
                }
              >
                {extendedProducts.map((product, idx) => (
                  <FeaturedProductCard
                    key={`${product.id}-${idx}`}
                    product={product}
                    cardIndex={idx}
                    promotions={content.promotions}
                    smoothVelocity={smoothVelocity}
                    prefersReducedMotion={prefersReducedMotion}
                    onSelect={() => onSelectProduct(product)}
                  />
                ))}
              </motion.div>
            </div>

            {/* Clean Carousel Arrow Controls */}
            {featuredProducts.length > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <button
                  type="button"
                  aria-label="Previous featured product"
                  data-testid="featured-prev-btn"
                  onClick={handlePrev}
                  className="w-11 h-11 rounded-full bg-white border border-black/15 hover:bg-black/5 text-[#0A0A0A] transition-colors flex items-center justify-center cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next featured product"
                  data-testid="featured-next-btn"
                  onClick={handleNext}
                  className="w-11 h-11 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] transition-colors flex items-center justify-center cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
