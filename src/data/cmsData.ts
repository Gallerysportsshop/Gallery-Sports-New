import type { LeaderProfile, StoryPillar } from './aboutData';
import type {
  CoachItem,
  FaqItem,
  JoinStep,
  MembershipPlan,
  ServiceItem,
  TestimonialItem,
} from './padelonData';
import type { HubLocation, ShopCategoryMeta, ShopProduct } from './shopData';
import { DEFAULT_HUBS } from './shopData';
import type {
  InventoryTransferRecord,
  PurchaseOrderRecord,
} from './inventoryWorkflowLogic';
import type {
  DraftOrderRecord,
  ShippingLabelSettings,
} from './ordersWorkflowLogic';
import {
  DEFAULT_DRAFT_ORDERS,
  DEFAULT_SHIPPING_SETTINGS,
} from './ordersWorkflowLogic';
import type { PolicyPageItem } from './policyData';
import { DEFAULT_POLICIES, normalizePoliciesList } from './policyData';
import { mergePeopleContent, type PeopleContentConfig } from './peopleRoleLogic';
import {
  mergePromotionsConfig,
  type PromotionsConfig,
} from './promotionsLogic';
import {
  DEFAULT_LOGISTICS_SETTINGS,
  type LogisticsSettingsConfig,
} from './orderStatusCore';
import {
  type AuthShowcaseConfig,
  mergeAuthShowcaseConfig,
} from './authShowcaseData';
import { SITE_DATA } from './siteData';

export type HeroSlideMediaType = 'image' | 'video';

export interface HeroSlideItem {
  id: string;
  type?: HeroSlideMediaType;
  /** Primary image URL (kept for backward compatibility with image-only slides). */
  image: string;
  /** Unified media URL (video URL when type === 'video', or image URL override). */
  src?: string;
  /** Optional poster image URL displayed while a video slide loads. */
  poster?: string;
  alt?: string;
  /** Optional per-slide headline override (inherits hero.headline when omitted). */
  headline?: string;
  /** Optional per-slide subtext override (inherits hero.subtitle when omitted). */
  subtext?: string;
  /** Optional per-slide primary CTA label override. */
  ctaText?: string;
  /** Optional per-slide primary CTA link (internal route /path, #hash, or https:// URL). */
  ctaLink?: string;
  active: boolean;
}

export function resolveHeroSlideMedia(slide: Partial<HeroSlideItem>): {
  type: HeroSlideMediaType;
  src: string;
  poster: string;
} {
  const type: HeroSlideMediaType = slide.type === 'video' ? 'video' : 'image';
  const rawSrc = typeof slide.src === 'string' ? slide.src.trim() : '';
  const rawImage = typeof slide.image === 'string' ? slide.image.trim() : '';
  const rawPoster = typeof slide.poster === 'string' ? slide.poster.trim() : '';
  if (type === 'video') {
    return {
      type: 'video',
      src: rawSrc || rawImage,
      poster: rawPoster || (rawSrc && rawImage && rawImage !== rawSrc ? rawImage : ''),
    };
  }
  return {
    type: 'image',
    src: rawSrc || rawImage,
    poster: '',
  };
}

export const MAX_HERO_SLIDES = 5;
export const DEFAULT_HERO_SLIDE_DURATION_SECONDS = 10;
export const MIN_HERO_SLIDE_DURATION_SECONDS = 3;
export const MAX_HERO_SLIDE_DURATION_SECONDS = 60;

export interface HeroContent {
  topBlurb: string;
  headline: string;
  subtitle: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  backgroundImage: string;
  backgroundSlides?: HeroSlideItem[];
  slideDurationSeconds?: number;
  autoPlaySlider?: boolean;
  backgroundMediaType?: 'image' | 'video';
  backgroundVideoUrl?: string;
  avatarImages: string[];
  whatsappNumber?: string;
  whatsappMessage?: string;
}

export interface ImpactMetricItem {
  target: number;
  decimals?: number;
  suffix: string;
  label: string;
}

export interface ImpactSectionContent {
  statementPart1: string;
  statementPart2: string;
  statementPart3: string;
  statementPart4: string;
  believeCutoutImage: string;
  playerPillImage: string;
  racketPillImage: string;
  ourPeopleLabel: string;
  ourPeopleTitle: string;
  ourPeopleSubLine1: string;
  ourPeopleSubLine2: string;
  ourPeopleButtonLabel: string;
  peopleCardAvatars: string[];
  peopleCountBadge: string;
  middleCardBadge: string;
  middleCardImage: string;
  middleCardStatTarget: number;
  middleCardStatDecimals: number;
  middleCardStatSuffix: string;
  middleCardStatLabel: string;
  middleCardTitleLine1: string;
  middleCardTitleLine2: string;
  impactCardLabel: string;
  impactCardTarget: number;
  impactCardSuffix: string;
  impactCardSubtitle: string;
  impactCardBottomCopy: string;
  numbersHeading: string;
  numbersMetrics: ImpactMetricItem[];
}

export interface WhyUsSlideItem {
  id: string;
  image: string;
  alt: string;
  objectPosition: string;
}

export interface WhyUsContent {
  badge: string;
  title: string;
  slides: WhyUsSlideItem[];
  trophyImage: string;
  trophyTarget: number;
  trophySuffix: string;
  trophyLabel: string;
  membersTarget: number;
  membersSuffix: string;
  membersLabel: string;
  membersAvatars: string[];
  socialPlayTitle: string;
  socialPlaySubtitle: string;
  socialPlayImage: string;
  coachingTitle: string;
  coachingSubtitle: string;
  coachingImage: string;
}

export interface AboutPageContent {
  eyebrow: string;
  headingMuted: string;
  headingStrong: string;
  leaders: LeaderProfile[];
  storyEyebrow: string;
  storyTitle: string;
  storyDescription: string;
  founderQuote: string;
  bookTourButtonLabel: string;
  visitShopButtonLabel: string;
  storyPillars: StoryPillar[];
  highlights: { value: string; label: string }[];
}

export interface SocialLinkItem {
  id: string;
  label: string;
  href: string;
}

export interface GlobalBrandContent {
  brandName: string;
  siteTitle?: string;
  faviconUrl?: string;
  brandLogoUrl: string;
  footerLogoUrl: string;
  showBrandTextWithLogo: boolean;
  showAnnouncementBar: boolean;
  announcementText: string;
  announcementTexts: string[];
  navbarJoinLabel: string;
  navHomeLabel: string;
  navAboutLabel: string;
  navShopLabel: string;
  navMembershipLabel: string;
  navContactLabel: string;
  ctaTitle: string;
  ctaSubtitle: string;
  ctaPrimaryLabel: string;
  ctaSecondaryLabel: string;
  ctaBackgroundImage: string;
  ctaCardImagePoster: string;
  ctaCardCopy: string;
  ctaCardButtonLabel: string;
  footerDescription: string;
  footerEmail?: string;
  copyrightText: string;
  socialLinks: SocialLinkItem[];
}

export type BuiltinBrandLogoKey =
  | 'nike'
  | 'adidas'
  | 'speedo'
  | 'kookaburra'
  | 'yonex'
  | 'wilson'
  | 'puma'
  | 'babolat'
  | 'head'
  | 'under-armour';

export interface PartnerBrandItem {
  id: string;
  name: string;
  logoUrl: string;
  builtinKey?: BuiltinBrandLogoKey;
}

export interface BrandMarqueeContent {
  sectionLabel: string;
  brands: PartnerBrandItem[];
}

export interface ContactPageContent {
  title: string;
  image: string;
  formTitle: string;
}

export interface SiteContent {
  global: GlobalBrandContent;
  brandMarquee: BrandMarqueeContent;
  hero: HeroContent;
  impact: ImpactSectionContent;
  servicesHeader: {
    badge: string;
    title: string;
    subtitle: string;
  };
  services: ServiceItem[];
  howToJoinHeader: {
    badge: string;
    title: string;
  };
  joinSteps: JoinStep[];
  whyUs: WhyUsContent;
  testimonials: TestimonialItem[];
  coachesHeader: {
    badge: string;
    title: string;
  };
  coaches: CoachItem[];
  featuredProductsHeader?: {
    badge: string;
    title: string;
  };
  pricingHeader: {
    badge: string;
    title: string;
  };
  pricingPlans: MembershipPlan[];
  faqHeader: {
    badge: string;
    title: string;
    cardImage: string;
    cardTitlePrefix: string;
    cardTitleHighlight: string;
    cardSubtitle: string;
  };
  faqs: FaqItem[];
  aboutPage: AboutPageContent;
  shopPage: {
    title: string;
    categories: ShopCategoryMeta[];
    products: ShopProduct[];
    hubs?: HubLocation[];
    purchaseOrders?: PurchaseOrderRecord[];
    inventoryTransfers?: InventoryTransferRecord[];
    draftOrders?: DraftOrderRecord[];
    shippingSettings?: ShippingLabelSettings;
  };
  contactPage: ContactPageContent;
  policies?: PolicyPageItem[];
  people?: PeopleContentConfig;
  promotions?: PromotionsConfig;
  logistics?: LogisticsSettingsConfig;
  authShowcase?: AuthShowcaseConfig;
}

export const DEFAULT_SITE_CONTENT: SiteContent = SITE_DATA;

export function buildAnnouncementRepeatItems(
  rawInput: string | string[],
  minRepeats = 8
): string[] {
  const sourceItems = (Array.isArray(rawInput) ? rawInput : [rawInput])
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
  if (sourceItems.length === 0) return [];
  const targetCount = Math.max(4, minRepeats, sourceItems.length * 2);
  return Array.from({ length: targetCount }, (_, i) => sourceItems[i % sourceItems.length]);
}

export function shouldShowTopOfferMarquee(options: {
  route: string;
  showAnnouncementBar: boolean;
  announcementTexts: readonly string[];
  showFlashBanner?: boolean;
}): boolean {
  if (options.route !== 'home') return false;
  if (options.showFlashBanner) return false;
  if (!options.showAnnouncementBar) return false;
  return options.announcementTexts.some(
    (item) => typeof item === 'string' && item.trim().length > 0
  );
}

export function recordLogoClick(
  previousTimestamps: number[],
  nowMs: number,
  windowMs = 3000,
  requiredClicks = 5
): { timestamps: number[]; triggered: boolean } {
  const recent = previousTimestamps.filter((ts) => nowMs - ts <= windowMs);
  const next = [...recent, nowMs];
  if (next.length >= requiredClicks) {
    return { timestamps: [], triggered: true };
  }
  return { timestamps: next, triggered: false };
}

export interface AdminShortcutEventLike {
  key?: string;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  repeat?: boolean;
  target?: unknown;
}

function isEditableElement(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  const el = node as {
    tagName?: unknown;
    isContentEditable?: unknown;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable === true) return true;
  if (typeof el.getAttribute === 'function') {
    const ce = el.getAttribute('contenteditable');
    if (ce !== null && ce !== 'false') return true;
  }
  if (typeof el.closest === 'function') {
    const editableAncestor = el.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"])'
    );
    if (editableAncestor) return true;
  }
  return false;
}

export function shouldTriggerAdminShortcut(
  event: AdminShortcutEventLike,
  activeElement?: unknown
): boolean {
  if (!event || event.repeat) return false;
  if (!event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return false;
  if (typeof event.key !== 'string' || event.key.toLowerCase() !== 'a') return false;
  if (isEditableElement(event.target) || isEditableElement(activeElement)) return false;
  return true;
}

export function resolveBrowserTabTitle(
  global: Pick<GlobalBrandContent, 'siteTitle' | 'brandName'>
): string {
  const custom = global.siteTitle?.trim();
  if (custom) return custom;
  const brand = global.brandName?.trim() || 'Gallery Sports';
  return `${brand}® — Sports Club & Pro Shop`;
}

export function resolveBrowserFaviconUrl(
  global: Pick<GlobalBrandContent, 'faviconUrl'>
): string {
  const custom = global.faviconUrl?.trim();
  return custom || '/favicon.ico';
}

export const FREE_DELIVERY_MARQUEE_TEXT = 'Free Delivery on Orders of ৳2,000 or More';

export function normalizeFreeDeliveryMarqueeText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/free\s+(?:delivery|shipping)\s+over\s*৳?\s*2,?000(?:\b|$|[.!]*)/i.test(trimmed)) {
    return trimmed.replace(
      /free\s+(?:delivery|shipping)\s+over\s*৳?\s*2,?000/i,
      FREE_DELIVERY_MARQUEE_TEXT
    );
  }
  return trimmed;
}

export function normalizeFaqHeaderCopy(
  rawPrefix: unknown,
  rawHighlight: unknown
): { cardTitlePrefix: string; cardTitleHighlight: string } {
  const prefix = typeof rawPrefix === 'string' ? rawPrefix.trim() : '';
  const highlight = typeof rawHighlight === 'string' ? rawHighlight.trim() : '';
  const combined = [prefix, highlight].filter(Boolean).join(' ');

  // Fix legacy/stored merged form like "Shop withGallery Sports®" or "Shop withGallery Sports"
  const mergedMatch = combined.match(/^Shop\s+with\s*(Gallery\s+Sports®?)$/i);
  if (mergedMatch) {
    return {
      cardTitlePrefix: 'Shop with',
      cardTitleHighlight: mergedMatch[1].replace(/\s+/g, ' ').trim(),
    };
  }
  if (/^Shop\s+withGallery\s+Sports®?$/i.test(prefix) && !highlight) {
    const hasReg = prefix.includes('®');
    return {
      cardTitlePrefix: 'Shop with',
      cardTitleHighlight: hasReg ? 'Gallery Sports®' : 'Gallery Sports',
    };
  }

  return {
    cardTitlePrefix: prefix.replace(/\bShop\s+withGallery\b/gi, 'Shop with Gallery'),
    cardTitleHighlight: highlight.replace(/\bShop\s+withGallery\b/gi, 'Shop with Gallery'),
  };
}

export function normalizeOptionText(raw: string): string {
  return raw.replace(/\bOption:\s*/g, 'Option: ');
}

export function normalizeDeliveredReviewCopy(raw: string): string {
  return raw.replace(/\bmarked\s*Delivered\b/g, 'marked Delivered');
}

function normalizeAnnouncementTexts(
  rawTexts: unknown,
  rawSingleText: unknown
): string[] {
  if (Array.isArray(rawTexts)) {
    const cleaned = rawTexts
      .filter((item): item is string => typeof item === 'string')
      .map((item) => normalizeFreeDeliveryMarqueeText(item))
      .filter(Boolean);
    if (cleaned.length > 0) return cleaned;
  }
  if (typeof rawSingleText === 'string' && rawSingleText.trim()) {
    return [normalizeFreeDeliveryMarqueeText(rawSingleText)];
  }
  return (
    DEFAULT_SITE_CONTENT.global.announcementTexts?.length
      ? [...DEFAULT_SITE_CONTENT.global.announcementTexts]
      : [DEFAULT_SITE_CONTENT.global.announcementText]
  ).map((item) => normalizeFreeDeliveryMarqueeText(item));
}

export function mergeSiteContent(raw: unknown): SiteContent {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_SITE_CONTENT;
  }
  const input = raw as Partial<SiteContent>;
  const resolvedAnnouncementTexts = normalizeAnnouncementTexts(
    input.global?.announcementTexts,
    input.global?.announcementText
  );
  const resolvedPrimaryAnnouncement =
    typeof input.global?.announcementText === 'string'
      ? normalizeFreeDeliveryMarqueeText(input.global.announcementText)
      : resolvedAnnouncementTexts[0] ??
        normalizeFreeDeliveryMarqueeText(DEFAULT_SITE_CONTENT.global.announcementText);

  return {
    global: {
      ...DEFAULT_SITE_CONTENT.global,
      ...(input.global ?? {}),
      siteTitle:
        typeof input.global?.siteTitle === 'string'
          ? input.global.siteTitle
          : DEFAULT_SITE_CONTENT.global.siteTitle ??
            'Gallery Sports® — Sports Club & Pro Shop',
      faviconUrl:
        typeof input.global?.faviconUrl === 'string'
          ? input.global.faviconUrl
          : DEFAULT_SITE_CONTENT.global.faviconUrl ?? '',
      footerLogoUrl:
        typeof input.global?.footerLogoUrl === 'string'
          ? input.global.footerLogoUrl
          : DEFAULT_SITE_CONTENT.global.footerLogoUrl,
      footerEmail:
        typeof input.global?.footerEmail === 'string'
          ? input.global.footerEmail
          : DEFAULT_SITE_CONTENT.global.footerEmail ?? 'gallerysportsshop@gmail.com',
      showAnnouncementBar:
        typeof input.global?.showAnnouncementBar === 'boolean'
          ? input.global.showAnnouncementBar
          : DEFAULT_SITE_CONTENT.global.showAnnouncementBar,
      announcementText: resolvedPrimaryAnnouncement,
      announcementTexts: resolvedAnnouncementTexts,
      socialLinks:
        Array.isArray(input.global?.socialLinks) && input.global.socialLinks.length > 0
          ? input.global.socialLinks
          : DEFAULT_SITE_CONTENT.global.socialLinks,
    },
    brandMarquee: {
      ...DEFAULT_SITE_CONTENT.brandMarquee,
      ...(input.brandMarquee ?? {}),
      brands:
        Array.isArray(input.brandMarquee?.brands) && input.brandMarquee.brands.length > 0
          ? input.brandMarquee.brands
          : DEFAULT_SITE_CONTENT.brandMarquee.brands,
    },
    hero: (() => {
      const mergedHero: HeroContent = {
        ...DEFAULT_SITE_CONTENT.hero,
        ...(input.hero ?? {}),
        backgroundMediaType:
          input.hero?.backgroundMediaType === 'video' ? 'video' : 'image',
        backgroundVideoUrl:
          typeof input.hero?.backgroundVideoUrl === 'string'
            ? input.hero.backgroundVideoUrl
            : DEFAULT_SITE_CONTENT.hero.backgroundVideoUrl ?? '',
        avatarImages:
          Array.isArray(input.hero?.avatarImages) && input.hero.avatarImages.length > 0
            ? input.hero.avatarImages
            : DEFAULT_SITE_CONTENT.hero.avatarImages,
        slideDurationSeconds: clampHeroDurationSeconds(
          input.hero?.slideDurationSeconds ??
            DEFAULT_SITE_CONTENT.hero.slideDurationSeconds
        ),
        autoPlaySlider:
          typeof input.hero?.autoPlaySlider === 'boolean'
            ? input.hero.autoPlaySlider
            : typeof DEFAULT_SITE_CONTENT.hero.autoPlaySlider === 'boolean'
            ? DEFAULT_SITE_CONTENT.hero.autoPlaySlider
            : true,
      };
      const hasCustomLegacyBackground =
        input.hero?.backgroundSlides === undefined &&
        typeof input.hero?.backgroundImage === 'string' &&
        input.hero.backgroundImage.trim().length > 0 &&
        input.hero.backgroundImage.trim() !==
          (DEFAULT_SITE_CONTENT.hero.backgroundImage || '').trim();
      const normalizedSlides = normalizeHeroSlides(
        hasCustomLegacyBackground
          ? undefined
          : input.hero?.backgroundSlides ?? DEFAULT_SITE_CONTENT.hero.backgroundSlides,
        mergedHero.backgroundImage || DEFAULT_SITE_CONTENT.hero.backgroundImage
      );
      return syncHeroBackgroundImageWithSlides(mergedHero, normalizedSlides);
    })(),
    impact: {
      ...DEFAULT_SITE_CONTENT.impact,
      ...(input.impact ?? {}),
      peopleCardAvatars:
        Array.isArray(input.impact?.peopleCardAvatars) &&
        input.impact.peopleCardAvatars.length > 0
          ? input.impact.peopleCardAvatars
          : DEFAULT_SITE_CONTENT.impact.peopleCardAvatars,
      numbersMetrics:
        Array.isArray(input.impact?.numbersMetrics) &&
        input.impact.numbersMetrics.length > 0
          ? input.impact.numbersMetrics
          : DEFAULT_SITE_CONTENT.impact.numbersMetrics,
    },
    servicesHeader: {
      ...DEFAULT_SITE_CONTENT.servicesHeader,
      ...(input.servicesHeader ?? {}),
    },
    services:
      Array.isArray(input.services) && input.services.length > 0
        ? input.services
        : DEFAULT_SITE_CONTENT.services,
    howToJoinHeader: {
      ...DEFAULT_SITE_CONTENT.howToJoinHeader,
      ...(input.howToJoinHeader ?? {}),
    },
    joinSteps:
      Array.isArray(input.joinSteps) && input.joinSteps.length > 0
        ? input.joinSteps
        : DEFAULT_SITE_CONTENT.joinSteps,
    whyUs: {
      ...DEFAULT_SITE_CONTENT.whyUs,
      ...(input.whyUs ?? {}),
      slides:
        Array.isArray(input.whyUs?.slides) && input.whyUs.slides.length > 0
          ? input.whyUs.slides
          : DEFAULT_SITE_CONTENT.whyUs.slides,
      membersAvatars:
        Array.isArray(input.whyUs?.membersAvatars) &&
        input.whyUs.membersAvatars.length > 0
          ? input.whyUs.membersAvatars
          : DEFAULT_SITE_CONTENT.whyUs.membersAvatars,
    },
    testimonials:
      Array.isArray(input.testimonials) && input.testimonials.length > 0
        ? input.testimonials
        : DEFAULT_SITE_CONTENT.testimonials,
    coachesHeader: {
      ...DEFAULT_SITE_CONTENT.coachesHeader,
      ...(input.coachesHeader ?? {}),
    },
    coaches:
      Array.isArray(input.coaches) && input.coaches.length > 0
        ? input.coaches
        : DEFAULT_SITE_CONTENT.coaches,
    featuredProductsHeader: {
      badge: input.featuredProductsHeader?.badge?.trim()
        ? input.featuredProductsHeader.badge
        : DEFAULT_SITE_CONTENT.featuredProductsHeader?.badge ?? 'Featured Gear',
      title: input.featuredProductsHeader?.title?.trim()
        ? input.featuredProductsHeader.title
        : DEFAULT_SITE_CONTENT.featuredProductsHeader?.title ?? 'Featured Products',
    },
    pricingHeader: {
      ...DEFAULT_SITE_CONTENT.pricingHeader,
      ...(input.pricingHeader ?? {}),
    },
    pricingPlans:
      Array.isArray(input.pricingPlans) && input.pricingPlans.length > 0
        ? input.pricingPlans
        : DEFAULT_SITE_CONTENT.pricingPlans,
    faqHeader: (() => {
      const mergedFaqHeader = {
        ...DEFAULT_SITE_CONTENT.faqHeader,
        ...(input.faqHeader ?? {}),
      };
      const normalized = normalizeFaqHeaderCopy(
        mergedFaqHeader.cardTitlePrefix,
        mergedFaqHeader.cardTitleHighlight
      );
      return {
        ...mergedFaqHeader,
        cardTitlePrefix: normalized.cardTitlePrefix,
        cardTitleHighlight: normalized.cardTitleHighlight,
      };
    })(),
    faqs:
      Array.isArray(input.faqs) && input.faqs.length > 0
        ? input.faqs
        : DEFAULT_SITE_CONTENT.faqs,
    aboutPage: {
      ...DEFAULT_SITE_CONTENT.aboutPage,
      ...(input.aboutPage ?? {}),
      leaders:
        Array.isArray(input.aboutPage?.leaders) && input.aboutPage.leaders.length > 0
          ? input.aboutPage.leaders
          : DEFAULT_SITE_CONTENT.aboutPage.leaders,
      storyPillars:
        Array.isArray(input.aboutPage?.storyPillars) &&
        input.aboutPage.storyPillars.length > 0
          ? input.aboutPage.storyPillars
          : DEFAULT_SITE_CONTENT.aboutPage.storyPillars,
      highlights:
        Array.isArray(input.aboutPage?.highlights) &&
        input.aboutPage.highlights.length > 0
          ? input.aboutPage.highlights
          : DEFAULT_SITE_CONTENT.aboutPage.highlights,
    },
    shopPage: {
      ...DEFAULT_SITE_CONTENT.shopPage,
      ...(input.shopPage ?? {}),
      categories:
        Array.isArray(input.shopPage?.categories) && input.shopPage.categories.length > 0
          ? input.shopPage.categories
          : DEFAULT_SITE_CONTENT.shopPage.categories,
      products:
        Array.isArray(input.shopPage?.products) && input.shopPage.products.length > 0
          ? input.shopPage.products
          : DEFAULT_SITE_CONTENT.shopPage.products,
      hubs:
        Array.isArray(input.shopPage?.hubs) && input.shopPage.hubs.length > 0
          ? input.shopPage.hubs
          : DEFAULT_SITE_CONTENT.shopPage.hubs && DEFAULT_SITE_CONTENT.shopPage.hubs.length > 0
          ? DEFAULT_SITE_CONTENT.shopPage.hubs
          : DEFAULT_HUBS,
      purchaseOrders: Array.isArray(input.shopPage?.purchaseOrders)
        ? input.shopPage.purchaseOrders
        : Array.isArray(DEFAULT_SITE_CONTENT.shopPage.purchaseOrders)
        ? DEFAULT_SITE_CONTENT.shopPage.purchaseOrders
        : [],
      inventoryTransfers: Array.isArray(input.shopPage?.inventoryTransfers)
        ? input.shopPage.inventoryTransfers
        : Array.isArray(DEFAULT_SITE_CONTENT.shopPage.inventoryTransfers)
        ? DEFAULT_SITE_CONTENT.shopPage.inventoryTransfers
        : [],
      draftOrders: Array.isArray(input.shopPage?.draftOrders)
        ? input.shopPage.draftOrders
        : Array.isArray(DEFAULT_SITE_CONTENT.shopPage.draftOrders)
        ? DEFAULT_SITE_CONTENT.shopPage.draftOrders
        : DEFAULT_DRAFT_ORDERS,
      shippingSettings: input.shopPage?.shippingSettings
        ? {
            ...DEFAULT_SHIPPING_SETTINGS,
            ...input.shopPage.shippingSettings,
          }
        : DEFAULT_SITE_CONTENT.shopPage.shippingSettings ?? DEFAULT_SHIPPING_SETTINGS,
    },
    contactPage: {
      ...DEFAULT_SITE_CONTENT.contactPage,
      ...(input.contactPage ?? {}),
    },
    policies: normalizePoliciesList(
      input.policies,
      DEFAULT_SITE_CONTENT.policies && DEFAULT_SITE_CONTENT.policies.length > 0
        ? DEFAULT_SITE_CONTENT.policies
        : DEFAULT_POLICIES
    ),
    people: mergePeopleContent(input.people ?? DEFAULT_SITE_CONTENT.people),
    promotions: mergePromotionsConfig(
      input.promotions ?? DEFAULT_SITE_CONTENT.promotions
    ),
    logistics: {
      pathao: {
        ...DEFAULT_LOGISTICS_SETTINGS.pathao,
        ...(DEFAULT_SITE_CONTENT.logistics?.pathao ?? {}),
        ...(input.logistics?.pathao ?? {}),
      },
      redx: {
        ...DEFAULT_LOGISTICS_SETTINGS.redx,
        ...(DEFAULT_SITE_CONTENT.logistics?.redx ?? {}),
        ...(input.logistics?.redx ?? {}),
      },
    },
    authShowcase: mergeAuthShowcaseConfig(
      input.authShowcase ?? DEFAULT_SITE_CONTENT.authShowcase
    ),
  };
}

export function upsertProductInContent(
  products: ShopProduct[],
  nextProduct: ShopProduct
): ShopProduct[] {
  const existingIdx = products.findIndex((p) => p.id === nextProduct.id);
  if (existingIdx === -1) {
    return [nextProduct, ...products];
  }
  return products.map((p, idx) => (idx === existingIdx ? nextProduct : p));
}

export function deleteProductFromContent(
  products: ShopProduct[],
  productId: string
): ShopProduct[] {
  return products.filter((p) => p.id !== productId);
}

export function createCategoryId(
  label: string,
  existing: ShopCategoryMeta[]
): string {
  const baseSlug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'category';
  if (!existing.some((c) => c.id === baseSlug)) {
    return baseSlug;
  }
  let suffix = 2;
  while (existing.some((c) => c.id === `${baseSlug}-${suffix}`)) {
    suffix += 1;
  }
  return `${baseSlug}-${suffix}`;
}

function renumberShopCategories(
  categories: ShopCategoryMeta[]
): ShopCategoryMeta[] {
  return categories.map((cat, idx) => ({
    ...cat,
    number: String(idx + 1).padStart(2, '0'),
  }));
}

export function upsertCategoryInContent(
  categories: ShopCategoryMeta[],
  nextCategory: ShopCategoryMeta
): ShopCategoryMeta[] {
  const existingIdx = categories.findIndex((c) => c.id === nextCategory.id);
  const nextList =
    existingIdx === -1
      ? [...categories, nextCategory]
      : categories.map((c, idx) => (idx === existingIdx ? nextCategory : c));
  return renumberShopCategories(nextList);
}

export function deleteCategoryFromContent(
  categories: ShopCategoryMeta[],
  products: ShopProduct[],
  categoryId: string
): { categories: ShopCategoryMeta[]; products: ShopProduct[] } {
  if (categories.length <= 1) {
    return { categories, products };
  }
  const filtered = categories.filter((c) => c.id !== categoryId);
  if (filtered.length === categories.length) {
    return { categories, products };
  }
  const renumbered = renumberShopCategories(filtered);
  const fallbackCategoryId = renumbered[0].id;
  const updatedProducts = products.map((p) =>
    p.category === categoryId ? { ...p, category: fallbackCategoryId } : p
  );
  return {
    categories: renumbered,
    products: updatedProducts,
  };
}

export function upsertBrandInContent(
  brands: PartnerBrandItem[],
  nextBrand: PartnerBrandItem
): PartnerBrandItem[] {
  const existingIdx = brands.findIndex((b) => b.id === nextBrand.id);
  if (existingIdx === -1) {
    return [nextBrand, ...brands];
  }
  return brands.map((b, idx) => (idx === existingIdx ? nextBrand : b));
}

export function deleteBrandFromContent(
  brands: PartnerBrandItem[],
  brandId: string
): PartnerBrandItem[] {
  return brands.filter((b) => b.id !== brandId);
}

export function createHubId(name: string, existing: HubLocation[]): string {
  const baseSlug =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'hub';
  if (!existing.some((h) => h.id === baseSlug)) {
    return baseSlug;
  }
  let suffix = 2;
  while (existing.some((h) => h.id === `${baseSlug}-${suffix}`)) {
    suffix += 1;
  }
  return `${baseSlug}-${suffix}`;
}

export function upsertHubInContent(
  hubs: HubLocation[],
  nextHub: HubLocation
): HubLocation[] {
  const existingIdx = hubs.findIndex((h) => h.id === nextHub.id);
  if (existingIdx === -1) {
    return [...hubs, nextHub];
  }
  return hubs.map((h, idx) => (idx === existingIdx ? nextHub : h));
}

export function deleteHubFromContent(
  hubs: HubLocation[],
  products: ShopProduct[],
  hubId: string
): { hubs: HubLocation[]; products: ShopProduct[] } {
  const filtered = hubs.filter((h) => h.id !== hubId);
  if (filtered.length === hubs.length) {
    return { hubs, products };
  }
  const updatedProducts = products.map((p) => {
    const nextHubId = p.hubId === hubId ? undefined : p.hubId;
    if (!p.hubStock) {
      return p.hubId === hubId ? { ...p, hubId: nextHubId } : p;
    }
    const nextHubStock = { ...p.hubStock };
    delete nextHubStock[hubId];
    return {
      ...p,
      hubId: nextHubId,
      hubStock: nextHubStock,
    };
  });
  return {
    hubs: filtered,
    products: updatedProducts,
  };
}

export function clampHeroDurationSeconds(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) {
    return DEFAULT_HERO_SLIDE_DURATION_SECONDS;
  }
  return Math.min(
    MAX_HERO_SLIDE_DURATION_SECONDS,
    Math.max(MIN_HERO_SLIDE_DURATION_SECONDS, Math.round(num))
  );
}

export function normalizeHeroSlides(
  rawSlides: unknown,
  fallbackBackgroundImage: string
): HeroSlideItem[] {
  const fallbackImg =
    typeof fallbackBackgroundImage === 'string' ? fallbackBackgroundImage.trim() : '';

  if (Array.isArray(rawSlides) && rawSlides.length > 0) {
    const seenIds = new Set<string>();
    const cleaned: HeroSlideItem[] = [];
    for (let idx = 0; idx < rawSlides.length && cleaned.length < MAX_HERO_SLIDES; idx++) {
      const item = rawSlides[idx];
      if (!item || typeof item !== 'object') continue;
      const candidate = item as Partial<HeroSlideItem>;
      const rawId =
        typeof candidate.id === 'string' && candidate.id.trim()
          ? candidate.id.trim()
          : `hero-slide-${idx + 1}`;
      let uniqueId = rawId;
      let suffix = 2;
      while (seenIds.has(uniqueId)) {
        uniqueId = `${rawId}-${suffix}`;
        suffix += 1;
      }
      seenIds.add(uniqueId);
      const slideType: HeroSlideMediaType = candidate.type === 'video' ? 'video' : 'image';
      const image = typeof candidate.image === 'string' ? candidate.image.trim() : '';
      const rawSrc = typeof candidate.src === 'string' ? candidate.src.trim() : '';
      const rawPoster = typeof candidate.poster === 'string' ? candidate.poster.trim() : '';
      const alt =
        typeof candidate.alt === 'string' && candidate.alt.trim()
          ? candidate.alt.trim()
          : `Gallery Sports hero banner ${cleaned.length + 1}`;
      const headline =
        typeof candidate.headline === 'string' && candidate.headline.trim()
          ? candidate.headline.trim()
          : undefined;
      const subtext =
        typeof candidate.subtext === 'string' && candidate.subtext.trim()
          ? candidate.subtext.trim()
          : undefined;
      const ctaText =
        typeof candidate.ctaText === 'string' && candidate.ctaText.trim()
          ? candidate.ctaText.trim()
          : undefined;
      const ctaLink =
        typeof candidate.ctaLink === 'string' && candidate.ctaLink.trim()
          ? candidate.ctaLink.trim()
          : undefined;
      const normalizedSlide: HeroSlideItem = {
        id: uniqueId,
        image,
        alt,
        active: typeof candidate.active === 'boolean' ? candidate.active : true,
      };
      if (slideType === 'video') {
        normalizedSlide.type = 'video';
        normalizedSlide.src = rawSrc || image;
        if (rawPoster) normalizedSlide.poster = rawPoster;
      } else if (rawSrc && rawSrc !== image) {
        normalizedSlide.src = rawSrc;
      }
      if (headline) normalizedSlide.headline = headline;
      if (subtext) normalizedSlide.subtext = subtext;
      if (ctaText) normalizedSlide.ctaText = ctaText;
      if (ctaLink) normalizedSlide.ctaLink = ctaLink;
      cleaned.push(normalizedSlide);
    }
    if (cleaned.length > 0) {
      return cleaned;
    }
  }

  if (fallbackImg) {
    return [
      {
        id: 'hero-slide-1',
        image: fallbackImg,
        alt: 'Gallery Sports hero banner 1',
        active: true,
      },
    ];
  }

  return [];
}

export function resolveHeroSlides(
  hero: Pick<HeroContent, 'backgroundSlides' | 'backgroundImage'>
): HeroSlideItem[] {
  return normalizeHeroSlides(hero.backgroundSlides, hero.backgroundImage);
}

export function getActiveHeroSlides(
  hero: Pick<HeroContent, 'backgroundSlides' | 'backgroundImage'>
): HeroSlideItem[] {
  const slides = resolveHeroSlides(hero);
  const active = slides.filter((s) => {
    if (!s.active) return false;
    return resolveHeroSlideMedia(s).src.length > 0;
  });
  if (active.length > 0) {
    return active;
  }
  const fallbackImg =
    typeof hero.backgroundImage === 'string' ? hero.backgroundImage.trim() : '';
  if (fallbackImg) {
    return [
      {
        id: 'hero-slide-fallback',
        type: 'image',
        image: fallbackImg,
        alt: 'Gallery Sports hero banner',
        active: true,
      },
    ];
  }
  return [];
}

export function syncHeroBackgroundImageWithSlides(
  hero: HeroContent,
  nextSlides: HeroSlideItem[]
): HeroContent {
  const boundedSlides = nextSlides.slice(0, MAX_HERO_SLIDES);
  const primaryActiveImage = boundedSlides.find((s) => {
    if (!s.active) return false;
    const media = resolveHeroSlideMedia(s);
    return media.type === 'image' ? media.src.length > 0 : media.poster.length > 0;
  });
  const firstWithImage = boundedSlides.find((s) => {
    const media = resolveHeroSlideMedia(s);
    return media.type === 'image' ? media.src.length > 0 : media.poster.length > 0;
  });
  const pickImg = (slide?: HeroSlideItem) => {
    if (!slide) return '';
    const media = resolveHeroSlideMedia(slide);
    return media.type === 'image' ? media.src : media.poster;
  };
  const syncedPrimaryImage =
    pickImg(primaryActiveImage) ||
    pickImg(firstWithImage) ||
    hero.backgroundImage ||
    '';

  return {
    ...hero,
    backgroundImage: syncedPrimaryImage,
    backgroundSlides: boundedSlides,
    slideDurationSeconds: clampHeroDurationSeconds(hero.slideDurationSeconds),
    autoPlaySlider: hero.autoPlaySlider !== false,
  };
}

export function createNextHeroSlideId(existing: readonly HeroSlideItem[]): string {
  const existingIds = new Set(existing.map((s) => s.id));
  let idx = existing.length + 1;
  while (existingIds.has(`hero-slide-${idx}`)) {
    idx += 1;
  }
  return `hero-slide-${idx}`;
}

export function addHeroSlide(
  hero: HeroContent,
  image = '',
  alt?: string,
  type: HeroSlideMediaType = 'image'
): HeroContent {
  const current = resolveHeroSlides(hero);
  if (current.length >= MAX_HERO_SLIDES) {
    return syncHeroBackgroundImageWithSlides(hero, current);
  }
  const id = createNextHeroSlideId(current);
  const trimmed = image.trim();
  const nextSlide: HeroSlideItem =
    type === 'video'
      ? {
          id,
          type: 'video',
          image: '',
          src: trimmed,
          poster: '',
          alt: alt?.trim() || `Gallery Sports hero video ${current.length + 1}`,
          active: true,
        }
      : {
          id,
          type: 'image',
          image: trimmed,
          alt: alt?.trim() || `Gallery Sports hero banner ${current.length + 1}`,
          active: true,
        };
  return syncHeroBackgroundImageWithSlides(hero, [...current, nextSlide]);
}

export function updateHeroSlide(
  hero: HeroContent,
  slideId: string,
  patch: Partial<HeroSlideItem>
): HeroContent {
  const current = resolveHeroSlides(hero);
  const nextSlides = current.map((slide) =>
    slide.id === slideId ? { ...slide, ...patch, id: slide.id } : slide
  );
  return syncHeroBackgroundImageWithSlides(hero, nextSlides);
}

export function moveHeroSlide(
  hero: HeroContent,
  slideId: string,
  direction: 'up' | 'down'
): HeroContent {
  const current = resolveHeroSlides(hero);
  const index = current.findIndex((s) => s.id === slideId);
  if (index === -1) {
    return syncHeroBackgroundImageWithSlides(hero, current);
  }
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= current.length) {
    return syncHeroBackgroundImageWithSlides(hero, current);
  }
  const nextSlides = [...current];
  const [moved] = nextSlides.splice(index, 1);
  nextSlides.splice(targetIndex, 0, moved);
  return syncHeroBackgroundImageWithSlides(hero, nextSlides);
}

export function toggleHeroSlideActive(
  hero: HeroContent,
  slideId: string
): HeroContent {
  const current = resolveHeroSlides(hero);
  const nextSlides = current.map((slide) =>
    slide.id === slideId ? { ...slide, active: !slide.active } : slide
  );
  return syncHeroBackgroundImageWithSlides(hero, nextSlides);
}

export function deleteHeroSlide(
  hero: HeroContent,
  slideId: string
): HeroContent {
  const current = resolveHeroSlides(hero);
  if (current.length <= 1) {
    return syncHeroBackgroundImageWithSlides(hero, current);
  }
  const nextSlides = current.filter((s) => s.id !== slideId);
  return syncHeroBackgroundImageWithSlides(hero, nextSlides);
}


