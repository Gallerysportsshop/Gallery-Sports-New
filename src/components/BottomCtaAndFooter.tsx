import { ArrowRight } from 'lucide-react';
import { useCms } from '../context/CmsContext';

type FooterRoute = 'home' | 'about' | 'shop' | 'contact' | 'cms';

interface BottomCtaAndFooterProps {
  onNavigate: (route: FooterRoute, hash?: string) => void;
  showCtaBanner?: boolean;
}

const FOOTER_NAV = [
  { label: 'Home', hash: '#top' },
  { label: 'About', route: 'about' as const },
  { label: 'Shop', route: 'shop' as const },
  { label: 'Membership', hash: '#pricing' },
  { label: 'Contact', route: 'contact' as const },
];

const SOCIAL_LINKS = [
  { label: 'Instagram', href: 'https://instagram.com' },
  { label: 'Twitter', href: 'https://x.com' },
  { label: 'Facebook', href: 'https://facebook.com' },
  { label: 'LinkedIn', href: 'https://linkedin.com' },
];

export function BottomCtaAndFooter({
  onNavigate,
  showCtaBanner = true,
}: BottomCtaAndFooterProps) {
  const { content } = useCms();
  const { global } = content;

  const footerNav = [
    { label: global.navHomeLabel, hash: '#top' },
    { label: global.navAboutLabel, route: 'about' as const },
    { label: global.navShopLabel, route: 'shop' as const },
    { label: global.navMembershipLabel, hash: '#pricing' },
    { label: global.navContactLabel, route: 'contact' as const },
  ];

  return (
    <>
      {showCtaBanner && (
        <section className="relative w-full min-h-[540px] md:min-h-[600px] overflow-hidden bg-[#01233E] text-white flex items-center">
          <img
            src={global.ctaBackgroundImage}
            alt="Overhead view of blue padel court with racket and balls"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#01182c]/70 via-[#01182c]/35 to-black/20"
          />

          <div className="relative z-10 w-full max-w-[1200px] mx-auto px-6 md:px-10 py-16 md:py-20 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
            {/* Left Copy & Dual CTA Pills */}
            <div className="max-w-[520px] self-start lg:self-center">
              <h2 className="text-[38px] sm:text-[46px] md:text-[52px] font-medium leading-[1.08] tracking-[-0.03em] text-white text-balance">
                {global.ctaTitle}
              </h2>
              <p className="mt-4 max-w-[390px] text-[15px] leading-[1.55] text-white/85">
                {global.ctaSubtitle}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="group inline-flex items-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[14px] font-medium transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{global.ctaPrimaryLabel}</span>
                  <span className="w-9 h-9 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="group inline-flex items-center gap-3 pl-5 pr-1.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/30 text-white text-[14px] font-medium transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{global.ctaSecondaryLabel}</span>
                  <span className="w-9 h-9 rounded-full bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center transition-transform duration-200 group-hover:translate-x-0.5">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>
              </div>
            </div>

            {/* Bottom-Right Floating White Community Card */}
            <div className="w-full max-w-[274px] rounded-[20px] bg-white text-[#0A0A0A] p-3 shadow-2xl self-start lg:self-end">
              <div className="w-full h-[192px] rounded-[14px] overflow-hidden bg-[#ECEEF1] relative">
                <video
                  src="/assets/padel/community-loop.mp4"
                  poster={global.ctaCardImagePoster}
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-label="Community padel players rallying on court"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="pt-3.5 px-1 pb-1">
                <p className="text-[13px] leading-[1.45] text-[#0A0A0A]/85">
                  {global.ctaCardCopy}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="mt-3.5 px-4 py-2 rounded-full bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  {global.ctaCardButtonLabel}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Brand Yellow Footer + Pure Black Copyright Bar */}
      <footer className="w-full bg-[#FFFE54] text-[#0A0A0A]">
        <div className="max-w-[1140px] mx-auto px-6 md:px-10 xl:px-0 pt-14 md:pt-16 pb-16">
          {/* Giant Emblem + Wordmark Row */}
          <div className="flex items-center justify-between gap-4 md:gap-8">
            {global.brandLogoUrl ? (
              <img
                src={global.brandLogoUrl}
                alt={global.brandName}
                referrerPolicy="no-referrer"
                className="h-[56px] sm:h-[88px] md:h-[108px] lg:h-[125px] w-auto max-w-[240px] object-contain shrink-0"
              />
            ) : (
              <svg
                aria-hidden="true"
                viewBox="0 0 125 173"
                className="w-[56px] sm:w-[88px] md:w-[108px] lg:w-[125px] h-auto shrink-0"
                fill="none"
              >
                <path
                  d="M4 12 C4 5.5 9.2 0 15.8 0 H62 C98.5 0 124 23.5 124 58 C124 92.5 98.5 116 62 116 H38 V157 C38 164 32.5 170 25.5 170 H10 C6.7 170 4 167.3 4 164 V12 Z"
                  fill="#0A0A0A"
                />
                <path
                  d="M7 166 C18 118 36 86 58 66"
                  stroke="#FFFE54"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M62 34 L67.8 48.2 L83 49.4 L71.4 59.3 L75 74 L62 66 L49 74 L52.6 59.3 L41 49.4 L56.2 48.2 Z"
                  fill="#FFFE54"
                />
              </svg>
            )}

            <p className="text-[48px] sm:text-[88px] md:text-[130px] lg:text-[184px] font-medium leading-[0.95] tracking-[-0.01em] text-[#0A0A0A] select-none whitespace-nowrap uppercase">
              {global.brandName}®
            </p>
          </div>

          {/* Lower Centered 3-Column Links Grid */}
          <div className="mt-12 md:mt-14 grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
            <p className="md:col-span-7 max-w-[300px] text-[15px] leading-[1.45] text-[#0A0A0A]/85">
              {global.footerDescription}
            </p>

            <div className="md:col-span-2 flex flex-col items-start gap-2.5">
              {footerNav.map((item, idx) => (
                <a
                  key={`${idx}-${item.label}`}
                  href={'route' in item ? `/${item.route}` : item.hash}
                  onClick={(e) => {
                    e.preventDefault();
                    if ('route' in item && item.route) {
                      onNavigate(item.route);
                    } else if (item.hash === '#top') {
                      onNavigate('home');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    } else {
                      onNavigate('home', item.hash);
                    }
                  }}
                  className="nav-link-line text-[15px] font-normal text-[#0A0A0A] py-0.5"
                >
                  {item.label}
                </a>
              ))}
            </div>

            <div className="md:col-span-3 flex flex-col items-start gap-2.5">
              {global.socialLinks.map((social) => (
                <a
                  key={social.id}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nav-link-line text-[22px] sm:text-[24px] font-normal leading-[1.3] tracking-[-0.02em] text-[#0A0A0A] py-0.5"
                >
                  {social.label}
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Copyright Strip */}
        <div className="w-full bg-[#0A0A0A] text-white/80 py-3.5 px-6 text-center text-[12px]">
          {global.copyrightText}
        </div>
      </footer>
    </>
  );
}
