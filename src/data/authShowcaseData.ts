export interface AuthShowcaseSlide {
  id: string;
  headline: string;
  description: string;
  image: string;
  active: boolean;
}

export interface AuthPortalShowcaseConfig {
  cardTitle: string;
  cardSubtitle: string;
  autoPlaySlider: boolean;
  slideDurationSeconds: number;
  slides: AuthShowcaseSlide[];
}

export interface AuthShowcaseConfig {
  customer: AuthPortalShowcaseConfig;
  admin: AuthPortalShowcaseConfig;
}

export const MAX_AUTH_SLIDES = 5;
export const DEFAULT_AUTH_SLIDE_DURATION_SECONDS = 6;
export const MIN_AUTH_SLIDE_DURATION_SECONDS = 3;
export const MAX_AUTH_SLIDE_DURATION_SECONDS = 60;

export const DEFAULT_CUSTOMER_AUTH_SHOWCASE: AuthPortalShowcaseConfig = {
  cardTitle: 'Welcome Back!',
  cardSubtitle: 'Log in to track orders and shop faster with Gallery Sports.',
  autoPlaySlider: true,
  slideDurationSeconds: DEFAULT_AUTH_SLIDE_DURATION_SECONDS,
  slides: [
    {
      id: 'cust-slide-1',
      headline: 'Play Bold.\nGear Up.\nPerform Anywhere.',
      description:
        'Shop authentic jerseys, training gear, and match-ready equipment delivered nationwide.',
      image: '',
      active: true,
    },
    {
      id: 'cust-slide-2',
      headline: 'Custom Team Kits.\nBuilt For Squads.\nReady To Win.',
      description:
        'Save your shipping details, reorder past gear in one click, and follow every order live.',
      image: '',
      active: true,
    },
    {
      id: 'cust-slide-3',
      headline: 'Fast Checkout.\nLive Tracking.\nDoorstep COD.',
      description:
        'Enjoy delivery via Pathao with live order tracking straight to your door. RedX coming soon.',
      image: '',
      active: true,
    },
  ],
};

export const DEFAULT_ADMIN_AUTH_SHOWCASE: AuthPortalShowcaseConfig = {
  cardTitle: 'Studio Admin',
  cardSubtitle: 'Authorized staff login to manage your storefront and logistics.',
  autoPlaySlider: true,
  slideDurationSeconds: DEFAULT_AUTH_SLIDE_DURATION_SECONDS,
  slides: [
    {
      id: 'admin-slide-1',
      headline: 'Manage Smarter.\nShip Faster.\nControl Everything.',
      description:
        'Track live orders, courier dispatches, inventory hubs, and storefront banners in one workspace.',
      image: '',
      active: true,
    },
    {
      id: 'admin-slide-2',
      headline: 'Pathao Logistics.\nLive Status.\nRedX Coming Soon.',
      description:
        'Monitor consignments, delivery exceptions, and live Pathao webhook updates across Bangladesh.',
      image: '',
      active: true,
    },
    {
      id: 'admin-slide-3',
      headline: 'Your Brand.\nAlways Updated.\nZero Downtime.',
      description:
        'Edit hero banners, promotions, and product catalogs and publish straight to the live store.',
      image: '',
      active: true,
    },
  ],
};

export const DEFAULT_AUTH_SHOWCASE_CONFIG: AuthShowcaseConfig = {
  customer: DEFAULT_CUSTOMER_AUTH_SHOWCASE,
  admin: DEFAULT_ADMIN_AUTH_SHOWCASE,
};

export function clampAuthSlideDurationSeconds(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_AUTH_SLIDE_DURATION_SECONDS;
  return Math.min(
    MAX_AUTH_SLIDE_DURATION_SECONDS,
    Math.max(MIN_AUTH_SLIDE_DURATION_SECONDS, Math.round(num))
  );
}

export function normalizeAuthPortalSlides(
  rawSlides: unknown,
  fallbackSlides: AuthShowcaseSlide[]
): AuthShowcaseSlide[] {
  if (!Array.isArray(rawSlides)) {
    return fallbackSlides.map((s) => ({ ...s }));
  }
  const cleaned = rawSlides
    .filter((item): item is Partial<AuthShowcaseSlide> => Boolean(item && typeof item === 'object'))
    .slice(0, MAX_AUTH_SLIDES)
    .map((item, idx) => ({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `auth-slide-${idx + 1}`,
      headline:
        typeof item.headline === 'string'
          ? item.headline
          : fallbackSlides[idx]?.headline ?? 'Play Bold.',
      description:
        typeof item.description === 'string'
          ? item.description
          : fallbackSlides[idx]?.description ?? '',
      image: typeof item.image === 'string' ? item.image : '',
      active: typeof item.active === 'boolean' ? item.active : true,
    }));

  return cleaned.length > 0 ? cleaned : fallbackSlides.map((s) => ({ ...s }));
}

export function mergeAuthPortalShowcase(
  raw: unknown,
  fallback: AuthPortalShowcaseConfig
): AuthPortalShowcaseConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      ...fallback,
      slides: fallback.slides.map((s) => ({ ...s })),
    };
  }
  const input = raw as Partial<AuthPortalShowcaseConfig>;
  return {
    cardTitle:
      typeof input.cardTitle === 'string' && input.cardTitle.trim()
        ? input.cardTitle
        : fallback.cardTitle,
    cardSubtitle:
      typeof input.cardSubtitle === 'string'
        ? input.cardSubtitle
        : fallback.cardSubtitle,
    autoPlaySlider:
      typeof input.autoPlaySlider === 'boolean'
        ? input.autoPlaySlider
        : fallback.autoPlaySlider,
    slideDurationSeconds: clampAuthSlideDurationSeconds(
      input.slideDurationSeconds ?? fallback.slideDurationSeconds
    ),
    slides: normalizeAuthPortalSlides(input.slides, fallback.slides),
  };
}

export function mergeAuthShowcaseConfig(raw: unknown): AuthShowcaseConfig {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<AuthShowcaseConfig>;
  return {
    customer: mergeAuthPortalShowcase(input.customer, DEFAULT_CUSTOMER_AUTH_SHOWCASE),
    admin: mergeAuthPortalShowcase(input.admin, DEFAULT_ADMIN_AUTH_SHOWCASE),
  };
}

export function getActiveAuthSlides(
  portalConfig: AuthPortalShowcaseConfig
): AuthShowcaseSlide[] {
  const active = portalConfig.slides.filter((s) => s.active);
  return active.length > 0 ? active : portalConfig.slides.slice(0, 1);
}

export function addAuthSlide(
  portalConfig: AuthPortalShowcaseConfig,
  prefix: 'cust' | 'admin'
): AuthPortalShowcaseConfig {
  if (portalConfig.slides.length >= MAX_AUTH_SLIDES) return portalConfig;
  const nextNum = portalConfig.slides.length + 1;
  return {
    ...portalConfig,
    slides: [
      ...portalConfig.slides,
      {
        id: `${prefix}-slide-${Date.now()}-${nextNum}`,
        headline: `Slide ${nextNum}\nHeadline Here.`,
        description: 'Add a short subtitle to highlight your store or workspace.',
        image: '',
        active: true,
      },
    ],
  };
}

export function updateAuthSlide(
  portalConfig: AuthPortalShowcaseConfig,
  slideId: string,
  patch: Partial<Pick<AuthShowcaseSlide, 'headline' | 'description' | 'image' | 'active'>>
): AuthPortalShowcaseConfig {
  return {
    ...portalConfig,
    slides: portalConfig.slides.map((s) => (s.id === slideId ? { ...s, ...patch } : s)),
  };
}

export function deleteAuthSlide(
  portalConfig: AuthPortalShowcaseConfig,
  slideId: string
): AuthPortalShowcaseConfig {
  if (portalConfig.slides.length <= 1) return portalConfig;
  return {
    ...portalConfig,
    slides: portalConfig.slides.filter((s) => s.id !== slideId),
  };
}

export function moveAuthSlide(
  portalConfig: AuthPortalShowcaseConfig,
  slideId: string,
  direction: 'up' | 'down'
): AuthPortalShowcaseConfig {
  const idx = portalConfig.slides.findIndex((s) => s.id === slideId);
  if (idx === -1) return portalConfig;
  const target = direction === 'up' ? idx - 1 : idx + 1;
  if (target < 0 || target >= portalConfig.slides.length) return portalConfig;
  const next = [...portalConfig.slides];
  const [moved] = next.splice(idx, 1);
  next.splice(target, 0, moved);
  return { ...portalConfig, slides: next };
}

export function toggleAuthSlideActive(
  portalConfig: AuthPortalShowcaseConfig,
  slideId: string
): AuthPortalShowcaseConfig {
  return {
    ...portalConfig,
    slides: portalConfig.slides.map((s) =>
      s.id === slideId ? { ...s, active: !s.active } : s
    ),
  };
}
