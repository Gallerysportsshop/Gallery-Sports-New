import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import {
  DEFAULT_HERO_SLIDE_DURATION_SECONDS,
  clampHeroDurationSeconds,
  getActiveHeroSlides,
} from '../data/cmsData';
import {
  DEFAULT_WHATSAPP_ORDER_NUMBER,
  buildWhatsAppTeamKitsUrl,
  sanitizeMediaUrl,
} from '../data/shopData';

interface HeroSectionProps {
  onShopCollection: () => void;
}

const AVATAR_POSITIONS = ['52% 18%', '46% 22%', '58% 15%', '50% 15%'] as const;

export function HeroSection({ onShopCollection }: HeroSectionProps) {
  const { content } = useCms();
  const { hero } = content;
  const prefersReducedMotion = Boolean(useReducedMotion());

  const whatsappUrl = buildWhatsAppTeamKitsUrl(
    hero.whatsappNumber || DEFAULT_WHATSAPP_ORDER_NUMBER,
    hero.whatsappMessage
  );
  const safeVideoUrl =
    hero.backgroundMediaType === 'video'
      ? sanitizeMediaUrl(hero.backgroundVideoUrl, true)
      : '';
  const safeFallbackImage = sanitizeMediaUrl(hero.backgroundImage, false);

  const carouselSlides = useMemo(() => {
    const active = getActiveHeroSlides(hero)
      .map((slide) => ({
        ...slide,
        safeSrc: sanitizeMediaUrl(slide.image, false) || slide.image,
      }))
      .filter((slide) => Boolean(slide.safeSrc));

    if (active.length > 0) return active;

    const fallbackSrc = safeFallbackImage || hero.backgroundImage;
    return fallbackSrc
      ? [
          {
            id: 'hero-slide-fallback',
            image: fallbackSrc,
            safeSrc: fallbackSrc,
            alt: 'Padel player lunging for a forehand shot on a blue court',
            active: true,
          },
        ]
      : [];
  }, [hero, safeFallbackImage]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const normalizedIndex =
    carouselSlides.length > 0 ? currentIndex % carouselSlides.length : 0;

  useEffect(() => {
    if (currentIndex >= carouselSlides.length && carouselSlides.length > 0) {
      setCurrentIndex(0);
    }
  }, [carouselSlides.length, currentIndex]);

  const durationMs =
    clampHeroDurationSeconds(
      hero.slideDurationSeconds ?? DEFAULT_HERO_SLIDE_DURATION_SECONDS
    ) * 1000;
  const hasMultipleSlides = !safeVideoUrl && carouselSlides.length > 1;
  const autoPlayEnabled =
    hasMultipleSlides && hero.autoPlaySlider !== false && !isPaused;

  useEffect(() => {
    if (!autoPlayEnabled) return;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % carouselSlides.length);
    }, durationMs);
    return () => window.clearInterval(timer);
  }, [autoPlayEnabled, carouselSlides.length, durationMs]);

  const goPrev = () => {
    if (carouselSlides.length <= 1) return;
    setCurrentIndex(
      (prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length
    );
  };

  const goNext = () => {
    if (carouselSlides.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % carouselSlides.length);
  };

  const activeSlide = carouselSlides[normalizedIndex];

  return (
    <section
      id="top"
      data-testid="hero-section"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="group/hero relative w-full min-h-[780px] h-[100svh] max-h-[960px] overflow-hidden bg-[#01233E] text-white flex flex-col justify-end"
    >
      {/* Full-bleed Hero Photography Carousel or Video Banner */}
      {safeVideoUrl ? (
        <video
          key={safeVideoUrl}
          data-testid="hero-background-video"
          src={safeVideoUrl}
          poster={safeFallbackImage || undefined}
          autoPlay
          muted
          loop
          playsInline
          aria-label="Gallery Sports hero background video"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
        />
      ) : (
        <div
          aria-live="off"
          data-testid="hero-background-carousel"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <AnimatePresence initial={false} mode="sync">
            {activeSlide && (
              <motion.img
                key={`${activeSlide.id}-${activeSlide.safeSrc}`}
                data-testid={`hero-active-slide-${normalizedIndex + 1}`}
                src={activeSlide.safeSrc}
                alt={
                  activeSlide.alt ||
                  'Padel player lunging for a forehand shot on a blue court'
                }
                referrerPolicy="no-referrer"
                initial={{ opacity: prefersReducedMotion ? 1 : 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: prefersReducedMotion ? 1 : 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.85,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute inset-0 w-full h-full object-cover object-[62%_center] md:object-center scale-[1.01]"
              />
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Measured Blue-Gradient Scrim for crisp contrast on left & bottom */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#022b58]/85 via-[#022b58]/35 to-transparent pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#011c3a]/70 via-transparent to-[#011c3a]/25 pointer-events-none"
      />

      {/* Subtle Left / Right Hover Arrows (only when >1 active slide) */}
      {hasMultipleSlides && (
        <>
          <button
            type="button"
            data-testid="hero-slider-prev"
            aria-label="Previous hero banner"
            onClick={goPrev}
            className="hidden sm:flex items-center justify-center absolute left-4 md:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#011c3a]/45 hover:bg-[#011c3a]/75 backdrop-blur-md border border-white/20 text-white opacity-0 group-hover/hero:opacity-100 focus:opacity-100 transition-opacity duration-200 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            data-testid="hero-slider-next"
            aria-label="Next hero banner"
            onClick={goNext}
            className="hidden sm:flex items-center justify-center absolute right-4 md:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#011c3a]/45 hover:bg-[#011c3a]/75 backdrop-blur-md border border-white/20 text-white opacity-0 group-hover/hero:opacity-100 focus:opacity-100 transition-opacity duration-200 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Content Container */}
      <div
        className={`relative z-10 w-full max-w-[1260px] mx-auto px-6 md:px-10 pt-28 flex flex-col justify-between h-full ${
          hasMultipleSlides ? 'pb-16 md:pb-20' : 'pb-12 md:pb-16'
        }`}
      >
        {/* Top-left Avatar Cluster & Community Blurb */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
          className="mt-14 md:mt-28 max-w-[270px]"
        >
          <div className="inline-flex items-center px-2.5 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/15 mb-3">
            <div className="flex items-center -space-x-2">
              {hero.avatarImages.map((src, idx) => (
                <img
                  key={idx}
                  src={src}
                  alt={`Member portrait ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  style={{ objectPosition: AVATAR_POSITIONS[idx] ?? 'center' }}
                  className="w-8 h-8 rounded-full object-cover border-[1.5px] border-white/75"
                />
              ))}
            </div>
          </div>
          <p className="text-[13px] leading-[1.45] text-white/90 font-normal">
            {hero.topBlurb}
          </p>
        </motion.div>

        {/* Bottom-left Headline, Subcopy, and Dual CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1], delay: 0.18 }}
          className="max-w-[660px]"
        >
          <h1 className="text-[42px] sm:text-[54px] lg:text-[68px] font-normal leading-[1.1] tracking-[-0.027em] text-white text-balance">
            {hero.headline}
          </h1>
          <p className="mt-4 max-w-[400px] text-[15px] leading-[1.55] text-white/85 font-normal">
            {hero.subtitle}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              data-testid="hero-shop-cta"
              onClick={onShopCollection}
              className="group inline-flex items-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[14px] font-medium transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{hero.primaryCtaLabel}</span>
              <span className="w-9 h-9 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="hero-whatsapp-cta"
              className="group inline-flex items-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full bg-white hover:bg-white/95 text-[#0A0A0A] text-[14px] font-medium transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{hero.secondaryCtaLabel}</span>
              <span className="w-9 h-9 rounded-full bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                <ArrowRight className="w-4 h-4" />
              </span>
            </a>
          </div>
        </motion.div>
      </div>

      {/* Subtle Bottom Pagination Indicators (only when >1 active slide) */}
      {hasMultipleSlides && (
        <div
          data-testid="hero-slider-dots"
          role="tablist"
          aria-label="Hero cover banners"
          className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#011c3a]/45 backdrop-blur-md border border-white/15"
        >
          {carouselSlides.map((slide, idx) => {
            const isActive = idx === normalizedIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`hero-slider-dot-${idx + 1}`}
                aria-label={`Show hero banner ${idx + 1} of ${carouselSlides.length}`}
                onClick={() => setCurrentIndex(idx)}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  isActive
                    ? 'w-6 bg-[#FFFE54]'
                    : 'w-2 bg-white/45 hover:bg-white/75'
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
