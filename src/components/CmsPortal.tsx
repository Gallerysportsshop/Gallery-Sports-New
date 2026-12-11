import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Activity,
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GitBranch,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  MessageSquare,
  Package,
  PanelLeft,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Users,
  Warehouse,
  X,
  Award,
  Zap,
} from 'lucide-react';
import { useCms } from '../context/CmsContext';
import {
  DEFAULT_SITE_CONTENT,
  PartnerBrandItem,
  SiteContent,
  createCategoryId,
  deleteBrandFromContent,
  deleteCategoryFromContent,
  deleteProductFromContent,
  resolveBrowserFaviconUrl,
  resolveBrowserTabTitle,
  upsertBrandInContent,
  upsertCategoryInContent,
  upsertProductInContent,
} from '../data/cmsData';
import type { StoredCustomerAccount } from '../data/customersDb';
import {
  GitHubSyncSettings,
  clearGitHubTokenInStorage,
  extractSafeErrorMessage,
  generateSiteDataFileContent,
  loadGitHubSettings,
  publishCustomersDbToGitHub,
  publishSiteDataToGitHub,
  saveGitHubSettings,
  validateGitHubSettings,
} from '../data/githubSync';
import {
  DEFAULT_POLICIES,
  normalizePoliciesList,
  upsertPolicyInContent,
} from '../data/policyData';
import {
  DEFAULT_HUBS,
  DEFAULT_WHATSAPP_ORDER_NUMBER,
  ShopCategoryId,
  ShopProduct,
  isProductInStock,
  resolveProductPrice,
  resolveProductStock,
} from '../data/shopData';
import { CmsAnalyticsPanel } from './CmsAnalyticsPanel';
import {
  CmsImageField,
  CmsNumberField,
  CmsTextField,
  CmsToggleField,
  CmsVideoField,
} from './CmsFieldControls';
import { CmsGitHubSyncPanel, PublishStatusState } from './CmsGitHubSyncPanel';
import { CmsHubsPanel } from './CmsHubsPanel';
import { CmsOrdersPanel } from './CmsOrdersPanel';
import { CmsPolicyEditorDrawer } from './CmsPolicyEditorDrawer';

type SidebarSection =
  | 'overview'
  | 'analytics'
  | 'landing'
  | 'brands'
  | 'about'
  | 'shop'
  | 'hubs'
  | 'orders'
  | 'policies'
  | 'global'
  | 'media'
  | 'github';

type ViewMode = 'cards' | 'list';
type FieldKindFilter = 'all' | 'text' | 'media';

interface CmsCardDescriptor {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  thumbnail: string;
  isLogoThumb?: boolean;
  monogram?: string;
  metricLeft: string;
  metricRight: string;
  progressPercent: number;
  barColor: 'green' | 'blue' | 'amber' | 'red';
  statusKind: 'done' | 'active';
  previewLine: string;
  hasImage: boolean;
  pageScope: Exclude<SidebarSection, 'overview' | 'analytics' | 'orders' | 'hubs' | 'media' | 'github'>;
}

interface CmsPortalProps {
  onBackToSite: () => void;
  adminEmail?: string;
  adminToken?: string;
  onLockPortal?: () => void;
}

const PROGRESS_BAR_CLASS: Record<CmsCardDescriptor['barColor'], string> = {
  green: 'bg-[#16A34A]',
  blue: 'bg-[#2563EB]',
  amber: 'bg-[#F59E0B]',
  red: 'bg-[#EF4444]',
};

const LANDING_SUBTABS = [
  'All Sections',
  'Hero',
  'Impact & Numbers',
  'Services',
  'How to Join',
  'Why Us',
  'Testimonials & Coaches',
  'FAQ',
] as const;

export function CmsPortal({
  onBackToSite,
  adminEmail,
  adminToken,
  onLockPortal,
}: CmsPortalProps) {
  const {
    content,
    hasUnsavedChanges,
    updateContent,
    resetContent,
    replaceAllContent,
    markAsPublished,
    storageError,
  } = useCms();

  const [sidebarArea, setSidebarArea] = useState<SidebarSection>('overview');
  const [landingSubtab, setLandingSubtab] = useState<string>('All Sections');
  const [searchQuery, setSearchQuery] = useState('');
  const [fieldFilter, setFieldFilter] = useState<FieldKindFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [githubSettings, setGithubSettings] = useState<GitHubSyncSettings>(() =>
    loadGitHubSettings()
  );
  const [publishStatus, setPublishStatus] = useState<PublishStatusState>({ kind: 'idle' });
  const [copiedCode, setCopiedCode] = useState(false);
  const [newCategoryLabel, setNewCategoryLabel] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setEditingCardId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const allCards = useMemo<CmsCardDescriptor[]>(() => {
    const cards: CmsCardDescriptor[] = [];

    const safeBrandName =
      typeof content.global?.brandName === 'string' && content.global.brandName.trim()
        ? content.global.brandName.trim()
        : 'Gallery Sports';

    // Company Logo, Browser Tab Icon & Navbar
    cards.push({
      id: 'company-logo',
      group: 'Company Logo & Navigation',
      title: 'Header Logo, Tab Icon & Top Navbar',
      subtitle: 'Navbar Logo, Browser Tab Icon/Title & Menu Links',
      thumbnail: content.global.brandLogoUrl,
      isLogoThumb: true,
      monogram: safeBrandName.charAt(0).toUpperCase() || 'G',
      metricLeft: '8 fields',
      metricRight: content.global.faviconUrl
        ? 'Custom tab icon'
        : content.global.brandLogoUrl
        ? 'Custom logo'
        : 'Wordmark',
      progressPercent: 100,
      barColor: 'green',
      statusKind: 'done',
      previewLine: `${resolveBrowserTabTitle(content.global)} • Search · Portal · Cart`,
      hasImage: true,
      pageScope: 'global',
    });

    // Dedicated Footer Logo Card
    cards.push({
      id: 'footer-logo',
      group: 'Company Logo & Navigation',
      title: 'Footer Logo (White Footer)',
      subtitle: 'Replace Minimal White Footer Logo Independently',
      thumbnail: content.global.footerLogoUrl || content.global.brandLogoUrl,
      isLogoThumb: true,
      monogram: safeBrandName.charAt(0).toUpperCase() || 'G',
      metricLeft: 'White Footer',
      metricRight: content.global.footerLogoUrl ? 'Custom footer' : 'Follows Header',
      progressPercent: 100,
      barColor: content.global.footerLogoUrl ? 'green' : 'amber',
      statusKind: 'done',
      previewLine: content.global.footerLogoUrl
        ? 'Dedicated white-footer logo active'
        : 'Using Header logo badge on White Footer — click to replace independently',
      hasImage: true,
      pageScope: 'global',
    });

    // Top Offer Marquee Bar
    const marqueeLines = (
      content.global.announcementTexts && content.global.announcementTexts.length > 0
        ? content.global.announcementTexts
        : content.global.announcementText
        ? [content.global.announcementText]
        : []
    ).filter((t) => t.trim().length > 0);
    cards.push({
      id: 'announcement-marquee',
      group: 'Company Logo & Navigation',
      title: 'Top Offer Marquee Bar',
      subtitle: 'Multiple White-Glass Scrolling Offer Texts Above Navbar',
      thumbnail: '',
      isLogoThumb: true,
      monogram: String(marqueeLines.length || 1),
      metricLeft: `${marqueeLines.length || 1} offer${marqueeLines.length === 1 ? '' : 's'}`,
      metricRight: content.global.showAnnouncementBar ? 'Visible' : 'Hidden',
      progressPercent: 100,
      barColor: content.global.showAnnouncementBar ? 'amber' : 'blue',
      statusKind: content.global.showAnnouncementBar ? 'active' : 'done',
      previewLine:
        marqueeLines.length > 0
          ? marqueeLines.join('  •  ')
          : 'Top offer marquee hidden',
      hasImage: false,
      pageScope: 'global',
    });

    // Partner Brand Logos Marquee
    cards.push({
      id: 'brand-marquee-settings',
      group: 'Partner Brand Logos',
      title: 'Brand Showcase Strip Settings',
      subtitle: 'Heading below Navbar & in Shop',
      thumbnail: '',
      isLogoThumb: true,
      monogram: String(content.brandMarquee.brands.length),
      metricLeft: `${content.brandMarquee.brands.length} brands`,
      metricRight: 'Marquee',
      progressPercent: 100,
      barColor: 'amber',
      statusKind: 'active',
      previewLine: content.brandMarquee.sectionLabel,
      hasImage: false,
      pageScope: 'brands',
    });

    content.brandMarquee.brands.forEach((brand, idx) => {
      cards.push({
        id: `brand:${brand.id}`,
        group: 'Partner Brand Logos',
        title: brand.name,
        subtitle: brand.logoUrl ? 'Custom Uploaded Logo' : 'Built-in / Wordmark Logo',
        thumbnail: brand.logoUrl,
        isLogoThumb: true,
        monogram: brand.name.trim().slice(0, 2).toUpperCase() || 'BR',
        metricLeft: `Slot #${idx + 1}`,
        metricRight: brand.logoUrl ? 'Custom PNG/SVG' : 'Active',
        progressPercent: 100,
        barColor: brand.logoUrl ? 'green' : 'blue',
        statusKind: 'done',
        previewLine: brand.logoUrl ? `Custom image • ${brand.name}` : `Marquee logo • ${brand.name}`,
        hasImage: true,
        pageScope: 'brands',
      });
    });

    // Hero
    cards.push({
      id: 'hero-main',
      group: 'Hero',
      title: 'Hero Headline & Background',
      subtitle: 'Landing Fold #1',
      thumbnail: content.hero.backgroundImage,
      metricLeft: '7 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'green',
      statusKind: 'done',
      previewLine: content.hero.headline,
      hasImage: true,
      pageScope: 'landing',
    });

    // Impact
    cards.push({
      id: 'impact-statement',
      group: 'Impact & Numbers',
      title: 'Editorial Statement & Cutouts',
      subtitle: 'About Impact Banner',
      thumbnail: content.impact.playerPillImage,
      metricLeft: '7 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'blue',
      statusKind: 'done',
      previewLine: `${content.impact.statementPart1} ${content.impact.statementPart2}`,
      hasImage: true,
      pageScope: 'landing',
    });

    cards.push({
      id: 'impact-bento',
      group: 'Impact & Numbers',
      title: 'Impact Bento Cards & Counters',
      subtitle: '3 Cards + 4 Bottom Metrics',
      thumbnail: content.impact.middleCardImage,
      metricLeft: '14 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'green',
      statusKind: 'done',
      previewLine: `${content.impact.ourPeopleTitle}`,
      hasImage: true,
      pageScope: 'landing',
    });

    // Services
    cards.push({
      id: 'services-header',
      group: 'Services',
      title: 'Services Section Header',
      subtitle: 'Section Copy',
      thumbnail: content.services[0]?.image ?? content.hero.backgroundImage,
      metricLeft: '3 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'amber',
      statusKind: 'active',
      previewLine: content.servicesHeader.title,
      hasImage: false,
      pageScope: 'landing',
    });

    content.services.forEach((srv, idx) => {
      cards.push({
        id: `service:${idx}`,
        group: 'Services',
        title: srv.title,
        subtitle: `Service Card 0${idx + 1}`,
        thumbnail: srv.image,
        metricLeft: '3 fields',
        metricRight: '100%',
        progressPercent: 95,
        barColor: idx % 2 === 0 ? 'green' : 'blue',
        statusKind: 'done',
        previewLine: srv.description,
        hasImage: true,
        pageScope: 'landing',
      });
    });

    // How to Join
    cards.push({
      id: 'join-header',
      group: 'How to Join',
      title: 'How to Join Header',
      subtitle: 'Section Heading',
      thumbnail: content.joinSteps[0]?.image ?? content.hero.backgroundImage,
      metricLeft: '2 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'amber',
      statusKind: 'active',
      previewLine: content.howToJoinHeader.title,
      hasImage: false,
      pageScope: 'landing',
    });

    content.joinSteps.forEach((step, idx) => {
      cards.push({
        id: `join:${idx}`,
        group: 'How to Join',
        title: `${step.number}. ${step.title}`,
        subtitle: 'Onboarding Step',
        thumbnail: step.image,
        metricLeft: '4 fields',
        metricRight: '100%',
        progressPercent: 90,
        barColor: 'blue',
        statusKind: 'done',
        previewLine: step.description,
        hasImage: true,
        pageScope: 'landing',
      });
    });

    // Why Us
    cards.push({
      id: 'whyus-main',
      group: 'Why Us',
      title: 'Why Us Gallery & Stats',
      subtitle: 'Tournaments, Members & Cards',
      thumbnail: content.whyUs.slides[0]?.image ?? content.hero.backgroundImage,
      metricLeft: '14 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'green',
      statusKind: 'done',
      previewLine: content.whyUs.title,
      hasImage: true,
      pageScope: 'landing',
    });

    // Testimonials & Coaches
    content.testimonials.forEach((item, idx) => {
      cards.push({
        id: `testimonial:${idx}`,
        group: 'Testimonials & Coaches',
        title: item.name,
        subtitle: item.role,
        thumbnail: item.avatar,
        metricLeft: '4 fields',
        metricRight: '100%',
        progressPercent: 92,
        barColor: 'amber',
        statusKind: 'done',
        previewLine: item.quote,
        hasImage: true,
        pageScope: 'landing',
      });
    });

    cards.push({
      id: 'featured-products-header',
      group: 'Testimonials & Coaches',
      title: 'Featured Products Slider Header',
      subtitle: 'Landing Page Auto-Slider Heading',
      thumbnail:
        content.shopPage.products.find((p) => p.featured)?.image ??
        content.shopPage.products[0]?.image ??
        content.hero.backgroundImage,
      metricLeft: `${content.shopPage.products.filter((p) => p.featured).length} featured`,
      metricRight: 'Auto-Slider',
      progressPercent: 100,
      barColor: 'amber',
      statusKind: 'active',
      previewLine: content.featuredProductsHeader?.title || 'Featured Products',
      hasImage: false,
      pageScope: 'landing',
    });

    content.coaches.forEach((coach, idx) => {
      cards.push({
        id: `coach:${idx}`,
        group: 'Testimonials & Coaches',
        title: coach.name,
        subtitle: `Coach — ${coach.role}`,
        thumbnail: coach.image,
        metricLeft: '3 fields',
        metricRight: '100%',
        progressPercent: 96,
        barColor: 'blue',
        statusKind: 'done',
        previewLine: `${coach.name} • ${coach.role}`,
        hasImage: true,
        pageScope: 'landing',
      });
    });

    // FAQ
    cards.push({
      id: 'faq-header',
      group: 'FAQ',
      title: 'FAQ Heading & Showcase Card',
      subtitle: 'Left Column Image & Copy',
      thumbnail: content.faqHeader.cardImage,
      metricLeft: '6 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'blue',
      statusKind: 'done',
      previewLine: content.faqHeader.title,
      hasImage: true,
      pageScope: 'landing',
    });

    content.faqs.forEach((faq, idx) => {
      cards.push({
        id: `faq:${idx}`,
        group: 'FAQ',
        title: faq.question,
        subtitle: `FAQ Item 0${idx + 1}`,
        thumbnail: content.faqHeader.cardImage,
        metricLeft: '2 fields',
        metricRight: '100%',
        progressPercent: 88,
        barColor: 'amber',
        statusKind: 'done',
        previewLine: faq.answer,
        hasImage: false,
        pageScope: 'landing',
      });
    });

    // About Page
    content.aboutPage.leaders.forEach((leader, idx) => {
      cards.push({
        id: `leader:${idx}`,
        group: 'About Leadership',
        title: leader.name,
        subtitle: leader.role,
        thumbnail: leader.image,
        metricLeft: '5 fields',
        metricRight: '100%',
        progressPercent: 100,
        barColor: 'green',
        statusKind: 'done',
        previewLine: leader.bio,
        hasImage: true,
        pageScope: 'about',
      });
    });

    cards.push({
      id: 'about-story',
      group: 'About Story & Highlights',
      title: 'About Copy, Founder Quote & Metrics',
      subtitle: 'Headings, Pillars & 3 Highlight Cards',
      thumbnail: content.aboutPage.leaders[0]?.image ?? content.hero.backgroundImage,
      metricLeft: '12 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'blue',
      statusKind: 'done',
      previewLine: content.aboutPage.founderQuote,
      hasImage: false,
      pageScope: 'about',
    });

    // Shop Page
    cards.push({
      id: 'shop-header',
      group: 'Shop Storefront',
      title: 'Shop Title & Category Headers',
      subtitle: `${content.shopPage.categories.length} Categories`,
      thumbnail: content.shopPage.products[0]?.image ?? content.hero.backgroundImage,
      metricLeft: '9 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'amber',
      statusKind: 'done',
      previewLine: content.shopPage.title,
      hasImage: false,
      pageScope: 'shop',
    });

    content.shopPage.products.forEach((prod) => {
      const catLabel =
        content.shopPage.categories.find((c) => c.id === prod.category)?.label ??
        prod.category ??
        'Gear';
      const safeVariants = Array.isArray(prod.variants) ? prod.variants : [];
      const optionPrices = safeVariants.map((v) => resolveProductPrice(prod, v));
      const minPrice = optionPrices.length > 0 ? Math.min(...optionPrices) : prod.price;
      const maxPrice = optionPrices.length > 0 ? Math.max(...optionPrices) : prod.price;
      const priceLabel = minPrice === maxPrice ? `৳${minPrice}` : `৳${minPrice}–৳${maxPrice}`;
      const inStock = isProductInStock(prod);
      const stockCount = resolveProductStock(prod);
      const stockSummary = !inStock
        ? 'Stock Out'
        : stockCount !== null
        ? `${stockCount} in stock`
        : 'In Stock';

      cards.push({
        id: `product:${prod.id}`,
        group: `Shop — ${catLabel.toUpperCase()}`,
        title: prod.name,
        subtitle: `${prod.edition} • ${priceLabel}${prod.featured ? ' • Featured' : ''}`,
        thumbnail: prod.image,
        metricLeft: priceLabel,
        metricRight: stockSummary,
        progressPercent: inStock ? 95 : 100,
        barColor: !inStock ? 'red' : prod.featured ? 'amber' : maxPrice > 100 ? 'blue' : 'green',
        statusKind: prod.featured ? 'active' : 'done',
        previewLine: prod.description,
        hasImage: true,
        pageScope: 'shop',
      });
    });

    // Global & Contact
    cards.push({
      id: 'global-brand',
      group: 'Navigation, CTA & Footer',
      title: 'Bottom CTA Banner, Footer & Socials',
      subtitle: 'Footer Logo, CTA Buttons, Community Card & Social Links',
      thumbnail: content.global.ctaBackgroundImage,
      metricLeft: '15 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'green',
      statusKind: 'done',
      previewLine: content.global.ctaTitle,
      hasImage: true,
      pageScope: 'global',
    });

    cards.push({
      id: 'contact-page',
      group: 'Contact Page',
      title: 'Contact Page Headline & Image',
      subtitle: 'Booking & Inquiry Page',
      thumbnail: content.contactPage.image,
      metricLeft: '3 fields',
      metricRight: '100%',
      progressPercent: 100,
      barColor: 'blue',
      statusKind: 'done',
      previewLine: content.contactPage.title,
      hasImage: true,
      pageScope: 'global',
    });

    // Store Policies (Privacy, Delivery, Return & Exchange)
    const policiesList = normalizePoliciesList(content.policies, DEFAULT_POLICIES);
    policiesList.forEach((policy) => {
      cards.push({
        id: `policy:${policy.id}`,
        group: 'Store Policies & Articles',
        title: policy.title,
        subtitle: `${policy.navLabel} • Blog & Attachments`,
        thumbnail: '',
        monogram: policy.title.charAt(0).toUpperCase() || 'P',
        metricLeft: `${policy.attachments.length} attachment${policy.attachments.length === 1 ? '' : 's'}`,
        metricRight: policy.lastUpdated,
        progressPercent: 100,
        barColor: 'blue',
        statusKind: 'done',
        previewLine: policy.summary || policy.articleContent,
        hasImage: false,
        pageScope: 'policies',
      });
    });

    return cards;
  }, [content]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCards.filter((card) => {
      if (sidebarArea === 'landing' && card.pageScope !== 'landing') return false;
      if (sidebarArea === 'brands' && card.pageScope !== 'brands') return false;
      if (sidebarArea === 'about' && card.pageScope !== 'about') return false;
      if (sidebarArea === 'shop' && card.pageScope !== 'shop') return false;
      if (sidebarArea === 'policies' && card.pageScope !== 'policies') return false;
      if (sidebarArea === 'global' && card.pageScope !== 'global') return false;
      if (sidebarArea === 'media' && !card.hasImage) return false;

      if (sidebarArea === 'landing' && landingSubtab !== 'All Sections' && card.group !== landingSubtab) {
        return false;
      }

      if (fieldFilter === 'media' && !card.hasImage) return false;
      if (fieldFilter === 'text' && card.hasImage && card.group === 'Shop — JERSEY') return false;

      if (q) {
        const hay = `${card.title} ${card.subtitle} ${card.group} ${card.previewLine}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allCards, sidebarArea, landingSubtab, fieldFilter, searchQuery]);

  const groupedCards = useMemo(() => {
    const map = new Map<string, CmsCardDescriptor[]>();
    for (const card of filteredCards) {
      const list = map.get(card.group) ?? [];
      list.push(card);
      map.set(card.group, list);
    }
    return Array.from(map.entries());
  }, [filteredCards]);

  const handleAddNewBrand = () => {
    const id = `brand-${Date.now()}`;
    const nextBrand: PartnerBrandItem = {
      id,
      name: 'New Partner Brand',
      logoUrl: '',
    };
    updateContent((prev) => ({
      ...prev,
      brandMarquee: {
        ...prev.brandMarquee,
        brands: upsertBrandInContent(prev.brandMarquee.brands, nextBrand),
      },
    }));
    setSidebarArea('brands');
    setEditingCardId(`brand:${id}`);
  };

  const handleAddNewProduct = () => {
    const id = `custom-product-${Date.now()}`;
    const defaultCat = content.shopPage.categories[0]?.id ?? 'accessories';
    const nextProduct: ShopProduct = {
      id,
      name: 'New Pro Sports Gear',
      category: defaultCat,
      edition: 'NEW DROP 2026',
      price: 45,
      variantPrices: {
        Standard: 45,
        Pro: 58,
      },
      image: content.hero.backgroundImage,
      imageFit: 'cover',
      objectPosition: 'center center',
      variants: ['Standard', 'Pro'],
      description: 'Newly added product from Gallery Sports® Studio CMS.',
      specs: ['Club Grade', 'Official Stock'],
      stock: 10,
      featured: false,
    };
    updateContent((prev) => ({
      ...prev,
      shopPage: {
        ...prev.shopPage,
        products: upsertProductInContent(prev.shopPage.products, nextProduct),
      },
    }));
    setSidebarArea('shop');
    setEditingCardId(`product:${id}`);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(content, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'padelon-cms-content.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        replaceAllContent(parsed as SiteContent);
        setImportStatus('Content imported cleanly.');
        setTimeout(() => setImportStatus(null), 3000);
      } catch {
        setImportStatus('Invalid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleChangeGitHubSettings = (next: GitHubSyncSettings) => {
    setGithubSettings(next);
    saveGitHubSettings(next);
  };

  const handleClearGitHubToken = () => {
    clearGitHubTokenInStorage();
    setGithubSettings((prev) => ({ ...prev, token: '' }));
  };

  const handleCopyUpdatedCode = async () => {
    let code = '';
    try {
      code = generateSiteDataFileContent(content);
    } catch (error) {
      setPublishStatus({
        kind: 'error',
        message: extractSafeErrorMessage(
          error,
          'Unable to generate code snapshot. Try using Publish to Live Site directly.'
        ),
      });
      setSidebarArea('github');
      return;
    }

    let copied = false;

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(code);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = code;
        textarea.setAttribute('readonly', 'true');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedCode(true);
      setImportStatus('Copied src/data/siteData.ts to clipboard.');
      setTimeout(() => {
        setCopiedCode(false);
        setImportStatus(null);
      }, 2800);
    } else {
      setPublishStatus({
        kind: 'error',
        message:
          'Clipboard access was blocked by the browser. Open GitHub Sync & Publish to inspect and copy the generated code manually.',
      });
      setSidebarArea('github');
    }
  };

  const handlePublishToLiveSite = async () => {
    try {
      const validation = validateGitHubSettings(githubSettings);
      if (!validation.isValid) {
        setPublishStatus({
          kind: 'error',
          message:
            validation.error ||
            'Please configure your GitHub Personal Access Token, repository, branch, and file path before publishing.',
        });
        setSidebarArea('github');
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      setPublishStatus({
        kind: 'loading',
        message: `Fetching latest SHA and committing ${validation.settings.filePath} to ${validation.settings.repo} (${validation.settings.branch})...`,
      });

      const result = await publishSiteDataToGitHub(validation.settings, content);
      markAsPublished();

      let customerSyncNote = '';
      if (adminToken) {
        try {
          const custRes = await fetch('/api/admin/customers', {
            headers: { Authorization: `Bearer ${adminToken}` },
          });
          if (custRes.ok) {
            const custData = (await custRes.json()) as {
              accountsForGitHub?: StoredCustomerAccount[];
            };
            const accounts = Array.isArray(custData.accountsForGitHub)
              ? custData.accountsForGitHub
              : [];
            if (accounts.length > 0) {
              await publishCustomersDbToGitHub(validation.settings, accounts);
              customerSyncNote = ` Also synced ${accounts.length} customer account${accounts.length === 1 ? '' : 's'} to ${validation.settings.customersFilePath || 'src/data/customersDb.ts'}.`;
            }
          }
        } catch {
          customerSyncNote = ' (Note: siteData.ts published; sync Customer DB separately in GitHub Sync tab if needed.)';
        }
      }

      setPublishStatus({
        kind: 'success',
        message: `Live site updated! ${result.action === 'created' ? 'Created' : 'Updated'} ${validation.settings.filePath} on ${validation.settings.repo}@${validation.settings.branch}.${customerSyncNote} Vercel will deploy automatically across all devices.`,
        result,
      });
    } catch (error) {
      setPublishStatus({
        kind: 'error',
        message: extractSafeErrorMessage(
          error,
          'Unable to publish to GitHub. Check your token permissions and repository settings.'
        ),
      });
    }
  };

  const renderDrawerContent = () => {
    if (!editingCardId) return null;

    if (editingCardId === 'hero-main') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Hero Main Headline"
            value={content.hero.headline}
            onChange={(val) =>
              updateContent((p) => ({ ...p, hero: { ...p.hero, headline: val } }))
            }
          />
          <CmsTextField
            label="Hero Subtitle"
            multiline
            value={content.hero.subtitle}
            onChange={(val) =>
              updateContent((p) => ({ ...p, hero: { ...p.hero, subtitle: val } }))
            }
          />
          <CmsTextField
            label="Top Community Blurb"
            multiline
            value={content.hero.topBlurb}
            onChange={(val) =>
              updateContent((p) => ({ ...p, hero: { ...p.hero, topBlurb: val } }))
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <CmsTextField
              label="Primary CTA Label"
              value={content.hero.primaryCtaLabel}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  hero: { ...p.hero, primaryCtaLabel: val },
                }))
              }
            />
            <CmsTextField
              label="Secondary CTA Label (WhatsApp)"
              value={content.hero.secondaryCtaLabel}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  hero: { ...p.hero, secondaryCtaLabel: val },
                }))
              }
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CmsTextField
              label="WhatsApp Business Number"
              value={content.hero.whatsappNumber ?? DEFAULT_WHATSAPP_ORDER_NUMBER}
              placeholder={DEFAULT_WHATSAPP_ORDER_NUMBER}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  hero: { ...p.hero, whatsappNumber: val },
                }))
              }
            />
            <CmsTextField
              label="WhatsApp Prefilled Message"
              value={
                content.hero.whatsappMessage ??
                'Hello Gallery Sports, I would like to inquire about Custom Team Kits.'
              }
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  hero: { ...p.hero, whatsappMessage: val },
                }))
              }
            />
          </div>
          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFB] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#374151]">
                Hero Banner Media Type
              </span>
              <span className="text-[11px] text-[#6B7280]">
                Switch between photo and looping video
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="cms-hero-media-type-image"
                onClick={() =>
                  updateContent((p) => ({
                    ...p,
                    hero: { ...p.hero, backgroundMediaType: 'image' },
                  }))
                }
                className={`h-9 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer ${
                  (content.hero.backgroundMediaType ?? 'image') === 'image'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#374151] border-black/[0.1] hover:bg-[#F3F4F6]'
                }`}
              >
                Photo Banner
              </button>
              <button
                type="button"
                data-testid="cms-hero-media-type-video"
                onClick={() =>
                  updateContent((p) => ({
                    ...p,
                    hero: { ...p.hero, backgroundMediaType: 'video' },
                  }))
                }
                className={`h-9 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer ${
                  content.hero.backgroundMediaType === 'video'
                    ? 'bg-[#FFFE54] text-[#0A0A0A] border-black/20 font-semibold'
                    : 'bg-white text-[#374151] border-black/[0.1] hover:bg-[#F3F4F6]'
                }`}
              >
                Video Banner
              </button>
            </div>
          </div>

          {content.hero.backgroundMediaType === 'video' && (
            <CmsVideoField
              label="Hero Background Video Banner"
              value={content.hero.backgroundVideoUrl ?? ''}
              posterUrl={content.hero.backgroundImage}
              onChange={(videoUrl) =>
                updateContent((p) => ({
                  ...p,
                  hero: {
                    ...p.hero,
                    backgroundMediaType: 'video',
                    backgroundVideoUrl: videoUrl,
                  },
                }))
              }
            />
          )}

          <CmsImageField
            label={
              content.hero.backgroundMediaType === 'video'
                ? 'Hero Fallback / Poster Photo'
                : 'Hero Full-Bleed Background Photo'
            }
            value={content.hero.backgroundImage}
            defaultUrl={DEFAULT_SITE_CONTENT.hero.backgroundImage}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                hero: { ...p.hero, backgroundImage: url },
              }))
            }
          />
          <div className="space-y-2.5 pt-2 border-t border-black/[0.06]">
            <p className="text-[12px] font-semibold text-[#111111]">Hero Avatar Cluster</p>
            {content.hero.avatarImages.map((imgUrl, i) => (
              <CmsImageField
                key={i}
                label={`Avatar ${i + 1}`}
                value={imgUrl}
                defaultUrl={DEFAULT_SITE_CONTENT.hero.avatarImages[i]}
                onChange={(url) =>
                  updateContent((p) => {
                    const next = [...p.hero.avatarImages];
                    next[i] = url;
                    return { ...p, hero: { ...p.hero, avatarImages: next } };
                  })
                }
              />
            ))}
          </div>
        </div>
      );
    }

    if (editingCardId === 'impact-statement') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Statement Part 1"
            value={content.impact.statementPart1}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                impact: { ...p.impact, statementPart1: val },
              }))
            }
          />
          <CmsTextField
            label="Statement Part 2"
            value={content.impact.statementPart2}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                impact: { ...p.impact, statementPart2: val },
              }))
            }
          />
          <CmsTextField
            label="Statement Part 3"
            multiline
            value={content.impact.statementPart3}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                impact: { ...p.impact, statementPart3: val },
              }))
            }
          />
          <CmsTextField
            label="Statement Part 4"
            value={content.impact.statementPart4}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                impact: { ...p.impact, statementPart4: val },
              }))
            }
          />
          <CmsImageField
            label="Inline Player Cutout"
            value={content.impact.believeCutoutImage}
            defaultUrl={DEFAULT_SITE_CONTENT.impact.believeCutoutImage}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                impact: { ...p.impact, believeCutoutImage: url },
              }))
            }
          />
          <CmsImageField
            label="Inline Player Pill"
            value={content.impact.playerPillImage}
            defaultUrl={DEFAULT_SITE_CONTENT.impact.playerPillImage}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                impact: { ...p.impact, playerPillImage: url },
              }))
            }
          />
          <CmsImageField
            label="Inline Racket Pill"
            value={content.impact.racketPillImage}
            defaultUrl={DEFAULT_SITE_CONTENT.impact.racketPillImage}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                impact: { ...p.impact, racketPillImage: url },
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId === 'impact-bento') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Card 1 Label"
            value={content.impact.ourPeopleLabel}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                impact: { ...p.impact, ourPeopleLabel: val },
              }))
            }
          />
          <CmsTextField
            label="Card 1 Title"
            multiline
            value={content.impact.ourPeopleTitle}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                impact: { ...p.impact, ourPeopleTitle: val },
              }))
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <CmsTextField
              label="Card 1 Button"
              value={content.impact.ourPeopleButtonLabel}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  impact: { ...p.impact, ourPeopleButtonLabel: val },
                }))
              }
            />
            <CmsTextField
              label="Avatar Count Badge"
              value={content.impact.peopleCountBadge}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  impact: { ...p.impact, peopleCountBadge: val },
                }))
              }
            />
          </div>
          <CmsImageField
            label="Card 2 Background Photo"
            value={content.impact.middleCardImage}
            defaultUrl={DEFAULT_SITE_CONTENT.impact.middleCardImage}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                impact: { ...p.impact, middleCardImage: url },
              }))
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <CmsNumberField
              label="Card 2 Counter"
              step={0.1}
              value={content.impact.middleCardStatTarget}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  impact: { ...p.impact, middleCardStatTarget: val },
                }))
              }
            />
            <CmsTextField
              label="Card 2 Counter Suffix"
              value={content.impact.middleCardStatSuffix}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  impact: { ...p.impact, middleCardStatSuffix: val },
                }))
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <CmsNumberField
              label="Card 3 Percentage"
              value={content.impact.impactCardTarget}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  impact: { ...p.impact, impactCardTarget: val },
                }))
              }
            />
            <CmsTextField
              label="Numbers Row Heading"
              value={content.impact.numbersHeading}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  impact: { ...p.impact, numbersHeading: val },
                }))
              }
            />
          </div>
          <div className="space-y-3 pt-2 border-t border-black/[0.06]">
            <p className="text-[12px] font-semibold text-[#111111]">Bottom 4 Metrics</p>
            {content.impact.numbersMetrics.map((m, idx) => (
              <div key={idx} className="grid grid-cols-3 gap-2">
                <CmsNumberField
                  label={`Metric ${idx + 1}`}
                  step={0.1}
                  value={m.target}
                  onChange={(val) =>
                    updateContent((p) => {
                      const next = p.impact.numbersMetrics.map((item, i) =>
                        i === idx ? { ...item, target: val } : item
                      );
                      return { ...p, impact: { ...p.impact, numbersMetrics: next } };
                    })
                  }
                />
                <CmsTextField
                  label="Suffix"
                  value={m.suffix}
                  onChange={(val) =>
                    updateContent((p) => {
                      const next = p.impact.numbersMetrics.map((item, i) =>
                        i === idx ? { ...item, suffix: val } : item
                      );
                      return { ...p, impact: { ...p.impact, numbersMetrics: next } };
                    })
                  }
                />
                <CmsTextField
                  label="Label"
                  value={m.label}
                  onChange={(val) =>
                    updateContent((p) => {
                      const next = p.impact.numbersMetrics.map((item, i) =>
                        i === idx ? { ...item, label: val } : item
                      );
                      return { ...p, impact: { ...p.impact, numbersMetrics: next } };
                    })
                  }
                />
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (editingCardId === 'services-header') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Section Badge"
            value={content.servicesHeader.badge}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                servicesHeader: { ...p.servicesHeader, badge: val },
              }))
            }
          />
          <CmsTextField
            label="Section Heading"
            value={content.servicesHeader.title}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                servicesHeader: { ...p.servicesHeader, title: val },
              }))
            }
          />
          <CmsTextField
            label="Section Subtitle"
            multiline
            value={content.servicesHeader.subtitle}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                servicesHeader: { ...p.servicesHeader, subtitle: val },
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId.startsWith('service:')) {
      const idx = Number(editingCardId.split(':')[1]);
      const srv = content.services[idx];
      if (!srv) return null;
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Service Title"
            value={srv.title}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                services: p.services.map((s, i) => (i === idx ? { ...s, title: val } : s)),
              }))
            }
          />
          <CmsTextField
            label="Service Description"
            multiline
            value={srv.description}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                services: p.services.map((s, i) =>
                  i === idx ? { ...s, description: val } : s
                ),
              }))
            }
          />
          <CmsImageField
            label="Service Card Photo"
            value={srv.image}
            defaultUrl={DEFAULT_SITE_CONTENT.services[idx]?.image}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                services: p.services.map((s, i) => (i === idx ? { ...s, image: url } : s)),
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId === 'join-header') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Badge"
            value={content.howToJoinHeader.badge}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                howToJoinHeader: { ...p.howToJoinHeader, badge: val },
              }))
            }
          />
          <CmsTextField
            label="Heading"
            value={content.howToJoinHeader.title}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                howToJoinHeader: { ...p.howToJoinHeader, title: val },
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId.startsWith('join:')) {
      const idx = Number(editingCardId.split(':')[1]);
      const step = content.joinSteps[idx];
      if (!step) return null;
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Step Number"
            value={step.number}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                joinSteps: p.joinSteps.map((s, i) => (i === idx ? { ...s, number: val } : s)),
              }))
            }
          />
          <CmsTextField
            label="Step Title"
            value={step.title}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                joinSteps: p.joinSteps.map((s, i) => (i === idx ? { ...s, title: val } : s)),
              }))
            }
          />
          <CmsTextField
            label="Step Description"
            multiline
            value={step.description}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                joinSteps: p.joinSteps.map((s, i) =>
                  i === idx ? { ...s, description: val } : s
                ),
              }))
            }
          />
          <CmsImageField
            label="Step Showcase Photo"
            value={step.image}
            defaultUrl={DEFAULT_SITE_CONTENT.joinSteps[idx]?.image}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                joinSteps: p.joinSteps.map((s, i) => (i === idx ? { ...s, image: url } : s)),
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId === 'whyus-main') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Section Badge"
            value={content.whyUs.badge}
            onChange={(val) =>
              updateContent((p) => ({ ...p, whyUs: { ...p.whyUs, badge: val } }))
            }
          />
          <CmsTextField
            label="Section Title"
            value={content.whyUs.title}
            onChange={(val) =>
              updateContent((p) => ({ ...p, whyUs: { ...p.whyUs, title: val } }))
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <CmsNumberField
              label="Tournaments Count"
              value={content.whyUs.trophyTarget}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  whyUs: { ...p.whyUs, trophyTarget: val },
                }))
              }
            />
            <CmsTextField
              label="Tournaments Label"
              value={content.whyUs.trophyLabel}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  whyUs: { ...p.whyUs, trophyLabel: val },
                }))
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <CmsNumberField
              label="Active Members Count"
              value={content.whyUs.membersTarget}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  whyUs: { ...p.whyUs, membersTarget: val },
                }))
              }
            />
            <CmsTextField
              label="Active Members Label"
              value={content.whyUs.membersLabel}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  whyUs: { ...p.whyUs, membersLabel: val },
                }))
              }
            />
          </div>
          {content.whyUs.slides.map((slide, idx) => (
            <CmsImageField
              key={slide.id}
              label={`Slideshow Image ${idx + 1}`}
              value={slide.image}
              defaultUrl={DEFAULT_SITE_CONTENT.whyUs.slides[idx]?.image}
              onChange={(url) =>
                updateContent((p) => ({
                  ...p,
                  whyUs: {
                    ...p.whyUs,
                    slides: p.whyUs.slides.map((s, i) =>
                      i === idx ? { ...s, image: url } : s
                    ),
                  },
                }))
              }
            />
          ))}
          <CmsImageField
            label="Social Play Card Image"
            value={content.whyUs.socialPlayImage}
            defaultUrl={DEFAULT_SITE_CONTENT.whyUs.socialPlayImage}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                whyUs: { ...p.whyUs, socialPlayImage: url },
              }))
            }
          />
          <CmsImageField
            label="Expert Coaching Card Image"
            value={content.whyUs.coachingImage}
            defaultUrl={DEFAULT_SITE_CONTENT.whyUs.coachingImage}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                whyUs: { ...p.whyUs, coachingImage: url },
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId.startsWith('testimonial:')) {
      const idx = Number(editingCardId.split(':')[1]);
      const t = content.testimonials[idx];
      if (!t) return null;
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Member Name"
            value={t.name}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                testimonials: p.testimonials.map((x, i) =>
                  i === idx ? { ...x, name: val } : x
                ),
              }))
            }
          />
          <CmsTextField
            label="Role / Subtitle"
            value={t.role}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                testimonials: p.testimonials.map((x, i) =>
                  i === idx ? { ...x, role: val } : x
                ),
              }))
            }
          />
          <CmsTextField
            label="Quote"
            multiline
            value={t.quote}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                testimonials: p.testimonials.map((x, i) =>
                  i === idx ? { ...x, quote: val } : x
                ),
              }))
            }
          />
          <CmsImageField
            label="Member Avatar"
            value={t.avatar}
            defaultUrl={DEFAULT_SITE_CONTENT.testimonials[idx]?.avatar}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                testimonials: p.testimonials.map((x, i) =>
                  i === idx ? { ...x, avatar: url } : x
                ),
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId === 'featured-products-header') {
      const featuredCount = content.shopPage.products.filter((p) => p.featured).length;
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Section Badge"
            value={content.featuredProductsHeader?.badge ?? 'Featured Gear'}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                featuredProductsHeader: {
                  badge: val,
                  title: p.featuredProductsHeader?.title ?? 'Featured Products',
                },
              }))
            }
          />
          <CmsTextField
            label="Section Title"
            value={content.featuredProductsHeader?.title ?? 'Featured Products'}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                featuredProductsHeader: {
                  badge: p.featuredProductsHeader?.badge ?? 'Featured Gear',
                  title: val,
                },
              }))
            }
          />
          <div className="rounded-xl border border-black/[0.08] bg-[#FFFBEB] px-3.5 py-3 text-[12px] text-[#374151]">
            Currently displaying <strong>{featuredCount}</strong> ticked featured product
            {featuredCount === 1 ? '' : 's'} in the landing page slider. Open any product under{' '}
            <strong>Shop Products</strong> and tick the &ldquo;Featured Product&rdquo; checkbox to include it.
          </div>
        </div>
      );
    }

    if (editingCardId.startsWith('coach:')) {
      const idx = Number(editingCardId.split(':')[1]);
      const c = content.coaches[idx];
      if (!c) return null;
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Coach Section Badge"
            value={content.coachesHeader.badge}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                coachesHeader: { ...p.coachesHeader, badge: val },
              }))
            }
          />
          <CmsTextField
            label="Coach Section Title"
            value={content.coachesHeader.title}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                coachesHeader: { ...p.coachesHeader, title: val },
              }))
            }
          />
          <CmsTextField
            label="Coach Name"
            value={c.name}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                coaches: p.coaches.map((x, i) => (i === idx ? { ...x, name: val } : x)),
              }))
            }
          />
          <CmsTextField
            label="Coach Specialty"
            value={c.role}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                coaches: p.coaches.map((x, i) => (i === idx ? { ...x, role: val } : x)),
              }))
            }
          />
          <CmsImageField
            label="Coach Portrait"
            value={c.image}
            defaultUrl={DEFAULT_SITE_CONTENT.coaches[idx]?.image}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                coaches: p.coaches.map((x, i) => (i === idx ? { ...x, image: url } : x)),
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId.startsWith('plan:')) {
      const idx = Number(editingCardId.split(':')[1]);
      const plan = content.pricingPlans[idx];
      if (!plan) return null;
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Pricing Section Heading"
            value={content.pricingHeader.title}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                pricingHeader: { ...p.pricingHeader, title: val },
              }))
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <CmsTextField
              label="Plan Name"
              value={plan.name}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  pricingPlans: p.pricingPlans.map((pl, i) =>
                    i === idx ? { ...pl, name: val } : pl
                  ),
                }))
              }
            />
            <CmsTextField
              label="Badge"
              value={plan.badge}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  pricingPlans: p.pricingPlans.map((pl, i) =>
                    i === idx ? { ...pl, badge: val } : pl
                  ),
                }))
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <CmsTextField
              label="Price (e.g. ৳59)"
              value={plan.price}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  pricingPlans: p.pricingPlans.map((pl, i) =>
                    i === idx ? { ...pl, price: val } : pl
                  ),
                }))
              }
            />
            <CmsTextField
              label="Period"
              value={plan.period}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  pricingPlans: p.pricingPlans.map((pl, i) =>
                    i === idx ? { ...pl, period: val } : pl
                  ),
                }))
              }
            />
          </div>
          <CmsTextField
            label="Plan Subtitle"
            multiline
            value={plan.subtitle}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                pricingPlans: p.pricingPlans.map((pl, i) =>
                  i === idx ? { ...pl, subtitle: val } : pl
                ),
              }))
            }
          />
          <CmsTextField
            label="Footer Tagline"
            value={plan.footerNote}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                pricingPlans: p.pricingPlans.map((pl, i) =>
                  i === idx ? { ...pl, footerNote: val } : pl
                ),
              }))
            }
          />
          <CmsTextField
            label="Included Features (one per line)"
            multiline
            value={plan.features.join('\n')}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                pricingPlans: p.pricingPlans.map((pl, i) =>
                  i === idx
                    ? {
                        ...pl,
                        features: val
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      }
                    : pl
                ),
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId === 'faq-header') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="FAQ Heading"
            value={content.faqHeader.title}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                faqHeader: { ...p.faqHeader, title: val },
              }))
            }
          />
          <CmsTextField
            label="Card Title Prefix"
            value={content.faqHeader.cardTitlePrefix}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                faqHeader: { ...p.faqHeader, cardTitlePrefix: val },
              }))
            }
          />
          <CmsTextField
            label="Card Highlight Words"
            value={content.faqHeader.cardTitleHighlight}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                faqHeader: { ...p.faqHeader, cardTitleHighlight: val },
              }))
            }
          />
          <CmsTextField
            label="Card Subtitle"
            value={content.faqHeader.cardSubtitle}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                faqHeader: { ...p.faqHeader, cardSubtitle: val },
              }))
            }
          />
          <CmsImageField
            label="FAQ Photo Card"
            value={content.faqHeader.cardImage}
            defaultUrl={DEFAULT_SITE_CONTENT.faqHeader.cardImage}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                faqHeader: { ...p.faqHeader, cardImage: url },
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId.startsWith('faq:')) {
      const idx = Number(editingCardId.split(':')[1]);
      const faq = content.faqs[idx];
      if (!faq) return null;
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Question"
            value={faq.question}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                faqs: p.faqs.map((f, i) => (i === idx ? { ...f, question: val } : f)),
              }))
            }
          />
          <CmsTextField
            label="Answer"
            multiline
            value={faq.answer}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                faqs: p.faqs.map((f, i) => (i === idx ? { ...f, answer: val } : f)),
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId.startsWith('leader:')) {
      const idx = Number(editingCardId.split(':')[1]);
      const leader = content.aboutPage.leaders[idx];
      if (!leader) return null;
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Full Name"
            value={leader.name}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                aboutPage: {
                  ...p.aboutPage,
                  leaders: p.aboutPage.leaders.map((l, i) =>
                    i === idx ? { ...l, name: val } : l
                  ),
                },
              }))
            }
          />
          <CmsTextField
            label="Title / Role (e.g. Founder or Director & CMO)"
            value={leader.role}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                aboutPage: {
                  ...p.aboutPage,
                  leaders: p.aboutPage.leaders.map((l, i) =>
                    i === idx ? { ...l, role: val } : l
                  ),
                },
              }))
            }
          />
          <CmsTextField
            label="Introduction Bio (shown inside glass reveal)"
            multiline
            value={leader.bio}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                aboutPage: {
                  ...p.aboutPage,
                  leaders: p.aboutPage.leaders.map((l, i) =>
                    i === idx ? { ...l, bio: val } : l
                  ),
                },
              }))
            }
          />
          <CmsTextField
            label="Focus Area"
            value={leader.focusArea}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                aboutPage: {
                  ...p.aboutPage,
                  leaders: p.aboutPage.leaders.map((l, i) =>
                    i === idx ? { ...l, focusArea: val } : l
                  ),
                },
              }))
            }
          />
          <CmsImageField
            label="Studio Portrait Image"
            value={leader.image}
            defaultUrl={DEFAULT_SITE_CONTENT.aboutPage.leaders[idx]?.image}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                aboutPage: {
                  ...p.aboutPage,
                  leaders: p.aboutPage.leaders.map((l, i) =>
                    i === idx ? { ...l, image: url } : l
                  ),
                },
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId === 'about-story') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="About Hero Muted Line"
            value={content.aboutPage.headingMuted}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                aboutPage: { ...p.aboutPage, headingMuted: val },
              }))
            }
          />
          <CmsTextField
            label="About Hero Bold Line"
            value={content.aboutPage.headingStrong}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                aboutPage: { ...p.aboutPage, headingStrong: val },
              }))
            }
          />
          <CmsTextField
            label="Story Section Heading"
            value={content.aboutPage.storyTitle}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                aboutPage: { ...p.aboutPage, storyTitle: val },
              }))
            }
          />
          <CmsTextField
            label="Founder Statement Quote"
            multiline
            value={content.aboutPage.founderQuote}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                aboutPage: { ...p.aboutPage, founderQuote: val },
              }))
            }
          />
          <div className="space-y-3 pt-2 border-t border-black/[0.06]">
            <p className="text-[12px] font-semibold text-[#111111]">Story Pillars</p>
            {content.aboutPage.storyPillars.map((pillar, idx) => (
              <div key={pillar.number} className="space-y-2 p-2.5 rounded-lg bg-[#FAFAFB]">
                <CmsTextField
                  label={`Pillar ${pillar.number} Title`}
                  value={pillar.title}
                  onChange={(val) =>
                    updateContent((p) => ({
                      ...p,
                      aboutPage: {
                        ...p.aboutPage,
                        storyPillars: p.aboutPage.storyPillars.map((sp, i) =>
                          i === idx ? { ...sp, title: val } : sp
                        ),
                      },
                    }))
                  }
                />
                <CmsTextField
                  label="Description"
                  multiline
                  value={pillar.description}
                  onChange={(val) =>
                    updateContent((p) => ({
                      ...p,
                      aboutPage: {
                        ...p.aboutPage,
                        storyPillars: p.aboutPage.storyPillars.map((sp, i) =>
                          i === idx ? { ...sp, description: val } : sp
                        ),
                      },
                    }))
                  }
                />
              </div>
            ))}
          </div>
          <div className="space-y-3 pt-2 border-t border-black/[0.06]">
            <p className="text-[12px] font-semibold text-[#111111]">About Highlights</p>
            {content.aboutPage.highlights.map((hl, idx) => (
              <div key={idx} className="grid grid-cols-3 gap-2">
                <CmsTextField
                  label="Stat"
                  value={hl.value}
                  onChange={(val) =>
                    updateContent((p) => ({
                      ...p,
                      aboutPage: {
                        ...p.aboutPage,
                        highlights: p.aboutPage.highlights.map((h, i) =>
                          i === idx ? { ...h, value: val } : h
                        ),
                      },
                    }))
                  }
                />
                <div className="col-span-2">
                  <CmsTextField
                    label="Label"
                    value={hl.label}
                    onChange={(val) =>
                      updateContent((p) => ({
                        ...p,
                        aboutPage: {
                          ...p.aboutPage,
                          highlights: p.aboutPage.highlights.map((h, i) =>
                            i === idx ? { ...h, label: val } : h
                          ),
                        },
                      }))
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (editingCardId === 'shop-header') {
      const canDeleteCategory = content.shopPage.categories.length > 1;
      const handleCreateCategory = () => {
        const cleanLabel = newCategoryLabel.trim();
        if (!cleanLabel) return;
        const id = createCategoryId(cleanLabel, content.shopPage.categories);
        const nextCat = {
          id,
          number: String(content.shopPage.categories.length + 1).padStart(2, '0'),
          label: cleanLabel,
          description:
            newCategoryDesc.trim() ||
            `Curated ${cleanLabel.toLowerCase()} essentials from Gallery Sports®.`,
        };
        updateContent((p) => ({
          ...p,
          shopPage: {
            ...p.shopPage,
            categories: upsertCategoryInContent(p.shopPage.categories, nextCat),
          },
        }));
        setNewCategoryLabel('');
        setNewCategoryDesc('');
      };

      return (
        <div className="space-y-4">
          <CmsTextField
            label="Shop Page Title"
            value={content.shopPage.title}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                shopPage: { ...p.shopPage, title: val },
              }))
            }
          />

          {/* Add New Category Card */}
          <div className="rounded-xl border border-dashed border-black/15 bg-[#FAFAFB] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[#111111]">
                Add New Product Category
              </span>
              <span className="text-[11px] text-[#6B7280] tabular-nums">
                {content.shopPage.categories.length} active
              </span>
            </div>
            <input
              type="text"
              data-testid="new-category-label-input"
              aria-label="New category name"
              placeholder="Category name (e.g. Padel Shoes, Bags)"
              value={newCategoryLabel}
              onChange={(e) => setNewCategoryLabel(e.target.value)}
              className="w-full h-9 rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
            />
            <input
              type="text"
              data-testid="new-category-desc-input"
              aria-label="New category description"
              placeholder="Short description (optional)"
              value={newCategoryDesc}
              onChange={(e) => setNewCategoryDesc(e.target.value)}
              className="w-full h-9 rounded-lg border border-black/[0.1] bg-white px-3 text-[13px] text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
            />
            <button
              type="button"
              data-testid="add-category-btn"
              disabled={!newCategoryLabel.trim()}
              onClick={handleCreateCategory}
              className="w-full h-9 rounded-lg bg-[#111111] hover:bg-[#FFFE54] disabled:opacity-45 disabled:hover:bg-[#111111] disabled:hover:text-white text-white hover:text-[#111111] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Category</span>
            </button>
          </div>

          <div className="space-y-3">
            {content.shopPage.categories.map((cat, idx) => {
              const assignedCount = content.shopPage.products.filter(
                (p) => p.category === cat.id
              ).length;
              return (
                <div
                  key={cat.id}
                  data-testid={`cms-category-row-${cat.id}`}
                  className="space-y-2 p-3 rounded-xl border border-black/[0.08] bg-[#FAFAFB]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold text-[#374151] uppercase tracking-[0.06em] tabular-nums">
                      Category {cat.number} · {assignedCount} product
                      {assignedCount === 1 ? '' : 's'}
                    </span>
                    <button
                      type="button"
                      data-testid={`delete-category-${cat.id}`}
                      disabled={!canDeleteCategory}
                      title={
                        canDeleteCategory
                          ? assignedCount > 0
                            ? 'Delete category and move its products to the first remaining category'
                            : 'Delete category'
                          : 'At least one category must remain'
                      }
                      onClick={() =>
                        updateContent((p) => {
                          const updated = deleteCategoryFromContent(
                            p.shopPage.categories,
                            p.shopPage.products,
                            cat.id
                          );
                          return {
                            ...p,
                            shopPage: {
                              ...p.shopPage,
                              categories: updated.categories,
                              products: updated.products,
                            },
                          };
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                  <CmsTextField
                    label="Title"
                    value={cat.label}
                    onChange={(val) =>
                      updateContent((p) => ({
                        ...p,
                        shopPage: {
                          ...p.shopPage,
                          categories: p.shopPage.categories.map((c, i) =>
                            i === idx ? { ...c, label: val } : c
                          ),
                        },
                      }))
                    }
                  />
                  <CmsTextField
                    label="Description"
                    multiline
                    value={cat.description}
                    onChange={(val) =>
                      updateContent((p) => ({
                        ...p,
                        shopPage: {
                          ...p.shopPage,
                          categories: p.shopPage.categories.map((c, i) =>
                            i === idx ? { ...c, description: val } : c
                          ),
                        },
                      }))
                    }
                  />
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (editingCardId.startsWith('product:')) {
      const productId = editingCardId.slice('product:'.length);
      const product = content.shopPage.products.find((p) => p.id === productId);
      if (!product) return null;

      const patchProduct = (patch: Partial<ShopProduct>) => {
        const nextProduct = { ...product, ...patch };
        updateContent((prev) => ({
          ...prev,
          shopPage: {
            ...prev.shopPage,
            products: upsertProductInContent(prev.shopPage.products, nextProduct),
          },
        }));
      };

      const defaultProd = DEFAULT_SITE_CONTENT.shopPage.products.find(
        (p) => p.id === productId
      );

      const handleVariantLabelChange = (idx: number, nextLabel: string) => {
        const oldLabel = product.variants[idx];
        const nextVariants = product.variants.map((v, i) => (i === idx ? nextLabel : v));
        const nextVariantPrices: Record<string, number> = { ...(product.variantPrices ?? {}) };
        if (oldLabel && nextLabel && oldLabel !== nextLabel) {
          const oldPrice = resolveProductPrice(product, oldLabel);
          delete nextVariantPrices[oldLabel];
          nextVariantPrices[nextLabel] = oldPrice;
        }
        patchProduct({
          variants: nextVariants,
          variantPrices: nextVariantPrices,
        });
      };

      const handleVariantPriceChange = (idx: number, nextPriceVal: number) => {
        const variantLabel = product.variants[idx];
        if (!variantLabel) return;
        const safePrice = Number.isFinite(nextPriceVal) && nextPriceVal >= 0 ? nextPriceVal : 0;
        const nextVariantPrices: Record<string, number> = {
          ...(product.variantPrices ?? {}),
          [variantLabel]: safePrice,
        };
        patchProduct({
          variantPrices: nextVariantPrices,
          ...(idx === 0 ? { price: safePrice } : {}),
        });
      };

      const handleAddVariantOption = () => {
        let candidate = `Option ${product.variants.length + 1}`;
        let n = product.variants.length + 1;
        while (product.variants.includes(candidate)) {
          n += 1;
          candidate = `Option ${n}`;
        }
        const nextVariantPrices: Record<string, number> = {
          ...(product.variantPrices ?? {}),
          [candidate]: product.price,
        };
        patchProduct({
          variants: [...product.variants, candidate],
          variantPrices: nextVariantPrices,
        });
      };

      const handleRemoveVariantOption = (idx: number) => {
        if (product.variants.length <= 1) return;
        const removedLabel = product.variants[idx];
        const nextVariants = product.variants.filter((_, i) => i !== idx);
        const nextVariantPrices: Record<string, number> = { ...(product.variantPrices ?? {}) };
        if (removedLabel) {
          delete nextVariantPrices[removedLabel];
        }
        patchProduct({
          variants: nextVariants,
          variantPrices: nextVariantPrices,
        });
      };

      const handleSpecChange = (idx: number, nextVal: string) => {
        const nextSpecs = product.specs.map((s, i) => (i === idx ? nextVal : s));
        patchProduct({ specs: nextSpecs });
      };

      const handleAddSpec = () => {
        patchProduct({ specs: [...product.specs, 'New product feature'] });
      };

      const handleRemoveSpec = (idx: number) => {
        patchProduct({ specs: product.specs.filter((_, i) => i !== idx) });
      };

      const hasKnownCategory = content.shopPage.categories.some(
        (c) => c.id === product.category
      );

      return (
        <div className="space-y-4">
          <CmsTextField
            label="Product Name"
            value={product.name}
            onChange={(val) => patchProduct({ name: val })}
          />
          <div className="grid grid-cols-2 gap-3">
            <CmsNumberField
              label="Base Price (৳)"
              value={product.price}
              onChange={(val) => patchProduct({ price: val })}
            />
            <div>
              <label
                htmlFor={`product-cat-${product.id}`}
                className="block text-[12px] font-medium text-[#374151] mb-1.5"
              >
                Category
              </label>
              <select
                id={`product-cat-${product.id}`}
                data-testid="cms-product-category-select"
                value={product.category}
                onChange={(e) =>
                  patchProduct({ category: e.target.value as ShopCategoryId })
                }
                className="w-full h-9 rounded-lg border border-black/[0.1] bg-[#FAFAFB] px-2.5 text-[13px] text-[#111111]"
              >
                {!hasKnownCategory && (
                  <option value={product.category}>{product.category}</option>
                )}
                {content.shopPage.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.number}. {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <CmsTextField
              label="Edition Label"
              value={product.edition}
              onChange={(val) => patchProduct({ edition: val })}
            />
            <div>
              <label
                htmlFor={`product-stock-${product.id}`}
                className="block text-[12px] font-medium text-[#374151] mb-1.5"
              >
                Stock Units (0 = Stock Out)
              </label>
              <input
                id={`product-stock-${product.id}`}
                data-testid="cms-product-stock-input"
                type="number"
                min={0}
                step={1}
                value={product.stock ?? 10}
                onChange={(e) => {
                  const rawVal = Number(e.target.value);
                  const cleanUnits =
                    Number.isFinite(rawVal) && rawVal >= 0 ? Math.floor(rawVal) : 0;
                  patchProduct({ stock: cleanUnits });
                }}
                className="w-full h-9 rounded-lg border border-black/[0.1] bg-[#FAFAFB] px-3 text-[13px] text-[#111111] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
              />
            </div>
          </div>

          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFB] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[12px] font-medium text-[#374151]">
              Storefront Stock Status
            </span>
            <span
              data-testid="cms-product-stock-preview"
              className="inline-flex items-center gap-2 text-[12.5px] font-semibold"
            >
              <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    isProductInStock(product) ? 'bg-emerald-400' : 'bg-red-400'
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                    isProductInStock(product) ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />
              </span>
              <span className={isProductInStock(product) ? 'text-emerald-700' : 'text-red-600'}>
                {isProductInStock(product)
                  ? `In Stock (${resolveProductStock(product) ?? 10} units)`
                  : 'Stock Out (0 units)'}
              </span>
            </span>
          </div>

          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFB] p-3">
            <label
              htmlFor={`product-hub-${product.id}`}
              className="block text-[12px] font-medium text-[#374151] mb-1.5"
            >
              Storage Hub Location (Admin Monitor)
            </label>
            <select
              id={`product-hub-${product.id}`}
              data-testid="cms-product-hub-select"
              value={product.hubId ?? ''}
              onChange={(e) =>
                patchProduct({ hubId: e.target.value ? e.target.value : undefined })
              }
              className="w-full h-9 rounded-lg border border-black/[0.1] bg-white px-2.5 text-[13px] text-[#111111]"
            >
              <option value="">Unassigned Hub</option>
              {(content.shopPage.hubs && content.shopPage.hubs.length > 0
                ? content.shopPage.hubs
                : DEFAULT_HUBS
              ).map((hub) => (
                <option key={hub.id} value={hub.id}>
                  {hub.name} ({hub.city})
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-black/[0.08] bg-[#FAFAFB] px-3.5 py-3 cursor-pointer select-none hover:bg-[#F3F4F6] transition-colors">
            <input
              type="checkbox"
              data-testid="cms-product-featured-checkbox"
              checked={Boolean(product.featured)}
              onChange={(e) => patchProduct({ featured: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-black/25 accent-[#01233E] cursor-pointer shrink-0"
            />
            <div>
              <span className="block text-[12.5px] font-medium text-[#111111]">
                Featured Product (Landing Page Slider)
              </span>
              <span className="block text-[11px] text-[#6B7280]">
                Tick to showcase this product inside the Landing Page featured slider.
              </span>
            </div>
          </label>

          {/* Structured Options / Sizes with Individual Prices */}
          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFB] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#374151]">
                Options / Sizes & Option Pricing (৳)
              </span>
              <button
                type="button"
                data-testid="add-variant-option-btn"
                onClick={handleAddVariantOption}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#111111] hover:bg-[#FFFE54] text-white hover:text-[#111111] text-[11px] font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add Option</span>
              </button>
            </div>
            <div className="space-y-2">
              {product.variants.map((variant, idx) => {
                const optionPrice = resolveProductPrice(product, variant);
                return (
                  <div
                    key={idx}
                    data-testid={`cms-variant-row-${idx}`}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      aria-label={`Option ${idx + 1} label`}
                      placeholder="Size / Pack (e.g. 6-Pack)"
                      value={variant}
                      onChange={(e) => handleVariantLabelChange(idx, e.target.value)}
                      className="flex-1 min-w-0 h-8 rounded-md border border-black/[0.1] bg-white px-2.5 text-[12.5px] text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                    />
                    <div className="relative w-24 shrink-0">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[12px] text-[#6B7280] pointer-events-none">
                        ৳
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        aria-label={`Option ${idx + 1} price`}
                        value={optionPrice}
                        onChange={(e) =>
                          handleVariantPriceChange(idx, Number(e.target.value))
                        }
                        className="w-full h-8 rounded-md border border-black/[0.1] bg-white pl-6 pr-2 text-[12.5px] text-[#111111] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove option ${idx + 1}`}
                      disabled={product.variants.length <= 1}
                      onClick={() => handleRemoveVariantOption(idx)}
                      className="w-8 h-8 rounded-md border border-black/[0.08] bg-white hover:bg-red-50 text-[#6B7280] hover:text-red-600 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <CmsTextField
            label="Description"
            multiline
            value={product.description}
            onChange={(val) => patchProduct({ description: val })}
          />

          {/* Editable Checkmark Features (Specs) */}
          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFB] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#374151]">
                Product Features (✓ Checkmark List)
              </span>
              <button
                type="button"
                data-testid="add-product-feature-btn"
                onClick={handleAddSpec}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#111111] hover:bg-[#FFFE54] text-white hover:text-[#111111] text-[11px] font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add Feature</span>
              </button>
            </div>
            {product.specs.length === 0 ? (
              <p className="text-[11.5px] text-[#6B7280]">
                No features added yet. Click &ldquo;Add Feature&rdquo; to display ✓ bullet points.
              </p>
            ) : (
              <div className="space-y-2">
                {product.specs.map((spec, idx) => (
                  <div
                    key={idx}
                    data-testid={`cms-spec-row-${idx}`}
                    className="flex items-center gap-2"
                  >
                    <Check className="w-3.5 h-3.5 text-[#01233E] shrink-0" />
                    <input
                      type="text"
                      aria-label={`Product feature ${idx + 1}`}
                      placeholder="e.g. 0.6mm shock absorption layer"
                      value={spec}
                      onChange={(e) => handleSpecChange(idx, e.target.value)}
                      className="flex-1 min-w-0 h-8 rounded-md border border-black/[0.1] bg-white px-2.5 text-[12.5px] text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                    />
                    <button
                      type="button"
                      aria-label={`Remove feature ${idx + 1}`}
                      onClick={() => handleRemoveSpec(idx)}
                      className="w-8 h-8 rounded-md border border-black/[0.08] bg-white hover:bg-red-50 text-[#6B7280] hover:text-red-600 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <CmsImageField
            label="Product Showcase Photo"
            recommendedSize="Recommended: 800 × 1000 px (4:5)"
            value={product.image}
            defaultUrl={defaultProd?.image}
            onChange={(url) => {
              if (defaultProd && url === defaultProd.image) {
                patchProduct({
                  image: url,
                  objectPosition: defaultProd.objectPosition,
                  imageTransform: defaultProd.imageTransform,
                });
              } else {
                patchProduct({
                  image: url,
                  objectPosition: 'center center',
                  imageTransform: undefined,
                });
              }
            }}
          />

          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFB] p-3 flex items-center justify-between gap-3">
            <div>
              <span className="block text-[12px] font-medium text-[#374151]">
                Image Framing
              </span>
              <span className="block text-[11px] text-[#6B7280]">
                Switch to Fit Full Image if your photo gets cropped at the edges.
              </span>
            </div>
            <div className="inline-flex rounded-lg border border-black/[0.1] bg-white p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => patchProduct({ imageFit: 'cover' })}
                className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                  (product.imageFit ?? 'cover') === 'cover'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#4B5563] hover:text-[#111111]'
                }`}
              >
                Fill 4:5
              </button>
              <button
                type="button"
                onClick={() => patchProduct({ imageFit: 'contain' })}
                className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                  product.imageFit === 'contain'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#4B5563] hover:text-[#111111]'
                }`}
              >
                Fit Full
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-black/[0.06] flex justify-end">
            <button
              type="button"
              onClick={() => {
                updateContent((prev) => ({
                  ...prev,
                  shopPage: {
                    ...prev.shopPage,
                    products: deleteProductFromContent(
                      prev.shopPage.products,
                      product.id
                    ),
                  },
                }));
                setEditingCardId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-[12px] font-medium cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove Product
            </button>
          </div>
        </div>
      );
    }

    if (editingCardId === 'company-logo') {
      return (
        <div className="space-y-4">
          <CmsImageField
            label="Header Navbar Logo Image"
            value={content.global.brandLogoUrl}
            defaultUrl=""
            isLogo
            allowClear
            previewBg="dark"
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                global: { ...p.global, brandLogoUrl: url },
              }))
            }
          />
          <div className="rounded-xl border border-black/[0.08] bg-[#FFFBEB] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[12px] text-[#374151]">
              Want a different logo on the white footer?
            </span>
            <button
              type="button"
              onClick={() => setEditingCardId('footer-logo')}
              className="px-2.5 py-1 rounded-lg bg-[#FFFE54] hover:bg-[#FFFF7A] border border-black/15 text-[11.5px] font-semibold text-[#111111] shrink-0 cursor-pointer"
            >
              Edit Footer Logo
            </button>
          </div>
          <div className="space-y-3 pt-2 border-t border-black/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-semibold text-[#111111]">
                Browser Tab Icon &amp; Title
              </p>
              <div
                data-testid="cms-browser-tab-preview"
                className="inline-flex items-center gap-1.5 rounded-t-md border border-black/[0.1] bg-[#F3F4F6] px-2.5 py-1 max-w-[230px]"
              >
                <img
                  src={resolveBrowserFaviconUrl(content.global)}
                  alt="Browser tab icon preview"
                  referrerPolicy="no-referrer"
                  className="w-3.5 h-3.5 object-contain shrink-0 rounded-[2px]"
                />
                <span className="text-[11px] font-medium text-[#111111] truncate">
                  {resolveBrowserTabTitle(content.global)}
                </span>
              </div>
            </div>
            <CmsImageField
              label="Browser Tab Icon (Favicon)"
              value={content.global.faviconUrl ?? ''}
              defaultUrl=""
              isLogo
              allowClear
              previewBg="light"
              onChange={(url) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, faviconUrl: url },
                }))
              }
            />
            <CmsTextField
              label="Browser Tab Title"
              value={content.global.siteTitle ?? ''}
              placeholder={`${content.global.brandName || 'Gallery Sports'}® — Sports Club & Pro Shop`}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, siteTitle: val },
                }))
              }
            />
          </div>
          <CmsToggleField
            label="Show Brand Name Text Beside Navbar Logo"
            hint="Disable if your uploaded logo image already includes the company name"
            checked={content.global.showBrandTextWithLogo}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                global: { ...p.global, showBrandTextWithLogo: val },
              }))
            }
          />
          <CmsTextField
            label="Company / Brand Name"
            value={content.global.brandName}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                global: { ...p.global, brandName: val },
              }))
            }
          />
          <div className="space-y-2.5 pt-2 border-t border-black/[0.06]">
            <p className="text-[12px] font-semibold text-[#111111]">Navigation Menu Labels</p>
            <div className="grid grid-cols-2 gap-3">
              <CmsTextField
                label="Home Link Label"
                value={content.global.navHomeLabel}
                onChange={(val) =>
                  updateContent((p) => ({
                    ...p,
                    global: { ...p.global, navHomeLabel: val },
                  }))
                }
              />
              <CmsTextField
                label="About Link Label"
                value={content.global.navAboutLabel}
                onChange={(val) =>
                  updateContent((p) => ({
                    ...p,
                    global: { ...p.global, navAboutLabel: val },
                  }))
                }
              />
              <CmsTextField
                label="Shop Link Label"
                value={content.global.navShopLabel}
                onChange={(val) =>
                  updateContent((p) => ({
                    ...p,
                    global: { ...p.global, navShopLabel: val },
                  }))
                }
              />
              <CmsTextField
                label="Contact Link Label"
                value={content.global.navContactLabel}
                onChange={(val) =>
                  updateContent((p) => ({
                    ...p,
                    global: { ...p.global, navContactLabel: val },
                  }))
                }
              />
            </div>
          </div>
        </div>
      );
    }

    if (editingCardId === 'footer-logo') {
      const effectiveFooterLogo =
        content.global.footerLogoUrl || content.global.brandLogoUrl;
      return (
        <div className="space-y-4">
          <CmsImageField
            label="White Footer Logo Image"
            value={content.global.footerLogoUrl}
            defaultUrl=""
            isLogo
            allowClear
            previewBg="light"
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                global: { ...p.global, footerLogoUrl: url },
              }))
            }
          />
          <p className="text-[12px] text-[#6B7280] leading-[1.5]">
            Upload a dark or contrast-friendly logo specifically for the minimal white footer without
            changing your Header Navbar logo. Leave empty to reuse the Header Navbar logo badge.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-black/[0.08] bg-[#01182c] p-3.5 space-y-2">
              <span className="block text-[10.5px] uppercase tracking-[0.06em] text-white/70 font-semibold">
                Header Preview
              </span>
              <div className="h-10 flex items-center">
                {content.global.brandLogoUrl ? (
                  <img
                    src={content.global.brandLogoUrl}
                    alt="Header logo preview"
                    className="h-7 w-auto max-w-[140px] object-contain"
                  />
                ) : (
                  <span className="text-[14px] font-semibold text-white">
                    {content.global.brandName}®
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-black/[0.08] bg-white p-3.5 space-y-2">
              <span className="block text-[10.5px] uppercase tracking-[0.06em] text-[#0A0A0A]/60 font-semibold">
                White Footer Preview
              </span>
              <div className="h-10 flex items-center">
                {content.global.footerLogoUrl ? (
                  <img
                    src={content.global.footerLogoUrl}
                    alt="Footer logo preview"
                    className="h-9 w-auto max-w-[150px] object-contain"
                  />
                ) : effectiveFooterLogo ? (
                  <span className="inline-flex items-center justify-center h-9 px-2.5 rounded-lg bg-[#01182c]">
                    <img
                      src={effectiveFooterLogo}
                      alt="Footer logo badge preview"
                      className="h-6 w-auto max-w-[130px] object-contain"
                    />
                  </span>
                ) : (
                  <span className="text-[16px] font-semibold text-[#0A0A0A]">
                    {content.global.brandName}®
                  </span>
                )}
              </div>
            </div>
          </div>

          {content.global.footerLogoUrl && (
            <button
              type="button"
              onClick={() =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, footerLogoUrl: '' },
                }))
              }
              className="w-full h-9 rounded-lg border border-black/[0.12] bg-[#FAFAFB] hover:bg-[#F3F4F6] text-[12.5px] font-medium text-[#111111] cursor-pointer"
            >
              Reset Footer Logo to Match Header Logo
            </button>
          )}
        </div>
      );
    }

    if (editingCardId === 'announcement-marquee') {
      const currentTexts =
        content.global.announcementTexts && content.global.announcementTexts.length > 0
          ? content.global.announcementTexts
          : [
              content.global.announcementText.trim() ||
                '12.12 off—Your favorite item now less.',
            ];

      const commitMarqueeTexts = (nextList: string[]) => {
        const sanitized = nextList.length > 0 ? nextList : [''];
        const firstNonEmpty = sanitized.find((t) => t.trim().length > 0) ?? '';
        updateContent((p) => ({
          ...p,
          global: {
            ...p.global,
            announcementTexts: sanitized,
            announcementText: firstNonEmpty,
          },
        }));
      };

      const previewItems = currentTexts
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      const effectivePreview =
        previewItems.length > 0
          ? previewItems
          : ['12.12 off—Your favorite item now less.'];

      return (
        <div className="space-y-4">
          <CmsToggleField
            label="Show Top Offer Marquee Above Navbar"
            hint="Display the scrolling frosted white-glass offer strip blended into the top navigation"
            checked={content.global.showAnnouncementBar}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                global: { ...p.global, showAnnouncementBar: val },
              }))
            }
          />

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[#111111]">
                Marquee Offer Texts ({currentTexts.length})
              </span>
              <button
                type="button"
                data-testid="add-marquee-text-btn"
                onClick={() => commitMarqueeTexts([...currentTexts, ''])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFE54] hover:bg-[#FFFF7A] border border-black/15 text-[11.5px] font-semibold text-[#111111] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Marquee Text</span>
              </button>
            </div>

            <div className="space-y-2">
              {currentTexts.map((textItem, idx) => (
                <div
                  key={`marquee-row-${idx}`}
                  className="flex items-center gap-1.5 rounded-xl border border-black/[0.08] bg-[#FAFAFB] p-2"
                >
                  <span className="w-5 text-center text-[11px] font-semibold text-[#6B7280] tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    aria-label={`Marquee Offer Text ${idx + 1}`}
                    value={textItem}
                    placeholder="e.g. 12.12 off—Your favorite item now less."
                    onChange={(e) => {
                      const next = currentTexts.map((item, i) =>
                        i === idx ? e.target.value : item
                      );
                      commitMarqueeTexts(next);
                    }}
                    className="flex-1 min-w-0 h-8 rounded-lg border border-black/[0.1] bg-white px-2.5 text-[12.5px] text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                  />
                  <button
                    type="button"
                    aria-label={`Move offer ${idx + 1} up`}
                    disabled={idx === 0}
                    onClick={() => {
                      const next = [...currentTexts];
                      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                      commitMarqueeTexts(next);
                    }}
                    className="w-7 h-7 rounded-md hover:bg-black/5 disabled:opacity-30 flex items-center justify-center text-[#374151] cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move offer ${idx + 1} down`}
                    disabled={idx === currentTexts.length - 1}
                    onClick={() => {
                      const next = [...currentTexts];
                      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                      commitMarqueeTexts(next);
                    }}
                    className="w-7 h-7 rounded-md hover:bg-black/5 disabled:opacity-30 flex items-center justify-center text-[#374151] cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove offer ${idx + 1}`}
                    disabled={currentTexts.length <= 1}
                    onClick={() => {
                      const next = currentTexts.filter((_, i) => i !== idx);
                      commitMarqueeTexts(next);
                    }}
                    className="w-7 h-7 rounded-md hover:bg-red-50 text-red-600 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-black/[0.08] bg-[#F7F8FA] p-3 space-y-2">
            <p className="text-[11.5px] font-medium text-[#6B7280]">
              Live White Frosted Glass Marquee Preview
            </p>
            {content.global.showAnnouncementBar ? (
              <div className="w-full rounded-lg bg-[#01233E] p-2">
                <div className="w-full h-8 rounded-md bg-white/18 backdrop-blur-md border border-white/25 text-white px-3 flex items-center gap-3 overflow-hidden">
                  {effectivePreview.map((item, idx) => (
                    <span
                      key={`${item}-${idx}`}
                      className="inline-flex items-center gap-3 whitespace-nowrap shrink-0 text-[12px] font-medium"
                    >
                      <span>{item}</span>
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-[#FFFE54] shrink-0"
                      />
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-[#6B7280]">
                Top offer marquee is currently hidden from visitors.
              </p>
            )}
          </div>
        </div>
      );
    }

    if (editingCardId === 'brand-marquee-settings') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Brand Showcase Strip Heading"
            value={content.brandMarquee.sectionLabel}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                brandMarquee: { ...p.brandMarquee, sectionLabel: val },
              }))
            }
          />
          <div className="rounded-xl border border-black/[0.08] bg-[#FAFAFB] p-3.5 space-y-2.5">
            <p className="text-[12px] font-medium text-[#111111]">
              Active Store Brands ({content.brandMarquee.brands.length})
            </p>
            <p className="text-[12px] text-[#6B7280]">
              Select any brand card in Partner Brand Logos to upload its custom PNG/SVG logo or
              rename it, or click below to add another sports brand.
            </p>
            <button
              type="button"
              onClick={handleAddNewBrand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[12px] font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add New Brand Logo
            </button>
          </div>
        </div>
      );
    }

    if (editingCardId.startsWith('brand:')) {
      const brandId = editingCardId.slice('brand:'.length);
      const brand = content.brandMarquee.brands.find((b) => b.id === brandId);
      if (!brand) return null;

      const patchBrand = (patch: Partial<PartnerBrandItem>) => {
        const nextBrand = { ...brand, ...patch };
        updateContent((prev) => ({
          ...prev,
          brandMarquee: {
            ...prev.brandMarquee,
            brands: upsertBrandInContent(prev.brandMarquee.brands, nextBrand),
          },
        }));
      };

      return (
        <div className="space-y-4">
          <CmsTextField
            label="Brand Name"
            value={brand.name}
            onChange={(val) => patchBrand({ name: val })}
          />
          <CmsImageField
            label="Brand Logo Image (Upload PNG/SVG or Paste URL)"
            value={brand.logoUrl}
            defaultUrl=""
            isLogo
            allowClear
            onChange={(url) => patchBrand({ logoUrl: url })}
          />
          <p className="text-[11.5px] text-[#6B7280]">
            Leave logo image empty to use the crisp built-in vector mark/wordmark for this brand.
            Uploading any PNG or SVG logo replaces the mark across both the Landing strip and Shop.
          </p>

          <div className="pt-3 border-t border-black/[0.06] flex justify-end">
            <button
              type="button"
              onClick={() => {
                updateContent((prev) => ({
                  ...prev,
                  brandMarquee: {
                    ...prev.brandMarquee,
                    brands: deleteBrandFromContent(prev.brandMarquee.brands, brand.id),
                  },
                }));
                setEditingCardId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-[12px] font-medium cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove Brand
            </button>
          </div>
        </div>
      );
    }

    if (editingCardId === 'global-brand') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Bottom CTA Banner Headline"
            value={content.global.ctaTitle}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                global: { ...p.global, ctaTitle: val },
              }))
            }
          />
          <CmsTextField
            label="Bottom CTA Banner Subtitle"
            multiline
            value={content.global.ctaSubtitle}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                global: { ...p.global, ctaSubtitle: val },
              }))
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <CmsTextField
              label="Primary CTA Button"
              value={content.global.ctaPrimaryLabel}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, ctaPrimaryLabel: val },
                }))
              }
            />
            <CmsTextField
              label="Secondary CTA Button"
              value={content.global.ctaSecondaryLabel}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, ctaSecondaryLabel: val },
                }))
              }
            />
          </div>
          <CmsImageField
            label="Bottom CTA Banner Court Image"
            value={content.global.ctaBackgroundImage}
            defaultUrl={DEFAULT_SITE_CONTENT.global.ctaBackgroundImage}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                global: { ...p.global, ctaBackgroundImage: url },
              }))
            }
          />
          <div className="space-y-3 pt-2 border-t border-black/[0.06]">
            <p className="text-[12px] font-semibold text-[#111111]">Floating Community Card</p>
            <CmsTextField
              label="Card Copy"
              multiline
              value={content.global.ctaCardCopy}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, ctaCardCopy: val },
                }))
              }
            />
            <CmsTextField
              label="Card Button Label"
              value={content.global.ctaCardButtonLabel}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, ctaCardButtonLabel: val },
                }))
              }
            />
            <CmsImageField
              label="Card Poster Image"
              value={content.global.ctaCardImagePoster}
              defaultUrl={DEFAULT_SITE_CONTENT.global.ctaCardImagePoster}
              onChange={(url) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, ctaCardImagePoster: url },
                }))
              }
            />
          </div>
          <div className="space-y-3 pt-2 border-t border-black/[0.06]">
            <p className="text-[12px] font-semibold text-[#111111]">Footer & Social Links</p>
            <CmsImageField
              label="Footer Logo Image (White Footer)"
              value={content.global.footerLogoUrl}
              defaultUrl=""
              isLogo
              allowClear
              previewBg="light"
              onChange={(url) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, footerLogoUrl: url },
                }))
              }
            />
            <CmsTextField
              label="Footer Description"
              multiline
              value={content.global.footerDescription}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, footerDescription: val },
                }))
              }
            />
            <CmsTextField
              label="Footer Contact Email"
              value={content.global.footerEmail ?? 'gallerysportsshop@gmail.com'}
              placeholder="gallerysportsshop@gmail.com"
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, footerEmail: val },
                }))
              }
            />
            <CmsTextField
              label="Footer Copyright Notice"
              value={content.global.copyrightText}
              onChange={(val) =>
                updateContent((p) => ({
                  ...p,
                  global: { ...p.global, copyrightText: val },
                }))
              }
            />
            {content.global.socialLinks.map((social, idx) => (
              <div key={social.id} className="grid grid-cols-2 gap-2">
                <CmsTextField
                  label={`Social ${idx + 1} Name`}
                  value={social.label}
                  onChange={(val) =>
                    updateContent((p) => ({
                      ...p,
                      global: {
                        ...p.global,
                        socialLinks: p.global.socialLinks.map((s, i) =>
                          i === idx ? { ...s, label: val } : s
                        ),
                      },
                    }))
                  }
                />
                <CmsTextField
                  label="Profile URL"
                  value={social.href}
                  onChange={(val) =>
                    updateContent((p) => ({
                      ...p,
                      global: {
                        ...p.global,
                        socialLinks: p.global.socialLinks.map((s, i) =>
                          i === idx ? { ...s, href: val } : s
                        ),
                      },
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (editingCardId === 'contact-page') {
      return (
        <div className="space-y-4">
          <CmsTextField
            label="Contact Page Headline"
            value={content.contactPage.title}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                contactPage: { ...p.contactPage, title: val },
              }))
            }
          />
          <CmsTextField
            label="Form Card Title"
            value={content.contactPage.formTitle}
            onChange={(val) =>
              updateContent((p) => ({
                ...p,
                contactPage: { ...p.contactPage, formTitle: val },
              }))
            }
          />
          <CmsImageField
            label="Contact Page Portrait Image"
            value={content.contactPage.image}
            defaultUrl={DEFAULT_SITE_CONTENT.contactPage.image}
            onChange={(url) =>
              updateContent((p) => ({
                ...p,
                contactPage: { ...p.contactPage, image: url },
              }))
            }
          />
        </div>
      );
    }

    if (editingCardId.startsWith('policy:')) {
      const policyId = editingCardId.slice('policy:'.length);
      const policiesList = normalizePoliciesList(content.policies, DEFAULT_POLICIES);
      const activePolicy = policiesList.find((item) => item.id === policyId);
      if (!activePolicy) return null;
      return (
        <CmsPolicyEditorDrawer
          policy={activePolicy}
          onChange={(nextPolicy) =>
            updateContent((prev) => ({
              ...prev,
              policies: upsertPolicyInContent(
                normalizePoliciesList(prev.policies, DEFAULT_POLICIES),
                nextPolicy
              ),
            }))
          }
        />
      );
    }

    return null;
  };

  const activeCardDescriptor = allCards.find((c) => c.id === editingCardId);

  return (
    <div
      data-testid="cms-portal"
      className="min-h-screen bg-[#F7F7F8] text-[#111111] flex flex-col md:flex-row"
    >
      {/* Left Fixed Light Sidebar matching reference Design Lab architecture */}
      <aside
        className={`${
          mobileSidebarOpen ? 'flex' : 'hidden md:flex'
        } w-full md:w-[252px] shrink-0 bg-[#F7F7F8] px-3.5 py-4 flex-col justify-between border-b md:border-b-0 md:border-r border-black/[0.05]`}
      >
        <div>
          {/* Top Brand Glyph + Toggle Icon Row */}
          <div className="flex items-center justify-between px-1.5 pb-4">
            <button
              type="button"
              onClick={onBackToSite}
              aria-label="Return to website"
              className="flex items-center gap-2 text-[#111111] hover:opacity-75 transition-opacity cursor-pointer"
            >
              <Zap className="w-5 h-5 fill-[#111111]" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) {
                  setMobileSidebarOpen(false);
                } else {
                  onBackToSite();
                }
              }}
              aria-label="Toggle or exit CMS sidebar"
              className="w-7 h-7 rounded-md hover:bg-black/5 flex items-center justify-center text-[#6B7280] cursor-pointer"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Search Input with ⌘F Pill */}
          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              aria-label="Search CMS sections and fields"
              className="w-full h-9 pl-8 pr-12 rounded-lg bg-white border border-black/[0.07] text-[13px] text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-black/10"
            />
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[10px] font-medium text-[#6B7280] border border-black/[0.06]">
              ⌘ F
            </span>
          </div>

          {/* Primary Workspace Nav */}
          <nav aria-label="CMS Sections" className="space-y-0.5">
            {(
              [
                { id: 'overview', label: 'All Content', icon: CircleDot },
                { id: 'analytics', label: 'Analytics (৳)', icon: BarChart3 },
                { id: 'landing', label: 'Landing Page', icon: LayoutGrid },
                { id: 'brands', label: 'Brand Logos', icon: Award },
                { id: 'about', label: 'About & Partners', icon: Users },
                { id: 'shop', label: 'Shop Catalog', icon: ShoppingBag },
                { id: 'hubs', label: 'Hub Monitor', icon: Warehouse },
                { id: 'orders', label: 'Customer Orders', icon: Package },
                { id: 'policies', label: 'Policies & Articles', icon: FileText },
                { id: 'global', label: 'Logo, Header & Footer', icon: Globe },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isActive = sidebarArea === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSidebarArea(item.id);
                    setLandingSubtab('All Sections');
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#111111] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#4B5563] hover:bg-black/[0.04] hover:text-[#111111]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="my-3.5 border-t border-black/[0.06]" />

          {/* Secondary Utility Links */}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setSidebarArea('media')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer ${
                sidebarArea === 'media'
                  ? 'bg-white text-[#111111] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#4B5563] hover:bg-black/[0.04] hover:text-[#111111]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <ImageIcon className="w-4 h-4 shrink-0" />
                <span>Media Library</span>
              </span>
              <span className="px-1.5 py-0.5 rounded-full bg-[#EF4444] text-white text-[11px] font-medium leading-none tabular-nums">
                {allCards.filter((c) => c.hasImage).length}
              </span>
            </button>

            <button
              type="button"
              data-testid="sidebar-github-sync"
              onClick={() => {
                setSidebarArea('github');
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer ${
                sidebarArea === 'github'
                  ? 'bg-white text-[#111111] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#4B5563] hover:bg-black/[0.04] hover:text-[#111111]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <GitBranch className="w-4 h-4 shrink-0" />
                <span>GitHub Sync</span>
              </span>
              {hasUnsavedChanges && (
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-label="Unpublished changes" />
              )}
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] text-[#4B5563] hover:bg-black/[0.04] hover:text-[#111111] transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Export Backup</span>
            </button>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] text-[#4B5563] hover:bg-black/[0.04] hover:text-[#111111] transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Import JSON</span>
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="sr-only"
            />
          </div>

          <div className="my-3.5 border-t border-black/[0.06]" />

          {/* Studio Team Summary mirroring Design Lab left-bottom people list */}
          <div className="px-2">
            <div className="flex items-center justify-between text-[12px] font-medium text-[#6B7280] mb-2">
              <span>{content.global.brandName}® Studio</span>
              <button
                type="button"
                onClick={handleAddNewProduct}
                title="Quick add shop product"
                aria-label="Quick add shop product"
                className="w-5 h-5 rounded hover:bg-black/5 flex items-center justify-center text-[#111111] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5">
              {content.aboutPage.leaders.map((leader, i) => (
                <button
                  key={leader.id}
                  type="button"
                  onClick={() => {
                    setSidebarArea('about');
                    setEditingCardId(`leader:${i}`);
                  }}
                  className="w-full flex items-center justify-between px-1.5 py-1 rounded-md hover:bg-black/[0.04] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <img
                      src={leader.image}
                      alt={leader.name}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover object-top shrink-0"
                    />
                    <span className="text-[12.5px] text-[#374151] truncate">
                      {leader.name}
                    </span>
                  </span>
                  <span className="flex items-end gap-[1.5px] h-2.5 shrink-0" aria-hidden="true">
                    <span className="w-[2px] h-1 bg-[#16A34A] rounded-xs" />
                    <span className="w-[2px] h-1.5 bg-[#16A34A] rounded-xs" />
                    <span className="w-[2px] h-2.5 bg-[#16A34A] rounded-xs" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Exit Control */}
        <div className="pt-4 mt-4 border-t border-black/[0.06] hidden md:block">
          <button
            type="button"
            onClick={onBackToSite}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] text-[#4B5563] hover:bg-white hover:text-[#111111] transition-all cursor-pointer"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Back to Live Site</span>
          </button>
        </div>
      </aside>

      {/* Main White Rounded Panel matching Design Lab Canvas */}
      <div className="flex-1 bg-white md:my-2 md:mr-2 md:rounded-2xl border border-black/[0.07] flex flex-col min-w-0 overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        {/* Top Workspace Header Bar */}
        <header className="px-4 sm:px-7 pt-4 sm:pt-5 pb-3.5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              aria-label="Toggle CMS menu"
              className="md:hidden w-8 h-8 rounded-lg border border-black/[0.08] hover:bg-black/5 flex items-center justify-center text-[#374151] shrink-0 cursor-pointer"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              aria-label="Back to website"
              className="hidden md:flex w-7 h-7 rounded-lg hover:bg-black/5 items-center justify-center text-[#374151] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-8 h-8 rounded-lg bg-[#0A0A0A] text-[#FFFE54] flex items-center justify-center font-bold text-[14px] shrink-0">
              {(typeof content.global?.brandName === 'string'
                ? content.global.brandName.trim().charAt(0).toUpperCase()
                : '') || 'G'}
            </div>
            <h1 className="text-[18px] sm:text-[20px] font-medium tracking-[-0.02em] text-[#111111] truncate">
              {(typeof content.global?.brandName === 'string' && content.global.brandName.trim()
                ? content.global.brandName.trim()
                : 'Gallery Sports')}
              ® Studio
            </h1>
            {adminEmail && (
              <span
                data-testid="cms-admin-badge"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F3F4F6] text-[#374151] text-[11.5px] font-medium border border-black/[0.06] whitespace-nowrap"
              >
                <Lock className="w-3 h-3 text-[#16A34A]" />
                <span>{adminEmail}</span>
              </span>
            )}
            {importStatus && (
              <span className="px-2.5 py-0.5 rounded-full bg-green-50 text-green-700 text-[11.5px] font-medium whitespace-nowrap">
                {importStatus}
              </span>
            )}
            {storageError && (
              <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 text-[11.5px] font-medium whitespace-nowrap">
                {storageError}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {confirmReset ? (
              <div className="flex items-center gap-1.5 bg-red-50 px-2.5 py-1 rounded-lg border border-red-200 whitespace-nowrap shrink-0">
                <span className="text-[12px] text-red-700">Revert edits?</span>
                <button
                  type="button"
                  onClick={() => {
                    resetContent();
                    setConfirmReset(false);
                    setEditingCardId(null);
                  }}
                  className="px-2 py-0.5 rounded bg-red-600 text-white text-[11.5px] font-medium cursor-pointer whitespace-nowrap"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-0.5 rounded bg-white text-[#374151] text-[11.5px] cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border border-black/[0.08] bg-white hover:bg-[#FAFAFB] text-[12px] sm:text-[12.5px] font-medium text-[#4B5563] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Revert Changes</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleAddNewBrand}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border border-black/[0.1] bg-white hover:bg-[#FAFAFB] text-[#0A0A0A] text-[12px] sm:text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add Brand</span>
            </button>

            <button
              type="button"
              onClick={handleAddNewProduct}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border border-black/[0.1] bg-white hover:bg-[#FAFAFB] text-[#0A0A0A] text-[12px] sm:text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add Product</span>
            </button>

            <button
              type="button"
              data-testid="copy-updated-code-btn"
              onClick={handleCopyUpdatedCode}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border border-black/[0.12] bg-white hover:bg-[#FAFAFB] text-[#111111] text-[12px] sm:text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedCode ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0 text-[#16A34A]" />
                  <span>Copied Code!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>Copy Updated Code</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="publish-live-site-btn"
              disabled={publishStatus.kind === 'loading'}
              onClick={handlePublishToLiveSite}
              className="inline-flex items-center gap-1.5 h-8 px-3 sm:px-3.5 rounded-lg bg-[#FFFE54] hover:bg-[#FFFF7A] disabled:opacity-60 disabled:cursor-not-allowed text-[#0A0A0A] text-[12px] sm:text-[12.5px] font-semibold border border-black/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {publishStatus.kind === 'loading' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                  <span>Publishing...</span>
                </>
              ) : (
                <>
                  <Rocket className="w-3.5 h-3.5 shrink-0" />
                  <span>Publish to Live Site</span>
                </>
              )}
            </button>

            {onLockPortal && (
              <button
                type="button"
                data-testid="lock-cms-btn"
                onClick={onLockPortal}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg border border-black/[0.12] bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#111111] text-[12px] sm:text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Lock CMS</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 h-8 px-3 sm:px-3.5 rounded-lg bg-[#111111] hover:bg-[#01233E] text-white text-[12px] sm:text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>Preview Live</span>
            </button>
          </div>
        </header>

        {/* Global Publish Status Banner */}
        {publishStatus.kind !== 'idle' && sidebarArea !== 'github' && (
          <div className="px-4 sm:px-7 pt-1 pb-2">
            <div
              role="status"
              aria-live="polite"
              data-testid="topbar-publish-status"
              className={`rounded-xl px-4 py-2.5 border text-[12.5px] flex flex-wrap items-center justify-between gap-2 ${
                publishStatus.kind === 'loading'
                  ? 'bg-blue-50 border-blue-200 text-blue-900'
                  : publishStatus.kind === 'success'
                  ? 'bg-green-50 border-green-200 text-green-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {publishStatus.kind === 'loading' ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0 text-blue-700" />
                ) : publishStatus.kind === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-green-700" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
                )}
                <span className="font-medium">{publishStatus.message}</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {publishStatus.kind === 'success' && publishStatus.result && (
                  <a
                    href={publishStatus.result.commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] underline font-medium"
                  >
                    <span>View Commit</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {publishStatus.kind === 'error' && (
                  <button
                    type="button"
                    onClick={() => setSidebarArea('github')}
                    className="px-2.5 py-1 rounded-md bg-white border border-red-200 text-[11.5px] font-medium text-red-800 hover:bg-red-100/50 cursor-pointer"
                  >
                    GitHub Settings
                  </button>
                )}
                {publishStatus.kind !== 'loading' && (
                  <button
                    type="button"
                    aria-label="Dismiss publish status"
                    onClick={() => setPublishStatus({ kind: 'idle' })}
                    className="p-1 rounded hover:bg-black/5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Horizontal Sub-Tabs Bar matching Overview | Tasks | Projects | Workload | Team */}
        <div className="px-5 sm:px-7 border-b border-black/[0.07] flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'overview', label: 'Overview', icon: Eye },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'landing', label: 'Landing Page', icon: Layers },
              { id: 'brands', label: 'Brand Logos', icon: Award },
              { id: 'about', label: 'About & Partners', icon: Users },
              { id: 'shop', label: 'Shop Products', icon: Tag },
              { id: 'hubs', label: 'Hub Monitor', icon: Warehouse },
              { id: 'orders', label: 'Customer Orders', icon: Package },
              { id: 'policies', label: 'Policies', icon: FileText },
              { id: 'global', label: 'Logo & Footer', icon: Globe },
              { id: 'media', label: 'All Images', icon: Sparkles },
              { id: 'github', label: 'GitHub Sync', icon: GitBranch },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = sidebarArea === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`cms-top-tab-${tab.id}`}
                onClick={() => {
                  setSidebarArea(tab.id);
                  setLandingSubtab('All Sections');
                }}
                className={`inline-flex items-center gap-1.5 py-3 text-[13px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#111111] text-[#111111] font-medium'
                    : 'border-transparent text-[#6B7280] hover:text-[#111111]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Filter Chips & View Mode Bar */}
        {sidebarArea !== 'github' &&
          sidebarArea !== 'orders' &&
          sidebarArea !== 'analytics' &&
          sidebarArea !== 'hubs' && (
          <div className="px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {sidebarArea === 'landing' && (
                <div className="relative">
                  <select
                    aria-label="Filter landing section"
                    value={landingSubtab}
                    onChange={(e) => setLandingSubtab(e.target.value)}
                    className="appearance-none h-8 pl-3 pr-7 rounded-lg border border-black/[0.09] bg-white text-[12.5px] font-medium text-[#374151] cursor-pointer focus:outline-none"
                  >
                    {LANDING_SUBTABS.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#6B7280] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              {sidebarArea === 'shop' && (
                <button
                  type="button"
                  data-testid="manage-categories-chip"
                  onClick={() => setEditingCardId('shop-header')}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-black/[0.12] bg-[#FFFE54] hover:bg-[#FFFF7A] text-[12.5px] font-medium text-[#111111] cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Manage Categories ({content.shopPage.categories.length})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setFieldFilter((prev) =>
                    prev === 'all' ? 'media' : prev === 'media' ? 'text' : 'all'
                  )
                }
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-black/[0.09] bg-white hover:bg-[#FAFAFB] text-[12.5px] text-[#374151] cursor-pointer"
              >
                <span>
                  Filter:{' '}
                  {fieldFilter === 'all'
                    ? 'All Fields'
                    : fieldFilter === 'media'
                    ? 'With Images'
                    : 'Copy & Pricing'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#6B7280]" />
              </button>

              <button
                type="button"
                data-testid="source-status-chip"
                onClick={() => setSidebarArea('github')}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-[12.5px] cursor-pointer transition-colors ${
                  hasUnsavedChanges
                    ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100/70'
                    : 'border-black/[0.09] bg-white text-[#6B7280] hover:bg-[#FAFAFB]'
                }`}
              >
                <Activity
                  className={`w-3.5 h-3.5 ${
                    hasUnsavedChanges ? 'text-amber-600' : 'text-[#16A34A]'
                  }`}
                />
                <span>
                  {hasUnsavedChanges
                    ? 'Unpublished edits — Publish to Live Site'
                    : 'Source: src/data/siteData.ts'}
                </span>
              </button>
            </div>

            <div className="flex items-center rounded-lg border border-black/[0.09] bg-[#F7F7F8] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'text-[#6B7280] hover:text-[#111111]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'text-[#6B7280] hover:text-[#111111]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 pb-10 pt-2 space-y-8">
          {sidebarArea === 'github' ? (
            <CmsGitHubSyncPanel
              settings={githubSettings}
              content={content}
              hasUnsavedChanges={hasUnsavedChanges}
              publishStatus={publishStatus}
              copiedCode={copiedCode}
              adminToken={adminToken}
              onChangeSettings={handleChangeGitHubSettings}
              onClearToken={handleClearGitHubToken}
              onPublishToGitHub={handlePublishToLiveSite}
              onCopyUpdatedCode={handleCopyUpdatedCode}
            />
          ) : sidebarArea === 'analytics' ? (
            <CmsAnalyticsPanel
              adminToken={adminToken}
              products={content.shopPage.products}
              hubs={content.shopPage.hubs}
            />
          ) : sidebarArea === 'hubs' ? (
            <CmsHubsPanel
              hubs={content.shopPage.hubs}
              products={content.shopPage.products}
              onChangeHubsAndProducts={(nextHubs, nextProducts) =>
                updateContent((prev) => ({
                  ...prev,
                  shopPage: {
                    ...prev.shopPage,
                    hubs: nextHubs,
                    products: nextProducts,
                  },
                }))
              }
              onAssignProductHub={(productId, nextHubId) =>
                updateContent((prev) => ({
                  ...prev,
                  shopPage: {
                    ...prev.shopPage,
                    products: prev.shopPage.products.map((p) =>
                      p.id === productId ? { ...p, hubId: nextHubId } : p
                    ),
                  },
                }))
              }
              onEditProduct={(productId) => setEditingCardId(`product:${productId}`)}
            />
          ) : sidebarArea === 'orders' ? (
            <CmsOrdersPanel
              adminToken={adminToken}
              brandName={content.global.brandName}
            />
          ) : groupedCards.length === 0 ? (
            <div className="py-16 text-center rounded-2xl border border-dashed border-black/15">
              <HelpCircle className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2.5" />
              <p className="text-[15px] font-medium text-[#111111]">
                No matching sections found
              </p>
              <p className="mt-1 text-[13px] text-[#6B7280]">
                Try clearing your search or switching filters.
              </p>
            </div>
          ) : (
            groupedCards.map(([groupName, groupItems]) => (
              <section key={groupName} aria-label={groupName}>
                <div className="flex items-center gap-2.5 mb-3.5">
                  <h2 className="text-[14.5px] font-medium text-[#111111]">{groupName}</h2>
                  <span className="px-2 py-0.5 rounded-md bg-[#EFEFF1] text-[11.5px] font-medium text-[#6B7280] tabular-nums">
                    {groupItems.length}
                  </span>
                </div>

                {viewMode === 'cards' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {groupItems.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        data-testid={`cms-card-${card.id}`}
                        onClick={() => setEditingCardId(card.id)}
                        className={`rounded-xl border bg-white p-4 text-left transition-all cursor-pointer group hover:border-black/25 hover:shadow-[0_4px_16px_rgba(0,0,0,0.04)] ${
                          editingCardId === card.id
                            ? 'border-[#111111] ring-2 ring-[#FFFE54]'
                            : 'border-black/[0.08]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {card.thumbnail ? (
                            <img
                              src={card.thumbnail}
                              alt={card.title}
                              referrerPolicy="no-referrer"
                              className={`w-11 h-11 rounded-full border border-black/[0.08] shrink-0 ${
                                card.id === 'footer-logo'
                                  ? content.global.footerLogoUrl
                                    ? 'bg-white'
                                    : 'bg-[#01182c]'
                                  : card.id === 'company-logo'
                                  ? 'bg-[#01182c]'
                                  : 'bg-[#F4F6F8]'
                              } ${
                                card.isLogoThumb ? 'object-contain p-1.5' : 'object-cover'
                              }`}
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-full border border-black/[0.08] shrink-0 bg-[#111111] text-[#FFFE54] flex items-center justify-center text-[13px] font-bold">
                              {card.monogram ?? card.title.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <h3 className="text-[14.5px] font-medium text-[#111111] truncate group-hover:text-black">
                              {card.title}
                            </h3>
                            <p className="text-[12.5px] text-[#6B7280] truncate">
                              {card.subtitle}
                            </p>
                          </div>
                        </div>

                        {/* Metric & Colored Status Progress Bar matching Design Lab card anatomy */}
                        <div className="mt-4">
                          <div className="h-[5px] w-full rounded-full bg-[#EFEFF1] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${PROGRESS_BAR_CLASS[card.barColor]}`}
                              style={{ width: `${card.progressPercent}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[12px] text-[#6B7280] tabular-nums">
                            <span>{card.metricLeft}</span>
                            <span>{card.metricRight}</span>
                          </div>
                        </div>

                        {/* Live Preview Line Pill */}
                        <div className="mt-3 pt-2.5 border-t border-black/[0.05] flex items-center gap-2 text-[12.5px] text-[#4B5563]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                          <span className="truncate">{card.previewLine}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-black/[0.08] divide-y divide-black/[0.06] overflow-hidden bg-white">
                    {groupItems.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setEditingCardId(card.id)}
                        className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#FAFAFB] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {card.thumbnail ? (
                            <img
                              src={card.thumbnail}
                              alt={card.title}
                              referrerPolicy="no-referrer"
                              className={`w-9 h-9 rounded-full border border-black/[0.08] shrink-0 ${
                                card.id === 'footer-logo'
                                  ? content.global.footerLogoUrl
                                    ? 'bg-white'
                                    : 'bg-[#01182c]'
                                  : card.id === 'company-logo'
                                  ? 'bg-[#01182c]'
                                  : 'bg-[#F4F6F8]'
                              } ${
                                card.isLogoThumb ? 'object-contain p-1' : 'object-cover'
                              }`}
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full border border-black/[0.08] shrink-0 bg-[#111111] text-[#FFFE54] flex items-center justify-center text-[11px] font-bold">
                              {card.monogram ?? card.title.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-medium text-[#111111] truncate">
                              {card.title}
                            </p>
                            <p className="text-[12px] text-[#6B7280] truncate">
                              {card.previewLine}
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-md bg-[#F3F4F6] text-[12px] font-medium text-[#111111] shrink-0">
                          Edit
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            ))
          )}
        </div>
      </div>

      {/* Right Slide-Over Editor Drawer */}
      {editingCardId && activeCardDescriptor && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[2px]"
          onClick={() => setEditingCardId(null)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Edit ${activeCardDescriptor.title}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] h-full bg-white shadow-2xl border-l border-black/10 flex flex-col"
          >
            <div className="px-5 py-4 border-b border-black/[0.07] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {activeCardDescriptor.thumbnail ? (
                  <img
                    src={activeCardDescriptor.thumbnail}
                    alt={activeCardDescriptor.title}
                    referrerPolicy="no-referrer"
                    className={`w-9 h-9 rounded-full border border-black/10 shrink-0 ${
                      activeCardDescriptor.id === 'footer-logo'
                        ? content.global.footerLogoUrl
                          ? 'bg-white'
                          : 'bg-[#01182c]'
                        : activeCardDescriptor.id === 'company-logo'
                        ? 'bg-[#01182c]'
                        : 'bg-[#F4F6F8]'
                    } ${
                      activeCardDescriptor.isLogoThumb ? 'object-contain p-1' : 'object-cover'
                    }`}
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full border border-black/10 shrink-0 bg-[#111111] text-[#FFFE54] flex items-center justify-center text-[11px] font-bold">
                    {activeCardDescriptor.monogram ?? activeCardDescriptor.title.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-[#111111] truncate">
                    {activeCardDescriptor.title}
                  </p>
                  <p className="text-[12px] text-[#6B7280] truncate">
                    {activeCardDescriptor.group} • Ready to publish
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close editor drawer"
                onClick={() => setEditingCardId(null)}
                className="w-8 h-8 rounded-lg hover:bg-black/5 flex items-center justify-center text-[#374151] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">{renderDrawerContent()}</div>

            <div className="px-5 py-3.5 border-t border-black/[0.07] bg-[#FAFAFB] flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[12px] text-[#4B5563] font-medium">
                <MessageSquare className="w-3.5 h-3.5 text-[#16A34A]" />
                Preview updated — publish to save live
              </span>
              <button
                type="button"
                onClick={() => setEditingCardId(null)}
                className="px-4 py-1.5 rounded-lg bg-[#111111] hover:bg-[#FFFE54] text-white hover:text-[#111111] text-[13px] font-medium transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
