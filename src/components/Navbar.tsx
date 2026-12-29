import { useEffect, useState } from 'react';
import { MapPin, Phone, Search, ShoppingBag, User, Zap } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { resolveBusinessContact } from '../data/businessContact';
import {
  buildAnnouncementRepeatItems,
  normalizeFreeDeliveryMarqueeText,
  shouldShowTopOfferMarquee,
} from '../data/cmsData';
import {
  formatCountdownHms,
  parsePromotionTimeMs,
  resolveActiveFlashCampaign,
} from '../data/promotionsLogic';

type NavRoute =
  | 'home'
  | 'about'
  | 'shop'
  | 'product-detail'
  | 'track-order'
  | 'review'
  | 'contact'
  | 'cms'
  | 'privacy-policy'
  | 'delivery-policy'
  | 'return-policy'
  | 'not-found';

interface NavbarProps {
  currentRoute: NavRoute;
  cartCount: number;
  isCustomerSignedIn?: boolean;
  onNavigate: (route: NavRoute, hash?: string) => void;
  onOpenSearch: () => void;
  onOpenCustomerPortal: () => void;
  onOpenCart: () => void;
}

export function Navbar({
  currentRoute,
  cartCount,
  isCustomerSignedIn = false,
  onNavigate,
  onOpenSearch,
  onOpenCustomerPortal,
  onOpenCart,
}: NavbarProps) {
  const { content } = useCms();
  const { global } = content;
  const businessContact = resolveBusinessContact(global, content.shopPage?.shippingSettings);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasAnyFlashRule = (content.promotions?.flashCampaigns?.length ?? 0) > 0;
  useEffect(() => {
    if (!hasAnyFlashRule) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasAnyFlashRule]);

  const activeFlashCampaign = resolveActiveFlashCampaign(content.promotions, nowMs);
  const flashEndMs = activeFlashCampaign
    ? parsePromotionTimeMs(activeFlashCampaign.endAt)
    : null;
  const flashCountdown =
    flashEndMs !== null ? formatCountdownHms(flashEndMs - nowMs) : null;
  const showFlashBanner = Boolean(
    activeFlashCampaign && flashCountdown && !flashCountdown.isExpired
  );

  const announcementSource =
    Array.isArray(global.announcementTexts) && global.announcementTexts.length > 0
      ? global.announcementTexts
      : [global.announcementText || ''];
  const cleanedAnnouncements = announcementSource
    .map((t) => normalizeFreeDeliveryMarqueeText(t))
    .filter(Boolean);
  const showAnnouncement = shouldShowTopOfferMarquee({
    route: currentRoute,
    showAnnouncementBar: global.showAnnouncementBar,
    announcementTexts: cleanedAnnouncements,
    showFlashBanner,
  });
  const showTopStrip = showFlashBanner || showAnnouncement;
  const marqueeItems = showAnnouncement
    ? buildAnnouncementRepeatItems(cleanedAnnouncements, 8)
    : [];

  const navLinks = [
    { label: global.navHomeLabel, hash: '#top' },
    { label: global.navAboutLabel, route: 'about' as const },
    { label: global.navShopLabel, route: 'shop' as const },
    { label: 'Track Order', route: 'track-order' as const },
    { label: global.navContactLabel, route: 'contact' as const },
  ];

  const handleLogoClick = () => {
    setMobileMenuOpen(false);
    if (currentRoute !== 'home') {
      onNavigate('home');
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNavClick = (item: (typeof navLinks)[number]) => {
    setMobileMenuOpen(false);
    if ('route' in item && item.route) {
      onNavigate(item.route);
      return;
    }
    const hash = 'hash' in item ? item.hash : '#top';
    if (hash === '#top') {
      onNavigate('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onNavigate('home', hash);
  };

  const renderBrandMark = () => (
    <span className="inline-flex items-center gap-2 min-w-0">
      {global.brandLogoUrl && (
        <img
          src={global.brandLogoUrl}
          alt={global.brandName}
          referrerPolicy="no-referrer"
          className="h-7 sm:h-8 w-auto max-w-[110px] sm:max-w-[140px] object-contain shrink-0"
        />
      )}
      {(!global.brandLogoUrl || global.showBrandTextWithLogo) && (
        <span className="text-[17px] sm:text-[20px] font-medium tracking-[-0.03em] text-white whitespace-nowrap truncate max-w-[125px] sm:max-w-none shrink-0">
          {global.brandName}
          <sup className="text-[10px] sm:text-[11px] ml-0.5 font-normal">®</sup>
        </span>
      )}
    </span>
  );

  const renderUtilityIcons = (compact = false) => (
    <div
      className={`flex items-center shrink-0 ${compact ? 'gap-1' : 'gap-2'}`}
      aria-label="Storefront quick actions"
    >
      {/* 1st icon: Product Search from Landing Page */}
      <button
        type="button"
        data-testid={compact ? 'mobile-navbar-search-btn' : 'navbar-search-btn'}
        aria-label="Search products"
        onClick={() => {
          setMobileMenuOpen(false);
          onOpenSearch();
        }}
        className="w-10 h-10 rounded-full text-white hover:bg-white/20 flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer shrink-0"
      >
        <Search className="w-[19px] h-[19px] text-white" strokeWidth={1.85} />
      </button>

      {/* 2nd icon: Customer Portal */}
      <button
        type="button"
        data-testid={compact ? 'mobile-navbar-account-btn' : 'navbar-account-btn'}
        aria-label="Customer portal"
        onClick={() => {
          setMobileMenuOpen(false);
          onOpenCustomerPortal();
        }}
        className={`w-10 h-10 rounded-full text-white flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer shrink-0 ${
          isCustomerSignedIn ? 'bg-white/22 ring-1 ring-white/40' : 'hover:bg-white/20'
        }`}
      >
        <User className="w-[19px] h-[19px] text-white" strokeWidth={1.85} />
      </button>

      {/* 3rd icon: Product Cart with Live Counter Badge */}
      <button
        type="button"
        data-testid={compact ? 'mobile-navbar-cart-btn' : 'navbar-cart-btn'}
        aria-label={`Open product cart (${cartCount} items)`}
        onClick={() => {
          setMobileMenuOpen(false);
          onOpenCart();
        }}
        className="relative w-10 h-10 rounded-full bg-white/18 hover:bg-white/28 text-white flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer shrink-0"
      >
        <ShoppingBag className="w-[19px] h-[19px] text-white" strokeWidth={1.85} />
        <span
          data-testid={compact ? 'mobile-navbar-cart-count' : 'navbar-cart-count'}
          className="absolute -top-0.5 -right-0.5 min-w-[19px] h-[19px] px-1 rounded-full bg-[#D92D3A] text-white text-[11px] font-semibold leading-none flex items-center justify-center tabular-nums shadow-xs"
        >
          {cartCount}
        </span>
      </button>
    </div>
  );

  const isLightSubpage = currentRoute !== 'home';

  const renderFlashBanner = (isMobile = false) => {
    if (!showFlashBanner || !activeFlashCampaign || !flashCountdown) return null;
    const labelText = activeFlashCampaign.bannerText || activeFlashCampaign.title;
    const discountBadge =
      activeFlashCampaign.value > 0
        ? activeFlashCampaign.discountType === 'percentage'
          ? `-${activeFlashCampaign.value}% OFF`
          : `-৳${activeFlashCampaign.value} OFF`
        : '';

    return (
      <button
        type="button"
        data-testid={isMobile ? 'mobile-flash-countdown-banner' : 'flash-countdown-banner'}
        aria-label={`${labelText} ends in ${flashCountdown.formatted}. Open shop`}
        onClick={() => {
          setMobileMenuOpen(false);
          onNavigate('shop');
        }}
        className={`w-full flex items-center justify-center gap-2 sm:gap-3 px-3 bg-[#0A0A0A] text-white border-b border-white/15 hover:bg-[#01233E] transition-colors cursor-pointer overflow-hidden ${
          isMobile ? 'h-[32px] text-[11.5px]' : 'h-[36px] text-[12.5px]'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <Zap className="w-3.5 h-3.5 text-[#FFFE54] shrink-0 fill-[#FFFE54]" />
          <span className="font-medium truncate">{labelText}</span>
        </span>
        {discountBadge && (
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[10.5px] font-bold shrink-0">
            {discountBadge}
          </span>
        )}
        <span
          data-testid={isMobile ? 'mobile-flash-countdown-timer' : 'flash-countdown-timer'}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFFE54] text-[#0A0A0A] font-bold tracking-[0.04em] tabular-nums shrink-0 text-[11px]"
        >
          {flashCountdown.formatted}
        </span>
      </button>
    );
  };

  const renderAnnouncementBar = (isMobile = false) => {
    if (showFlashBanner) return renderFlashBanner(isMobile);
    if (!showAnnouncement) return null;
    const glassClass = isLightSubpage
      ? 'bg-white/75 backdrop-blur-xl text-[#0A0A0A] border-b border-black/[0.06] hover:text-[#01233E] focus-visible:ring-[#0A0A0A]'
      : 'bg-white/16 backdrop-blur-xl text-white border-b border-white/15 hover:text-[#FFFE54] focus-visible:ring-white';
    const dotClass = isLightSubpage ? 'bg-[#0A0A0A]/45' : 'bg-[#FFFE54]';

    return (
      <button
        type="button"
        data-testid={isMobile ? 'mobile-top-offer-marquee' : 'top-offer-marquee'}
        aria-label={`Current offers: ${cleanedAnnouncements.join(' · ')}. Browse shop`}
        onClick={() => {
          setMobileMenuOpen(false);
          onNavigate('shop');
        }}
        className={`offer-marquee-group w-full overflow-hidden flex items-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset ${glassClass} ${
          isMobile ? 'h-[32px]' : 'h-[36px]'
        }`}
      >
        <span className="animate-offer-marquee items-center">
          <span className="flex items-center shrink-0">
            {marqueeItems.map((item, idx) => (
              <span
                key={`offer-a-${idx}`}
                className="inline-flex items-center gap-6 px-4 text-[12px] sm:text-[13px] font-medium tracking-[0.015em] whitespace-nowrap shrink-0"
              >
                <span>{item}</span>
                <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
              </span>
            ))}
          </span>
          <span className="flex items-center shrink-0" aria-hidden="true">
            {marqueeItems.map((item, idx) => (
              <span
                key={`offer-b-${idx}`}
                className="inline-flex items-center gap-6 px-4 text-[12px] sm:text-[13px] font-medium tracking-[0.015em] whitespace-nowrap shrink-0"
              >
                <span>{item}</span>
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
              </span>
            ))}
          </span>
        </span>
      </button>
    );
  };

  return (
    <>
      {/* Desktop White Frosted Glass Top Offer / Flash Campaign Strip */}
      {showTopStrip && (
        <div className="hidden md:block absolute top-0 left-0 right-0 z-50">
          {renderAnnouncementBar(false)}
        </div>
      )}

      {/* Desktop Floating Glass Pill Navbar seamlessly matched with top white glass strip */}
      <header
        className={`hidden md:flex absolute left-0 right-0 z-50 justify-center px-6 pointer-events-none transition-[top] duration-200 ${
          showTopStrip ? 'top-[52px]' : 'top-6'
        }`}
      >
        <nav
          aria-label="Primary Navigation"
          className={`pointer-events-auto w-full max-w-[1140px] h-[58px] rounded-[90px] px-4 pl-7 flex items-center justify-between gap-8 transition-colors duration-100 ${
            isLightSubpage
              ? 'bg-[#01182c]/92 backdrop-blur-xl border border-white/15 text-white shadow-[0_8px_28px_rgba(1,23,41,0.16)]'
              : 'bg-white/14 backdrop-blur-xl border border-white/25 text-white shadow-[0_8px_32px_rgba(1,23,41,0.18)]'
          }`}
        >
          <a
            href="#top"
            data-testid="navbar-logo-trigger"
            onClick={(e) => {
              e.preventDefault();
              handleLogoClick();
            }}
            className="inline-flex items-center select-none shrink-0"
          >
            {renderBrandMark()}
          </a>

          <div className="flex items-center gap-7">
            {navLinks.map((item, idx) => {
              const isRouteActive = 'route' in item && item.route === currentRoute;
              return (
                <a
                  key={`${idx}-${item.label}`}
                  href={'route' in item ? `/${item.route}` : item.hash}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item);
                  }}
                  className={`nav-link-line text-[14px] font-normal transition-colors whitespace-nowrap shrink-0 py-0.5 ${
                    isRouteActive ? 'text-[#FFFE54]' : 'text-white/95 hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>

          {renderUtilityIcons(false)}
        </nav>
      </header>

      {/* Mobile Top Bar matching frosted glass offer marquee + white utility icons + menu toggle */}
      <header
        className={`md:hidden fixed top-0 left-0 right-0 z-50 text-white backdrop-blur-xl border-b transition-colors ${
          isLightSubpage
            ? 'bg-[#01182c]/88 border-white/15'
            : 'bg-white/14 border-white/20'
        }`}
      >
        {renderAnnouncementBar(true)}
        <div className="flex items-center justify-between px-4 h-[56px] gap-2">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleLogoClick();
            }}
            className="inline-flex items-center select-none min-w-0"
          >
            {renderBrandMark()}
          </a>

          <div className="flex items-center gap-1 shrink-0">
            {renderUtilityIcons(true)}

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="w-10 h-10 flex flex-col items-center justify-center gap-[5px] cursor-pointer shrink-0"
            >
              <span
                className={`block w-5 h-[1.5px] bg-white transition-transform duration-200 ${
                  mobileMenuOpen ? 'translate-y-[3.25px] rotate-45' : ''
                }`}
              />
              <span
                className={`block w-5 h-[1.5px] bg-white transition-transform duration-200 ${
                  mobileMenuOpen ? '-translate-y-[3.25px] -rotate-45' : ''
                }`}
              />
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden bg-[#01182c]/95 backdrop-blur-xl border-t border-white/15"
            >
              <div className="flex flex-col px-5 py-5 gap-3">
                {navLinks.map((item, idx) => {
                  const isRouteActive = 'route' in item && item.route === currentRoute;
                  return (
                    <a
                      key={`mob-${idx}-${item.label}`}
                      href={'route' in item ? `/${item.route}` : item.hash}
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavClick(item);
                      }}
                      className={`py-2 text-[17px] font-medium transition-colors ${
                        isRouteActive ? 'text-[#FFFE54]' : 'text-white/90 hover:text-[#FFFE54]'
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })}

                <div className="mt-2 pt-4 border-t border-white/15 space-y-2.5 text-[13px] text-white/80">
                  <a
                    href={businessContact.phoneHref}
                    className="flex items-center gap-2.5 hover:text-[#FFFE54] transition-colors"
                  >
                    <Phone className="w-4 h-4 text-[#FFFE54] shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">{businessContact.phoneDisplay}</span>
                  </a>
                  <p className="flex items-start gap-2.5 text-white/75">
                    <MapPin className="w-4 h-4 text-[#FFFE54] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{businessContact.address}</span>
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}
