import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { recordLogoClick } from '../data/cmsData';

type NavRoute = 'home' | 'about' | 'shop' | 'contact' | 'cms';

interface NavbarProps {
  currentRoute: NavRoute;
  onNavigate: (route: NavRoute, hash?: string) => void;
}

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const { content } = useCms();
  const { global } = content;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const logoClicksRef = useRef<number[]>([]);

  const navLinks = [
    { label: global.navHomeLabel, hash: '#top' },
    { label: global.navAboutLabel, route: 'about' as const },
    { label: global.navShopLabel, route: 'shop' as const },
    { label: global.navMembershipLabel, hash: '#pricing' },
  ];

  const handleLogoClick = () => {
    setMobileMenuOpen(false);
    const result = recordLogoClick(logoClicksRef.current, Date.now(), 3000, 5);
    logoClicksRef.current = result.timestamps;

    if (result.triggered) {
      onNavigate('cms');
      return;
    }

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
    <span className="inline-flex items-center gap-2.5">
      {global.brandLogoUrl && (
        <img
          src={global.brandLogoUrl}
          alt={global.brandName}
          referrerPolicy="no-referrer"
          className="h-7 sm:h-8 w-auto max-w-[140px] object-contain shrink-0"
        />
      )}
      {(!global.brandLogoUrl || global.showBrandTextWithLogo) && (
        <span className="text-[20px] font-medium tracking-[-0.03em] text-white whitespace-nowrap shrink-0">
          {global.brandName}
          <sup className="text-[11px] ml-0.5 font-normal">®</sup>
        </span>
      )}
    </span>
  );

  return (
    <>
      {/* Desktop Floating Glass / Black Pill Navbar */}
      <header className="hidden md:flex absolute top-6 left-0 right-0 z-50 justify-center px-6 pointer-events-none">
        <nav
          aria-label="Primary Navigation"
          className={`pointer-events-auto w-full max-w-[1140px] h-[58px] rounded-[90px] px-5 pl-7 flex items-center justify-between gap-8 transition-colors duration-300 ${
            currentRoute !== 'home'
              ? 'bg-[#0A0A0A] text-white shadow-lg'
              : 'bg-white/10 backdrop-blur-md border border-white/15 text-white shadow-[0_8px_32px_rgba(1,23,41,0.18)]'
          }`}
        >
          <a
            href="#top"
            data-testid="navbar-logo-trigger"
            onClick={(e) => {
              e.preventDefault();
              handleLogoClick();
            }}
            className="inline-flex items-center select-none"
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

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigate('contact');
            }}
            className="h-[40px] px-5 rounded-full bg-white text-[#0A0A0A] text-[13px] font-medium tracking-[-0.01em] hover:bg-[#FFFE54] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {global.navbarJoinLabel}
          </button>
        </nav>
      </header>

      {/* Mobile Top Bar matching reference mobile view */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-50 bg-[#0A0A0A] text-white border-b border-white/10">
        <div className="flex items-center justify-between px-5 h-[56px]">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleLogoClick();
            }}
            className="inline-flex items-center select-none"
          >
            {renderBrandMark()}
          </a>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="w-10 h-10 flex flex-col items-center justify-center gap-[5px] cursor-pointer"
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

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden bg-[#0A0A0A] border-t border-white/10"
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
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('contact');
                  }}
                  className="mt-2 w-full py-3 rounded-full bg-[#FFFE54] text-[#0A0A0A] text-[15px] font-medium cursor-pointer"
                >
                  {global.navbarJoinLabel}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}
