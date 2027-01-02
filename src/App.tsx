import { useCallback, useEffect, useState } from 'react';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { AboutImpactSection } from './components/AboutImpactSection';
import { AboutPage } from './components/AboutPage';
import { BottomCtaAndFooter } from './components/BottomCtaAndFooter';
import { BrandMarquee } from './components/BrandMarquee';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { CartDrawer } from './components/CartDrawer';
import { CmsAuthGate, CmsAuthSession } from './components/CmsAuthGate';
import { CmsPortal } from './components/CmsPortal';
import { DeliveredReviewPopup } from './components/DeliveredReviewPopup';
import { FeaturedProductsSection } from './components/FeaturedProductsSection';
import { ContactPage } from './components/ContactPage';
import { FaqSection } from './components/FaqSection';
import { HeroSection } from './components/HeroSection';
import { HowToJoinSection } from './components/HowToJoinSection';
import { Navbar } from './components/Navbar';
import { NotFoundPage } from './components/NotFoundPage';
import { PageTransitionProvider, usePageTransition } from './components/PageTransitionCurtain';
import { PolicyPage } from './components/PolicyPage';
import { ProductDetailPage } from './components/ProductDetailPage';
import { ProductSearchModal } from './components/ProductSearchModal';
import { CustomerPortalModal } from './components/CustomerPortalModal';
import { ReviewInvitePage } from './components/ReviewInvitePage';
import { ServicesSection } from './components/ServicesSection';
import { ShopPage } from './components/ShopPage';
import { SmoothScrollProvider, useSmoothScroll } from './components/SmoothScrollManager';
import {
  type AddBundlePayload,
  StorefrontBundlesSection,
} from './components/StorefrontBundlesSection';
import { TestimonialsSection } from './components/TestimonialsSection';
import { TrackOrderPage } from './components/TrackOrderPage';
import { WhyUsSection } from './components/WhyUsSection';
import { CmsProvider, useCms } from './context/CmsContext';
import {
  resolveBrowserFaviconUrl,
  shouldTriggerAdminShortcut,
} from './data/cmsData';
import { type CartDrawerSeoStep, resolvePageSeo } from './data/pageSeo';
import { DEFAULT_POLICIES, normalizePoliciesList } from './data/policyData';
import {
  buildProductPath,
  parseProductIdFromPath,
} from './data/productReviewsLogic';
import { resolveProductFromSlugOrId } from './data/productSlugs';
import {
  CustomerOrderRecord,
  CustomerProfile,
  type PublicTrackOrderSummary,
  buildReorderItems,
  mergeOrdersWithServer,
  normalizeBdPhoneNumber,
  normalizeOrderId,
} from './data/customerPortalData';
import { deductHubStockForOrderItems } from './data/ordersWorkflowLogic';
import {
  CartItem,
  OrderConfirmation,
  ShopProduct,
  addBundleCartItem,
  addCartItem,
  removeCartItem,
  resolveCartItemMaxStock,
  resolveVariantStock,
  updateCartQuantity,
} from './data/shopData';

type AppRoute =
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

const CART_STORAGE_KEY = 'padelon_cart_v1';
const ORDERS_STORAGE_KEY = 'padelon_orders_v1';

function resolveRouteFromPath(pathname: string): AppRoute {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname || '/';
  const lower = normalized.toLowerCase();
  if (lower === '/' || lower === '/home') return 'home';
  if (lower === '/cms') return 'cms';
  if (lower === '/contact') return 'contact';
  if (lower === '/about') return 'about';
  if (lower === '/track-order') return 'track-order';
  if (lower === '/review') return 'review';
  if (lower === '/shop') return 'shop';
  if (lower === '/privacy-policy') return 'privacy-policy';
  if (lower === '/delivery-policy') return 'delivery-policy';
  if (lower === '/return-policy') return 'return-policy';
  if (/^\/shop\/[^/]+$/i.test(normalized) && parseProductIdFromPath(normalized)) {
    return 'product-detail';
  }
  return 'not-found';
}

function RouteScrollReset({ resetKey }: { resetKey: string }) {
  const { scrollTo } = useSmoothScroll();
  useEffect(() => {
    const hash = window.location.hash;
    if (hash && hash !== '#top') {
      scrollTo(hash, { immediate: true });
      return;
    }
    scrollTo(0, { immediate: true });
  }, [resetKey, scrollTo]);
  return null;
}

function AppShell() {
  const { content, updateContent } = useCms();
  const { triggerTransition, transitionCount } = usePageTransition();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRouteFromPath(window.location.pathname)
  );
  const [activeProductId, setActiveProductId] = useState<string | null>(() =>
    parseProductIdFromPath(window.location.pathname)
  );
  const [productDetailInitialSelection, setProductDetailInitialSelection] = useState<{
    productId: string;
    variant?: string;
    quantity?: number;
  } | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<string | undefined>(undefined);
  const [pendingShopProductId, setPendingShopProductId] = useState<string | null>(null);
  const [cmsSession, setCmsSession] = useState<CmsAuthSession | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [customerPortalOpen, setCustomerPortalOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeShopCategoryLabel, setActiveShopCategoryLabel] = useState<string | null>(null);
  const [shopSearchQuery, setShopSearchQuery] = useState('');
  const [cartDrawerSeoStep, setCartDrawerSeoStep] = useState<CartDrawerSeoStep>('closed');
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerLoyalty, setCustomerLoyalty] = useState<import('./data/loyaltyLogic').LoyaltyBalanceSummary | null>(null);
  const [orders, setOrders] = useState<CustomerOrderRecord[]>(() => {
    try {
      const saved = window.localStorage.getItem(ORDERS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CustomerOrderRecord[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.removeItem('padelon_customer_v1');
    } catch {
      // Ignore storage cleanup errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRouteFromPath(window.location.pathname));
      setActiveProductId(parseProductIdFromPath(window.location.pathname));
      setProductDetailInitialSelection(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Automatically normalize legacy product IDs/slugs (e.g., chess/pickleball or custom-product-*) to clean canonical URLs
  useEffect(() => {
    if (route !== 'product-detail' || !activeProductId) return;
    const match = resolveProductFromSlugOrId(activeProductId, content.shopPage.products);
    if (!match) return;
    const canonicalPath = buildProductPath(match.product.id, match.product.name);
    if (match.product.id !== activeProductId) {
      setActiveProductId(match.product.id);
    }
    if (window.location.pathname !== canonicalPath) {
      window.history.replaceState({}, '', `${canonicalPath}${window.location.search}`);
    }
  }, [route, activeProductId, content.shopPage.products]);

  useEffect(() => {
    const onAdminShortcutKeyDown = (e: KeyboardEvent) => {
      if (!shouldTriggerAdminShortcut(e, document.activeElement)) return;
      e.preventDefault();
      setSearchOpen(false);
      setCustomerPortalOpen(false);
      setCartOpen(false);
      if (route !== 'cms') {
        setSelectedPlan(undefined);
        setRoute('cms');
        window.history.pushState({}, '', '/cms');
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    window.addEventListener('keydown', onAdminShortcutKeyDown);
    return () => window.removeEventListener('keydown', onAdminShortcutKeyDown);
  }, [route]);

  useEffect(() => {
    const activeProduct =
      route === 'product-detail' && activeProductId
        ? resolveProductFromSlugOrId(activeProductId, content.shopPage.products)?.product ?? null
        : null;

    const policies = normalizePoliciesList(content.policies, DEFAULT_POLICIES);
    const activePolicy =
      route === 'privacy-policy' ||
      route === 'delivery-policy' ||
      route === 'return-policy'
        ? policies.find((p) => p.id === route) ?? null
        : null;

    const seo = resolvePageSeo({
      route,
      brandName: content.global.brandName,
      product: activeProduct,
      categoryLabel: route === 'shop' ? activeShopCategoryLabel : null,
      drawerStep: cartOpen ? cartDrawerSeoStep : 'closed',
      policyTitle: activePolicy?.title ?? null,
      policyDescription: activePolicy?.summary ?? null,
    });

    const resolvedFavicon = resolveBrowserFaviconUrl(content.global);
    document.title = seo.title;

    const ensureMetaTag = (selector: string, attrs: { name?: string; property?: string }, contentValue: string) => {
      let tag = document.querySelector<HTMLMetaElement>(selector);
      if (!tag) {
        tag = document.createElement('meta');
        if (attrs.name) tag.name = attrs.name;
        if (attrs.property) tag.setAttribute('property', attrs.property);
        document.head.appendChild(tag);
      }
      tag.content = contentValue;
    };

    ensureMetaTag('meta[name="description"]', { name: 'description' }, seo.description);
    ensureMetaTag('meta[property="og:title"]', { property: 'og:title' }, seo.title);
    ensureMetaTag('meta[property="og:description"]', { property: 'og:description' }, seo.description);

    const ensureIconLink = (id: string, rel: string) => {
      let link = document.getElementById(id) as HTMLLinkElement | null;
      if (!link) {
        link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      }
      if (!link) {
        link = document.createElement('link');
        link.id = id;
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.href = resolvedFavicon;
    };

    ensureIconLink('site-favicon', 'icon');
    if (route === 'cms') {
      const appleIcon = document.getElementById('site-apple-touch-icon') as HTMLLinkElement | null;
      if (appleIcon) appleIcon.href = '/icons/apple-touch-icon.png';
    } else {
      ensureIconLink('site-apple-touch-icon', 'apple-touch-icon');
    }
  }, [
    route,
    activeProductId,
    activeShopCategoryLabel,
    cartOpen,
    cartDrawerSeoStep,
    content.global.brandName,
    content.global.faviconUrl,
    content.shopPage.products,
    content.policies,
  ]);

  const applyNavigation = (nextRoute: AppRoute, hash?: string, plan?: string) => {
    setSelectedPlan(plan);
    setProductDetailInitialSelection(null);
    setRoute(nextRoute);

    if (nextRoute === 'cms') {
      window.history.pushState({}, '', '/cms');
      window.scrollTo(0, 0);
      return;
    }

    if (nextRoute === 'contact') {
      window.history.pushState({}, '', '/contact');
      window.scrollTo(0, 0);
      return;
    }

    if (nextRoute === 'about') {
      window.history.pushState({}, '', '/about');
      window.scrollTo(0, 0);
      return;
    }

    if (nextRoute === 'shop') {
      setActiveProductId(null);
      window.history.pushState({}, '', '/shop');
      window.scrollTo(0, 0);
      return;
    }

    if (nextRoute === 'track-order') {
      window.history.pushState({}, '', '/track-order');
      window.scrollTo(0, 0);
      return;
    }

    if (nextRoute === 'product-detail' && activeProductId) {
      const targetProd = content.shopPage.products.find((p) => p.id === activeProductId);
      window.history.pushState(
        {},
        '',
        buildProductPath(activeProductId, targetProd?.name)
      );
      window.scrollTo(0, 0);
      return;
    }

    if (
      nextRoute === 'privacy-policy' ||
      nextRoute === 'delivery-policy' ||
      nextRoute === 'return-policy'
    ) {
      window.history.pushState({}, '', `/${nextRoute}`);
      window.scrollTo(0, 0);
      return;
    }

    window.history.pushState({}, '', hash ? `/${hash}` : '/');

    if (hash && hash !== '#top') {
      requestAnimationFrame(() => {
        const target = document.querySelector(hash);
        if (target) {
          target.scrollIntoView({ behavior: 'auto' });
        } else {
          window.scrollTo(0, 0);
        }
      });
    } else {
      window.scrollTo(0, 0);
    }
  };

  const navigate = (nextRoute: AppRoute, hash?: string, plan?: string) => {
    // Keep Admin Portal navigation & Shift+A instant and never show storefront curtain inside CMS.
    if (nextRoute === 'cms' || route === 'cms') {
      applyNavigation(nextRoute, hash, plan);
      return;
    }

    // Same-route hash jump (e.g., anchor scroll on Home): smooth scroll without curtain.
    if (nextRoute === route && hash) {
      window.history.pushState({}, '', `/${hash}`);
      if (hash === '#top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        requestAnimationFrame(() => {
          const target = document.querySelector(hash);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth' });
          }
        });
      }
      return;
    }

    // Skip transition when clicking the currently active page link.
    if (nextRoute === route && !plan) {
      return;
    }

    triggerTransition(() => applyNavigation(nextRoute, hash, plan));
  };

  const openProductDetail = (
    product: ShopProduct,
    initialSelection?: { variant?: string; quantity?: number }
  ) => {
    const nextSelection = initialSelection
      ? {
          productId: product.id,
          variant: initialSelection.variant,
          quantity: initialSelection.quantity,
        }
      : null;
    if (route === 'product-detail' && activeProductId === product.id) {
      if (nextSelection) {
        setProductDetailInitialSelection(nextSelection);
      }
      return;
    }
    triggerTransition(() => {
      setProductDetailInitialSelection(nextSelection);
      setActiveProductId(product.id);
      setPendingShopProductId(null);
      setRoute('product-detail');
      window.history.pushState({}, '', buildProductPath(product.id, product.name));
      window.scrollTo(0, 0);
    });
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = (
    product: ShopProduct,
    variant: string,
    quantity = 1,
    pricingOverride?: { price: number; originalPrice?: number; discountBadge?: string }
  ) => {
    if (resolveVariantStock(product, variant) === 0) return;
    setCart((prev) => addCartItem(prev, product, variant, quantity, pricingOverride));
  };

  const handleAddBundleToCart = (payload: AddBundlePayload) => {
    setCart((prev) => addBundleCartItem(prev, payload));
  };

  const handleUpdateQuantity = (cartKey: string, delta: number) => {
    setCart((prev) => {
      const target = prev.find((item) => item.key === cartKey);
      const maxStock = target
        ? resolveCartItemMaxStock(target, content.shopPage.products)
        : null;
      return updateCartQuantity(prev, cartKey, delta, maxStock);
    });
  };

  const handleRemoveItem = (cartKey: string) => {
    setCart((prev) => removeCartItem(prev, cartKey));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const refreshCustomerOrders = useCallback(async (profile: CustomerProfile) => {
    const params = new URLSearchParams();
    if (profile.email.trim()) params.set('email', profile.email.trim());
    if (profile.phone.trim()) params.set('phone', profile.phone.trim());
    if (!params.toString()) return;

    try {
      const response = await fetch(`/api/orders/customer?${params.toString()}`, {
        cache: 'no-store',
      });
      if (!response.ok) return;
      const data = (await response.json()) as { orders?: CustomerOrderRecord[] };
      if (Array.isArray(data.orders)) {
        setOrders((prev) => mergeOrdersWithServer(prev, data.orders!));
      }
    } catch {
      // Keep local orders if server fetch fails temporarily
    }
  }, []);

  const refreshCustomerLoyalty = useCallback(async (tokenOverride?: string | null) => {
    const activeToken = tokenOverride ?? customerToken;
    if (!activeToken) {
      setCustomerLoyalty(null);
      return;
    }
    try {
      const response = await fetch('/api/customers/loyalty', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        loyalty?: import('./data/loyaltyLogic').LoyaltyBalanceSummary;
      };
      if (data.loyalty) {
        setCustomerLoyalty(data.loyalty);
      }
    } catch {
      // Keep last known loyalty summary if offline temporarily
    }
  }, [customerToken]);

  const handleTrackOrderById = useCallback(
    async (
      orderId: string
    ): Promise<{ ok: true; order: CustomerOrderRecord } | { ok: false; error: string }> => {
      const cleaned = normalizeOrderId(orderId);
      if (!cleaned) {
        return { ok: false, error: 'Please enter a valid Order ID.' };
      }
      try {
        const response = await fetch(
          `/api/orders/track?orderId=${encodeURIComponent(cleaned)}`,
          {
            cache: 'no-store',
            headers: customerToken ? { Authorization: `Bearer ${customerToken}` } : undefined,
          }
        );
        const data = (await response.json()) as {
          order?: CustomerOrderRecord;
          error?: string;
        };
        if (!response.ok || !data.order) {
          return {
            ok: false,
            error: data.error || `Order #${cleaned} was not found.`,
          };
        }
        setOrders((prev) => mergeOrdersWithServer(prev, [data.order!]));
        return { ok: true, order: data.order };
      } catch {
        return { ok: false, error: 'Unable to check live order status right now.' };
      }
    },
    [customerToken]
  );

  const handleTrackOrdersByPhone = useCallback(
    async (
      rawPhone: string
    ): Promise<
      | { ok: true; orders: PublicTrackOrderSummary[] }
      | { ok: false; error: string }
    > => {
      const normalized = normalizeBdPhoneNumber(rawPhone);
      if (!normalized) {
        return {
          ok: false,
          error: 'Please enter a valid Bangladesh phone number (01... or +8801...).',
        };
      }
      try {
        const response = await fetch(
          `/api/orders/track?phone=${encodeURIComponent(normalized)}`,
          { cache: 'no-store' }
        );
        const data = (await response.json()) as {
          orders?: PublicTrackOrderSummary[];
          error?: string;
        };
        if (!response.ok || !Array.isArray(data.orders) || data.orders.length === 0) {
          return {
            ok: false,
            error: data.error || 'No orders were found for this phone number.',
          };
        }
        return { ok: true, orders: data.orders };
      } catch {
        return { ok: false, error: 'Unable to check live order status right now.' };
      }
    },
    []
  );

  const handleOrderComplete = async (
    confirmation: OrderConfirmation
  ): Promise<{ ok: true; order: CustomerOrderRecord } | { ok: false; error: string }> => {
    const sanitizedItems = confirmation.items.map((item) => {
      const rawImage = typeof item.image === 'string' ? item.image.trim() : '';
      return {
        ...item,
        image: /^data:/i.test(rawImage) ? '' : rawImage,
      };
    });

    const apiPayload: OrderConfirmation = {
      ...confirmation,
      items: sanitizedItems,
      channel: confirmation.channel ?? 'Online Store',
      paymentStatus: confirmation.paymentStatus ?? 'Pending',
      fulfillmentStatus: confirmation.fulfillmentStatus ?? 'Unfulfilled',
    };

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(customerToken ? { Authorization: `Bearer ${customerToken}` } : {}),
        },
        body: JSON.stringify(apiPayload),
      });
      const data = (await response.json().catch(() => ({}))) as {
        order?: CustomerOrderRecord;
        error?: unknown;
      };
      if (!response.ok || !data.order) {
        const errorMessage =
          typeof data.error === 'string' && data.error.trim()
            ? data.error.trim()
            : `Unable to place order (HTTP ${response.status}). Please try again.`;
        return { ok: false, error: errorMessage };
      }

      setOrders((prev) => mergeOrdersWithServer(prev, [data.order!]));
      if (customerToken) {
        void refreshCustomerLoyalty(customerToken);
      }
      updateContent((prev) => ({
        ...prev,
        shopPage: {
          ...prev.shopPage,
          products: deductHubStockForOrderItems({
            products: prev.shopPage.products,
            items: data.order!.items,
            hubs: prev.shopPage.hubs,
          }),
        },
      }));
      return { ok: true, order: data.order };
    } catch {
      return {
        ok: false,
        error: 'Network error while saving your order. Please check your connection and try again.',
      };
    }
  };

  const handleCustomerSignIn = (profile: CustomerProfile, token: string) => {
    setCustomerProfile(profile);
    setCustomerToken(token);
    void refreshCustomerOrders(profile);
    void refreshCustomerLoyalty(token);
  };

  const handleCustomerSignOut = () => {
    const token = customerToken;
    setCustomerProfile(null);
    setCustomerToken(null);
    setCustomerLoyalty(null);
    if (token) {
      void fetch('/api/customers/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  };

  const handleUpdateCustomerProfile = async (
    updates: Pick<CustomerProfile, 'fullName' | 'email' | 'phone' | 'address' | 'city'>
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!customerToken) {
      return { ok: false, error: 'Your customer session expired. Please sign in again.' };
    }
    try {
      const res = await fetch('/api/customers/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customerToken}`,
        },
        body: JSON.stringify(updates),
      });
      const data = (await res.json()) as { customer?: CustomerProfile; error?: string };
      if (!res.ok || !data.customer) {
        return { ok: false, error: data.error || 'Unable to save customer profile.' };
      }
      setCustomerProfile(data.customer);
      void refreshCustomerOrders(data.customer);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while saving profile.' };
    }
  };

  const handleReorderOrder = (order: CustomerOrderRecord) => {
    setCart((prev) => buildReorderItems(prev, order.items, content.shopPage.products));
  };

  const handleLockCmsPortal = async () => {
    const token = cmsSession?.token;
    setCmsSession(null);
    try {
      await fetch('/api/cms-auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch {
      // Ignore network errors on logout after clearing memory token
    }
  };

  if (route === 'cms') {
    return (
      <motion.div
        key="cms-route"
        initial={prefersReducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <CmsAuthGate
          session={cmsSession}
          onSessionChange={setCmsSession}
          onBackToSite={() => navigate('home')}
        >
          {(activeSession) => (
            <AppErrorBoundary
              scopeLabel="CMS Studio"
              onNavigateHome={() => navigate('home')}
            >
              <CmsPortal
                adminEmail={activeSession.email}
                adminToken={activeSession.token}
                sessionRole={activeSession.role}
                sessionName={activeSession.name}
                serverPermissions={activeSession.permissions}
                onLockPortal={handleLockCmsPortal}
                onBackToSite={() => navigate('home')}
              />
            </AppErrorBoundary>
          )}
        </CmsAuthGate>
      </motion.div>
    );
  }

  return (
    <SmoothScrollProvider
      disabled={false}
      paused={searchOpen || customerPortalOpen || cartOpen}
    >
      <RouteScrollReset resetKey={`${route}:${activeProductId ?? ''}:${transitionCount}`} />
      <div
        className={`min-h-screen overflow-x-clip text-[#0A0A0A] ${
          route === 'shop' ||
          route === 'product-detail' ||
          route === 'track-order' ||
          route === 'review' ||
          route === 'not-found'
            ? 'bg-[#F5F4F0]'
            : 'bg-white'
        }`}
      >
      <Navbar
        currentRoute={route}
        cartCount={cartCount}
        isCustomerSignedIn={Boolean(customerProfile)}
        onNavigate={(r, h) => navigate(r, h)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenCustomerPortal={() => setCustomerPortalOpen(true)}
        onOpenCart={() => setCartOpen(true)}
      />

      <motion.div
        key={route === 'product-detail' ? `${route}-${activeProductId ?? ''}` : route}
        initial={prefersReducedMotion || (route === 'home' && transitionCount === 0) ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : {
                duration: 0.42,
                delay: transitionCount > 0 ? 0.32 : 0,
                ease: [0.22, 1, 0.36, 1],
              }
        }
      >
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
        ) : route === 'product-detail' && activeProductId ? (
          <>
            <ProductDetailPage
              productId={activeProductId}
              initialSelection={
                productDetailInitialSelection?.productId === activeProductId
                  ? {
                      variant: productDetailInitialSelection.variant,
                      quantity: productDetailInitialSelection.quantity,
                    }
                  : undefined
              }
              onBackToShop={() => navigate('shop')}
              onSelectProduct={openProductDetail}
              onAddToCart={handleAddToCart}
              onAddBundleToCart={handleAddBundleToCart}
              onOpenCart={() => setCartOpen(true)}
            />
            <BottomCtaAndFooter
              showCtaBanner={false}
              onNavigate={(r, h) => navigate(r, h)}
            />
          </>
        ) : route === 'track-order' ? (
          <>
            <TrackOrderPage
              onTrackOrderById={handleTrackOrderById}
              onTrackOrdersByPhone={handleTrackOrdersByPhone}
              onBrowseShop={() => navigate('shop')}
            />
            <BottomCtaAndFooter
              showCtaBanner={false}
              onNavigate={(r, h) => navigate(r, h)}
            />
          </>
        ) : route === 'shop' ? (
          <>
            <ShopPage
              cartCount={cartCount}
              initialProductId={pendingShopProductId}
              onClearInitialProduct={() => setPendingShopProductId(null)}
              onAddToCart={handleAddToCart}
              onAddBundleToCart={handleAddBundleToCart}
              onOpenCart={() => setCartOpen(true)}
              onOpenProductPage={openProductDetail}
              onActiveCategoryChange={setActiveShopCategoryLabel}
              externalSearchQuery={shopSearchQuery}
              onExternalSearchQueryChange={setShopSearchQuery}
              onGoHome={() => navigate('home')}
            />
            <BottomCtaAndFooter
              showCtaBanner={false}
              onNavigate={(r, h) => navigate(r, h)}
            />
          </>
        ) : route === 'review' ? (
          <>
            <ReviewInvitePage
              onGoToShop={() => navigate('shop')}
              onGoToTrackOrder={() => navigate('track-order')}
            />
            <BottomCtaAndFooter
              showCtaBanner={false}
              onNavigate={(r, h) => navigate(r, h)}
            />
          </>
        ) : route === 'not-found' ? (
          <>
            <NotFoundPage
              onGoToShop={() => navigate('shop')}
              onGoHome={() => navigate('home')}
            />
            <BottomCtaAndFooter
              showCtaBanner={false}
              onNavigate={(r, h) => navigate(r, h)}
            />
          </>
        ) : route === 'privacy-policy' ||
          route === 'delivery-policy' ||
          route === 'return-policy' ? (
          <>
            <PolicyPage
              slug={route}
              onNavigate={(r, h) => navigate(r, h)}
            />
            <BottomCtaAndFooter
              showCtaBanner={false}
              onNavigate={(r, h) => navigate(r, h)}
            />
          </>
        ) : (
          <main>
            <HeroSection onShopCollection={() => navigate('shop')} />
            <BrandMarquee surface="white" />
            <AboutImpactSection
              onNavigateToCoaches={() => navigate('shop')}
              onNavigateToTestimonials={() => navigate('home', '#testimonials')}
            />
            <ServicesSection />
            <HowToJoinSection />
            <WhyUsSection />
            <TestimonialsSection />
            <StorefrontBundlesSection
              bundles={content.promotions?.bundles ?? []}
              products={content.shopPage.products}
              variant="home"
              onAddBundleToCart={handleAddBundleToCart}
              onOpenCart={() => setCartOpen(true)}
            />
            <FeaturedProductsSection
              onSelectProduct={openProductDetail}
              onBrowseShop={() => navigate('shop')}
            />
            <FaqSection />
            <BottomCtaAndFooter onNavigate={(r, h) => navigate(r, h)} />
          </main>
        )}
      </motion.div>

      <ProductSearchModal
        isOpen={searchOpen}
        cart={cart}
        onClose={() => setSearchOpen(false)}
        onAddToCart={handleAddToCart}
        onOpenCart={() => setCartOpen(true)}
        onOpenShopPage={() => navigate('shop')}
        onApplySearchToShop={(q) => {
          setShopSearchQuery(q);
          navigate('shop');
        }}
      />

      <CustomerPortalModal
        isOpen={customerPortalOpen}
        customer={customerProfile}
        orders={orders}
        cart={cart}
        loyaltySummary={customerLoyalty}
        onRefreshLoyalty={() => refreshCustomerLoyalty(customerToken)}
        onClose={() => setCustomerPortalOpen(false)}
        onSignIn={handleCustomerSignIn}
        onSignOut={handleCustomerSignOut}
        onUpdateProfile={handleUpdateCustomerProfile}
        onReorderOrder={handleReorderOrder}
        onOpenCart={() => setCartOpen(true)}
        onBrowseShop={() => navigate('shop')}
        onRefreshOrders={refreshCustomerOrders}
        onTrackOrderById={handleTrackOrderById}
      />

      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        products={content.shopPage.products}
        shippingSettings={content.shopPage.shippingSettings}
        initialContact={customerProfile ?? undefined}
        customerToken={customerToken}
        customerLoyalty={customerLoyalty}
        onRefreshLoyalty={() => refreshCustomerLoyalty(customerToken)}
        promotions={content.promotions}
        existingOrders={orders}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onOrderComplete={handleOrderComplete}
        onBrowseShop={() => {
          setCartOpen(false);
          navigate('shop');
        }}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenCustomerPortal={() => setCustomerPortalOpen(true)}
        onOpenTrackOrder={(orderId) => {
          setCartOpen(false);
          setSelectedPlan(undefined);
          setProductDetailInitialSelection(null);
          setRoute('track-order');
          window.history.pushState(
            {},
            '',
            orderId ? `/track-order?orderId=${encodeURIComponent(orderId)}` : '/track-order'
          );
          window.scrollTo(0, 0);
        }}
        onTrackOrderById={handleTrackOrderById}
        onDrawerStepChange={setCartDrawerSeoStep}
      />

      <DeliveredReviewPopup
        customerOrders={orders}
        suppress={route === 'review'}
        onOpenReviewLink={(relativePath) => {
          window.history.pushState({}, '', relativePath);
          setRoute('review');
          window.scrollTo(0, 0);
        }}
      />
      </div>
    </SmoothScrollProvider>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <CmsProvider>
        <PageTransitionProvider>
          <AppShell />
        </PageTransitionProvider>
      </CmsProvider>
    </MotionConfig>
  );
}
