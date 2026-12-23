import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  GitBranch,
  HelpCircle,
  Images,
  LayoutGrid,
  Lock,
  Megaphone,
  Monitor,
  PlugZap,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  type AuthShowcaseConfig,
  mergeAuthShowcaseConfig,
} from '../data/authShowcaseData';
import {
  DEFAULT_HERO_SLIDE_DURATION_SECONDS,
  type HeroContent,
  MAX_HERO_SLIDES,
  type SiteContent,
  clampHeroDurationSeconds,
  resolveHeroSlideMedia,
  resolveHeroSlides,
} from '../data/cmsData';
import {
  type StoreSettingsSectionFilter,
  type SystemSubtab,
  isStorefrontOrAssetCard,
  resolveCardPlacement,
} from '../data/cmsDashboardLogic';
import type { GitHubSyncSettings } from '../data/githubSync';
import type {
  CourierCarrierId,
  CourierPublicSettings,
  LogisticsSettingsConfig,
} from '../data/orderStatusCore';
import { CmsAccordionCard } from './CmsAccordionCard';
import { CmsAuthShowcaseManager } from './CmsAuthShowcaseManager';
import { CmsCourierIntegrationSection } from './CmsCourierIntegrationSection';
import { CmsGitHubSyncPanel, PublishStatusState } from './CmsGitHubSyncPanel';
import { CmsHeroSliderManager } from './CmsHeroSliderManager';
import { CmsAnimatedProgressBar, SELVO_EASE } from './CmsMotionPrimitives';

export interface StoreSettingsCardItem {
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
  previewLine: string;
  hasImage: boolean;
  pageScope: string;
}

interface CmsSystemPanelProps {
  subtab: SystemSubtab;
  settings: GitHubSyncSettings;
  content: SiteContent;
  storeCards: readonly StoreSettingsCardItem[];
  editingCardId: string | null;
  activeStoreSection: StoreSettingsSectionFilter;
  hasUnsavedChanges: boolean;
  publishStatus: PublishStatusState;
  copiedCode: boolean;
  adminEmail?: string;
  adminToken?: string;
  logisticsSettings?: LogisticsSettingsConfig;
  onChangeSubtab?: (next: SystemSubtab) => void;
  onChangeStoreSection: (next: StoreSettingsSectionFilter) => void;
  onEditCard: (cardId: string) => void;
  onUpdateHero?: (nextHero: HeroContent) => void;
  onUpdateAuthShowcase?: (nextAuthShowcase: AuthShowcaseConfig) => void;
  onAddNewBrand: () => void;
  onSaveCarrierPublicSettings: (
    carrier: CourierCarrierId,
    next: CourierPublicSettings
  ) => void;
  onChangeSettings: (next: GitHubSyncSettings) => void;
  onClearToken: () => void;
  onPublishToGitHub: () => void;
  onCopyUpdatedCode: () => void;
  onExportJson: () => void;
  onTriggerImportJson: () => void;
  onResetContent: () => void;
  onLockPortal?: () => void;
}

type AccordionSectionId =
  | 'hero-slider'
  | 'announcement-header'
  | 'auth-showcase'
  | 'storefront-content'
  | 'integrations'
  | 'publish-sync'
  | 'backup-security';

const BAR_TONE_MAP: Record<
  StoreSettingsCardItem['barColor'],
  'mint' | 'dark' | 'amber' | 'red'
> = {
  green: 'mint',
  blue: 'dark',
  amber: 'amber',
  red: 'red',
};

export function CmsSystemPanel({
  subtab,
  settings,
  content,
  storeCards,
  editingCardId,
  activeStoreSection,
  hasUnsavedChanges,
  publishStatus,
  copiedCode,
  adminEmail,
  adminToken,
  logisticsSettings,
  onChangeSubtab,
  onChangeStoreSection,
  onEditCard,
  onUpdateHero,
  onUpdateAuthShowcase,
  onAddNewBrand,
  onSaveCarrierPublicSettings,
  onChangeSettings,
  onClearToken,
  onPublishToGitHub,
  onCopyUpdatedCode,
  onExportJson,
  onTriggerImportJson,
  onResetContent,
  onLockPortal,
}: CmsSystemPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [confirmRevert, setConfirmRevert] = useState(false);
  const [storeSearchQuery, setStoreSearchQuery] = useState('');
  const [mediaOnly, setMediaOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('list');

  // All major sections start collapsed by default for a clean, scannable Shopify-style load
  const [openSections, setOpenSections] = useState<Set<AccordionSectionId>>(
    () => new Set()
  );
  // Collapsible sub-groups inside "Storefront Content & Sections"
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (subtab === 'backup-security') {
      setOpenSections((prev) => new Set(prev).add('backup-security'));
    } else if (subtab === 'github-webhook') {
      setOpenSections((prev) => new Set(prev).add('publish-sync'));
    }
  }, [subtab]);

  const isCourierTab = subtab === 'courier-integration';
  const brandCount = content.brandMarquee.brands.length;

  const storeOnlyCards = useMemo(
    () => storeCards.filter((card) => isStorefrontOrAssetCard(card)),
    [storeCards]
  );

  // Split header/offer/logo cards from broader landing/about/policy/media cards
  const headerAndLogoCards = useMemo(
    () =>
      storeOnlyCards.filter((card) => {
        const placement = resolveCardPlacement(card.id, card.pageScope);
        return placement.subtab === 'header-offer' || placement.subtab === 'site-logos';
      }),
    [storeOnlyCards]
  );

  const sectionCounts = useMemo(() => {
    const counts: Record<StoreSettingsSectionFilter, number> = {
      all: storeOnlyCards.length,
      'header-offer': 0,
      'landing-copy': 0,
      'about-policies': 0,
      'site-logos': 0,
      'partner-brands': 0,
      'media-library': 0,
    };
    for (const card of storeOnlyCards) {
      const placement = resolveCardPlacement(card.id, card.pageScope);
      if (placement.subtab in counts) {
        counts[placement.subtab as StoreSettingsSectionFilter] += 1;
      }
      if (card.hasImage) {
        counts['media-library'] += 1;
      }
    }
    return counts;
  }, [storeOnlyCards]);

  const filteredStoreCards = useMemo(() => {
    const q = storeSearchQuery.trim().toLowerCase();
    return storeOnlyCards.filter((card) => {
      if (activeStoreSection === 'media-library') {
        if (!card.hasImage) return false;
      } else if (activeStoreSection !== 'all') {
        const placement = resolveCardPlacement(card.id, card.pageScope);
        if (placement.subtab !== activeStoreSection) return false;
      }
      if (mediaOnly && !card.hasImage) return false;
      if (q) {
        const hay =
          `${card.title} ${card.subtitle} ${card.group} ${card.previewLine}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeStoreSection, mediaOnly, storeOnlyCards, storeSearchQuery]);

  const groupedStoreCards = useMemo(() => {
    const map = new Map<string, StoreSettingsCardItem[]>();
    for (const card of filteredStoreCards) {
      const list = map.get(card.group) ?? [];
      list.push(card);
      map.set(card.group, list);
    }
    return Array.from(map.entries());
  }, [filteredStoreCards]);

  // Dynamic summary metrics for compact collapsed accordion headers
  const heroSlides = resolveHeroSlides(content.hero);
  const heroActiveCount = heroSlides.filter(
    (s) => s.active && resolveHeroSlideMedia(s).src.length > 0
  ).length;
  const heroDurationSec = clampHeroDurationSeconds(
    content.hero.slideDurationSeconds ?? DEFAULT_HERO_SLIDE_DURATION_SECONDS
  );
  const announcementActive = Boolean(content.global.showAnnouncementBar);
  const authShowcaseMerged = mergeAuthShowcaseConfig(content.authShowcase);
  const authCustActive = authShowcaseMerged.customer.slides.filter((s) => s.active).length;
  const authAdminActive = authShowcaseMerged.admin.slides.filter((s) => s.active).length;

  const availableSectionIds = useMemo<AccordionSectionId[]>(() => {
    const ids: AccordionSectionId[] = [];
    if (onUpdateHero) ids.push('hero-slider');
    ids.push('announcement-header');
    if (onUpdateAuthShowcase) ids.push('auth-showcase');
    ids.push('storefront-content', 'integrations', 'publish-sync', 'backup-security');
    return ids;
  }, [onUpdateAuthShowcase, onUpdateHero]);

  const allExpanded =
    availableSectionIds.length > 0 &&
    availableSectionIds.every((id) => openSections.has(id));

  const toggleSection = (id: AccordionSectionId) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllSections = () => {
    if (allExpanded) {
      setOpenSections(new Set());
    } else {
      setOpenSections(new Set(availableSectionIds));
    }
  };

  const toggleGroup = (groupName: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupName)) next.delete(groupName);
      else next.add(groupName);
      return next;
    });
  };

  const renderCardGrid = (items: StoreSettingsCardItem[]) =>
    viewMode === 'cards' ? (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {items.map((card, idx) => (
          <button
            key={card.id}
            type="button"
            data-testid={`cms-card-${card.id}`}
            onClick={() => onEditCard(card.id)}
            className={`rounded-[10px] border bg-white p-3.5 text-left transition-all cursor-pointer hover:border-gray-300 ${
              editingCardId === card.id
                ? 'border-[#005BD3] ring-2 ring-[#005BD3]/20'
                : 'border-gray-200'
            }`}
          >
            <div className="flex items-center gap-3">
              {card.thumbnail ? (
                <img
                  src={card.thumbnail}
                  alt={card.title}
                  referrerPolicy="no-referrer"
                  className={`w-9 h-9 rounded-[8px] border border-gray-200 shrink-0 ${
                    card.id === 'footer-logo'
                      ? content.global.footerLogoUrl
                        ? 'bg-white'
                        : 'bg-[#01182c]'
                      : card.id === 'company-logo'
                      ? 'bg-[#01182c]'
                      : 'bg-[#F5F5F5]'
                  } ${card.isLogoThumb ? 'object-contain p-1' : 'object-cover'}`}
                />
              ) : (
                <div className="w-9 h-9 rounded-[8px] border border-gray-200 shrink-0 bg-[#1A1A1A] text-white flex items-center justify-center text-[11.5px] font-semibold">
                  {card.monogram ?? card.title.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h4 className="text-[13px] font-semibold text-[#1A1A1A] truncate">
                  {card.title}
                </h4>
                <p className="text-[11px] text-[#616161] truncate">{card.subtitle}</p>
              </div>
            </div>

            <div className="mt-2.5">
              <CmsAnimatedProgressBar
                percent={card.progressPercent}
                tone={BAR_TONE_MAP[card.barColor]}
                delay={Math.min(idx * 0.015, 0.14)}
              />
              <div className="mt-1 flex items-center justify-between text-[10.5px] text-[#616161] tabular-nums">
                <span>{card.metricLeft}</span>
                <span>{card.metricRight}</span>
              </div>
            </div>

            <div className="mt-2 pt-2 border-t border-gray-100 flex items-center gap-1.5 text-[11px] text-[#4A4A4A]">
              <CheckCircle2 className="w-3 h-3 text-[#008060] shrink-0" />
              <span className="truncate">{card.previewLine}</span>
            </div>
          </button>
        ))}
      </div>
    ) : (
      <div className="rounded-[10px] border border-gray-200 divide-y divide-gray-100 overflow-hidden bg-white">
        {items.map((card) => (
          <button
            key={card.id}
            type="button"
            data-testid={`cms-card-${card.id}`}
            onClick={() => onEditCard(card.id)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              {card.thumbnail ? (
                <img
                  src={card.thumbnail}
                  alt={card.title}
                  referrerPolicy="no-referrer"
                  className={`w-8 h-8 rounded-[7px] border border-gray-200 shrink-0 ${
                    card.id === 'footer-logo'
                      ? content.global.footerLogoUrl
                        ? 'bg-white'
                        : 'bg-[#01182c]'
                      : card.id === 'company-logo'
                      ? 'bg-[#01182c]'
                      : 'bg-[#F5F5F5]'
                  } ${card.isLogoThumb ? 'object-contain p-1' : 'object-cover'}`}
                />
              ) : (
                <div className="w-8 h-8 rounded-[7px] border border-gray-200 shrink-0 bg-[#1A1A1A] text-white flex items-center justify-center text-[11px] font-semibold">
                  {card.monogram ?? card.title.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-[#1A1A1A] truncate">
                  {card.title}
                </p>
                <p className="text-[11.5px] text-[#616161] truncate">
                  {card.previewLine}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-[7px] bg-[#F5F5F5] border border-gray-200 text-[11.5px] font-medium text-[#1A1A1A] shrink-0">
              Edit
            </span>
          </button>
        ))}
      </div>
    );

  return (
    <div
      data-testid={
        isCourierTab
          ? 'cms-system-courier-integration'
          : 'cms-system-store-settings'
      }
      className="max-w-[1040px] mx-auto space-y-4"
    >
      {/* Clean Compact Shopify-Style Settings Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            Settings
          </h1>
          <p className="text-[12.5px] text-[#616161]">
            Manage banners, branding, content, integrations, and site publishing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isCourierTab && (
            <button
              type="button"
              data-testid="settings-toggle-all-btn"
              onClick={toggleAllSections}
              className="h-8 px-3 rounded-[8px] border border-gray-200 bg-white hover:bg-[#F5F5F5] text-[12px] font-medium text-[#303030] transition-colors cursor-pointer whitespace-nowrap"
            >
              {allExpanded ? 'Collapse all' : 'Expand all'}
            </button>
          )}

          {onChangeSubtab && (
            <div
              role="tablist"
              aria-label="Settings sections"
              className="inline-flex items-center p-0.5 rounded-[8px] bg-white border border-gray-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isCourierTab}
                data-testid="cms-subtab-store-settings"
                onClick={() => onChangeSubtab('store-settings')}
                className={`px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
                  !isCourierTab
                    ? 'bg-[#1A1A1A] text-white'
                    : 'text-[#4A4A4A] hover:text-[#1A1A1A]'
                }`}
              >
                Store Settings
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isCourierTab}
                data-testid="cms-subtab-courier-integration"
                onClick={() => onChangeSubtab('courier-integration')}
                className={`px-3.5 py-1.5 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
                  isCourierTab
                    ? 'bg-[#1A1A1A] text-white'
                    : 'text-[#4A4A4A] hover:text-[#1A1A1A]'
                }`}
              >
                Courier Integration
              </button>
            </div>
          )}
        </div>
      </div>

      {isCourierTab ? (
        <CmsCourierIntegrationSection
          adminToken={adminToken}
          logisticsSettings={logisticsSettings}
          onSaveCarrierPublicSettings={onSaveCarrierPublicSettings}
        />
      ) : (
        <div className="space-y-3">
          {/* 1. Hero Cover Banners */}
          {onUpdateHero && (
            <CmsAccordionCard
              id="hero-slider"
              icon={<Images className="w-4 h-4" />}
              iconClassName="bg-[#E3F5EE] border-[#B7E1D2] text-[#008060]"
              title="Hero Cover Banners"
              summary={`Manage up to ${MAX_HERO_SLIDES} rotating full-bleed hero slides, headline copy, and autoplay timing.`}
              badges={[
                {
                  label: `${heroActiveCount}/${MAX_HERO_SLIDES} active`,
                  tone: heroActiveCount > 0 ? 'green' : 'neutral',
                },
                {
                  label:
                    content.hero.autoPlaySlider !== false
                      ? `${heroDurationSec}s auto-play`
                      : 'Paused',
                  tone: 'neutral',
                },
              ]}
              isOpen={openSections.has('hero-slider')}
              onToggle={() => toggleSection('hero-slider')}
            >
              <CmsHeroSliderManager
                hero={content.hero}
                onUpdateHero={onUpdateHero}
                onEditHeroCopy={() => onEditCard('hero-main')}
                embedded
              />
            </CmsAccordionCard>
          )}

          {/* 2. Announcement Bar, Header & Brand Logos */}
          <CmsAccordionCard
            id="announcement-header"
            icon={<Megaphone className="w-4 h-4" />}
            iconClassName="bg-[#FFF5D6] border-[#F6D58E] text-[#8A5A00]"
            title="Announcement Bar & Header"
            summary="Top scrolling offer marquee (Home only), site logos, footer logo, and navigation links."
            badges={[
              {
                label: announcementActive ? 'Active' : 'Hidden',
                tone: announcementActive ? 'green' : 'neutral',
              },
              {
                label: `${headerAndLogoCards.length} items`,
                tone: 'neutral',
              },
            ]}
            isOpen={openSections.has('announcement-header')}
            onToggle={() => toggleSection('announcement-header')}
          >
            {headerAndLogoCards.length === 0 ? (
              <p className="text-[12.5px] text-[#616161]">
                No header or logo settings found.
              </p>
            ) : (
              renderCardGrid(headerAndLogoCards)
            )}
          </CmsAccordionCard>

          {/* 3. Login Screen Sliders (Customer & Studio Admin) */}
          {onUpdateAuthShowcase && (
            <CmsAccordionCard
              id="auth-showcase"
              icon={<Monitor className="w-4 h-4" />}
              iconClassName="bg-[#EEF2FF] border-[#C7D2FE] text-[#3730A3]"
              title="Login Screen Sliders"
              summary="Customize background images, headlines, descriptions, and form titles for Customer & Admin login."
              badges={[
                { label: `Customer: ${authCustActive}`, tone: 'blue' },
                { label: `Admin: ${authAdminActive}`, tone: 'neutral' },
              ]}
              isOpen={openSections.has('auth-showcase')}
              onToggle={() => toggleSection('auth-showcase')}
            >
              <CmsAuthShowcaseManager
                authShowcase={content.authShowcase}
                onUpdateAuthShowcase={onUpdateAuthShowcase}
                embedded
              />
            </CmsAccordionCard>
          )}

          {/* 4. Storefront Design, Content & Policies (with collapsible sub-groups) */}
          <CmsAccordionCard
            id="storefront-content"
            icon={<SlidersHorizontal className="w-4 h-4" />}
            iconClassName="bg-[#F5F5F5] border-gray-200 text-[#1A1A1A]"
            title="Theme, Content & Policies"
            summary="Landing page copy, partner brands, about page, contact details, SEO metadata, and store policies."
            badges={[
              {
                label: `${storeOnlyCards.length} items`,
                tone: 'neutral',
              },
              {
                label: `${brandCount} brands`,
                tone: 'neutral',
              },
            ]}
            isOpen={openSections.has('storefront-content')}
            onToggle={() => toggleSection('storefront-content')}
          >
            <div className="space-y-4">
              {/* Compact Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All (${sectionCounts.all})` },
                      { id: 'header-offer', label: `Header (${sectionCounts['header-offer']})` },
                      { id: 'landing-copy', label: `Landing (${sectionCounts['landing-copy']})` },
                      { id: 'about-policies', label: `About & Policies (${sectionCounts['about-policies']})` },
                      { id: 'site-logos', label: `Logos (${sectionCounts['site-logos']})` },
                      { id: 'partner-brands', label: `Brands (${brandCount})` },
                      { id: 'media-library', label: `Media (${sectionCounts['media-library']})` },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      data-testid={`store-settings-section-${pill.id}`}
                      onClick={() => onChangeStoreSection(pill.id)}
                      className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer border ${
                        activeStoreSection === pill.id
                          ? 'bg-[#D1F7C4] text-[#008060] border-[#A7E6BE] font-semibold'
                          : 'bg-[#FAFAFA] text-[#4A4A4A] border-gray-200 hover:bg-[#F1F1F1]'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      data-testid="store-settings-search"
                      value={storeSearchQuery}
                      onChange={(e) => setStoreSearchQuery(e.target.value)}
                      placeholder="Filter sections..."
                      className="h-8 pl-8 pr-3 rounded-[8px] border border-gray-200 bg-white text-[12px] text-[#1A1A1A] w-[170px] focus:outline-none focus:border-[#1A1A1A]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setMediaOnly((v) => !v)}
                    className={`h-8 px-2.5 rounded-[8px] border text-[11.5px] font-medium cursor-pointer transition-colors ${
                      mediaOnly
                        ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                        : 'bg-white text-[#4A4A4A] border-gray-200 hover:text-[#1A1A1A]'
                    }`}
                  >
                    Media Only
                  </button>

                  <div className="flex items-center rounded-[8px] border border-gray-200 bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`px-2 py-1 rounded-[6px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                        viewMode === 'list'
                          ? 'bg-[#1A1A1A] text-white'
                          : 'text-[#616161] hover:text-[#1A1A1A]'
                      }`}
                    >
                      List
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('cards')}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                        viewMode === 'cards'
                          ? 'bg-[#1A1A1A] text-white'
                          : 'text-[#616161] hover:text-[#1A1A1A]'
                      }`}
                    >
                      <LayoutGrid className="w-3 h-3" />
                      <span>Grid</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="add-brand-btn"
                    onClick={onAddNewBrand}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[11.5px] font-medium cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Brand</span>
                  </button>
                </div>
              </div>

              {/* Compact Collapsible Sub-Groups */}
              {groupedStoreCards.length === 0 ? (
                <div className="py-10 text-center rounded-[10px] border border-dashed border-gray-300 bg-[#FAFAFA]">
                  <HelpCircle className="w-6 h-6 text-[#8A8A8A] mx-auto mb-1.5" />
                  <p className="text-[13.5px] font-medium text-[#1A1A1A]">
                    No matching settings found
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#616161]">
                    Try clearing your search or switching category filters.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {groupedStoreCards.map(([groupName, groupItems]) => {
                    const isGroupOpen =
                      Boolean(storeSearchQuery.trim()) ||
                      activeStoreSection !== 'all' ||
                      openGroups.has(groupName);
                    return (
                      <div
                        key={groupName}
                        className="rounded-[10px] border border-gray-200 bg-[#FAFAFA]/60 overflow-hidden"
                      >
                        <button
                          type="button"
                          aria-expanded={isGroupOpen}
                          onClick={() => toggleGroup(groupName)}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#F3F3F3] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[12.5px] font-semibold text-[#1A1A1A] truncate">
                              {groupName}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white border border-gray-200 text-[10.5px] font-medium text-[#616161] tabular-nums">
                              {groupItems.length}
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-[#616161] shrink-0 transition-transform duration-200 ${
                              isGroupOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        <AnimatePresence initial={false}>
                          {isGroupOpen && (
                            <motion.div
                              initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : { duration: 0.2, ease: SELVO_EASE }
                              }
                              className="overflow-hidden border-t border-gray-200 bg-white"
                            >
                              <div className="p-3">{renderCardGrid(groupItems)}</div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CmsAccordionCard>

          {/* 5. Store Integrations & Courier Channels */}
          <CmsAccordionCard
            id="integrations"
            icon={<PlugZap className="w-4 h-4" />}
            iconClassName="bg-[#E3F5EE] border-[#B7E1D2] text-[#008060]"
            title="Store Integrations & Couriers"
            summary="Pathao & RedX courier APIs, store IDs, webhook endpoints, and live dispatch status."
            badges={[
              { label: '2 courier channels', tone: 'green' },
            ]}
            isOpen={openSections.has('integrations')}
            onToggle={() => toggleSection('integrations')}
          >
            <CmsCourierIntegrationSection
              adminToken={adminToken}
              logisticsSettings={logisticsSettings}
              onSaveCarrierPublicSettings={onSaveCarrierPublicSettings}
              embedded
            />
          </CmsAccordionCard>

          {/* 6. Publish & GitHub Sync */}
          <CmsAccordionCard
            id="publish-sync"
            icon={<GitBranch className="w-4 h-4" />}
            iconClassName="bg-[#EBF3FE] border-[#C6DDFD] text-[#005BD3]"
            title="Publish & GitHub Sync"
            summary="Push changes to src/data/siteData.ts and keep your live repository synchronized."
            badges={[
              hasUnsavedChanges
                ? { label: 'Unpublished edits', tone: 'amber' }
                : { label: 'Synced', tone: 'green' },
            ]}
            isOpen={openSections.has('publish-sync')}
            onToggle={() => toggleSection('publish-sync')}
          >
            <CmsGitHubSyncPanel
              settings={settings}
              content={content}
              hasUnsavedChanges={hasUnsavedChanges}
              publishStatus={publishStatus}
              copiedCode={copiedCode}
              adminToken={adminToken}
              onChangeSettings={onChangeSettings}
              onClearToken={onClearToken}
              onPublishToGitHub={onPublishToGitHub}
              onCopyUpdatedCode={onCopyUpdatedCode}
            />
          </CmsAccordionCard>

          {/* 7. Backup, Restore & Admin Security */}
          <CmsAccordionCard
            id="backup-security"
            icon={<ShieldCheck className="w-4 h-4" />}
            iconClassName="bg-[#F5F5F5] border-gray-200 text-[#1A1A1A]"
            title="Backup, Restore & Security"
            summary={`Signed in as ${adminEmail || 'Authorized Admin'}. Export snapshots, restore JSON, or lock portal.`}
            badges={[{ label: 'Protected', tone: 'green' }]}
            isOpen={openSections.has('backup-security')}
            onToggle={() => toggleSection('backup-security')}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="rounded-[10px] border border-gray-200 bg-[#FAFAFA]/60 p-4 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-[8px] bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-[13.5px] font-semibold text-[#111827]">
                        Export Storefront Backup
                      </h3>
                      <p className="text-[11.5px] text-[#6B7280]">
                        Download a JSON snapshot of copy, products &amp; policies
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="system-export-json-btn"
                      onClick={onExportJson}
                      className="h-8 px-3.5 rounded-[8px] bg-[#111827] hover:bg-[#1F2937] text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export (.json)</span>
                    </button>
                    <button
                      type="button"
                      onClick={onCopyUpdatedCode}
                      className="h-8 px-3 rounded-[8px] border border-gray-200 bg-white hover:bg-[#F5F5F5] text-[#111827] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#10B981]" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy siteData.ts</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="rounded-[10px] border border-gray-200 bg-[#FAFAFA]/60 p-4 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-[8px] bg-white border border-gray-200 text-[#1A1A1A] flex items-center justify-center shrink-0">
                      <Upload className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-[13.5px] font-semibold text-[#1A1A1A]">
                        Restore from JSON Backup
                      </h3>
                      <p className="text-[11.5px] text-[#616161]">
                        Import a saved CMS JSON snapshot cleanly
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="system-import-json-btn"
                      onClick={onTriggerImportJson}
                      className="h-8 px-3.5 rounded-[8px] border border-gray-200 bg-white hover:bg-[#F5F5F5] text-[#1A1A1A] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import JSON</span>
                    </button>

                    {confirmRevert ? (
                      <div className="inline-flex items-center gap-1.5 rounded-[8px] bg-red-50 border border-red-200 px-2.5 py-1">
                        <span className="text-[11px] text-red-700 font-medium">
                          Revert edits?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onResetContent();
                            setConfirmRevert(false);
                          }}
                          className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-medium cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRevert(false)}
                          className="px-2 py-0.5 rounded bg-white text-[#374151] text-[11px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRevert(true)}
                        className="h-8 px-3 rounded-[8px] border border-gray-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#4A4A4A] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Revert Changes</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-[10px] border border-gray-200 bg-white px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="text-[12.5px] text-[#616161]">
                  Signed in as{' '}
                  <strong className="font-semibold text-[#1A1A1A]">
                    {adminEmail || 'Authorized Admin'}
                  </strong>
                  . Lock the studio when stepping away from a shared device.
                </div>

                {onLockPortal && (
                  <button
                    type="button"
                    data-testid="system-lock-cms-btn"
                    onClick={onLockPortal}
                    className="h-8 px-3.5 rounded-[8px] border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Lock CMS Portal</span>
                  </button>
                )}
              </div>
            </div>
          </CmsAccordionCard>
        </div>
      )}
    </div>
  );
}
