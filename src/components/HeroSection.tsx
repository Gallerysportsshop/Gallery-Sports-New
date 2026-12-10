import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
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
  const whatsappUrl = buildWhatsAppTeamKitsUrl(
    hero.whatsappNumber || DEFAULT_WHATSAPP_ORDER_NUMBER,
    hero.whatsappMessage
  );
  const safeVideoUrl =
    hero.backgroundMediaType === 'video'
      ? sanitizeMediaUrl(hero.backgroundVideoUrl, true)
      : '';
  const safeFallbackImage = sanitizeMediaUrl(hero.backgroundImage, false);

  return (
    <section
      id="top"
      className="relative w-full min-h-[780px] h-[100svh] max-h-[960px] overflow-hidden bg-[#01233E] text-white flex flex-col justify-end"
    >
      {/* Full-bleed Hero Photography or Video Banner */}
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
        <img
          src={safeFallbackImage || hero.backgroundImage}
          alt="Padel player lunging for a forehand shot on a blue court"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-[62%_center] md:object-center scale-[1.01]"
        />
      )}

      {/* Measured Blue-Gradient Scrim for crisp contrast on left & bottom */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#022b58]/85 via-[#022b58]/35 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#011c3a]/70 via-transparent to-[#011c3a]/25"
      />

      {/* Content Container */}
      <div className="relative z-10 w-full max-w-[1260px] mx-auto px-6 md:px-10 pt-28 pb-12 md:pb-16 flex flex-col justify-between h-full">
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
    </section>
  );
}
