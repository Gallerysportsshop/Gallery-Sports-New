import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import {
  DEFAULT_HERO_SLIDE_DURATION_SECONDS,
  type HeroSlideMediaType,
  clampHeroDurationSeconds,
  getActiveHeroSlides,
  resolveHeroSlideMedia,
} from '../data/cmsData';
import {
  DEFAULT_WHATSAPP_ORDER_NUMBER,
  buildWhatsAppTeamKitsUrl,
  sanitizeMediaUrl,
} from '../data/shopData';

interface HeroSectionProps {
  onShopCollection: () => void;
}

interface NormalizedHeroSlide {
  id: string;
  type: HeroSlideMediaType;
  src: string;
  poster?: string;
  alt: string;
  headline?: string;
  subtext?: string;
  ctaText?: string;
  ctaLink?: string;
}

const AVATAR_POSITIONS = ['52% 18%', '46% 22%', '58% 15%', '50% 15%'] as const;
const SWIPE_THRESHOLD_PX = 45;

function sanitizeCtaLink(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function HeroSection({ onShopCollection }: HeroSectionProps) {
  const { content } = useCms();
  const { hero } = content;
  const prefersReducedMotion = Boolean(useReducedMotion());

  const whatsappUrl = buildWhatsAppTeamKitsUrl(
    hero.whatsappNumber || DEFAULT_WHATSAPP_ORDER_NUMBER,
    hero.whatsappMessage
  );
  const safeLegacyVideoUrl =
    hero.backgroundMediaType === 'video'
      ? sanitizeMediaUrl(hero.backgroundVideoUrl, true)
      : '';
  const safeFallbackImage = sanitizeMediaUrl(hero.backgroundImage, false);

  // Unified mixed-media slide list sourced directly from CMS config
  const carouselSlides = useMemo<NormalizedHeroSlide[]>(() => {
    const mapped = getActiveHeroSlides(hero)
      .map((slide): NormalizedHeroSlide | null => {
        const media = resolveHeroSlideMedia(slide);
        if (media.type === 'video') {
          const safeVideo = sanitizeMediaUrl(media.src, true);
          if (!safeVideo) return null;
          const safePoster =
            sanitizeMediaUrl(media.poster, false) || safeFallbackImage || undefined;
          return {
            id: slide.id,
            type: 'video',
            src: safeVideo,
            poster: safePoster,
            alt: slide.alt || 'Gallery Sports hero video',
            headline: slide.headline,
            subtext: slide.subtext,
            ctaText: slide.ctaText,
            ctaLink: slide.ctaLink,
          };
        }

        const safeImg = sanitizeMediaUrl(media.src, false) || media.src;
        if (!safeImg) return null;
        return {
          id: slide.id,
          type: 'image',
          src: safeImg,
          alt: slide.alt || 'Gallery Sports hero banner',
          headline: slide.headline,
          subtext: slide.subtext,
          ctaText: slide.ctaText,
          ctaLink: slide.ctaLink,
        };
      })
      .filter((s): s is NormalizedHeroSlide => Boolean(s));

    // Legacy single-video mode: prepend the configured background video cleanly
    if (safeLegacyVideoUrl && !mapped.some((s) => s.type === 'video' && s.src === safeLegacyVideoUrl)) {
      return [
        {
          id: 'hero-legacy-video',
          type: 'video',
          src: safeLegacyVideoUrl,
          poster: safeFallbackImage || undefined,
          alt: 'Gallery Sports hero background video',
        },
        ...mapped,
      ];
    }

    if (mapped.length > 0) return mapped;

    const fallbackSrc = safeFallbackImage || hero.backgroundImage;
    return fallbackSrc
      ? [
          {
            id: 'hero-slide-fallback',
            type: 'image',
            src: fallbackSrc,
            alt: 'Gallery Sports hero banner',
          },
        ]
      : [];
  }, [hero, safeFallbackImage, safeLegacyVideoUrl]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [resetTick, setResetTick] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [videoProgress, setVideoProgress] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const mutedRef = useRef(isMuted);
  mutedRef.current = isMuted;
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const normalizedIndex =
    carouselSlides.length > 0 ? currentIndex % carouselSlides.length : 0;
  const activeSlide = carouselSlides[normalizedIndex];
  const hasMultipleSlides = carouselSlides.length > 1;
  const durationMs =
    clampHeroDurationSeconds(
      hero.slideDurationSeconds ?? DEFAULT_HERO_SLIDE_DURATION_SECONDS
    ) * 1000;
  const autoPlayEnabled = hasMultipleSlides && hero.autoPlaySlider !== false;

  useEffect(() => {
    if (currentIndex >= carouselSlides.length && carouselSlides.length > 0) {
      setCurrentIndex(0);
    }
  }, [carouselSlides.length, currentIndex]);

  const goToSlide = useCallback(
    (nextIndex: number) => {
      if (carouselSlides.length === 0) return;
      const wrapped =
        ((nextIndex % carouselSlides.length) + carouselSlides.length) %
        carouselSlides.length;
      setCurrentIndex(wrapped);
      setVideoProgress(0);
      setResetTick((t) => t + 1);
    },
    [carouselSlides.length]
  );

  const goPrev = useCallback(() => {
    if (!hasMultipleSlides) return;
    goToSlide(normalizedIndex - 1);
  }, [goToSlide, hasMultipleSlides, normalizedIndex]);

  const goNext = useCallback(() => {
    if (!hasMultipleSlides) return;
    goToSlide(normalizedIndex + 1);
  }, [goToSlide, hasMultipleSlides, normalizedIndex]);

  // Image auto-advance timer (resets cleanly on every manual slide switch)
  useEffect(() => {
    if (!autoPlayEnabled || !activeSlide || activeSlide.type !== 'image' || isHovered) {
      return;
    }
    const timer = window.setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % carouselSlides.length);
      setVideoProgress(0);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [autoPlayEnabled, activeSlide, carouselSlides.length, durationMs, isHovered, resetTick]);

  // Smart video playback: play active video from 0s, pause every inactive video
  useEffect(() => {
    const activeId = activeSlide?.id;
    Object.entries(videoRefs.current).forEach(([id, el]) => {
      if (!el) return;
      if (id === activeId && activeSlide?.type === 'video') {
        el.muted = mutedRef.current;
        el.currentTime = 0;
        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay blocked with sound — retry muted cleanly
            if (!el.muted) {
              el.muted = true;
              setIsMuted(true);
              el.play().catch(() => {});
            }
          });
        }
      } else {
        el.pause();
      }
    });
  }, [activeSlide?.id, activeSlide?.type, resetTick]);

  // Sync mute toggle without restarting active video
  useEffect(() => {
    if (!activeSlide || activeSlide.type !== 'video') return;
    const el = videoRefs.current[activeSlide.id];
    if (el) {
      el.muted = isMuted;
    }
  }, [isMuted, activeSlide]);

  // Pause all videos on unmount
  useEffect(() => {
    const refs = videoRefs.current;
    return () => {
      Object.values(refs).forEach((el) => el?.pause());
    };
  }, []);

  const handleVideoEnded = (slideId: string) => {
    if (activeSlide?.id !== slideId) return;
    if (hasMultipleSlides && autoPlayEnabled) {
      goNext();
    }
  };

  const handleVideoTimeUpdate = (
    slideId: string,
    e: React.SyntheticEvent<HTMLVideoElement>
  ) => {
    if (activeSlide?.id !== slideId) return;
    const video = e.currentTarget;
    if (video.duration > 0 && Number.isFinite(video.duration)) {
      setVideoProgress(Math.min(1, Math.max(0, video.currentTime / video.duration)));
    }
  };

  const handleVideoError = (slideId: string) => {
    if (activeSlide?.id !== slideId) return;
    if (hasMultipleSlides && autoPlayEnabled) {
      goNext();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || !hasMultipleSlides) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    // Ignore vertical scrolling gestures
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) < Math.abs(dy) * 1.2) {
      return;
    }
    if (dx < 0) {
      goNext();
    } else {
      goPrev();
    }
  };

  // Resolve per-slide copy & CTA with graceful fallback to global hero fields
  const activeHeadline = activeSlide?.headline?.trim() || hero.headline;
  const activeSubtitle = activeSlide?.subtext?.trim() || hero.subtitle;
  const activeCtaText = activeSlide?.ctaText?.trim() || hero.primaryCtaLabel;
  const activeCtaLink = sanitizeCtaLink(activeSlide?.ctaLink);
  const isExternalCta = Boolean(
    activeCtaLink &&
      (activeCtaLink.startsWith('http://') || activeCtaLink.startsWith('https://'))
  );

  return (
    <section
      id="top"
      data-testid="hero-section"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="group/hero relative w-full min-h-[780px] h-[100svh] max-h-[960px] overflow-hidden bg-[#01233E] text-white flex flex-col justify-end"
    >
      {/* Full-Bleed Mixed-Media Slider (Images + Videos) */}
      <div
        aria-live="off"
        data-testid="hero-background-carousel"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <AnimatePresence initial={false} mode="sync">
          {carouselSlides.map((slide, idx) => {
            const isActive = idx === normalizedIndex;
            if (slide.type === 'video') {
              return (
                <motion.div
                  key={`${slide.id}-${slide.src}`}
                  data-testid={
                    isActive ? `hero-active-slide-${idx + 1}` : `hero-slide-${idx + 1}`
                  }
                  data-media-type="video"
                  initial={false}
                  animate={{ opacity: isActive ? 1 : 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.85,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{ zIndex: isActive ? 1 : 0 }}
                  className="absolute inset-0 w-full h-full"
                >
                  <video
                    ref={(el) => {
                      videoRefs.current[slide.id] = el;
                    }}
                    data-testid={
                      isActive ? 'hero-background-video' : `hero-video-${idx + 1}`
                    }
                    src={slide.src}
                    poster={slide.poster}
                    muted={isMuted}
                    playsInline
                    preload="metadata"
                    loop={!hasMultipleSlides}
                    onEnded={() => handleVideoEnded(slide.id)}
                    onTimeUpdate={(e) => handleVideoTimeUpdate(slide.id, e)}
                    onError={() => handleVideoError(slide.id)}
                    aria-label={slide.alt}
                    className="w-full h-full object-cover object-center scale-[1.01]"
                  />
                </motion.div>
              );
            }

            if (!isActive) return null;

            return (
              <motion.img
                key={`${slide.id}-${slide.src}`}
                data-testid={`hero-active-slide-${idx + 1}`}
                data-media-type="image"
                src={slide.src}
                alt={slide.alt}
                referrerPolicy="no-referrer"
                initial={{ opacity: prefersReducedMotion ? 1 : 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: prefersReducedMotion ? 1 : 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.85,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{ zIndex: 1 }}
                className="absolute inset-0 w-full h-full object-cover object-[62%_center] md:object-center scale-[1.01]"
              />
            );
          })}
        </AnimatePresence>
      </div>

      {/* Measured Blue-Gradient Scrim for crisp contrast over any image or video */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[2] bg-gradient-to-r from-[#022b58]/85 via-[#022b58]/38 to-transparent pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[2] bg-gradient-to-t from-[#011c3a]/72 via-transparent to-[#011c3a]/28 pointer-events-none"
      />

      {/* Previous / Next Navigation Arrows (only when >1 active slide) */}
      {hasMultipleSlides && (
        <>
          <button
            type="button"
            data-testid="hero-slider-prev"
            aria-label="Previous hero slide"
            onClick={goPrev}
            className="flex items-center justify-center absolute left-3 sm:left-4 md:left-6 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#011c3a]/45 hover:bg-[#011c3a]/75 backdrop-blur-md border border-white/20 text-white opacity-80 md:opacity-0 md:group-hover/hero:opacity-100 focus:opacity-100 transition-opacity duration-200 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            data-testid="hero-slider-next"
            aria-label="Next hero slide"
            onClick={goNext}
            className="flex items-center justify-center absolute right-3 sm:right-4 md:right-6 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#011c3a]/45 hover:bg-[#011c3a]/75 backdrop-blur-md border border-white/20 text-white opacity-80 md:opacity-0 md:group-hover/hero:opacity-100 focus:opacity-100 transition-opacity duration-200 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Subtle Mute / Unmute Toggle for Active Video Slides */}
      {activeSlide?.type === 'video' && (
        <button
          type="button"
          data-testid="hero-video-mute-btn"
          aria-label={isMuted ? 'Unmute background video' : 'Mute background video'}
          aria-pressed={!isMuted}
          onClick={() => setIsMuted((prev) => !prev)}
          className="absolute bottom-5 right-5 md:bottom-7 md:right-8 z-20 inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#011c3a]/55 hover:bg-[#011c3a]/80 backdrop-blur-md border border-white/20 text-white text-[12px] font-medium transition-colors cursor-pointer"
        >
          {isMuted ? (
            <>
              <VolumeX className="w-4 h-4" />
              <span className="hidden sm:inline">Muted</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-[#FFFE54]" />
              <span className="hidden sm:inline">Sound On</span>
            </>
          )}
        </button>
      )}

      {/* Content Container */}
      <div
        className={`relative z-10 w-full max-w-[1260px] mx-auto px-6 md:px-10 pt-28 flex flex-col justify-between h-full ${
          hasMultipleSlides ? 'pb-16 md:pb-20' : 'pb-12 md:pb-16'
        }`}
      >
        {/* Top-left Avatar Cluster Badge & Community Stat Blurb */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 22, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
          className="mt-14 md:mt-28 max-w-[270px]"
        >
          <motion.div
            data-testid="hero-avatar-badge"
            animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
            transition={{
              duration: 4.6,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: 0.8,
            }}
            className="inline-flex items-center px-2.5 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/15 mb-3 shadow-[0_8px_24px_rgba(1,23,41,0.18)]"
          >
            <div className="flex items-center -space-x-2">
              {hero.avatarImages.map((src, idx) => (
                <motion.img
                  key={idx}
                  src={src}
                  alt={`Member portrait ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.78 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    duration: 0.48,
                    delay: 0.14 + idx * 0.06,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{ objectPosition: AVATAR_POSITIONS[idx] ?? 'center' }}
                  className="w-8 h-8 rounded-full object-cover border-[1.5px] border-white/75"
                />
              ))}
            </div>
          </motion.div>
          <motion.p
            data-testid="hero-community-stat"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: 0.24 }}
            className="text-[13px] leading-[1.45] text-white/90 font-normal"
          >
            {hero.topBlurb}
          </motion.p>
        </motion.div>

        {/* Bottom-left Headline, Subcopy, and Dual CTA Buttons */}
        <div className="max-w-[660px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`hero-copy-${activeHeadline}-${activeSubtitle}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.42, ease: [0.16, 1, 0.3, 1] }}
            >
              <h1 className="text-[42px] sm:text-[54px] lg:text-[68px] font-normal leading-[1.1] tracking-[-0.027em] text-white text-balance">
                {activeHeadline}
              </h1>
              <p className="mt-4 max-w-[420px] text-[15px] leading-[1.55] text-white/85 font-normal">
                {activeSubtitle}
              </p>
            </motion.div>
          </AnimatePresence>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.68, ease: [0.16, 1, 0.3, 1], delay: 0.32 }}
            className="mt-7 flex flex-wrap items-center gap-3.5"
          >
            {activeCtaLink && activeCtaLink !== '/shop' ? (
              <motion.a
                href={activeCtaLink}
                target={isExternalCta ? '_blank' : undefined}
                rel={isExternalCta ? 'noopener noreferrer' : undefined}
                data-testid="hero-shop-cta"
                whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="group inline-flex items-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[14px] font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{activeCtaText}</span>
                <span className="w-9 h-9 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </motion.a>
            ) : (
              <motion.button
                type="button"
                data-testid="hero-shop-cta"
                onClick={onShopCollection}
                whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="group inline-flex items-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[14px] font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{activeCtaText}</span>
                <span className="w-9 h-9 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </motion.button>
            )}

            <motion.a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="hero-whatsapp-cta"
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="group inline-flex items-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full bg-white hover:bg-white/95 text-[#0A0A0A] text-[14px] font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{hero.secondaryCtaLabel}</span>
              <span className="w-9 h-9 rounded-full bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                <ArrowRight className="w-4 h-4" />
              </span>
            </motion.a>
          </motion.div>
        </div>
      </div>

      {/* Bottom Pagination Dots with Live Progress Bar Indicators (only when >1 active slide) */}
      {hasMultipleSlides && (
        <motion.div
          data-testid="hero-slider-dots"
          role="tablist"
          aria-label="Hero cover slides"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 14, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.38 }}
          className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-2 px-3 py-2 rounded-full bg-[#011c3a]/45 backdrop-blur-md border border-white/15"
        >
          {carouselSlides.map((slide, idx) => {
            const isActive = idx === normalizedIndex;
            const isVideo = slide.type === 'video';
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`hero-slider-dot-${idx + 1}`}
                aria-label={`Show hero ${isVideo ? 'video' : 'image'} slide ${idx + 1} of ${carouselSlides.length}`}
                onClick={() => goToSlide(idx)}
                className={`relative h-2 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                  isActive ? 'w-10 bg-white/25' : 'w-2 bg-white/45 hover:bg-white/75'
                }`}
              >
                {isActive &&
                  (isVideo ? (
                    <span
                      style={{
                        transform: `scaleX(${videoProgress})`,
                        transformOrigin: 'left center',
                      }}
                      className="block w-full h-full bg-[#FFFE54] rounded-full will-change-transform"
                    />
                  ) : autoPlayEnabled && !isHovered && !prefersReducedMotion ? (
                    <motion.span
                      key={`progress-${slide.id}-${resetTick}-${normalizedIndex}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: durationMs / 1000, ease: 'linear' }}
                      style={{ transformOrigin: 'left center' }}
                      className="block w-full h-full bg-[#FFFE54] rounded-full will-change-transform"
                    />
                  ) : (
                    <span className="block w-full h-full bg-[#FFFE54] rounded-full" />
                  ))}
              </button>
            );
          })}
        </motion.div>
      )}
    </section>
  );
}
