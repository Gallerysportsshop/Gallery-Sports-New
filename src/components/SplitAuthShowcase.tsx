import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import {
  clampAuthSlideDurationSeconds,
  getActiveAuthSlides,
  mergeAuthShowcaseConfig,
} from '../data/authShowcaseData';
import { getActiveHeroSlides } from '../data/cmsData';

interface SplitAuthShowcaseProps {
  portal: 'customer' | 'admin';
  onBackToWebsite: () => void;
  testId?: string;
  children: React.ReactNode;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function SplitAuthShowcase({
  portal,
  onBackToWebsite,
  testId,
  children,
}: SplitAuthShowcaseProps) {
  const { content } = useCms();
  const { global, hero } = content;

  const activeHeroSlides = getActiveHeroSlides(hero);
  const heroImages = activeHeroSlides
    .map((s) => s.image)
    .filter((url): url is string => Boolean(url && url.trim()));
  const fallbackBg = hero.backgroundImage || '';
  const pickHeroFallback = (idx: number): string =>
    heroImages.length > 0 ? heroImages[idx % heroImages.length] : fallbackBg;

  const authConfig = mergeAuthShowcaseConfig(content.authShowcase)[portal];
  const slides = getActiveAuthSlides(authConfig).map((slide, idx) => ({
    id: slide.id,
    headlineLines: slide.headline
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean),
    description: slide.description,
    imageUrl: slide.image.trim() || pickHeroFallback(idx),
  }));

  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = activeIndex < slides.length ? activeIndex : 0;
  const durationMs =
    clampAuthSlideDurationSeconds(authConfig.slideDurationSeconds) * 1000;
  const autoPlay = authConfig.autoPlaySlider !== false && slides.length > 1;

  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, slides.length]);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, durationMs);
    return () => window.clearInterval(timer);
  }, [autoPlay, durationMs, slides.length]);

  const currentSlide = slides[safeIndex] ?? slides[0];
  const cleanBrand = global.brandName?.trim() || 'Gallery Sports®';
  const showWordmark = global.showBrandTextWithLogo !== false || !global.brandLogoUrl;

  return (
    <motion.div
      data-testid={testId}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
      className="relative min-h-screen w-full overflow-x-clip bg-[#020E1A] text-white flex flex-col lg:flex-row"
    >
      {/* Full-Bleed Animated Background Imagery */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <AnimatePresence mode="sync">
          <motion.div
            key={`bg-slide-${currentSlide.id}-${safeIndex}`}
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.95, ease: EASE_OUT_EXPO }}
            className="absolute inset-0"
          >
            {currentSlide.imageUrl ? (
              <img
                src={currentSlide.imageUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#031A30] via-[#01233E] to-[#020B16]" />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Moody Architectural Blue-Charcoal Overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#021120]/82 via-[#041D35]/62 to-[#020A14]/86" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_82%,rgba(255,254,84,0.08),transparent_48%)]" />
      </div>

      {/* Left Showcase Column */}
      <div className="relative z-10 flex-1 flex flex-col justify-between px-6 sm:px-10 lg:px-12 xl:px-16 pt-6 pb-8 lg:py-10 min-h-[260px] lg:min-h-screen">
        {/* Top Row: Bare Logo (no border/box) + Back to Website */}
        <motion.div
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
          className="flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {global.brandLogoUrl ? (
              <img
                src={global.brandLogoUrl}
                alt={cleanBrand}
                data-testid={`${portal}-auth-bare-logo`}
                referrerPolicy="no-referrer"
                className="h-9 sm:h-10 w-auto max-w-[130px] object-contain shrink-0 drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
              />
            ) : (
              <span className="font-display text-[20px] font-bold tracking-tight text-white">
                {cleanBrand.slice(0, 2).toUpperCase()}
              </span>
            )}
            {showWordmark && (
              <span className="font-sans text-[17px] font-semibold tracking-[-0.02em] text-white truncate drop-shadow-sm">
                {cleanBrand}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onBackToWebsite}
            data-testid={`${portal}-auth-back-btn`}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-white/90 hover:text-white px-3 py-1.5 rounded-full hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Website</span>
          </button>
        </motion.div>

        {/* Bottom Copy + Animated Pill Dots */}
        <div className="mt-10 lg:mt-0 max-w-[500px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={`copy-slide-${currentSlide.id}-${safeIndex}`}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.48, ease: EASE_OUT_EXPO }}
            >
              {currentSlide.headlineLines.length > 0 && (
                <h2 className="font-sans text-[30px] sm:text-[38px] xl:text-[42px] font-bold leading-[1.1] tracking-[-0.025em] text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.35)]">
                  {currentSlide.headlineLines.map((line, i) => (
                    <span key={i} className="block">
                      {line}
                    </span>
                  ))}
                </h2>
              )}
              {currentSlide.description && (
                <p className="mt-4 text-[14px] sm:text-[15px] leading-[1.55] text-white/80 max-w-[420px]">
                  {currentSlide.description}
                </p>
              )}
            </motion.div>
          </AnimatePresence>

          {slides.length > 1 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.25, ease: EASE_OUT_EXPO }}
              className="mt-7 flex items-center gap-2"
              role="tablist"
              aria-label="Showcase slides"
            >
              {slides.map((slide, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Show slide ${idx + 1}`}
                    onClick={() => setActiveIndex(idx)}
                    className="relative h-2 rounded-full transition-all duration-300 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    style={{ width: isActive ? 28 : 8 }}
                  >
                    <span
                      className={`absolute inset-0 rounded-full transition-colors duration-300 ${
                        isActive ? 'bg-white' : 'bg-white/30 hover:bg-white/55'
                      }`}
                    />
                  </button>
                );
              })}
            </motion.div>
          )}
        </div>
      </div>

      {/* Right Floating White Auth Card Column */}
      <div className="relative z-10 w-full lg:w-[46%] lg:max-w-[600px] flex items-center justify-center px-4 pb-8 pt-2 sm:px-8 lg:p-7 xl:p-9">
        <motion.div
          initial={{ opacity: 0, x: 56, scale: 0.965 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 36, scale: 0.975 }}
          transition={{ duration: 0.58, delay: 0.06, ease: EASE_OUT_EXPO }}
          className="relative w-full max-w-[510px] lg:min-h-[calc(100vh-4.5rem)] rounded-[24px] sm:rounded-[28px] bg-white text-[#111111] shadow-[0_28px_80px_-16px_rgba(0,0,0,0.52)] px-6 py-8 sm:px-11 sm:py-11 flex flex-col justify-center overflow-hidden"
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.2, ease: EASE_OUT_EXPO }}
            className="w-full max-w-[390px] mx-auto"
          >
            {children}
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  );
}
