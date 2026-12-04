import {
  ABOUT_HIGHLIGHTS,
  LEADERSHIP_TEAM,
  LeaderProfile,
  STORY_PILLARS,
  StoryPillar,
} from './aboutData';
import {
  ASSETS,
  COACHES,
  CoachItem,
  FAQS,
  FaqItem,
  JOIN_STEPS,
  JoinStep,
  MEMBERSHIP_PLANS,
  MembershipPlan,
  SERVICES,
  ServiceItem,
  TESTIMONIALS,
  TestimonialItem,
  WHY_US_SLIDES,
} from './padelonData';
import {
  SHOP_CATEGORIES,
  SHOP_PRODUCTS,
  ShopCategoryMeta,
  ShopProduct,
} from './shopData';

export interface HeroContent {
  topBlurb: string;
  headline: string;
  subtitle: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  backgroundImage: string;
  avatarImages: string[];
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
  brandLogoUrl: string;
  showBrandTextWithLogo: boolean;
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
  };
  contactPage: ContactPageContent;
}

export const CMS_STORAGE_KEY = 'padelon_cms_content_v1';

export const DEFAULT_SITE_CONTENT: SiteContent = {
  global: {
    brandName: 'Padelon',
    brandLogoUrl: '',
    showBrandTextWithLogo: true,
    navbarJoinLabel: 'Join the club',
    navHomeLabel: 'Home',
    navAboutLabel: 'About',
    navShopLabel: 'Shop',
    navMembershipLabel: 'Membership',
    navContactLabel: 'Contact',
    ctaTitle: 'Train smarter. Play stronger. Win more.',
    ctaSubtitle:
      'Play with purpose, improve with every session, and become part of a community that loves the game as much as you do.',
    ctaPrimaryLabel: 'Join the community',
    ctaSecondaryLabel: 'Book a court',
    ctaBackgroundImage: ASSETS.overheadCourt,
    ctaCardImagePoster: ASSETS.racketCourt,
    ctaCardCopy: 'Play together. Connect beyond the game. Build your community.',
    ctaCardButtonLabel: 'Join the club',
    footerDescription:
      'Experience padel like never before — friendly matches, skill-building sessions, and a community that feels like home.',
    copyrightText: '© 2026 PADELON®. All rights reserved.',
    socialLinks: [
      { id: 'instagram', label: 'Instagram', href: 'https://instagram.com' },
      { id: 'twitter', label: 'Twitter', href: 'https://x.com' },
      { id: 'facebook', label: 'Facebook', href: 'https://facebook.com' },
      { id: 'linkedin', label: 'LinkedIn', href: 'https://linkedin.com' },
    ],
  },
  brandMarquee: {
    sectionLabel: 'Official Brands Available In Store',
    brands: [
      { id: 'nike', name: 'Nike', logoUrl: '', builtinKey: 'nike' },
      { id: 'adidas', name: 'Adidas', logoUrl: '', builtinKey: 'adidas' },
      { id: 'speedo', name: 'Speedo', logoUrl: '', builtinKey: 'speedo' },
      { id: 'kookaburra', name: 'Kookaburra', logoUrl: '', builtinKey: 'kookaburra' },
      { id: 'yonex', name: 'Yonex', logoUrl: '', builtinKey: 'yonex' },
      { id: 'wilson', name: 'Wilson', logoUrl: '', builtinKey: 'wilson' },
      { id: 'puma', name: 'Puma', logoUrl: '', builtinKey: 'puma' },
      { id: 'babolat', name: 'Babolat', logoUrl: '', builtinKey: 'babolat' },
      { id: 'head', name: 'HEAD', logoUrl: '', builtinKey: 'head' },
      { id: 'under-armour', name: 'Under Armour', logoUrl: '', builtinKey: 'under-armour' },
    ],
  },
  hero: {
    topBlurb: 'Play more. Improve faster. Belong to a community that loves the game.',
    headline: 'Play better. Connect deeper. Go further.',
    subtitle:
      'Premium courts, expert coaching, and a community built for players who want more from every match.',
    primaryCtaLabel: 'Book a court',
    secondaryCtaLabel: 'Explore the club',
    backgroundImage: ASSETS.heroPlayer,
    avatarImages: [
      ASSETS.heroPlayer,
      ASSETS.femalePlayer,
      ASSETS.actionBlur,
      ASSETS.coachPortrait,
    ],
  },
  impact: {
    statementPart1: 'We',
    statementPart2: 'believe padel is more than',
    statementPart3: 'a game. It’s a place to play with purpose, build your skills, meet',
    statementPart4: 'your people, and make every match count.',
    believeCutoutImage: '/assets/padel/player-believe.png',
    playerPillImage: '/assets/padel/player-pill.png',
    racketPillImage: '/assets/padel/racket-pill.png',
    ourPeopleLabel: 'OUR PEOPLE',
    ourPeopleTitle: 'Expert coaches, personal guidance, and a better way to play.',
    ourPeopleSubLine1: 'A growing team',
    ourPeopleSubLine2: 'of padel enthusiasts.',
    ourPeopleButtonLabel: 'ABOUT US',
    peopleCardAvatars: [ASSETS.coachPortrait, ASSETS.heroPlayer, ASSETS.femalePlayer],
    peopleCountBadge: '12+',
    middleCardBadge: 'Sport • Community • Growth',
    middleCardImage: ASSETS.racketCourt,
    middleCardStatTarget: 2.6,
    middleCardStatDecimals: 1,
    middleCardStatSuffix: 'K+',
    middleCardStatLabel: 'Matches Played',
    middleCardTitleLine1: 'Play more.',
    middleCardTitleLine2: 'Connect more.',
    impactCardLabel: 'OUR IMPACT',
    impactCardTarget: 67,
    impactCardSuffix: '%',
    impactCardSubtitle: 'Matches Played',
    impactCardBottomCopy: 'Members who would recommend Padelon to a friend',
    numbersHeading: 'Our impact in numbers',
    numbersMetrics: [
      { target: 2.2, decimals: 1, suffix: 'K+', label: 'Club Members' },
      { target: 140, suffix: '+', label: 'Matches Played Monthly' },
      { target: 5, suffix: '+', label: 'Events Hosted' },
      { target: 58, suffix: '%', label: 'Member Satisfaction' },
    ],
  },
  servicesHeader: {
    badge: '• SERVICES',
    title: 'Made for every part of your game.',
    subtitle:
      'Book your court, sharpen your skills, join the competition, and find everything you need to enjoy the game at PADELON®.',
  },
  services: SERVICES.map((s) => ({ ...s })),
  howToJoinHeader: {
    badge: '• How to Join',
    title: 'From booking to your best game.',
  },
  joinSteps: JOIN_STEPS.map((s) => ({ ...s })),
  whyUs: {
    badge: '• Why us',
    title: 'More than a game. A better experience.',
    slides: WHY_US_SLIDES.map((s) => ({ ...s })),
    trophyImage: '/assets/padel/trophy.png',
    trophyTarget: 24,
    trophySuffix: '+',
    trophyLabel: 'Pro tournaments every year',
    membersTarget: 3850,
    membersSuffix: '+',
    membersLabel: 'Active members',
    membersAvatars: [
      ASSETS.heroPlayer,
      ASSETS.femalePlayer,
      ASSETS.actionBlur,
      ASSETS.coachPortrait,
    ],
    socialPlayTitle: 'Social play',
    socialPlaySubtitle: 'Meet. Play. Connect.',
    socialPlayImage: ASSETS.femalePlayer,
    coachingTitle: 'Expert coaching',
    coachingSubtitle: 'Learn. Improve. Perform.',
    coachingImage: ASSETS.actionBlur,
  },
  testimonials: TESTIMONIALS.map((t) => ({ ...t })),
  coachesHeader: {
    badge: '• Our coaches',
    title: 'Train with the best.',
  },
  coaches: COACHES.map((c) => ({ ...c })),
  pricingHeader: {
    badge: '• Membership',
    title: 'Find the perfect plan for your padel journey',
  },
  pricingPlans: MEMBERSHIP_PLANS.map((p) => ({ ...p, features: [...p.features] })),
  faqHeader: {
    badge: '• FAQ',
    title: 'Got Questions? We’ve Got You Covered.',
    cardImage: ASSETS.femalePlayer,
    cardTitlePrefix: 'More Than a Game.',
    cardTitleHighlight: 'A Community.',
    cardSubtitle: 'Play. Connect. Belong.',
  },
  faqs: FAQS.map((f) => ({ ...f })),
  aboutPage: {
    eyebrow: '[ Leadership ]',
    headingMuted: 'Built together by',
    headingStrong: 'two partners driving PADELON',
    leaders: LEADERSHIP_TEAM.map((l) => ({ ...l })),
    storyEyebrow: '[ Our story ]',
    storyTitle: 'Built by two partners who wanted more from every session.',
    storyDescription:
      'PADELON® unites founder-led hospitality, global sports brands, and dedicated coaching inside one cohesive club ecosystem.',
    founderQuote:
      '“We didn’t want another warehouse with four lines painted on concrete. We designed a club and pro shop where your kit, your coach, and your court meet the highest benchmark.”',
    bookTourButtonLabel: 'Book a club tour',
    visitShopButtonLabel: 'Visit Pro Shop',
    storyPillars: STORY_PILLARS.map((p) => ({ ...p })),
    highlights: ABOUT_HIGHLIGHTS.map((h) => ({ ...h })),
  },
  shopPage: {
    title: 'All Sports Gear',
    categories: SHOP_CATEGORIES.map((c) => ({ ...c })),
    products: SHOP_PRODUCTS.map((p) => ({
      ...p,
      variants: [...p.variants],
      specs: [...p.specs],
    })),
  },
  contactPage: {
    title: 'Let’s Start Your Padel Journey',
    image: ASSETS.actionBlur,
    formTitle: 'Send us a message',
  },
};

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

export function mergeSiteContent(raw: unknown): SiteContent {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_SITE_CONTENT;
  }
  const input = raw as Partial<SiteContent>;

  return {
    global: {
      ...DEFAULT_SITE_CONTENT.global,
      ...(input.global ?? {}),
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
    hero: {
      ...DEFAULT_SITE_CONTENT.hero,
      ...(input.hero ?? {}),
      avatarImages:
        Array.isArray(input.hero?.avatarImages) && input.hero.avatarImages.length > 0
          ? input.hero.avatarImages
          : DEFAULT_SITE_CONTENT.hero.avatarImages,
    },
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
    pricingHeader: {
      ...DEFAULT_SITE_CONTENT.pricingHeader,
      ...(input.pricingHeader ?? {}),
    },
    pricingPlans:
      Array.isArray(input.pricingPlans) && input.pricingPlans.length > 0
        ? input.pricingPlans
        : DEFAULT_SITE_CONTENT.pricingPlans,
    faqHeader: {
      ...DEFAULT_SITE_CONTENT.faqHeader,
      ...(input.faqHeader ?? {}),
    },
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
    },
    contactPage: {
      ...DEFAULT_SITE_CONTENT.contactPage,
      ...(input.contactPage ?? {}),
    },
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
