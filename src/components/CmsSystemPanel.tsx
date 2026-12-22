import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  HelpCircle,
  LayoutGrid,
  Lock,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import type { AuthShowcaseConfig } from '../data/authShowcaseData';
import type { HeroContent, SiteContent } from '../data/cmsData';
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
  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [utilityTab, setUtilityTab] = useState<'publish' | 'backup'>(
    subtab === 'backup-security' ? 'backup' : 'publish'
  );

  useEffect(() => {
    if (subtab === 'backup-security') {
      setUtilityTab('backup');
    } else if (subtab === 'github-webhook') {
      setUtilityTab('publish');
    }
  }, [subtab]);

  const isCourierTab = subtab === 'courier-integration';
  const brandCount = content.brandMarquee.brands.length;

  const storeOnlyCards = useMemo(
    () => storeCards.filter((card) => isStorefrontOrAssetCard(card)),
    [storeCards]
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
        const hay = `${card.title} ${card.subtitle} ${card.group} ${card.previewLine}`.toLowerCase();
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

  const cardMotion = (idx: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.24, delay: Math.min(idx * 0.03, 0.2), ease: SELVO_EASE },
        };

  return (
    <div
      data-testid={
        isCourierTab
          ? 'cms-system-courier-integration'
          : 'cms-system-store-settings'
      }
      className="max-w-[1120px] mx-auto space-y-5"
    >
      {/* Top Settings Header & 2-Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            Settings
          </h1>
          <p className="text-[12.5px] text-[#616161]">
            Configure Store Settings (header, logos, banners, copy &amp; site publishing) and Courier Integrations.
          </p>
        </div>

        {onChangeSubtab && (
          <div
            role="tablist"
            aria-label="Settings sections"
            className="inline-flex items-center p-0.5 rounded-[8px] bg-white border border-[#D4D4D4]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isCourierTab}
              data-testid="cms-subtab-store-settings"
              onClick={() => onChangeSubtab('store-settings')}
              className={`px-3.5 py-1.5 rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer ${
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
              className={`px-3.5 py-1.5 rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer ${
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

      {isCourierTab ? (
        <CmsCourierIntegrationSection
          adminToken={adminToken}
          logisticsSettings={logisticsSettings}
          onSaveCarrierPublicSettings={onSaveCarrierPublicSettings}
        />
      ) : (
        <div className="space-y-6">
          {/* Section A0: Hero Cover Slider (Up to 5 Rotating Banners) */}
          {onUpdateHero && (
            <CmsHeroSliderManager
              hero={content.hero}
              onUpdateHero={onUpdateHero}
              onEditHeroCopy={() => onEditCard('hero-main')}
            />
          )}

          {/* Section A0b: Login Screen Sliders (Customer & Studio Admin) */}
          {onUpdateAuthShowcase && (
            <CmsAuthShowcaseManager
              authShowcase={content.authShowcase}
              onUpdateAuthShowcase={onUpdateAuthShowcase}
            />
          )}

          {/* Section A1: All Migrated Storefront & Brand Customization Items */}
          <section
            aria-label="Store Settings & Storefront Customization"
            className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-[10px] bg-[#E3F5EE] border border-[#B7E1D2] text-[#008060] flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
                      Storefront Design, Branding &amp; Content
                    </h2>
                    <span
                      data-testid="store-settings-item-count"
                      className="px-2 py-0.5 rounded-full bg-[#F5F5F5] border border-[#E3E3E3] text-[11px] font-semibold text-[#303030] tabular-nums"
                    >
                      {storeOnlyCards.length} items
                    </span>
                  </div>
                  <p className="text-[12px] text-[#616161]">
                    Edit Header &amp; Offer Bar, Logos, Hero Banners, Landing Copy, Partner Brands, Contact Details &amp; Policies.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="add-brand-btn"
                  onClick={onAddNewBrand}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12px] font-medium cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Brand</span>
                </button>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    data-testid="store-settings-search"
                    value={storeSearchQuery}
                    onChange={(e) => setStoreSearchQuery(e.target.value)}
                    placeholder="Filter sections or images..."
                    className="h-8 pl-8 pr-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[12px] text-[#1A1A1A] w-[200px] focus:outline-none focus:border-[#1A1A1A]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setMediaOnly((v) => !v)}
                  className={`h-8 px-2.5 rounded-[8px] border text-[12px] font-medium cursor-pointer transition-colors ${
                    mediaOnly
                      ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                      : 'bg-white text-[#4A4A4A] border-[#D4D4D4] hover:text-[#1A1A1A]'
                  }`}
                >
                  Media Only
                </button>

                <div className="flex items-center rounded-[8px] border border-[#D4D4D4] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                      viewMode === 'cards'
                        ? 'bg-[#1A1A1A] text-white'
                        : 'text-[#616161] hover:text-[#1A1A1A]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Cards</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                      viewMode === 'list'
                        ? 'bg-[#1A1A1A] text-white'
                        : 'text-[#616161] hover:text-[#1A1A1A]'
                    }`}
                  >
                    <span>List</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Section Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#F0F0F0]">
              {(
                [
                  { id: 'all', label: `All (${sectionCounts.all})` },
                  { id: 'header-offer', label: `Header & Offer Bar (${sectionCounts['header-offer']})` },
                  { id: 'landing-copy', label: `Landing Page Copy (${sectionCounts['landing-copy']})` },
                  { id: 'about-policies', label: `About & Policies (${sectionCounts['about-policies']})` },
                  { id: 'site-logos', label: `Site & Footer Logos (${sectionCounts['site-logos']})` },
                  { id: 'partner-brands', label: `Partner Brands (${brandCount})` },
                  { id: 'media-library', label: `Media Library (${sectionCounts['media-library']})` },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  data-testid={`store-settings-section-${pill.id}`}
                  onClick={() => onChangeStoreSection(pill.id)}
                  className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer border ${
                    activeStoreSection === pill.id
                      ? 'bg-[#D1F7C4] text-[#008060] border-[#A7E6BE] font-semibold'
                      : 'bg-[#FAFAFA] text-[#4A4A4A] border-[#E3E3E3] hover:bg-[#F1F1F1]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {groupedStoreCards.length === 0 ? (
              <div className="py-12 text-center rounded-[10px] border border-dashed border-[#D4D4D4] bg-[#FAFAFA]">
                <HelpCircle className="w-7 h-7 text-[#8A8A8A] mx-auto mb-2" />
                <p className="text-[14px] font-medium text-[#1A1A1A]">
                  No matching store settings found
                </p>
                <p className="mt-1 text-[12px] text-[#616161]">
                  Try clearing your search or switching section filters.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {groupedStoreCards.map(([groupName, groupItems]) => (
                  <div key={groupName} className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <h3 className="text-[13px] font-semibold text-[#1A1A1A]">
                        {groupName}
                      </h3>
                      <span className="px-2 py-0.5 rounded-md bg-[#F5F5F5] border border-[#E3E3E3] text-[11px] font-medium text-[#616161] tabular-nums">
                        {groupItems.length}
                      </span>
                    </div>

                    {viewMode === 'cards' ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                        {groupItems.map((card, idx) => (
                          <button
                            key={card.id}
                            type="button"
                            data-testid={`cms-card-${card.id}`}
                            onClick={() => onEditCard(card.id)}
                            className={`rounded-[12px] border bg-white p-4 text-left transition-all cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-[#BDBDBD] ${
                              editingCardId === card.id
                                ? 'border-[#005BD3] ring-2 ring-[#005BD3]/20'
                                : 'border-[#E3E3E3]'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              {card.thumbnail ? (
                                <img
                                  src={card.thumbnail}
                                  alt={card.title}
                                  referrerPolicy="no-referrer"
                                  className={`w-10 h-10 rounded-[9px] border border-[#E3E3E3] shrink-0 ${
                                    card.id === 'footer-logo'
                                      ? content.global.footerLogoUrl
                                        ? 'bg-white'
                                        : 'bg-[#01182c]'
                                      : card.id === 'company-logo'
                                      ? 'bg-[#01182c]'
                                      : 'bg-[#F5F5F5]'
                                  } ${card.isLogoThumb ? 'object-contain p-1.5' : 'object-cover'}`}
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-[9px] border border-[#E3E3E3] shrink-0 bg-[#1A1A1A] text-white flex items-center justify-center text-[12px] font-semibold">
                                  {card.monogram ?? card.title.charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <h4 className="text-[13.5px] font-semibold text-[#1A1A1A] truncate">
                                  {card.title}
                                </h4>
                                <p className="text-[11.5px] text-[#616161] truncate">
                                  {card.subtitle}
                                </p>
                              </div>
                            </div>

                            <div className="mt-3">
                              <CmsAnimatedProgressBar
                                percent={card.progressPercent}
                                tone={BAR_TONE_MAP[card.barColor]}
                                delay={Math.min(idx * 0.015, 0.14)}
                              />
                              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#616161] tabular-nums">
                                <span>{card.metricLeft}</span>
                                <span>{card.metricRight}</span>
                              </div>
                            </div>

                            <div className="mt-2.5 pt-2 border-t border-[#F1F1F1] flex items-center gap-1.5 text-[11.5px] text-[#4A4A4A]">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#008060] shrink-0" />
                              <span className="truncate">{card.previewLine}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-[10px] border border-[#E3E3E3] divide-y divide-[#EAEAEA] overflow-hidden bg-white">
                        {groupItems.map((card) => (
                          <button
                            key={card.id}
                            type="button"
                            data-testid={`cms-card-${card.id}`}
                            onClick={() => onEditCard(card.id)}
                            className="w-full px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {card.thumbnail ? (
                                <img
                                  src={card.thumbnail}
                                  alt={card.title}
                                  referrerPolicy="no-referrer"
                                  className={`w-8 h-8 rounded-[7px] border border-[#E3E3E3] shrink-0 ${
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
                                <div className="w-8 h-8 rounded-[7px] border border-[#E3E3E3] shrink-0 bg-[#1A1A1A] text-white flex items-center justify-center text-[11px] font-semibold">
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
                            <span className="px-2.5 py-1 rounded-[7px] bg-[#F5F5F5] border border-[#E3E3E3] text-[11.5px] font-medium text-[#1A1A1A] shrink-0">
                              Edit
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section A2: Storefront Publishing, siteData.ts Sync & Backup Controls */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
                  Site Publishing, GitHub Sync &amp; Backups
                </h2>
                <p className="text-[12px] text-[#616161]">
                  Publish edits to <code className="font-mono text-[#1A1A1A]">src/data/siteData.ts</code>, export JSON backups, or lock the portal.
                </p>
              </div>
              <div className="inline-flex items-center p-0.5 rounded-[8px] bg-white border border-[#D4D4D4]">
                <button
                  type="button"
                  data-testid="store-settings-utility-publish"
                  onClick={() => setUtilityTab('publish')}
                  className={`px-3 py-1 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                    utilityTab === 'publish'
                      ? 'bg-[#1A1A1A] text-white'
                      : 'text-[#4A4A4A] hover:text-[#1A1A1A]'
                  }`}
                >
                  Publish &amp; GitHub Sync
                </button>
                <button
                  type="button"
                  data-testid="store-settings-utility-backup"
                  onClick={() => setUtilityTab('backup')}
                  className={`px-3 py-1 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                    utilityTab === 'backup'
                      ? 'bg-[#1A1A1A] text-white'
                      : 'text-[#4A4A4A] hover:text-[#1A1A1A]'
                  }`}
                >
                  Backup &amp; Security
                </button>
              </div>
            </div>

            {utilityTab === 'publish' ? (
              <motion.div {...cardMotion(0)}>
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
              </motion.div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <motion.section
                    {...cardMotion(0)}
                    className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] flex items-center justify-center">
                        <Download className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-[14.5px] font-semibold text-[#111827]">
                          Export Storefront Backup
                        </h3>
                        <p className="text-[12px] text-[#6B7280]">
                          Download a full JSON snapshot of all site copy, products &amp; policies
                        </p>
                      </div>
                    </div>
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="system-export-json-btn"
                        onClick={onExportJson}
                        className="h-9 px-4 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Backup (.json)</span>
                      </button>
                      <button
                        type="button"
                        onClick={onCopyUpdatedCode}
                        className="h-9 px-3.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-[#F9FAFB] text-[#111827] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
                  </motion.section>

                  <motion.section
                    {...cardMotion(1)}
                    className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-[#F1F1F1] border border-[#E3E3E3] text-[#1A1A1A] flex items-center justify-center">
                        <Upload className="w-4 h-4" />
                      </span>
                      <div>
                        <h3 className="text-[14.5px] font-semibold text-[#1A1A1A]">
                          Restore from JSON Backup
                        </h3>
                        <p className="text-[12px] text-[#616161]">
                          Import a previously exported CMS JSON snapshot cleanly
                        </p>
                      </div>
                    </div>
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="system-import-json-btn"
                        onClick={onTriggerImportJson}
                        className="h-9 px-4 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Import JSON</span>
                      </button>

                      {confirmRevert ? (
                        <div className="inline-flex items-center gap-1.5 rounded-[8px] bg-red-50 border border-red-200 px-2.5 py-1">
                          <span className="text-[11.5px] text-red-700 font-medium">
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
                          className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#4A4A4A] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Revert Changes</span>
                        </button>
                      )}
                    </div>
                  </motion.section>
                </div>

                <motion.section
                  {...cardMotion(2)}
                  className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#E3F5EE] border border-[#B7E1D2] text-[#008060] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="text-[15px] font-semibold text-[#1A1A1A]">
                        Admin Session &amp; Portal Lock
                      </h3>
                      <p className="mt-0.5 text-[12.5px] text-[#616161]">
                        Signed in as{' '}
                        <strong className="font-medium text-[#1A1A1A]">
                          {adminEmail || 'Authorized Admin'}
                        </strong>
                        . Lock the studio immediately when stepping away from a shared terminal.
                      </p>
                    </div>
                  </div>

                  {onLockPortal && (
                    <button
                      type="button"
                      data-testid="system-lock-cms-btn"
                      onClick={onLockPortal}
                      className="h-9 px-4 rounded-[8px] border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Lock CMS Portal</span>
                    </button>
                  )}
                </motion.section>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
