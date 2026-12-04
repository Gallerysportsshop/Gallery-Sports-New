import { useEffect, useState } from 'react';
import { AboutImpactSection } from './components/AboutImpactSection';
import { AboutPage } from './components/AboutPage';
import { BottomCtaAndFooter } from './components/BottomCtaAndFooter';
import { BrandMarquee } from './components/BrandMarquee';
import { CartDrawer } from './components/CartDrawer';
import { CmsAuthGate, CmsAuthSession } from './components/CmsAuthGate';
import { CmsPortal } from './components/CmsPortal';
import { CoachesSection } from './components/CoachesSection';
import { ContactPage } from './components/ContactPage';
import { FaqSection } from './components/FaqSection';
import { HeroSection } from './components/HeroSection';
import { HowToJoinSection } from './components/HowToJoinSection';
import { Navbar } from './components/Navbar';
import { PricingSection } from './components/PricingSection';
import { ServicesSection } from './components/ServicesSection';
import { ShopPage } from './components/ShopPage';
import { TestimonialsSection } from './components/TestimonialsSection';
import { WhyUsSection } from './components/WhyUsSection';
import { CmsProvider } from './context/CmsContext';
import {
  CartItem,
  ShopProduct,
  addCartItem,
  removeCartItem,
  updateCartQuantity,
} from './data/shopData';

type AppRoute = 'home' | 'about' | 'shop' | 'contact' | 'cms';

const CART_STORAGE_KEY = 'padelon_cart_v1';

function resolveRouteFromPath(pathname: string): AppRoute {
  if (pathname.endsWith('/cms')) return 'cms';
  if (pathname.endsWith('/contact')) return 'contact';
  if (pathname.endsWith('/about')) return 'about';
  if (pathname.endsWith('/shop')) return 'shop';
  return 'home';
}

function AppShell() {
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRouteFromPath(window.location.pathname)
  );
  const [selectedPlan, setSelectedPlan] = useState<string | undefined>(undefined);
  const [cmsSession, setCmsSession] = useState<CmsAuthSession | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, [cart]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (nextRoute: AppRoute, hash?: string, plan?: string) => {
    setSelectedPlan(plan);
    setRoute(nextRoute);

    if (nextRoute === 'cms') {
      window.history.pushState({}, '', '/cms');
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    if (nextRoute === 'contact') {
      window.history.pushState({}, '', '/contact');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (nextRoute === 'about') {
      window.history.pushState({}, '', '/about');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (nextRoute === 'shop') {
      window.history.pushState({}, '', '/shop');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    window.history.pushState({}, '', hash ? `/${hash}` : '/');

    if (hash) {
      requestAnimationFrame(() => {
        const target = document.querySelector(hash);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth' });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = (product: ShopProduct, variant: string, quantity = 1) => {
    setCart((prev) => addCartItem(prev, product, variant, quantity));
  };

  const handleUpdateQuantity = (cartKey: string, delta: number) => {
    setCart((prev) => updateCartQuantity(prev, cartKey, delta));
  };

  const handleRemoveItem = (cartKey: string) => {
    setCart((prev) => removeCartItem(prev, cartKey));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleLockCmsPortal = async () => {
    const token = cmsSession?.token;
    setCmsSession(null);
    if (token) {
      try {
        await fetch('/api/cms-auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network errors on logout after clearing memory token
      }
    }
  };

  if (route === 'cms') {
    return (
      <CmsAuthGate
        session={cmsSession}
        onSessionChange={setCmsSession}
        onBackToSite={() => navigate('home')}
      >
        {(activeSession) => (
          <CmsPortal
            adminEmail={activeSession.email}
            onLockPortal={handleLockCmsPortal}
            onBackToSite={() => navigate('home')}
          />
        )}
      </CmsAuthGate>
    );
  }

  return (
    <div className="min-h-screen bg-white text-[#0A0A0A]">
      <Navbar currentRoute={route} onNavigate={(r, h) => navigate(r, h)} />

      {route === 'contact' ? (
        <>
          <ContactPage
            selectedPlan={selectedPlan}
            onBackHome={() => navigate('home')}
          />
          <BottomCtaAndFooter
            showCtaBanner={false}
            onNavigate={(r, h) => navigate(r, h)}
          />
        </>
      ) : route === 'about' ? (
        <>
          <AboutPage
            onBookTour={() => navigate('contact')}
            onExploreShop={() => navigate('shop')}
          />
          <BottomCtaAndFooter
            showCtaBanner={true}
            onNavigate={(r, h) => navigate(r, h)}
          />
        </>
      ) : route === 'shop' ? (
        <>
          <ShopPage
            cartCount={cartCount}
            onAddToCart={handleAddToCart}
            onOpenCart={() => setCartOpen(true)}
          />
          <BottomCtaAndFooter
            showCtaBanner={false}
            onNavigate={(r, h) => navigate(r, h)}
          />
        </>
      ) : (
        <main>
          <HeroSection
            onBookCourt={() => navigate('contact')}
            onExploreClub={() => navigate('home', '#service')}
          />
          <BrandMarquee surface="white" />
          <AboutImpactSection
            onNavigateToCoaches={() => navigate('home', '#coaches')}
            onNavigateToTestimonials={() => navigate('home', '#testimonials')}
          />
          <ServicesSection />
          <HowToJoinSection />
          <WhyUsSection />
          <TestimonialsSection />
          <CoachesSection />
          <PricingSection
            onSelectPlan={(planName) => navigate('contact', undefined, planName)}
          />
          <FaqSection />
          <BottomCtaAndFooter onNavigate={(r, h) => navigate(r, h)} />
        </main>
      )}

      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
      />
    </div>
  );
}

export default function App() {
  return (
    <CmsProvider>
      <AppShell />
    </CmsProvider>
  );
}
