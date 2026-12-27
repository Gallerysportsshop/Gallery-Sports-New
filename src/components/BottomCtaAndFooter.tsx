import { ArrowRight, Globe, Mail, MapPin, Phone } from 'lucide-react';
import { useCms } from '../context/CmsContext';
import { resolveBusinessContact } from '../data/businessContact';
import { DEFAULT_POLICIES, normalizePoliciesList } from '../data/policyData';
import { ScrollReveal, StaggerGroup, StaggerItem } from './ScrollReveal';

type FooterRoute =
  | 'home'
  | 'about'
  | 'shop'
  | 'track-order'
  | 'contact'
  | 'cms'
  | 'privacy-policy'
  | 'delivery-policy'
  | 'return-policy';

interface BottomCtaAndFooterProps {
  onNavigate: (route: FooterRoute, hash?: string) => void;
  showCtaBanner?: boolean;
}

function renderSocialIcon(id: string, label = '') {
  const combined = `${label} ${id}`.trim().toLowerCase();
  if (combined.includes('insta')) {
    return (
      <svg viewBox="0 0 24 24" className="w-[20px] h-[20px]" aria-hidden="true">
        <defs>
          <radialGradient id="gs-footer-ig-grad" cx="30%" cy="107%" r="150%">
            <stop offset="0%" stopColor="#FDF497" />
            <stop offset="5%" stopColor="#FDF497" />
            <stop offset="45%" stopColor="#FD5949" />
            <stop offset="60%" stopColor="#D6249F" />
            <stop offset="90%" stopColor="#285AEB" />
          </radialGradient>
        </defs>
        <rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#gs-footer-ig-grad)" />
        <rect
          x="6.2"
          y="6.2"
          width="11.6"
          height="11.6"
          rx="3.4"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.7"
        />
        <circle cx="12" cy="12" r="2.75" fill="none" stroke="#FFFFFF" strokeWidth="1.7" />
        <circle cx="15.7" cy="8.3" r="0.95" fill="#FFFFFF" />
      </svg>
    );
  }
  if (combined.includes('youtube') || /\byt\b/.test(combined)) {
    return (
      <svg
        viewBox="0 0 24 24"
        className="w-[21px] h-[21px]"
        data-testid="footer-social-youtube-icon"
        aria-hidden="true"
      >
        <path
          fill="#FF0000"
          d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46a2.75 2.75 0 0 0-1.94 1.95A28.7 28.7 0 0 0 1.96 12a28.7 28.7 0 0 0 .46 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.7 28.7 0 0 0 22.04 12a28.7 28.7 0 0 0-.46-4.81z"
        />
        <path fill="#FFFFFF" d="M10 15.1V8.9L15.4 12 10 15.1z" />
      </svg>
    );
  }
  if (combined.includes('twitter') || id.trim().toLowerCase() === 'x') {
    return (
      <svg viewBox="0 0 24 24" className="w-[20px] h-[20px]" aria-hidden="true">
        <path
          fill="#1DA1F2"
          d="M22.46 5.92c-.77.34-1.6.57-2.46.68a4.3 4.3 0 0 0 1.88-2.37 8.59 8.59 0 0 1-2.72 1.04 4.28 4.28 0 0 0-7.3 3.9 12.15 12.15 0 0 1-8.82-4.47 4.28 4.28 0 0 0 1.32 5.71 4.24 4.24 0 0 1-1.94-.54v.05a4.28 4.28 0 0 0 3.43 4.2 4.3 4.3 0 0 1-1.93.07 4.29 4.29 0 0 0 4 2.97A8.59 8.59 0 0 1 2 18.58a12.11 12.11 0 0 0 6.56 1.92c7.88 0 12.19-6.53 12.19-12.19 0-.19 0-.37-.01-.56.84-.6 1.56-1.36 2.14-2.23l-.42.4z"
        />
      </svg>
    );
  }
  if (combined.includes('facebook') || /\bfb\b/.test(combined)) {
    return (
      <svg viewBox="0 0 24 24" className="w-[20px] h-[20px]" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#1877F2" />
        <path
          fill="#FFFFFF"
          d="M15.4 12.8l.45-2.9h-2.78V8.02c0-.79.39-1.56 1.63-1.56h1.26V4s-1.15-.2-2.24-.2c-2.29 0-3.78 1.39-3.78 3.9v2.2H7.4v2.9h2.54v7.02a10.1 10.1 0 0 0 3.13 0V12.8h2.33z"
        />
      </svg>
    );
  }
  if (combined.includes('linkedin')) {
    return (
      <svg viewBox="0 0 24 24" className="w-[20px] h-[20px]" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="4.5" fill="#0A66C2" />
        <path
          fill="#FFFFFF"
          d="M7.75 9.65h2.2v7.1h-2.2v-7.1zm1.1-3.52a1.28 1.28 0 1 1 0 2.56 1.28 1.28 0 0 1 0-2.56zm3.3 3.52h2.1v.97h.03c.29-.55 1.01-1.14 2.08-1.14 2.23 0 2.64 1.47 2.64 3.38v3.89h-2.2v-3.45c0-.82-.02-1.88-1.15-1.88-1.15 0-1.33.9-1.33 1.82v3.51h-2.17v-7.1z"
        />
      </svg>
    );
  }
  return <Globe className="w-[18px] h-[18px] text-[#01233E]" strokeWidth={2} aria-hidden="true" />;
}

export function BottomCtaAndFooter({
  onNavigate,
  showCtaBanner = true,
}: BottomCtaAndFooterProps) {
  const { content } = useCms();
  const { global } = content;

  const businessContact = resolveBusinessContact(global, content.shopPage?.shippingSettings);
  const footerEmail = businessContact.email;
  const hasDedicatedFooterLogo = Boolean(global.footerLogoUrl && global.footerLogoUrl.trim());
  const hasHeaderLogo = Boolean(global.brandLogoUrl && global.brandLogoUrl.trim());
  const policies = normalizePoliciesList(content.policies, DEFAULT_POLICIES);

  const footerNav = [
    { label: global.navHomeLabel, hash: '#top' },
    { label: global.navAboutLabel, route: 'about' as const },
    { label: global.navShopLabel, route: 'shop' as const },
    { label: 'Track Order', route: 'track-order' as const },
    { label: global.navContactLabel, route: 'contact' as const },
  ];

  return (
    <>
      {showCtaBanner && (
        <section className="relative w-full min-h-[540px] md:min-h-[600px] overflow-hidden bg-[#01233E] text-white flex items-center">
          <img
            src={global.ctaBackgroundImage}
            alt="Gallery Sports matchday gear backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#01182c]/70 via-[#01182c]/35 to-black/20"
          />

          <div className="relative z-10 w-full max-w-[1200px] mx-auto px-6 md:px-10 py-16 md:py-20 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
            {/* Left Copy & Dual CTA Pills */}
            <ScrollReveal className="max-w-[520px] self-start lg:self-center">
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
            </ScrollReveal>

            {/* Bottom-Right Floating White Community Card */}
            <ScrollReveal delay={0.12} className="w-full max-w-[274px] rounded-[20px] bg-white text-[#0A0A0A] p-3 shadow-2xl self-start lg:self-end transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1">
              <div className="w-full h-[192px] rounded-[14px] overflow-hidden bg-[#ECEEF1] relative">
                <video
                  src="/assets/padel/community-loop.mp4"
                  poster={global.ctaCardImagePoster}
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-label="Gallery Sports community athletes highlight"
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
            </ScrollReveal>
          </div>
        </section>
      )}

      {/* Minimal White Architectural Footer */}
      <footer
        data-testid="site-footer"
        className="w-full overflow-hidden bg-white text-[#0A0A0A] border-t border-black/[0.08]"
      >
        <div className="max-w-[1140px] mx-auto px-6 md:px-10 xl:px-0 pt-14 md:pt-16 pb-12 md:pb-14">
          <StaggerGroup staggerDelay={0.06} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-10 md:gap-8 items-start">
            {/* Left Column: Compact Logo Mark + Description + Email */}
            <StaggerItem y={16} className="sm:col-span-2 md:col-span-4 flex flex-col items-start">
              <a
                href="#top"
                aria-label={`${global.brandName} home`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] rounded-xl"
              >
                {hasDedicatedFooterLogo ? (
                  <img
                    src={global.footerLogoUrl}
                    alt={global.brandName}
                    data-testid="footer-logo-image"
                    referrerPolicy="no-referrer"
                    className="h-10 sm:h-11 w-auto max-w-[200px] object-contain shrink-0"
                  />
                ) : hasHeaderLogo ? (
                  <img
                    src={global.brandLogoUrl}
                    alt={global.brandName}
                    data-testid="footer-logo-image"
                    referrerPolicy="no-referrer"
                    className="h-10 sm:h-11 w-auto max-w-[180px] object-contain shrink-0 drop-shadow-[0_1px_1.5px_rgba(1,24,44,0.45)]"
                  />
                ) : (
                  <span
                    data-testid="footer-logo-emblem"
                    className="text-[20px] font-bold tracking-[-0.03em] text-[#0A0A0A]"
                  >
                    {global.brandName}
                  </span>
                )}
              </a>

              <p className="mt-5 max-w-[330px] text-[14.5px] leading-[1.6] text-[#0A0A0A]/75">
                {global.footerDescription}
              </p>

              <div className="mt-6 flex flex-col items-start gap-2.5 text-[14px] text-[#0A0A0A]/80">
                <a
                  href={businessContact.phoneHref}
                  data-testid="footer-phone-link"
                  className="inline-flex items-center gap-2.5 font-medium text-[#0A0A0A]/80 hover:text-[#0A0A0A] transition-colors"
                >
                  <Phone className="w-4 h-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                  <span>Phone / WhatsApp: {businessContact.phoneDisplay}</span>
                </a>
                <a
                  href={businessContact.emailHref}
                  data-testid="footer-email-link"
                  className="inline-flex items-center gap-2.5 font-medium text-[#0A0A0A]/80 hover:text-[#0A0A0A] transition-colors"
                >
                  <Mail className="w-4 h-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                  <span>{footerEmail}</span>
                </a>
                <p
                  data-testid="footer-address-text"
                  className="inline-flex items-start gap-2.5 text-[13.5px] leading-[1.45] text-[#0A0A0A]/75 max-w-[330px]"
                >
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.85} aria-hidden="true" />
                  <span>{businessContact.address}</span>
                </p>
              </div>
            </StaggerItem>

            {/* Second Column: Tracked Navigation List */}
            <StaggerItem y={16} className="md:col-span-2 flex flex-col items-start">
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0A0A0A]/75 mb-4">
                Navigation
              </p>
              <nav aria-label="Footer navigation" className="flex flex-col items-start gap-2.5">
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
                    className="nav-link-line text-[14.5px] font-normal text-[#0A0A0A]/85 hover:text-[#0A0A0A] py-0.5 transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </StaggerItem>

            {/* Third Column: Store Policies matching reference section */}
            <StaggerItem y={16} className="md:col-span-3 flex flex-col items-start">
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0A0A0A]/75 mb-4">
                Policies
              </p>
              <nav
                aria-label="Policies"
                data-testid="footer-policies-nav"
                className="flex flex-col items-start gap-2.5"
              >
                {policies.map((policy) => (
                  <a
                    key={policy.id}
                    href={`/${policy.id}`}
                    data-testid={`footer-policy-link-${policy.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(policy.id);
                    }}
                    className="nav-link-line text-[14.5px] font-normal text-[#0A0A0A]/85 hover:text-[#0A0A0A] py-0.5 transition-colors"
                  >
                    {policy.navLabel}
                  </a>
                ))}
              </nav>
            </StaggerItem>

            {/* Right Column: Tracked Connect Social Icon Buttons */}
            <StaggerItem y={16} className="sm:col-span-2 md:col-span-3 flex flex-col items-start">
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0A0A0A]/75 mb-4">
                Connect
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {global.socialLinks.map((social) => (
                  <a
                    key={social.id}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    data-testid={`footer-social-${social.id}`}
                    className="w-10 h-10 rounded-lg border border-black/[0.08] bg-[#F7F7F5] hover:bg-white hover:border-black/20 hover:-translate-y-0.5 hover:shadow-xs transition-all duration-200 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
                  >
                    {renderSocialIcon(social.id, social.label)}
                  </a>
                ))}
              </div>
            </StaggerItem>
          </StaggerGroup>
        </div>

        {/* Clean Minimal Bottom Copyright Bar on White */}
        <div className="border-t border-black/[0.07]">
          <div className="max-w-[1140px] mx-auto px-6 md:px-10 xl:px-0 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[13px] text-[#0A0A0A]/70">
            <span>{global.copyrightText}</span>
            <span>{global.brandName}®</span>
          </div>
        </div>
      </footer>
    </>
  );
}
