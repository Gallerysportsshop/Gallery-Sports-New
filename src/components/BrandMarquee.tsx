import { ReactNode } from 'react';
import { useCms } from '../context/CmsContext';
import { BuiltinBrandLogoKey, PartnerBrandItem } from '../data/cmsData';

const BUILTIN_BRAND_MARKS: Record<BuiltinBrandLogoKey, (name: string) => ReactNode> = {
  nike: (name) => (
    <div className="inline-flex items-center gap-2.5 text-[#0A0A0A]">
      <svg viewBox="0 0 64 24" className="h-[22px] w-auto fill-current" aria-hidden="true">
        <path d="M18.6 19.8C13.7 21.8 9.7 21.5 7.4 18.8C5.2 16.2 5.9 11.4 9.5 6.4C10.5 5 11.8 3.6 13.1 2.4C11.1 5.6 10.6 9.1 12.6 11.1C14.7 13.2 18.8 13.1 24.4 11.5L59 1.6L21.9 18.4C20.8 18.9 19.7 19.4 18.6 19.8Z" />
      </svg>
      <span className="text-[19px] font-bold italic tracking-[-0.04em] uppercase">{name}</span>
    </div>
  ),
  adidas: (name) => (
    <div className="inline-flex items-center gap-2.5 text-[#0A0A0A]">
      <svg viewBox="0 0 42 28" className="h-[23px] w-auto fill-current" aria-hidden="true">
        <path d="M2.5 26L8.8 26L5.5 20.3L0.2 23.4L2.5 26ZM12.8 26L19.1 26L12.7 14.9L7.4 18L12.8 26ZM23.2 26L29.5 26L19.9 9.4L14.6 12.5L23.2 26Z" />
      </svg>
      <span className="text-[20px] font-bold tracking-[-0.04em] lowercase">{name}</span>
    </div>
  ),
  speedo: (name) => (
    <div className="inline-flex items-center gap-2 text-[#0A0A0A]">
      <svg viewBox="0 0 36 24" className="h-[21px] w-auto" aria-hidden="true">
        <path
          d="M3 18.5C9.5 14.5 18 11.5 32.5 6.5C23.5 14 14.5 18.5 5.5 20.5L3 18.5Z"
          fill="#E31837"
        />
        <path
          d="M7 11.5C13 9 21 7 30 4C21.5 8.8 14.5 11.6 8.5 13L7 11.5Z"
          fill="#0A0A0A"
        />
      </svg>
      <span className="text-[19px] font-bold italic tracking-[-0.03em] lowercase">{name}</span>
    </div>
  ),
  kookaburra: (name) => (
    <div className="inline-flex items-center gap-2">
      <svg viewBox="0 0 28 28" className="h-[24px] w-auto" aria-hidden="true">
        <rect x="2" y="2" width="24" height="24" rx="6" fill="#0B5D3B" />
        <path
          d="M8 18.5L13.5 8.5L19.5 13L15.5 15.5L20 20H14.5L12.2 16.8L10.4 18.5H8Z"
          fill="#FFFE54"
        />
      </svg>
      <span className="text-[16px] font-bold tracking-[0.04em] uppercase text-[#0B5D3B]">
        {name}
      </span>
    </div>
  ),
  yonex: (name) => (
    <div className="inline-flex items-center gap-2">
      <svg viewBox="0 0 30 26" className="h-[22px] w-auto" aria-hidden="true">
        <path d="M2 5L11 19L15 12L9 5H2Z" fill="#0057A8" />
        <path d="M28 5L19 19L15 12L21 5H28Z" fill="#009E59" />
        <circle cx="15" cy="22" r="2.3" fill="#0057A8" />
      </svg>
      <span className="text-[18px] font-bold tracking-[0.05em] uppercase text-[#0A0A0A]">
        {name}
      </span>
    </div>
  ),
  wilson: (name) => (
    <div className="inline-flex items-center gap-2">
      <span className="w-[26px] h-[26px] rounded-md bg-[#D61F26] text-white inline-flex items-center justify-center text-[15px] font-bold italic">
        {name.trim().charAt(0).toUpperCase() || 'W'}
      </span>
      <span className="text-[20px] font-bold tracking-[-0.03em] text-[#D61F26]">{name}</span>
    </div>
  ),
  puma: (name) => (
    <div className="inline-flex items-center gap-2 text-[#0A0A0A]">
      <svg viewBox="0 0 34 24" className="h-[21px] w-auto fill-current" aria-hidden="true">
        <path d="M4 17.5C9.5 14 15.5 11.2 21.8 11.4C24.4 11.5 26.8 9.2 29.5 5.5C30.4 4.2 32 4.6 31.3 6.2C29.4 10.6 25.8 14.5 21.3 15.6C16.2 16.8 11.4 18.6 6.2 21L4 17.5Z" />
      </svg>
      <span className="text-[19px] font-bold tracking-[0.06em] uppercase">{name}</span>
    </div>
  ),
  babolat: (name) => (
    <div className="inline-flex items-center gap-2">
      <svg viewBox="0 0 28 24" className="h-[20px] w-auto" aria-hidden="true">
        <rect x="2" y="6" width="22" height="3.5" rx="1.75" fill="#0085CA" />
        <rect x="6" y="14.5" width="20" height="3.5" rx="1.75" fill="#0085CA" />
      </svg>
      <span className="text-[19px] font-bold tracking-[-0.02em] text-[#0A0A0A]">{name}</span>
    </div>
  ),
  head: (name) => (
    <div className="inline-flex items-center gap-2 text-[#0A0A0A]">
      <svg viewBox="0 0 26 26" className="h-[21px] w-auto" aria-hidden="true">
        <path d="M13 2L23 22H16.5L13 14.5L9.5 22H3L13 2Z" fill="#E35205" />
      </svg>
      <span className="text-[18px] font-bold tracking-[0.08em] uppercase">{name}</span>
    </div>
  ),
  'under-armour': (name) => (
    <div className="inline-flex items-center gap-2 text-[#0A0A0A]">
      <svg viewBox="0 0 34 24" className="h-[20px] w-auto fill-current" aria-hidden="true">
        <path d="M5 4C5 10.2 10.4 13.5 17 13.5C23.6 13.5 29 10.2 29 4H24.2C24.2 7.5 21 9.5 17 9.5C13 9.5 9.8 7.5 9.8 4H5ZM5 20C5 13.8 10.4 10.5 17 10.5C23.6 10.5 29 13.8 29 20H24.2C24.2 16.5 21 14.5 17 14.5C13 14.5 9.8 16.5 9.8 20H5Z" />
      </svg>
      <span className="text-[15px] font-bold tracking-[0.06em] uppercase">{name}</span>
    </div>
  ),
};

export function renderPartnerBrandMark(brand: PartnerBrandItem): ReactNode {
  if (brand.logoUrl && brand.logoUrl.trim()) {
    return (
      <img
        src={brand.logoUrl}
        alt={brand.name}
        referrerPolicy="no-referrer"
        className="h-[28px] sm:h-[32px] w-auto max-w-[140px] object-contain"
      />
    );
  }
  if (brand.builtinKey && BUILTIN_BRAND_MARKS[brand.builtinKey]) {
    return BUILTIN_BRAND_MARKS[brand.builtinKey](brand.name);
  }
  return (
    <div className="inline-flex items-center gap-2 text-[#0A0A0A]">
      <span className="w-6 h-6 rounded-md bg-[#0A0A0A] text-[#FFFE54] inline-flex items-center justify-center text-[12px] font-bold uppercase">
        {brand.name.trim().charAt(0) || 'B'}
      </span>
      <span className="text-[18px] font-bold tracking-[-0.02em] uppercase">{brand.name}</span>
    </div>
  );
}

interface BrandMarqueeProps {
  surface?: 'white' | 'stone';
  showLabel?: boolean;
}

export function BrandMarquee({ surface = 'white', showLabel = false }: BrandMarqueeProps) {
  const { content } = useCms();
  const { sectionLabel, brands } = content.brandMarquee;

  if (!brands || brands.length === 0) {
    return null;
  }

  const bgClass =
    surface === 'stone'
      ? 'bg-white rounded-2xl border border-black/8 shadow-[0_2px_12px_rgba(0,0,0,0.02)]'
      : 'bg-white';

  return (
    <section
      aria-label="Official sports brands we carry"
      data-testid="brand-marquee"
      className={`w-full overflow-hidden ${bgClass}`}
    >
      <div
        className={
          surface === 'stone'
            ? 'w-full px-3 sm:px-5 py-3.5 sm:py-4'
            : 'max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-10 pt-5 pb-2 sm:pt-6 sm:pb-3'
        }
      >
        {showLabel && sectionLabel && (
          <p className="text-center text-[11px] font-medium uppercase tracking-[0.12em] text-[#0A0A0A]/45 mb-4">
            {sectionLabel}
          </p>
        )}

        <div
          className="group relative overflow-hidden"
          style={{
            maskImage:
              'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)',
          }}
        >
          <div className="animate-brand-marquee items-center">
            {/* Primary Track */}
            <div className="flex items-center shrink-0">
              {brands.map((brand) => (
                <div
                  key={`primary-${brand.id}`}
                  aria-label={brand.name}
                  className="px-7 sm:px-10 py-1.5 shrink-0 flex items-center justify-center opacity-90 hover:opacity-100 transition-opacity"
                >
                  {renderPartnerBrandMark(brand)}
                </div>
              ))}
            </div>

            {/* Duplicate Seamless Loop Track */}
            <div className="flex items-center shrink-0" aria-hidden="true">
              {brands.map((brand) => (
                <div
                  key={`dup-${brand.id}`}
                  className="px-7 sm:px-10 py-1.5 shrink-0 flex items-center justify-center opacity-90 hover:opacity-100 transition-opacity"
                >
                  {renderPartnerBrandMark(brand)}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
