import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import '../styles/cmsAdminMotion.css';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  GitBranch,
  HelpCircle,
  Home,
  LayoutGrid,
  LineChart,
  List,
  Loader2,
  Lock,
  Menu,
  MessageSquare,
  Minus,
  Package,
  PanelLeft,
  PanelLeftClose,
  Percent,
  Plus,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  Store,
  Tag,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useCms } from '../context/CmsContext';
import {
  DEFAULT_HERO_SLIDE_DURATION_SECONDS,
  DEFAULT_SITE_CONTENT,
  PartnerBrandItem,
  SiteContent,
  clampHeroDurationSeconds,
  createCategoryId,
  deleteBrandFromContent,
  deleteCategoryFromContent,
  deleteProductFromContent,
  getActiveHeroSlides,
  resolveBrowserFaviconUrl,
  resolveBrowserTabTitle,
  normalizeFreeDeliveryMarqueeText,
  resolveHeroSlides,
  upsertBrandInContent,
  upsertCategoryInContent,
  upsertProductInContent,
} from '../data/cmsData';
import {
  ADMIN_PROFILES,
  AdminProfileOption,
  CMS_MODULES,
  CmsModuleId,
  CmsSubtabId,
  DEFAULT_SIDEBAR_EXPANDED_GROUPS,
  GlobalSearchItem,
  OverviewSubtab,
  SearchScopeFilter,
  SidebarExpandedGroups,
  StoreSettingsSectionFilter,
  SystemSubtab,
  TimeframeFilter,
  appendRecentSearch,
  filterGlobalSearchItems,
  getModuleDefinition,
  resolveBreadcrumbTrail,
  resolveCardPlacement,
  resolveInitialAdminProfile,
  resolveSidebarGroupForRoute,
  toggleSidebarGroupExpanded,
} from '../data/cmsDashboardLogic';
import {
  type CustomerOrderRecord,
  DEFAULT_LOGISTICS_SETTINGS,
} from '../data/orderStatusCore';
import {
  DEFAULT_SHIPPING_SETTINGS,
  type DraftOrderRecord,
  type ShippingLabelSettings,
  buildOrderPayloadFromDraft,
  deductHubStockForOrderItems,
  nextLiveOrderId,
  resolveEffectiveDraftOrders,
} from '../data/ordersWorkflowLogic';
import type { StoredCustomerAccount } from '../data/customersDb';
import {
  AUTO_PUBLISH_DEBOUNCE_MS,
  GitHubSyncSettings,
  clearGitHubTokenInStorage,
  extractSafeErrorMessage,
  generateSiteDataFileContent,
  loadGitHubSettings,
  publishCustomersDbToGitHub,
  publishSiteDataToGitHub,
  redactGitHubToken,
  saveGitHubSettings,
  validateGitHubSettings,
} from '../data/githubSync';
import { AdminOfflineBanner, AdminPwaInstallButton } from './AdminPwaInstallButton';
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
  formatProductVariantStockSummary,
  isProductInStock,
  resolveProductPrice,
  resolveProductStock,
} from '../data/shopData';
import { CmsCustomersPanel } from './CmsCustomersPanel';
import {
  CmsImageField,
  CmsNumberField,
  CmsTextField,
  CmsToggleField,
  CmsVideoField,
} from './CmsFieldControls';
import type { PublishStatusState } from './CmsGitHubSyncPanel';
import { CmsHeroSliderManager } from './CmsHeroSliderManager';
import { CmsHubsPanel } from './CmsHubsPanel';
import { CmsLogisticsPanel } from './CmsLogisticsPanel';
import {
  CmsAnimatedProgressBar,
  ProgressTone,
  SELVO_EASE,
} from './CmsMotionPrimitives';
import { CmsCreateOrderEditor } from './CmsCreateOrderEditor';
import { CmsDraftOrdersPanel } from './CmsDraftOrdersPanel';
import { CmsOrdersPanel } from './CmsOrdersPanel';
import { CmsOverviewPanel } from './CmsOverviewPanel';
import { CmsPolicyEditorDrawer } from './CmsPolicyEditorDrawer';
import { CmsPromotionsPanel, type PromotionsSubtab } from './CmsPromotionsPanel';
import { CmsPurchaseOrdersPanel } from './CmsPurchaseOrdersPanel';
import { CmsShippingLabelsPanel } from './CmsShippingLabelsPanel';
import { CmsSystemPanel } from './CmsSystemPanel';
import { CmsTeamRolesPanel } from './CmsTeamRolesPanel';
import { CmsTransfersPanel } from './CmsTransfersPanel';
import { ShopifyProductEditor } from './ShopifyProductEditor';
import { ShopifyProductsTable } from './ShopifyProductsTable';
import {
  getTotalUnitsForProduct,
  updateTotalStockForProduct,
} from '../data/inventoryWorkflowLogic';
import {
  type AdminRoleType,
  type ManagerPermissionMap,
  mergePeopleContent,
  resolveCustomerIdentityKey,
  resolveEffectiveAreaPermission,
  resolveFirstAccessibleRouteForRole,
  resolvePermissionScopeForRoute,
} from '../data/peopleRoleLogic';
import type { SessionRole } from '../server/cmsAuth';
import { mergePromotionsConfig } from '../data/promotionsLogic';

type LegacyPageScope =
  | 'landing'
  | 'brands'
  | 'about'
  | 'shop'
  | 'policies'
  | 'global';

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
  pageScope: LegacyPageScope;
}

interface CmsPortalProps {
  onBackToSite: () => void;
  adminEmail?: string;
  adminToken?: string;
  sessionRole?: SessionRole;
  sessionName?: string;
  serverPermissions?: ManagerPermissionMap;
  onLockPortal?: () => void;
}

const BAR_COLOR_TO_TONE: Record<CmsCardDescriptor['barColor'], ProgressTone> = {
  green: 'mint',
  blue: 'dark',
  amber: 'amber',
  red: 'red',
};

const RECENT_SEARCHES_KEY = 'gs_cms_recent_searches_v1';
const SIDEBAR_COLLAPSED_KEY = 'gs_cms_sidebar_collapsed_v1';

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
  sessionRole,
  sessionName,
  serverPermissions,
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

  const prefersReducedMotion = Boolean(useReducedMotion());
  const isRealOwner = (sessionRole ?? 'owner') === 'owner';

  const [activeModule, setActiveModule] = useState<CmsModuleId>('overview');
  const [activeSubtab, setActiveSubtab] = useState<CmsSubtabId>('summary');
  const [timeframe, setTimeframe] = useState<TimeframeFilter>('30d');
  const [createOrderMode, setCreateOrderMode] = useState<{
    active: boolean;
    draftId?: string | null;
  }>({ active: false, draftId: null });
  const [createOrderSessionKey, setCreateOrderSessionKey] = useState(0);
  const [initialOrderDetailId, setInitialOrderDetailId] = useState<string | null>(null);
  const [cachedOrders, setCachedOrders] = useState<CustomerOrderRecord[]>([]);
  const [adminProfile, setAdminProfile] = useState<AdminProfileOption>(() =>
    resolveInitialAdminProfile(adminEmail)
  );
  const [activeRole, setActiveRole] = useState<AdminRoleType>(
    isRealOwner ? 'owner' : 'manager'
  );
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [bellMenuOpen, setBellMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchScope, setSearchScope] = useState<SearchScopeFilter>('all');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    if (typeof window === 'undefined') return ['inventory'];
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      if (!raw) return ['inventory'];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((v): v is string => typeof v === 'string')
        : ['inventory'];
    } catch {
      return ['inventory'];
    }
  });

  const [landingSubtab, setLandingSubtab] = useState<string>('All Sections');
  const [storeSettingsSection, setStoreSettingsSection] =
    useState<StoreSettingsSectionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [fieldFilter, setFieldFilter] = useState<FieldKindFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [lastAddedProductId, setLastAddedProductId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [expandedSidebarGroups, setExpandedSidebarGroups] = useState<SidebarExpandedGroups>(
    DEFAULT_SIDEBAR_EXPANDED_GROUPS
  );

  const [githubSettings, setGithubSettings] = useState<GitHubSyncSettings>(() =>
    loadGitHubSettings()
  );
  const [publishStatus, setPublishStatus] = useState<PublishStatusState>({ kind: 'idle' });
  const [copiedCode, setCopiedCode] = useState(false);
  const [newCategoryLabel, setNewCategoryLabel] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const autoPublishTimerRef = useRef<number | null>(null);
  const autoPublishInFlightRef = useRef(false);
  const pendingAutoPublishRef = useRef(false);
  const latestContentRef = useRef(content);
  latestContentRef.current = content;
  const latestGithubSettingsRef = useRef(githubSettings);
  latestGithubSettingsRef.current = githubSettings;
  const latestAdminTokenRef = useRef(adminToken);
  latestAdminTokenRef.current = adminToken;
  const isOwnerRole = isRealOwner && activeRole === 'owner';
  const isOwnerRoleRef = useRef(isOwnerRole);
  isOwnerRoleRef.current = isOwnerRole;

  const peopleConfig = useMemo(
    () => mergePeopleContent(content.people),
    [content.people]
  );

  // Real non-owners always follow the server-verified permission snapshot; viewer role is read-only everywhere
  const effectiveManagerPermissions = useMemo<ManagerPermissionMap>(() => {
    const base =
      !isRealOwner && serverPermissions ? serverPermissions : peopleConfig.managerPermissions;
    if (sessionRole === 'viewer') {
      const capped = { ...base };
      (Object.keys(capped) as (keyof ManagerPermissionMap)[]).forEach((key) => {
        if (capped[key] === 'edit') capped[key] = 'view';
      });
      return capped;
    }
    return base;
  }, [isRealOwner, serverPermissions, peopleConfig.managerPermissions, sessionRole]);

  const activeRouteScope = resolvePermissionScopeForRoute(activeModule, activeSubtab);
  const effectiveAreaPermission = resolveEffectiveAreaPermission(
    activeRole,
    effectiveManagerPermissions,
    activeRouteScope
  );
  const isReadOnlyAccess =
    activeRole === 'manager' && effectiveAreaPermission === 'view';

  const safeUpdateContent: typeof updateContent = (updater) => {
    if (activeRole === 'manager' && effectiveAreaPermission !== 'edit') {
      return;
    }
    updateContent(updater);
  };

  // Enforce lock when session is not an actual owner and check any direct URL query params
  useEffect(() => {
    if (!isRealOwner && activeRole !== 'manager') {
      setActiveRole('manager');
    }
    const params = new URLSearchParams(window.location.search);
    const tabParam = (params.get('tab') || params.get('subtab') || '').trim().toLowerCase();
    const modParam = (params.get('module') || '').trim().toLowerCase();

    if (tabParam === 'team-roles' || tabParam === 'team') {
      setActiveModule('commerce');
      setActiveSubtab('team-roles');
    } else if (tabParam === 'settings' || tabParam === 'store-settings' || modParam === 'system') {
      setActiveModule('system');
      setActiveSubtab('store-settings');
    } else if (!isRealOwner) {
      const currentScope = resolvePermissionScopeForRoute(activeModule, activeSubtab);
      const level = resolveEffectiveAreaPermission(
        'manager',
        effectiveManagerPermissions,
        currentScope
      );
      if (level === 'hidden') {
        const fallback = resolveFirstAccessibleRouteForRole(
          'manager',
          effectiveManagerPermissions
        );
        if (fallback) {
          setActiveModule(fallback.module);
          setActiveSubtab(fallback.subtab);
        }
      }
    }
  }, [isRealOwner]);

  useEffect(() => {
    if (adminEmail) {
      setAdminProfile(resolveInitialAdminProfile(adminEmail));
    }
  }, [adminEmail]);

  useEffect(() => {
    if (
      activeModule === 'commerce' &&
      activeSubtab === 'coupons' &&
      adminToken &&
      cachedOrders.length === 0
    ) {
      void fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as { orders?: CustomerOrderRecord[] };
          if (Array.isArray(data.orders)) {
            setCachedOrders(data.orders);
          }
        })
        .catch(() => {});
    }
  }, [activeModule, activeSubtab, adminToken, cachedOrders.length]);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  const persistRecentSearches = (next: string[]) => {
    setRecentSearches(next);
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
  };

  const navigateTo = (mod: CmsModuleId, sub?: CmsSubtabId) => {
    const def = getModuleDefinition(mod);
    const targetSub = sub ?? def.defaultSubtab;
    const scope = resolvePermissionScopeForRoute(mod, targetSub);
    if (
      activeRole === 'manager' &&
      resolveEffectiveAreaPermission('manager', effectiveManagerPermissions, scope) === 'hidden'
    ) {
      return;
    }
    const targetGroup = resolveSidebarGroupForRoute(mod, targetSub);
    setActiveModule(mod);
    setActiveSubtab(targetSub);
    setCreateOrderMode({ active: false, draftId: null });
    setInitialOrderDetailId(null);
    setExpandedSidebarGroups({
      orders: targetGroup === 'orders',
      products: targetGroup === 'products',
      people: targetGroup === 'people',
      promotions: targetGroup === 'promotions',
      logistics: targetGroup === 'logistics',
      content: targetGroup === 'content',
    });
    setLandingSubtab('All Sections');
    setSearchQuery('');
    setEditingCardId(null);
    setLastAddedProductId(null);
    setMobileSidebarOpen(false);
    setProfileMenuOpen(false);
    setBellMenuOpen(false);
  };

  const handleSwitchActiveRole = (nextRole: AdminRoleType) => {
    // Only an actual Store Owner session may switch between Owner and Manager preview
    if (!isRealOwner && nextRole === 'owner') {
      return;
    }
    setActiveRole(nextRole);
    setProfileMenuOpen(false);
    setBellMenuOpen(false);
    if (nextRole === 'owner') {
      setAdminProfile(ADMIN_PROFILES[0]);
      return;
    }
    setAdminProfile(ADMIN_PROFILES[1]);
    const currentScope = resolvePermissionScopeForRoute(activeModule, activeSubtab);
    const currentLevel = resolveEffectiveAreaPermission(
      'manager',
      effectiveManagerPermissions,
      currentScope
    );
    if (currentLevel === 'hidden') {
      const fallback = resolveFirstAccessibleRouteForRole(
        'manager',
        effectiveManagerPermissions
      );
      if (fallback) {
        const targetGroup = resolveSidebarGroupForRoute(fallback.module, fallback.subtab);
        setActiveModule(fallback.module);
        setActiveSubtab(fallback.subtab);
        setEditingCardId(null);
        setCreateOrderMode({ active: false, draftId: null });
        setExpandedSidebarGroups({
          orders: targetGroup === 'orders',
          products: targetGroup === 'products',
          people: targetGroup === 'people',
          promotions: targetGroup === 'promotions',
          logistics: targetGroup === 'logistics',
          content: targetGroup === 'content',
        });
      } else {
        setEditingCardId(null);
      }
    }
  };

  const effectiveDraftOrders = useMemo(
    () => resolveEffectiveDraftOrders(content.shopPage.draftOrders),
    [content.shopPage.draftOrders]
  );

  const effectiveShippingSettings: ShippingLabelSettings =
    content.shopPage.shippingSettings ?? DEFAULT_SHIPPING_SETTINGS;

  const handleSaveDraftOrder = (nextDraft: DraftOrderRecord) => {
    updateContent((prev) => {
      const current = resolveEffectiveDraftOrders(prev.shopPage.draftOrders);
      const exists = current.some((d) => d.id === nextDraft.id);
      const updatedList = exists
        ? current.map((d) => (d.id === nextDraft.id ? nextDraft : d))
        : [nextDraft, ...current];
      return {
        ...prev,
        shopPage: {
          ...prev.shopPage,
          draftOrders: updatedList,
        },
      };
    });
  };

  const handleConvertDraftToOrder = async (params: {
    draft: DraftOrderRecord;
    markAsPaid: boolean;
    deferNavigation?: boolean;
  }): Promise<{ ok: boolean; orderId?: string; order?: CustomerOrderRecord; error?: string }> => {
    let ordersForId = cachedOrders;
    if (ordersForId.length === 0 && adminToken) {
      try {
        const res = await fetch('/api/admin/orders', {
          headers: { Authorization: `Bearer ${adminToken}` },
          cache: 'no-store',
        });
        const data = (await res.json().catch(() => ({}))) as {
          orders?: CustomerOrderRecord[];
        };
        if (res.ok && Array.isArray(data.orders)) {
          ordersForId = data.orders;
          setCachedOrders(data.orders);
        }
      } catch {
        // Use fallback sequence cleanly
      }
    }

    const orderId = nextLiveOrderId(ordersForId);
    const payload = buildOrderPayloadFromDraft(params.draft, {
      orderId,
      markAsPaid: params.markAsPaid,
      products: content.shopPage.products,
    });

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: CustomerOrderRecord;
        error?: unknown;
      };
      if (!res.ok || !data.order) {
        return {
          ok: false,
          error: extractSafeErrorMessage(
            data?.error,
            `Failed to create customer order (HTTP ${res.status}).`
          ),
        };
      }

      setCachedOrders((prev) => [data.order!, ...prev]);
      updateContent((prev) => {
        const currentDrafts = resolveEffectiveDraftOrders(prev.shopPage.draftOrders);
        const completedDraft: DraftOrderRecord = {
          ...params.draft,
          status: 'Completed',
          updatedAt: new Date().toISOString(),
          convertedOrderId: data.order!.orderId,
        };
        const hasDraft = currentDrafts.some((d) => d.id === completedDraft.id);
        const nextDrafts = hasDraft
          ? currentDrafts.map((d) => (d.id === completedDraft.id ? completedDraft : d))
          : [completedDraft, ...currentDrafts];

        return {
          ...prev,
          shopPage: {
            ...prev.shopPage,
            products: deductHubStockForOrderItems({
              products: prev.shopPage.products,
              items: params.draft.items,
              hubs: prev.shopPage.hubs,
            }),
            draftOrders: nextDrafts,
          },
        };
      });

      if (!params.deferNavigation) {
        navigateTo('commerce', 'orders');
        setInitialOrderDetailId(data.order.orderId);
      }
      return { ok: true, orderId: data.order.orderId, order: data.order };
    } catch {
      return { ok: false, error: 'Network error while creating customer order.' };
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setSearchModalOpen(true);
        setBellMenuOpen(false);
        setProfileMenuOpen(false);
        setTimeout(() => searchInputRef.current?.focus(), 20);
      } else if (e.key === 'Escape') {
        setSearchModalOpen(false);
        setBellMenuOpen(false);
        setProfileMenuOpen(false);
        if (!editingCardId?.startsWith('product:')) {
          setEditingCardId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingCardId]);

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
    const heroSlides = resolveHeroSlides(content.hero);
    const activeHeroSlides = getActiveHeroSlides(content.hero);
    const heroDurationSeconds = clampHeroDurationSeconds(
      content.hero.slideDurationSeconds ?? DEFAULT_HERO_SLIDE_DURATION_SECONDS
    );
    cards.push({
      id: 'hero-main',
      group: 'Hero',
      title: 'Hero Headline & Cover Slider',
      subtitle: 'Landing Fold #1 · Up to 5 Banners',
      thumbnail:
        activeHeroSlides[0]?.image ||
        activeHeroSlides[0]?.poster ||
        content.hero.backgroundImage,
      metricLeft: `${activeHeroSlides.length}/${heroSlides.length} slides active`,
      metricRight:
        content.hero.autoPlaySlider === false
          ? 'Manual'
          : `${heroDurationSeconds}s`,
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
      const totalStock = getTotalUnitsForProduct(prod, content.shopPage.hubs);
      const inStock = isProductInStock(prod) && totalStock > 0;
      const variantStockSummary = formatProductVariantStockSummary(prod);
      const cleanSizes = safeVariants.map((v) => v.trim()).filter((v) => v.length > 0);
      const sizeLabel = variantStockSummary
        ? ` • ${variantStockSummary}`
        : cleanSizes.length > 0
        ? ` • Sizes: ${cleanSizes.join(', ')}`
        : '';
      const stockSummary = inStock
        ? `${totalStock} in stock`
        : `${totalStock} in stock · Out of stock`;

      cards.push({
        id: `product:${prod.id}`,
        group: `Shop — ${catLabel.toUpperCase()}`,
        title: prod.name,
        subtitle: `${catLabel} • ${priceLabel}${sizeLabel}${prod.featured ? ' • Featured' : ''}`,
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

  const isSearchActive = searchQuery.trim().length > 0;
  const isCardSubtab =
    (activeModule === 'commerce' && activeSubtab === 'catalog') ||
    activeModule === 'storefront' ||
    activeModule === 'assets';
  const showSearchCardsOverride =
    isSearchActive && activeModule === 'overview';

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCards.filter((card) => {
      if (!showSearchCardsOverride) {
        if (activeModule === 'assets' && activeSubtab === 'media-library') {
          if (!card.hasImage) return false;
        } else {
          const placement = resolveCardPlacement(card.id, card.pageScope);
          if (placement.module !== activeModule || placement.subtab !== activeSubtab) {
            return false;
          }
        }

        if (
          activeModule === 'storefront' &&
          activeSubtab === 'landing-copy' &&
          landingSubtab !== 'All Sections' &&
          card.group !== landingSubtab
        ) {
          return false;
        }
      }

      if (fieldFilter === 'media' && !card.hasImage) return false;
      if (fieldFilter === 'text' && card.hasImage && card.group === 'Shop — JERSEY') return false;

      if (q) {
        const hay = `${card.title} ${card.subtitle} ${card.group} ${card.previewLine}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allCards,
    activeModule,
    activeSubtab,
    landingSubtab,
    fieldFilter,
    searchQuery,
    showSearchCardsOverride,
  ]);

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
    navigateTo('system', 'store-settings');
    setStoreSettingsSection('partner-brands');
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
    navigateTo('commerce', 'catalog');
    setLastAddedProductId(id);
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
          'Unable to generate code snapshot right now.'
        ),
      });
      navigateTo('system', 'github-webhook');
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
      navigateTo('system', 'github-webhook');
    }
  };

  const clearAutoPublishTimer = () => {
    if (autoPublishTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(autoPublishTimerRef.current);
      autoPublishTimerRef.current = null;
    }
  };

  const runAutoPublish = async (reason: 'auto' | 'manual-retry' = 'auto') => {
    if (!isOwnerRoleRef.current) return;
    if (autoPublishInFlightRef.current) {
      pendingAutoPublishRef.current = true;
      return;
    }

    const currentSettings = latestGithubSettingsRef.current;
    const validation = validateGitHubSettings(currentSettings);
    if (!validation.isValid) {
      setPublishStatus({
        kind: 'error',
        message:
          'GitHub sync is not configured. Open Settings → GitHub Sync to save your repository and token.',
      });
      if (reason === 'manual-retry') {
        navigateTo('system', 'github-webhook');
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
      return;
    }

    autoPublishInFlightRef.current = true;
    const snapshotToPublish = latestContentRef.current;
    let snapshotJson = '';
    try {
      snapshotJson = JSON.stringify(snapshotToPublish);
    } catch {
      snapshotJson = '';
    }

    setPublishStatus({
      kind: 'loading',
      message: `Fetching latest SHA and committing ${validation.settings.filePath} to ${validation.settings.repo} (${validation.settings.branch})...`,
    });

    try {
      const result = await publishSiteDataToGitHub(validation.settings, snapshotToPublish);
      markAsPublished(snapshotToPublish);

      let customerSyncNote = '';
      const activeToken = latestAdminTokenRef.current;
      if (activeToken) {
        try {
          const custRes = await fetch('/api/admin/customers', {
            headers: { Authorization: `Bearer ${activeToken}` },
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
          customerSyncNote = ' (Note: siteData.ts published; Customer DB sync skipped.)';
        }
      }

      let newestJson = snapshotJson;
      try {
        newestJson = JSON.stringify(latestContentRef.current);
      } catch {
        newestJson = '';
      }

      if (newestJson !== snapshotJson) {
        pendingAutoPublishRef.current = true;
        setPublishStatus({
          kind: 'loading',
          message: 'Saving newer edits...',
        });
      } else {
        setPublishStatus({
          kind: 'success',
          message: `Published automatically to ${validation.settings.repo}@${validation.settings.branch} (${validation.settings.filePath}).${customerSyncNote}`,
          result,
        });
      }
    } catch (error) {
      const rawMessage = extractSafeErrorMessage(
        error,
        'Unable to publish to GitHub. Check your repository settings and token permissions.'
      );
      setPublishStatus({
        kind: 'error',
        message: redactGitHubToken(rawMessage, validation.settings.token),
      });
    } finally {
      autoPublishInFlightRef.current = false;
      if (pendingAutoPublishRef.current && isOwnerRoleRef.current) {
        pendingAutoPublishRef.current = false;
        clearAutoPublishTimer();
        autoPublishTimerRef.current = window.setTimeout(() => {
          autoPublishTimerRef.current = null;
          void runAutoPublish('auto');
        }, AUTO_PUBLISH_DEBOUNCE_MS);
      }
    }
  };

  const handleRetryAutoPublish = () => {
    clearAutoPublishTimer();
    void runAutoPublish('manual-retry');
  };

  // Debounce content, product, and settings edits by 15s and batch into one GitHub commit.
  // Orders live on the server (.data/orders.json / ordersDb.ts) and are never affected here.
  useEffect(() => {
    isOwnerRoleRef.current = isOwnerRole;
    if (!isOwnerRole) {
      clearAutoPublishTimer();
      return;
    }
    if (!hasUnsavedChanges) {
      clearAutoPublishTimer();
      if (!autoPublishInFlightRef.current) {
        setPublishStatus((prev) => (prev.kind === 'loading' ? { kind: 'idle' } : prev));
      }
      return;
    }

    clearAutoPublishTimer();
    setPublishStatus((prev) =>
      prev.kind === 'loading' ? prev : { kind: 'loading', message: 'Saving...' }
    );
    autoPublishTimerRef.current = window.setTimeout(() => {
      autoPublishTimerRef.current = null;
      void runAutoPublish('auto');
    }, AUTO_PUBLISH_DEBOUNCE_MS);

    return () => {
      clearAutoPublishTimer();
    };
  }, [content, hasUnsavedChanges, isOwnerRole]);

  useEffect(() => {
    return () => {
      clearAutoPublishTimer();
    };
  }, []);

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

          {content.hero.backgroundMediaType === 'video' ? (
            <>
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
              <CmsImageField
                label="Hero Fallback / Poster Photo"
                value={content.hero.backgroundImage}
                defaultUrl={DEFAULT_SITE_CONTENT.hero.backgroundImage}
                onChange={(url) =>
                  updateContent((p) => ({
                    ...p,
                    hero: { ...p.hero, backgroundImage: url },
                  }))
                }
              />
            </>
          ) : (
            <CmsHeroSliderManager
              compact
              hero={content.hero}
              onUpdateHero={(nextHero) =>
                updateContent((p) => ({
                  ...p,
                  hero: nextHero,
                }))
              }
            />
          )}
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
                  <option value={product.category}>
                    {content.shopPage.categories.find((c) => c.id === product.category)?.label ||
                      (product.category === 'outdoor'
                        ? 'Indoor Games'
                        : product.category === 'indoor'
                        ? 'Outdoor Games'
                        : product.category === 'jersey'
                        ? 'Clothing'
                        : product.category)}
                  </option>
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
      const currentTexts = (
        content.global.announcementTexts && content.global.announcementTexts.length > 0
          ? content.global.announcementTexts
          : [
              content.global.announcementText.trim() ||
                '12.12 off—Your favorite item now less.',
            ]
      ).map((t) => normalizeFreeDeliveryMarqueeText(t));

      const commitMarqueeTexts = (nextList: string[]) => {
        const sanitized =
          nextList.length > 0
            ? nextList.map((t) => (t.trim() ? normalizeFreeDeliveryMarqueeText(t) : t))
            : [''];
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
        .map((t) => normalizeFreeDeliveryMarqueeText(t))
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
  const activeMod = getModuleDefinition(activeModule);
  const brandCount = content.brandMarquee.brands.length;
  const mediaCount = useMemo(() => allCards.filter((c) => c.hasImage).length, [allCards]);
  const breadcrumb = resolveBreadcrumbTrail(activeModule, activeSubtab, {
    brandCount,
    mediaCount,
  });

  const activeProductId = editingCardId?.startsWith('product:')
    ? editingCardId.slice('product:'.length)
    : null;
  const activeProductForEditor = activeProductId
    ? content.shopPage.products.find((p) => p.id === activeProductId) ?? null
    : null;
  const defaultProductForEditor = activeProductId
    ? DEFAULT_SITE_CONTENT.shopPage.products.find((p) => p.id === activeProductId)
    : undefined;

  const globalSearchPool = useMemo<GlobalSearchItem[]>(() => {
    const quickItems: GlobalSearchItem[] = [
      {
        id: 'nav-orders-all',
        scope: 'orders',
        title: 'All Orders',
        subtitle: 'Orders & Fulfillment, Pathao Courier dispatch & status sync',
        module: 'commerce',
        subtab: 'orders',
      },
      {
        id: 'nav-orders-drafts',
        scope: 'orders',
        title: 'Drafts',
        subtitle: 'WhatsApp, phone & manual invoice draft orders',
        module: 'commerce',
        subtab: 'drafts',
      },
      {
        id: 'nav-orders-labels',
        scope: 'orders',
        title: 'Shipping labels',
        subtitle: 'Bulk label generation, tracking numbers & 4x6 / A4 printing',
        module: 'commerce',
        subtab: 'shipping-labels',
      },
      {
        id: 'nav-inventory-hubs',
        scope: 'products',
        title: 'Inventory and Hubs',
        subtitle: 'Main inventory counts & Merul Badda / Dhaka Central / Jatrabari hubs',
        module: 'commerce',
        subtab: 'hubs',
      },
      {
        id: 'nav-purchase-orders',
        scope: 'products',
        title: 'Purchase Order',
        subtitle: 'Supplier PO drafts, expected arrivals & hub stock receiving',
        module: 'commerce',
        subtab: 'purchase-orders',
      },
      {
        id: 'nav-transfer-product',
        scope: 'products',
        title: 'Transfer Products',
        subtitle: 'Hub-to-Hub stock transfers & Return to Vendor shipments',
        module: 'commerce',
        subtab: 'transfers',
      },
      {
        id: 'nav-customers-dir',
        scope: 'customers',
        title: 'Customer Info',
        subtitle: 'Customers captured from orders & manual directory',
        module: 'commerce',
        subtab: 'customers',
      },
      {
        id: 'nav-team-roles',
        scope: 'customers',
        title: 'Team & Roles',
        subtitle: 'Admin & Manager permission matrix',
        module: 'commerce',
        subtab: 'team-roles',
      },
      {
        id: 'nav-promo-discounts',
        scope: 'products',
        title: 'Discounts — Promotions',
        subtitle: 'Automatic product & collection price discounts',
        module: 'commerce',
        subtab: 'discounts',
      },
      {
        id: 'nav-promo-coupons',
        scope: 'orders',
        title: 'Coupons — Promotions',
        subtitle: 'Promo codes, minimum spend & customer usage limits',
        module: 'commerce',
        subtab: 'coupons',
      },
      {
        id: 'nav-promo-bundles',
        scope: 'products',
        title: 'Bundles & Combos — Promotions',
        subtitle: 'Multi-item combo deals with special bundle pricing',
        module: 'commerce',
        subtab: 'bundles',
      },
      {
        id: 'nav-promo-flash',
        scope: 'orders',
        title: 'Flash Campaigns & Free Shipping',
        subtitle: 'Time-limited flash sales & free delivery threshold rules',
        module: 'commerce',
        subtab: 'flash-campaigns',
      },
      {
        id: 'nav-analytics-page',
        scope: 'orders',
        title: 'Sales & Fulfillment Analytics',
        subtitle: 'Metrics library & Taka revenue breakdown',
        module: 'overview',
        subtab: 'analytics',
      },
      {
        id: 'nav-logistics-pathao',
        scope: 'orders',
        title: 'Pathao Courier — Logistics',
        subtitle: 'Pathao Merchant API, webhook & parcel booking',
        module: 'commerce',
        subtab: 'pathao-courier',
      },
      {
        id: 'nav-logistics-redx',
        scope: 'orders',
        title: 'RedX Courier — Logistics',
        subtitle: 'RedX OpenAPI credentials, webhook & parcel booking',
        module: 'commerce',
        subtab: 'redx-courier',
      },
      {
        id: 'nav-settings-sync',
        scope: 'content',
        title: 'Settings — Store Settings & Live Publish',
        subtitle: 'Header, logos, landing copy, GitHub sync & backups',
        module: 'system',
        subtab: 'store-settings',
      },
      {
        id: 'nav-settings-courier',
        scope: 'orders',
        title: 'Settings — Courier Integration',
        subtitle: 'Pathao & RedX API keys, store IDs & webhooks',
        module: 'system',
        subtab: 'courier-integration',
      },
    ];

    const cardItems: GlobalSearchItem[] = allCards.map((card) => {
      const placement = resolveCardPlacement(card.id, card.pageScope);
      const isProductCard = card.id.startsWith('product:') || card.id === 'shop-header';
      const scope: GlobalSearchItem['scope'] = isProductCard ? 'products' : 'content';
      return {
        id: card.id,
        scope,
        title: card.title,
        subtitle: `${card.group} · ${card.subtitle}`,
        module: isProductCard ? placement.module : 'system',
        subtab: isProductCard ? placement.subtab : 'store-settings',
        cardId: card.id,
      };
    });

    return [...quickItems, ...cardItems].filter(
      (item) =>
        resolveEffectiveAreaPermission(
          activeRole,
          effectiveManagerPermissions,
          resolvePermissionScopeForRoute(item.module, item.subtab)
        ) !== 'hidden'
    );
  }, [allCards, activeRole, effectiveManagerPermissions]);

  const globalSearchResults = useMemo(
    () => filterGlobalSearchItems(globalSearchPool, globalSearchQuery, searchScope).slice(0, 12),
    [globalSearchPool, globalSearchQuery, searchScope]
  );

  const handleSelectGlobalSearchItem = (item: GlobalSearchItem) => {
    if (globalSearchQuery.trim()) {
      persistRecentSearches(appendRecentSearch(recentSearches, globalSearchQuery.trim(), 5));
    }
    navigateTo(item.module, item.subtab);
    if (item.cardId) {
      if (item.module === 'system') {
        const card = allCards.find((c) => c.id === item.cardId);
        if (card) {
          const placement = resolveCardPlacement(card.id, card.pageScope);
          if (placement.module === 'storefront' || placement.module === 'assets') {
            setStoreSettingsSection(placement.subtab);
          }
        }
      }
      setEditingCardId(item.cardId);
    }
    setSearchModalOpen(false);
    setGlobalSearchQuery('');
  };

  const safeBrandLabel =
    typeof content.global?.brandName === 'string' && content.global.brandName.trim()
      ? content.global.brandName.trim()
      : 'Gallery Sports';

  const isOrdersActive =
    activeModule === 'commerce' &&
    (activeSubtab === 'orders' ||
      activeSubtab === 'drafts' ||
      activeSubtab === 'shipping-labels');
  const isProductsActive =
    Boolean(activeProductForEditor) ||
    (activeModule === 'commerce' &&
      (activeSubtab === 'catalog' ||
        activeSubtab === 'hubs' ||
        activeSubtab === 'purchase-orders' ||
        activeSubtab === 'transfers'));
  const isPeopleActive =
    activeModule === 'commerce' &&
    (activeSubtab === 'customers' || activeSubtab === 'team-roles');
  const isPromotionsActive =
    activeModule === 'commerce' &&
    (activeSubtab === 'discounts' ||
      activeSubtab === 'coupons' ||
      activeSubtab === 'bundles' ||
      activeSubtab === 'flash-campaigns');
  const isLogisticsActive =
    activeModule === 'commerce' &&
    (activeSubtab === 'pathao-courier' || activeSubtab === 'redx-courier');
  const isAnalyticsActive = activeModule === 'overview' && activeSubtab === 'analytics';
  const isHomeActive = activeModule === 'overview' && activeSubtab === 'summary';
  const isSettingsActive = activeModule === 'system';

  const canViewHome =
    resolveEffectiveAreaPermission(activeRole, effectiveManagerPermissions, 'home') !==
    'hidden';
  const canViewOrders =
    resolveEffectiveAreaPermission(activeRole, effectiveManagerPermissions, 'orders') !==
    'hidden';
  const canViewProducts =
    resolveEffectiveAreaPermission(activeRole, effectiveManagerPermissions, 'products') !==
    'hidden';
  const canViewCustomerInfo =
    resolveEffectiveAreaPermission(
      activeRole,
      effectiveManagerPermissions,
      'customer-info'
    ) !== 'hidden';
  const canViewPeopleGroup = activeRole === 'owner' || canViewCustomerInfo;
  const canViewPromotions =
    resolveEffectiveAreaPermission(
      activeRole,
      effectiveManagerPermissions,
      'promotions'
    ) !== 'hidden';
  const canViewAnalytics =
    resolveEffectiveAreaPermission(
      activeRole,
      effectiveManagerPermissions,
      'analytics'
    ) !== 'hidden';
  const canViewLogistics =
    resolveEffectiveAreaPermission(
      activeRole,
      effectiveManagerPermissions,
      'logistics'
    ) !== 'hidden';
  const canViewSalesChannels =
    resolveEffectiveAreaPermission(
      activeRole,
      effectiveManagerPermissions,
      'sales-channels'
    ) !== 'hidden';

  const adminHeaderLogoSrc =
    content.global.faviconUrl?.trim() ||
    content.global.brandLogoUrl?.trim() ||
    DEFAULT_SITE_CONTENT.global.faviconUrl ||
    '';
  const isSquareBadgeLogo = Boolean(
    content.global.faviconUrl?.trim() || !content.global.brandLogoUrl?.trim()
  );

  return (
    <MotionConfig reducedMotion="user">
    <div
      data-testid="cms-portal"
      className="min-h-screen md:h-screen md:overflow-hidden bg-[#1A1A1A] text-[#1A1A1A] flex flex-col"
    >
      {/* Hidden JSON Import input shared across Settings & Bell Menu */}
      <input
        ref={importInputRef}
        type="file"
        accept="application/json"
        onChange={handleImportJson}
        className="sr-only"
      />

      {/* Exact Shopify Top Dark Command Header (#1A1A1A, h-[56px]) */}
      <header className="h-[56px] bg-[#1A1A1A] text-white px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 shrink-0 relative z-40">
        {/* Left: Mobile Menu + Gallery Sports Brand Logo + Sidebar Minimize Toggle */}
        <div
          className={`cms-sb-header-slot flex items-center justify-between gap-2 shrink-0 ${
            sidebarCollapsed ? 'md:w-[186px]' : 'md:w-[224px]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              aria-label="Toggle CMS menu"
              className="md:hidden w-8 h-8 rounded-[8px] bg-[#303030] hover:bg-[#3D3D3D] flex items-center justify-center text-[#E3E3E3] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('overview', 'summary')}
              aria-label="Gallery Sports Admin Home"
              className="flex items-center gap-2 text-white hover:opacity-90 transition-opacity cursor-pointer min-w-0"
            >
              {adminHeaderLogoSrc ? (
                <img
                  src={adminHeaderLogoSrc}
                  alt={safeBrandLabel}
                  data-testid="admin-brand-logo-img"
                  referrerPolicy="no-referrer"
                  className={`w-7 h-7 rounded-[7px] border border-white/15 bg-[#01182c] shrink-0 shadow-xs ${
                    isSquareBadgeLogo ? 'object-cover' : 'object-contain p-0.5'
                  }`}
                />
              ) : (
                <span className="w-7 h-7 rounded-[7px] bg-[#01182c] border border-white/15 text-[#FFFE54] text-[12px] font-bold flex items-center justify-center shrink-0">
                  {safeBrandLabel.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="hidden sm:inline text-[14px] font-semibold tracking-[-0.015em] truncate">
                {safeBrandLabel}
              </span>
            </button>
          </div>

          <button
            type="button"
            data-testid="sidebar-collapse-toggle"
            aria-label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            onClick={toggleSidebarCollapsed}
            className="hidden md:inline-flex items-center justify-center w-7 h-7 rounded-[7px] text-[#B5B5B5] hover:text-white hover:bg-[#303030] transition-colors cursor-pointer shrink-0 overflow-hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={sidebarCollapsed ? 'expand' : 'collapse'}
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.8, rotate: -10 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8, rotate: 10 }}
                transition={{ duration: 0.14, ease: SELVO_EASE }}
                className="inline-flex items-center justify-center"
              >
                {sidebarCollapsed ? (
                  <PanelLeft className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>

        {/* Center: Shopify #303030 Global Search Trigger */}
        <div className="flex-1 min-w-0 max-w-[520px] mx-auto">
          <button
            type="button"
            data-testid="shopify-global-search-trigger"
            onClick={() => {
              setSearchModalOpen(true);
              setBellMenuOpen(false);
              setProfileMenuOpen(false);
              setTimeout(() => searchInputRef.current?.focus(), 20);
            }}
            className="w-full h-[34px] px-2.5 sm:px-3 rounded-[9px] bg-[#303030] hover:bg-[#3A3A3A] border border-white/10 text-[#B5B5B5] hover:text-white flex items-center justify-between gap-2 text-[13px] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0 truncate">
              <Search className="w-3.5 h-3.5 text-[#B5B5B5] shrink-0" />
              <span className="truncate">
                {globalSearchQuery.trim() ? globalSearchQuery : 'Search'}
              </span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#9A9A9A] bg-[#222222] px-1.5 py-0.5 rounded-[5px] border border-white/10 shrink-0">
              ⌘K
            </span>
          </button>
        </div>

        {/* Right: Install App + Auto-Publish Status + Bell Tools Popover + Admin Role Switcher */}
        <div className="flex items-center gap-2 shrink-0 relative">
          <AdminPwaInstallButton />
          {isOwnerRole &&
            (publishStatus.kind === 'error' ? (
              <button
                type="button"
                data-testid="auto-publish-retry-btn"
                data-state="error"
                title={publishStatus.message || 'Auto-publish failed. Click to retry.'}
                onClick={handleRetryAutoPublish}
                className="inline-flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] bg-red-500/18 hover:bg-red-500/28 border border-red-400/40 text-red-200 text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                <span>Failed — Retry</span>
              </button>
            ) : publishStatus.kind === 'loading' || hasUnsavedChanges ? (
              <span
                role="status"
                aria-live="polite"
                data-testid="auto-publish-status"
                data-state="saving"
                className="inline-flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] bg-white/[0.08] border border-white/12 text-[#E3E3E3] text-[12px] font-medium whitespace-nowrap select-none"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[#E3E3E3]" />
                <span>Saving...</span>
              </span>
            ) : (
              <span
                role="status"
                aria-live="polite"
                data-testid="auto-publish-status"
                data-state="published"
                title={publishStatus.message || 'All edits published.'}
                className="inline-flex items-center gap-1.5 h-[30px] px-2.5 rounded-[8px] bg-emerald-500/14 border border-emerald-400/25 text-emerald-200 text-[12px] font-medium whitespace-nowrap select-none"
              >
                <span>Published ✓</span>
              </span>
            ))}

          {/* Notification & Studio Utilities Bell Button (Owner only) */}
          {isOwnerRole && (
            <div className="relative">
              <button
                type="button"
                data-testid="shopify-bell-menu-btn"
                aria-label="Studio notifications and quick backup actions"
                onClick={() => {
                  setBellMenuOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                className="w-[34px] h-[34px] rounded-[9px] bg-[#303030] hover:bg-[#3D3D3D] text-[#E3E3E3] flex items-center justify-center relative transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {(hasUnsavedChanges || publishStatus.kind === 'error') && (
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full absolute top-1.5 right-1.5 ${
                      publishStatus.kind === 'error' ? 'bg-red-400' : 'bg-[#28E074]'
                    }`}
                  />
                )}
              </button>

              <AnimatePresence>
                {bellMenuOpen && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: SELVO_EASE }}
                    data-testid="shopify-bell-popover"
                    className="absolute right-0 top-[calc(100%+8px)] w-[290px] rounded-[12px] border border-[#E3E3E3] bg-white text-[#1A1A1A] shadow-[0_14px_34px_rgba(0,0,0,0.2)] p-2 z-50 space-y-1"
                  >
                    <div className="px-2.5 py-2 border-b border-[#EAEAEA]">
                      <p className="text-[12.5px] font-semibold text-[#1A1A1A]">
                        {publishStatus.kind === 'error'
                          ? 'Auto-publish needs attention'
                          : hasUnsavedChanges || publishStatus.kind === 'loading'
                          ? 'Auto-publish queued'
                          : 'Storefront in sync'}
                      </p>
                      <p className="text-[11.5px] text-[#616161]">
                        {publishStatus.kind === 'error'
                          ? 'Click Failed — Retry in the top bar or check GitHub Sync settings.'
                          : hasUnsavedChanges || publishStatus.kind === 'loading'
                          ? 'Edits publish automatically 15s after your last change.'
                          : 'Live site matches current workspace state.'}
                      </p>
                    </div>

                    {importStatus && (
                      <div className="mx-1 px-2.5 py-1.5 rounded-[8px] bg-[#E3F5EE] text-[#008060] text-[11.5px] font-medium">
                        {importStatus}
                      </div>
                    )}

                    <button
                      type="button"
                      data-testid="copy-updated-code-btn"
                      onClick={() => void handleCopyUpdatedCode()}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[#303030] hover:bg-[#F5F5F5] cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-2">
                        {copiedCode ? (
                          <Check className="w-3.5 h-3.5 text-[#008060]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-[#616161]" />
                        )}
                        <span>{copiedCode ? 'Copied siteData.ts!' : 'Copy Updated Code'}</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleExportJson();
                        setBellMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[#303030] hover:bg-[#F5F5F5] cursor-pointer text-left"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#616161]" />
                      <span>Export Backup (.json)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        importInputRef.current?.click();
                        setBellMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[#303030] hover:bg-[#F5F5F5] cursor-pointer text-left"
                    >
                      <Activity className="w-3.5 h-3.5 text-[#616161]" />
                      <span>Import Backup (.json)</span>
                    </button>

                    {confirmReset ? (
                      <div className="p-2 rounded-[8px] bg-red-50 border border-red-200 flex items-center justify-between gap-2">
                        <span className="text-[11.5px] text-red-700 font-medium">Revert edits?</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              resetContent();
                              setConfirmReset(false);
                              setEditingCardId(null);
                              setBellMenuOpen(false);
                            }}
                            className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-medium cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                            className="px-2 py-0.5 rounded bg-white text-[#303030] text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[#4A4A4A] hover:bg-red-50 hover:text-red-700 cursor-pointer text-left"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Revert Unsaved Changes</span>
                      </button>
                    )}

                    <div className="border-t border-[#EAEAEA] pt-1">
                      <button
                        type="button"
                        onClick={onBackToSite}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[#005BD3] hover:bg-[#F0F6FF] cursor-pointer text-left"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview Live Storefront</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Store / Admin Role Switcher Pill */}
          <div className="relative">
            <button
              type="button"
              data-testid="admin-profile-switcher-btn"
              onClick={() => {
                setProfileMenuOpen((v) => !v);
                setBellMenuOpen(false);
              }}
              className="h-[34px] pl-2.5 pr-1.5 rounded-[9px] bg-[#303030] hover:bg-[#3D3D3D] flex items-center gap-2 text-left transition-colors cursor-pointer"
            >
              <span className="hidden md:inline text-[12.5px] font-medium text-white truncate max-w-[140px]">
                {activeRole === 'manager'
                  ? sessionName?.trim() || 'Manager'
                  : `${safeBrandLabel}®`}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-[6px] text-[11px] font-bold leading-none ${
                  activeRole === 'manager'
                    ? 'bg-[#E8F2FF] text-[#005BD3]'
                    : 'bg-[#28E074] text-[#052E16]'
                }`}
              >
                {activeRole === 'manager'
                  ? sessionRole === 'viewer'
                    ? 'VW'
                    : 'MG'
                  : adminProfile.initials}
              </span>
            </button>
            <AnimatePresence>
              {profileMenuOpen && (
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: SELVO_EASE }}
                  data-testid="admin-profile-popover"
                  className="absolute right-0 top-[calc(100%+8px)] w-[275px] rounded-[12px] border border-[#E3E3E3] bg-white text-[#1A1A1A] p-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.2)] z-50"
                >
                  <p className="px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#8A8A8A]">
                    {isRealOwner ? 'Active Admin Role' : 'Signed In As'}
                  </p>
                  {/* Store Owner (Only visible to real Owner sessions) */}
                  {isRealOwner && (
                    <button
                      type="button"
                      data-testid="admin-role-option-owner"
                      onClick={() => handleSwitchActiveRole('owner')}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] text-left transition-colors cursor-pointer ${
                        activeRole === 'owner' ? 'bg-[#F5F5F5]' : 'hover:bg-[#FAFAFA]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-[7px] bg-[#28E074] text-[#052E16] text-[10.5px] font-bold flex items-center justify-center shrink-0">
                          {adminProfile.initials}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[12.5px] font-medium text-[#1A1A1A] truncate">
                            Admin
                          </span>
                          <span className="block text-[10.5px] text-[#616161] truncate">
                            Primary owner · Full access
                          </span>
                        </span>
                      </span>
                      {activeRole === 'owner' && (
                        <Check className="w-3.5 h-3.5 text-[#008060] shrink-0" />
                      )}
                    </button>
                  )}
                  {/* Signed-in invited Manager / Viewer */}
                  {!isRealOwner && (
                    <button
                      type="button"
                      data-testid="admin-role-option-manager"
                      onClick={() => handleSwitchActiveRole('manager')}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] text-left transition-colors cursor-pointer bg-[#F5F5F5]"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-[7px] bg-[#E8F2FF] text-[#005BD3] text-[10.5px] font-bold flex items-center justify-center shrink-0">
                          {sessionRole === 'viewer' ? 'VW' : 'MG'}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[12.5px] font-medium text-[#1A1A1A] truncate">
                            {sessionName?.trim() || adminEmail || 'Manager'}
                          </span>
                          <span className="block text-[10.5px] text-[#616161] truncate">
                            {sessionRole === 'viewer'
                              ? 'Read-only Manager · View only'
                              : 'Manager · Custom access'}
                          </span>
                        </span>
                      </span>
                      <Check className="w-3.5 h-3.5 text-[#008060] shrink-0" />
                    </button>
                  )}

                  <div className="my-1 border-t border-[#EAEAEA]" />

                  <button
                    type="button"
                    onClick={onBackToSite}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-medium text-[#303030] hover:bg-[#F5F5F5] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#616161]" />
                    <span>Preview Live Storefront</span>
                  </button>

                  {isOwnerRole && (
                    <>
                      <button
                        type="button"
                        onClick={() => navigateTo('commerce', 'team-roles')}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-medium text-[#303030] hover:bg-[#F5F5F5] cursor-pointer"
                      >
                        <Users className="w-3.5 h-3.5 text-[#616161]" />
                        <span>Team &amp; Roles</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateTo('system', 'store-settings')}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-medium text-[#303030] hover:bg-[#F5F5F5] cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5 text-[#616161]" />
                        <span>Store &amp; Courier Settings</span>
                      </button>
                    </>
                  )}

                  {onLockPortal && (
                    <button
                      type="button"
                      data-testid="lock-cms-btn"
                      onClick={onLockPortal}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] text-[12.5px] font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Log out</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      {/* Shopify Global White Search Popover (Matches UI2_fbcf6bad.jpg) */}
      <AnimatePresence>
        {searchModalOpen && (
          <motion.div
            key="shopify-search-backdrop"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setSearchModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/30 flex items-start justify-center pt-3 px-3 sm:px-6"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Global admin search"
              data-testid="shopify-global-search-modal"
              initial={prefersReducedMotion ? false : { opacity: 0, y: -8, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: SELVO_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[660px] rounded-[14px] bg-white border border-[#E3E3E3] shadow-[0_22px_54px_rgba(0,0,0,0.22)] overflow-hidden"
            >
              {/* Search Input Top Box */}
              <div className="p-3 border-b border-[#EAEAEA] flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#616161] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    data-testid="shopify-global-search-input"
                    value={globalSearchQuery}
                    onChange={(e) => setGlobalSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && globalSearchResults.length > 0) {
                        e.preventDefault();
                        handleSelectGlobalSearchItem(globalSearchResults[0]);
                      }
                    }}
                    placeholder="Search orders, products, customers, or storefront sections..."
                    className="w-full h-10 pl-9 pr-3 rounded-[9px] border-2 border-[#303030] bg-white text-[13.5px] text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  aria-label="Close global search"
                  onClick={() => setSearchModalOpen(false)}
                  className="w-9 h-9 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center text-[#616161] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Filter Chips */}
              <div className="px-4 py-2.5 flex flex-wrap items-center gap-1.5 border-b border-[#F1F1F1]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'orders', label: 'Orders' },
                    { id: 'products', label: 'Products' },
                    { id: 'customers', label: 'Customers' },
                    { id: 'content', label: 'Content' },
                  ] as const
                ).map((chip) => {
                  const selected = searchScope === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      data-testid={`search-scope-chip-${chip.id}`}
                      onClick={() => setSearchScope(chip.id)}
                      className={`px-2.5 py-1 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#303030] text-white'
                          : 'bg-[#F0F0F0] hover:bg-[#E3E3E3] text-[#4A4A4A]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {/* Recent Searches */}
              {!globalSearchQuery.trim() && recentSearches.length > 0 && (
                <div className="px-4 pt-3 pb-2 border-b border-[#F1F1F1]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[12px] font-semibold text-[#616161]">
                      Recent searches
                    </span>
                    <button
                      type="button"
                      onClick={() => persistRecentSearches([])}
                      className="text-[12px] font-medium text-[#005BD3] hover:underline cursor-pointer"
                    >
                      Clear history
                    </button>
                  </div>
                  <div className="space-y-1">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setGlobalSearchQuery(term)}
                        className="w-full px-3 py-2 rounded-[8px] bg-[#F7F7F7] hover:bg-[#EFEFEF] flex items-center gap-2.5 text-[13px] text-[#303030] text-left cursor-pointer"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#8A8A8A]" />
                        <span>{term}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Search Results */}
              <div className="max-h-[340px] overflow-y-auto p-2">
                {globalSearchResults.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-[#616161]">
                    No matches for &ldquo;{globalSearchQuery}&rdquo;. Try another keyword.
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {globalSearchResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`search-result-${item.id}`}
                        onClick={() => handleSelectGlobalSearchItem(item)}
                        className="w-full px-3 py-2 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[#1A1A1A] truncate">
                            {item.title}
                          </p>
                          <p className="text-[11.5px] text-[#616161] truncate">
                            {item.subtitle}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-[#F1F1F1] text-[11px] font-medium text-[#4A4A4A] capitalize shrink-0">
                          {item.scope}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Split Shell: #EBEBEB Left Nested Sidebar + #F1F1F1 Canvas */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 md:overflow-hidden relative">
        {/* Mobile Slide-Over Drawer Backdrop */}
        <AnimatePresence>
          {mobileSidebarOpen && (
            <motion.button
              type="button"
              aria-label="Close admin menu"
              data-testid="mobile-sidebar-backdrop"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
              transition={{ duration: 0.18, ease: SELVO_EASE }}
              onClick={() => setMobileSidebarOpen(false)}
              className="md:hidden fixed inset-0 top-[56px] z-40 bg-black/45 cursor-pointer"
            />
          )}
        </AnimatePresence>

        <aside
          aria-label="Admin sidebar navigation"
          data-collapsed={sidebarCollapsed ? 'true' : 'false'}
          className={`cms-sb-aside ${
            mobileSidebarOpen
              ? 'flex fixed top-[56px] bottom-0 left-0 z-50 w-[264px] max-w-[82vw] overflow-y-auto shadow-2xl md:static md:inset-auto md:top-auto md:z-auto md:shadow-none md:overflow-hidden'
              : 'hidden md:flex'
          } ${
            sidebarCollapsed ? 'md:w-[58px] md:px-2' : 'md:w-[240px] md:px-3'
          } px-3 py-3.5 shrink-0 bg-[#EBEBEB] flex-col justify-between border-r md:border-r-0 border-[#DCDCDC] md:h-full overflow-x-hidden`}
        >
          <nav className="space-y-0.5 md:flex-1 md:min-h-0 md:overflow-y-auto overflow-x-hidden pb-[env(safe-area-inset-bottom)] md:pb-0">
            {/* Home */}
            {canViewHome && (
              <button
                type="button"
                data-testid="sidebar-module-overview"
                title={sidebarCollapsed ? 'Home' : undefined}
                aria-label="Home"
                onClick={() => navigateTo('overview', 'summary')}
                className={`cms-sb-row w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[8px] text-[13px] cursor-pointer ${
                  isHomeActive
                    ? 'bg-white text-[#1A1A1A] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-[#303030] font-medium hover:bg-black/[0.05]'
                }`}
              >
                <Home className="w-4 h-4 shrink-0 text-[#4A4A4A]" />
                <span className="cms-sb-label">Home</span>
              </button>
            )}

            {/* Orders with explicit + / - submenu toggle */}
            {canViewOrders && (
              <div>
                <div
                  className={`cms-sb-row w-full flex items-center rounded-[8px] ${
                    isOrdersActive
                      ? 'bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#303030] hover:bg-black/[0.05]'
                  }`}
                >
                  <button
                    type="button"
                    data-testid="sidebar-module-commerce"
                    title={sidebarCollapsed ? 'Orders' : undefined}
                    aria-label="Orders"
                    onClick={() => navigateTo('commerce', 'orders')}
                    className={`cms-sb-row flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] cursor-pointer text-left ${
                      isOrdersActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    <Package className="w-4 h-4 shrink-0 text-[#4A4A4A]" />
                    <span className="cms-sb-label">Orders</span>
                  </button>
                  <button
                    type="button"
                    data-testid="sidebar-toggle-orders"
                    aria-expanded={expandedSidebarGroups.orders}
                    aria-label={
                      expandedSidebarGroups.orders
                        ? 'Minimize Orders submenu'
                        : 'Expand Orders submenu'
                    }
                    title={expandedSidebarGroups.orders ? 'Minimize Orders' : 'Expand Orders'}
                    onClick={() =>
                      setExpandedSidebarGroups((prev) =>
                        toggleSidebarGroupExpanded(prev, 'orders')
                      )
                    }
                    className="cms-sb-toggle mr-1 w-6 h-6 rounded-[6px] flex items-center justify-center text-[#616161] hover:text-[#1A1A1A] hover:bg-black/[0.06] shrink-0 cursor-pointer"
                  >
                    <span
                      className={`cms-sb-submenu-chevron inline-flex ${
                        expandedSidebarGroups.orders ? 'rotate-180' : 'rotate-0'
                      }`}
                    >
                      {expandedSidebarGroups.orders ? (
                        <Minus className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {expandedSidebarGroups.orders && !sidebarCollapsed && (
                    <motion.div
                      key="submenu-orders"
                      data-testid="sidebar-submenu-orders"
                      initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: SELVO_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="mt-0.5 pl-8 pr-1 space-y-0.5">
                        {(
                          [
                            { id: 'orders', label: 'All Orders' },
                            { id: 'drafts', label: 'Drafts' },
                            { id: 'shipping-labels', label: 'Shipping labels' },
                          ] as const
                        ).map((child) => (
                          <button
                            key={child.id}
                            type="button"
                            data-testid={`sidebar-subtab-${child.id}`}
                            onClick={() => navigateTo('commerce', child.id)}
                            className={`w-full text-left px-2 py-1 rounded-[6px] text-[12.5px] transition-colors cursor-pointer ${
                              activeModule === 'commerce' && activeSubtab === child.id
                                ? 'text-[#1A1A1A] font-semibold bg-black/[0.04]'
                                : 'text-[#616161] hover:text-[#1A1A1A]'
                            }`}
                          >
                            {child.label}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Products with explicit + / - submenu toggle */}
            {canViewProducts && (
              <div>
                <div
                  className={`cms-sb-row w-full flex items-center rounded-[8px] ${
                    isProductsActive
                      ? 'bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#303030] hover:bg-black/[0.05]'
                  }`}
                >
                  <button
                    type="button"
                    data-testid="sidebar-nav-products"
                    title={sidebarCollapsed ? 'Products' : undefined}
                    aria-label="Products"
                    onClick={() => navigateTo('commerce', 'catalog')}
                    className={`cms-sb-row flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] cursor-pointer text-left ${
                      isProductsActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    <Tag className="w-4 h-4 shrink-0 text-[#4A4A4A]" />
                    <span className="cms-sb-label">Products</span>
                  </button>
                  <button
                    type="button"
                    data-testid="sidebar-toggle-products"
                    aria-expanded={expandedSidebarGroups.products}
                    aria-label={
                      expandedSidebarGroups.products
                        ? 'Minimize Products submenu'
                        : 'Expand Products submenu'
                    }
                    title={
                      expandedSidebarGroups.products ? 'Minimize Products' : 'Expand Products'
                    }
                    onClick={() =>
                      setExpandedSidebarGroups((prev) =>
                        toggleSidebarGroupExpanded(prev, 'products')
                      )
                    }
                    className="cms-sb-toggle mr-1 w-6 h-6 rounded-[6px] flex items-center justify-center text-[#616161] hover:text-[#1A1A1A] hover:bg-black/[0.06] shrink-0 cursor-pointer"
                  >
                    <span
                      className={`cms-sb-submenu-chevron inline-flex ${
                        expandedSidebarGroups.products ? 'rotate-180' : 'rotate-0'
                      }`}
                    >
                      {expandedSidebarGroups.products ? (
                        <Minus className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {expandedSidebarGroups.products && !sidebarCollapsed && (
                    <motion.div
                      key="submenu-products"
                      data-testid="sidebar-submenu-products"
                      initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: SELVO_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="mt-0.5 pl-8 pr-1 space-y-0.5">
                        <button
                          type="button"
                          data-testid="sidebar-nav-all-product"
                          onClick={() => {
                            navigateTo('commerce', 'catalog');
                            setEditingCardId(null);
                            setLastAddedProductId(null);
                          }}
                          className={`w-full text-left px-2 py-1 rounded-[6px] text-[12.5px] transition-colors cursor-pointer ${
                            activeModule === 'commerce' &&
                            (activeSubtab === 'catalog' || Boolean(activeProductForEditor))
                              ? 'text-[#1A1A1A] font-semibold bg-black/[0.05]'
                              : 'text-[#616161] hover:text-[#1A1A1A]'
                          }`}
                        >
                          All Products
                        </button>
                        <button
                          type="button"
                          data-testid="sidebar-nav-inventory"
                          onClick={() => navigateTo('commerce', 'hubs')}
                          className={`w-full text-left px-2 py-1 rounded-[6px] text-[12.5px] transition-colors cursor-pointer ${
                            activeModule === 'commerce' &&
                            activeSubtab === 'hubs' &&
                            !activeProductForEditor
                              ? 'text-[#1A1A1A] font-semibold bg-black/[0.05]'
                              : 'text-[#616161] hover:text-[#1A1A1A]'
                          }`}
                        >
                          Inventory and Hubs
                        </button>
                        <button
                          type="button"
                          data-testid="sidebar-nav-purchase-orders"
                          onClick={() => navigateTo('commerce', 'purchase-orders')}
                          className={`w-full text-left px-2 py-1 rounded-[6px] text-[12.5px] transition-colors cursor-pointer ${
                            activeModule === 'commerce' &&
                            activeSubtab === 'purchase-orders' &&
                            !activeProductForEditor
                              ? 'text-[#1A1A1A] font-semibold bg-black/[0.05]'
                              : 'text-[#616161] hover:text-[#1A1A1A]'
                          }`}
                        >
                          Purchase Order
                        </button>
                        <button
                          type="button"
                          data-testid="sidebar-nav-transfers"
                          onClick={() => navigateTo('commerce', 'transfers')}
                          className={`w-full text-left px-2 py-1 rounded-[6px] text-[12.5px] transition-colors cursor-pointer ${
                            activeModule === 'commerce' &&
                            activeSubtab === 'transfers' &&
                            !activeProductForEditor
                              ? 'text-[#1A1A1A] font-semibold bg-black/[0.05]'
                              : 'text-[#616161] hover:text-[#1A1A1A]'
                          }`}
                        >
                          Transfer Products
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* People (Expandable: Customer Info + Team & Roles) */}
            {canViewPeopleGroup && (
              <div>
                <div
                  className={`cms-sb-row w-full flex items-center rounded-[8px] ${
                    isPeopleActive
                      ? 'bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#303030] hover:bg-black/[0.05]'
                  }`}
                >
                  <button
                    type="button"
                    data-testid="sidebar-nav-people"
                    title={sidebarCollapsed ? 'People' : undefined}
                    aria-label="People"
                    onClick={() =>
                      navigateTo(
                        'commerce',
                        canViewCustomerInfo ? 'customers' : 'team-roles'
                      )
                    }
                    className={`cms-sb-row flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] cursor-pointer text-left ${
                      isPeopleActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    <Users className="w-4 h-4 shrink-0 text-[#4A4A4A]" />
                    <span className="cms-sb-label">People</span>
                  </button>
                  <button
                    type="button"
                    data-testid="sidebar-toggle-people"
                    aria-expanded={expandedSidebarGroups.people}
                    aria-label={
                      expandedSidebarGroups.people
                        ? 'Minimize People submenu'
                        : 'Expand People submenu'
                    }
                    title={expandedSidebarGroups.people ? 'Minimize People' : 'Expand People'}
                    onClick={() =>
                      setExpandedSidebarGroups((prev) =>
                        toggleSidebarGroupExpanded(prev, 'people')
                      )
                    }
                    className="cms-sb-toggle mr-1 w-6 h-6 rounded-[6px] flex items-center justify-center text-[#616161] hover:text-[#1A1A1A] hover:bg-black/[0.06] shrink-0 cursor-pointer"
                  >
                    <span
                      className={`cms-sb-submenu-chevron inline-flex ${
                        expandedSidebarGroups.people ? 'rotate-180' : 'rotate-0'
                      }`}
                    >
                      {expandedSidebarGroups.people ? (
                        <Minus className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {expandedSidebarGroups.people && !sidebarCollapsed && (
                    <motion.div
                      key="submenu-people"
                      data-testid="sidebar-submenu-people"
                      initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: SELVO_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="mt-0.5 pl-8 pr-1 space-y-0.5">
                        {canViewCustomerInfo && (
                          <button
                            type="button"
                            data-testid="sidebar-nav-customers"
                            onClick={() => navigateTo('commerce', 'customers')}
                            className={`w-full text-left px-2 py-1 rounded-[6px] text-[12.5px] transition-colors cursor-pointer ${
                              activeModule === 'commerce' && activeSubtab === 'customers'
                                ? 'text-[#1A1A1A] font-semibold bg-black/[0.05]'
                                : 'text-[#616161] hover:text-[#1A1A1A]'
                            }`}
                          >
                            Customer Info
                          </button>
                        )}
                        {isOwnerRole && (
                          <button
                            type="button"
                            data-testid="sidebar-nav-team-roles"
                            onClick={() => navigateTo('commerce', 'team-roles')}
                            className={`w-full text-left px-2 py-1 rounded-[6px] text-[12.5px] transition-colors cursor-pointer ${
                              activeModule === 'commerce' && activeSubtab === 'team-roles'
                                ? 'text-[#1A1A1A] font-semibold bg-black/[0.05]'
                                : 'text-[#616161] hover:text-[#1A1A1A]'
                            }`}
                          >
                            Team &amp; Roles
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Promotions (Expandable: Discounts, Coupons, Bundles & Combos, Flash Campaigns) */}
            {canViewPromotions && (
              <div>
                <div
                  className={`cms-sb-row w-full flex items-center rounded-[8px] ${
                    isPromotionsActive
                      ? 'bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#303030] hover:bg-black/[0.05]'
                  }`}
                >
                  <button
                    type="button"
                    data-testid="sidebar-nav-promotions"
                    title={sidebarCollapsed ? 'Promotions' : undefined}
                    aria-label="Promotions"
                    onClick={() => navigateTo('commerce', 'discounts')}
                    className={`cms-sb-row flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] cursor-pointer text-left ${
                      isPromotionsActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    <Percent className="w-4 h-4 shrink-0 text-[#4A4A4A]" />
                    <span className="cms-sb-label">Promotions</span>
                  </button>
                  <button
                    type="button"
                    data-testid="sidebar-toggle-promotions"
                    aria-expanded={expandedSidebarGroups.promotions}
                    aria-label={
                      expandedSidebarGroups.promotions
                        ? 'Minimize Promotions submenu'
                        : 'Expand Promotions submenu'
                    }
                    title={
                      expandedSidebarGroups.promotions
                        ? 'Minimize Promotions'
                        : 'Expand Promotions'
                    }
                    onClick={() =>
                      setExpandedSidebarGroups((prev) =>
                        toggleSidebarGroupExpanded(prev, 'promotions')
                      )
                    }
                    className="cms-sb-toggle mr-1 w-6 h-6 rounded-[6px] flex items-center justify-center text-[#616161] hover:text-[#1A1A1A] hover:bg-black/[0.06] shrink-0 cursor-pointer"
                  >
                    <span
                      className={`cms-sb-submenu-chevron inline-flex ${
                        expandedSidebarGroups.promotions ? 'rotate-180' : 'rotate-0'
                      }`}
                    >
                      {expandedSidebarGroups.promotions ? (
                        <Minus className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {expandedSidebarGroups.promotions && !sidebarCollapsed && (
                    <motion.div
                      key="submenu-promotions"
                      data-testid="sidebar-submenu-promotions"
                      initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: SELVO_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="mt-0.5 pl-8 pr-1 space-y-0.5">
                        {(
                          [
                            { id: 'discounts', label: 'Discounts' },
                            { id: 'coupons', label: 'Coupons' },
                            { id: 'bundles', label: 'Bundles & Combos' },
                            { id: 'flash-campaigns', label: 'Flash Campaigns' },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`sidebar-subtab-${item.id}`}
                            onClick={() => navigateTo('commerce', item.id)}
                            className={`w-full text-left px-2 py-1 rounded-[6px] text-[12.5px] transition-colors cursor-pointer ${
                              activeModule === 'commerce' && activeSubtab === item.id
                                ? 'text-[#1A1A1A] font-semibold bg-black/[0.05]'
                                : 'text-[#616161] hover:text-[#1A1A1A]'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Analytics */}
            {canViewAnalytics && (
              <button
                type="button"
                data-testid="sidebar-nav-analytics"
                title={sidebarCollapsed ? 'Analytics' : undefined}
                aria-label="Analytics"
                onClick={() => navigateTo('overview', 'analytics')}
                className={`cms-sb-row w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[8px] text-[13px] cursor-pointer ${
                  isAnalyticsActive
                    ? 'bg-white text-[#1A1A1A] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-[#303030] font-medium hover:bg-black/[0.05]'
                }`}
              >
                <LineChart className="w-4 h-4 shrink-0 text-[#4A4A4A]" />
                <span className="cms-sb-label">Analytics</span>
              </button>
            )}

            {/* Logistics with explicit + / - submenu toggle */}
            {canViewLogistics && (
              <div>
                <div
                  className={`cms-sb-row w-full flex items-center rounded-[8px] ${
                    isLogisticsActive
                      ? 'bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#303030] hover:bg-black/[0.05]'
                  }`}
                >
                  <button
                    type="button"
                    data-testid="sidebar-module-logistics"
                    title={sidebarCollapsed ? 'Logistics' : undefined}
                    aria-label="Logistics"
                    onClick={() => navigateTo('commerce', 'pathao-courier')}
                    className={`cms-sb-row flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] cursor-pointer text-left ${
                      isLogisticsActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    <Truck className="w-4 h-4 shrink-0 text-[#4A4A4A]" />
                    <span className="cms-sb-label">Logistics</span>
                  </button>
                  <button
                    type="button"
                    data-testid="sidebar-toggle-logistics"
                    aria-expanded={expandedSidebarGroups.logistics}
                    aria-label={
                      expandedSidebarGroups.logistics
                        ? 'Minimize Logistics submenu'
                        : 'Expand Logistics submenu'
                    }
                    title={
                      expandedSidebarGroups.logistics
                        ? 'Minimize Logistics'
                        : 'Expand Logistics'
                    }
                    onClick={() =>
                      setExpandedSidebarGroups((prev) =>
                        toggleSidebarGroupExpanded(prev, 'logistics')
                      )
                    }
                    className="cms-sb-toggle mr-1 w-6 h-6 rounded-[6px] flex items-center justify-center text-[#616161] hover:text-[#1A1A1A] hover:bg-black/[0.06] shrink-0 cursor-pointer"
                  >
                    <span
                      className={`cms-sb-submenu-chevron inline-flex ${
                        expandedSidebarGroups.logistics ? 'rotate-180' : 'rotate-0'
                      }`}
                    >
                      {expandedSidebarGroups.logistics ? (
                        <Minus className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {expandedSidebarGroups.logistics && !sidebarCollapsed && (
                    <motion.div
                      key="submenu-logistics"
                      data-testid="sidebar-submenu-logistics"
                      initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: SELVO_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="mt-0.5 pl-8 pr-1 space-y-0.5">
                        {(
                          [
                            { id: 'pathao-courier', label: 'Pathao Courier' },
                            { id: 'redx-courier', label: 'RedX Courier' },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            data-testid={`sidebar-subtab-${item.id}`}
                            onClick={() => navigateTo('commerce', item.id)}
                            className={`w-full text-left px-2 py-1 rounded-[6px] text-[12.5px] transition-colors cursor-pointer ${
                              activeModule === 'commerce' && activeSubtab === item.id
                                ? 'text-[#1A1A1A] font-semibold bg-black/[0.05]'
                                : 'text-[#616161] hover:text-[#1A1A1A]'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Sales channels section (Matches Shopify sidebar) */}
            {canViewSalesChannels && (
              <div className="pt-4">
                <div className="cms-sb-collapsed-divider hidden md:block border-t border-[#DCDCDC]" />
                <div className="cms-sb-section-head px-2.5 py-1 flex items-center justify-between text-[11.5px] font-medium text-[#616161]">
                  <span className="truncate whitespace-nowrap">Sales channels</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                </div>
                <div className="mt-0.5 space-y-0.5">
                  <a
                    href="/"
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="sidebar-online-store-link"
                    title={sidebarCollapsed ? 'Online Store' : undefined}
                    aria-label="Online Store (opens in a new tab)"
                    className="cms-sb-row w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[8px] text-[13px] font-medium text-[#303030] hover:bg-black/[0.05] transition-colors cursor-pointer"
                  >
                    <Store className="w-4 h-4 shrink-0 text-[#4A4A4A]" />
                    <span className="cms-sb-label">Online Store</span>
                  </a>
                </div>
              </div>
            )}
          </nav>

          {/* Pinned Bottom Settings (Always owner-only) */}
          {isOwnerRole && (
            <div className="pt-4 mt-4 border-t border-[#DCDCDC] shrink-0">
              <button
                type="button"
                data-testid="sidebar-github-sync"
                title={sidebarCollapsed ? 'Settings' : undefined}
                aria-label="Settings"
                onClick={() => navigateTo('system', 'store-settings')}
                className={`cms-sb-row w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] text-[13px] cursor-pointer relative ${
                  isSettingsActive
                    ? 'bg-white text-[#1A1A1A] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-[#303030] font-medium hover:bg-black/[0.05]'
                }`}
              >
                <span className="cms-sb-row flex items-center gap-2.5 min-w-0">
                  <Settings className="w-4 h-4 shrink-0 text-[#4A4A4A]" />
                  <span className="cms-sb-label">Settings</span>
                </span>
                {hasUnsavedChanges && (
                  <>
                    <span className="cms-sb-badge px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-semibold leading-none whitespace-nowrap">
                      Draft
                    </span>
                    <span
                      aria-hidden="true"
                      className="cms-sb-icon-dot hidden md:block w-2 h-2 rounded-full bg-amber-500 absolute top-1.5 right-1.5"
                    />
                  </>
                )}
              </button>
            </div>
          )}
        </aside>

        {/* Main Workspace Canvas (#F1F1F1 with rounded-tl-[12px] meeting #1A1A1A header) */}
        <main className="flex-1 min-w-0 min-h-0 bg-[#F1F1F1] md:rounded-tl-[12px] md:h-full overflow-y-auto px-4 sm:px-7 py-5 sm:py-6 pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-6 space-y-5">
          {/* Active Manager Mode & Permission Banner */}
          <AnimatePresence initial={false}>
            {activeRole === 'manager' && (
              <motion.div
                key="manager-mode-banner"
                data-testid="manager-mode-banner"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: SELVO_EASE }}
                className="rounded-[12px] border border-[#D3E3FD] bg-[#F0F6FF] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
              >
                <div className="flex items-center gap-2 min-w-0 text-[#1A1A1A]">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#E8F2FF] text-[#005BD3] text-[11px] font-semibold shrink-0">
                    {isReadOnlyAccess ? '• View only' : '• Manager active'}
                  </span>
                  <span className="truncate text-[#303030]">
                    {isRealOwner ? 'Previewing as ' : 'Signed in as '}
                    <strong>
                      {isRealOwner
                        ? 'Manager'
                        : sessionName?.trim() || adminEmail || 'Manager'}
                    </strong>{' '}
                    ({isReadOnlyAccess ? 'read-only access in this area' : 'edit access enabled'}).
                  </span>
                </div>
                {isRealOwner && (
                  <button
                    type="button"
                    data-testid="exit-manager-preview-btn"
                    onClick={() => handleSwitchActiveRole('owner')}
                    className="h-7 px-3 rounded-[7px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
                  >
                    Switch back to Admin
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Status Notifications */}
          <AnimatePresence initial={false}>
            {(importStatus || storageError) && (
              <motion.div
                key="status-notifications"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: SELVO_EASE }}
                className="flex flex-wrap items-center gap-2"
              >
                {importStatus && (
                  <span className="px-2.5 py-1 rounded-[8px] bg-[#E3F5EE] border border-[#B7E1D2] text-[#008060] text-[12px] font-medium">
                    {importStatus}
                  </span>
                )}
                {storageError && (
                  <span className="px-2.5 py-1 rounded-[8px] bg-red-50 border border-red-200 text-red-700 text-[12px] font-medium">
                    {storageError}
                  </span>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Global Publish Status Banner */}
          <AnimatePresence initial={false}>
            {publishStatus.kind !== 'idle' && activeModule !== 'system' && (
              <motion.div
                key="topbar-publish-status"
                role="status"
                aria-live="polite"
                data-testid="topbar-publish-status"
                initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: SELVO_EASE }}
                className={`rounded-[12px] px-4 py-2.5 border text-[12.5px] flex flex-wrap items-center justify-between gap-2 ${
                  publishStatus.kind === 'loading'
                    ? 'bg-blue-50 border-blue-200 text-blue-900'
                    : publishStatus.kind === 'success'
                    ? 'bg-[#E3F5EE] border-[#B7E1D2] text-[#008060]'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {publishStatus.kind === 'loading' ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0 text-blue-700" />
                  ) : publishStatus.kind === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#008060]" />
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
                      onClick={() => navigateTo('system', 'github-webhook')}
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
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${activeModule}:${activeSubtab}:${activeProductForEditor?.id ?? ''}:${
                createOrderMode.active ? createOrderMode.draftId ?? 'new-order' : ''
              }:${showSearchCardsOverride ? 'search' : ''}:${
                effectiveAreaPermission === 'hidden' ? 'hidden' : 'view'
              }`}
              data-testid="cms-page-transition"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: SELVO_EASE }}
            >
          {effectiveAreaPermission === 'hidden' ? (
            <div
              data-testid="restricted-area-card"
              className="rounded-[12px] border border-[#E3E3E3] bg-white p-10 text-center space-y-3"
            >
              <Lock className="w-7 h-7 text-[#616161] mx-auto" />
              <h2 className="text-[16px] font-semibold text-[#1A1A1A]">
                Owner-only or restricted section
              </h2>
              <p className="text-[13px] text-[#616161] max-w-md mx-auto">
                Your current Manager permissions do not include access to this area.
              </p>
              {isRealOwner && (
                <button
                  type="button"
                  onClick={() => handleSwitchActiveRole('owner')}
                  className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
                >
                  Switch back to Admin
                </button>
              )}
            </div>
          ) : activeProductForEditor ? (
            <ShopifyProductEditor
              product={activeProductForEditor}
              defaultProduct={defaultProductForEditor}
              content={content}
              brandName={safeBrandLabel}
              isPublishing={publishStatus.kind === 'loading'}
              onPatchProduct={(patch) =>
                safeUpdateContent((prev) => ({
                  ...prev,
                  shopPage: {
                    ...prev.shopPage,
                    products: prev.shopPage.products.map((item) => {
                      if (item.id !== activeProductForEditor.id) return item;
                      const mergedItem = { ...item, ...patch };
                      if (typeof patch.stock === 'number') {
                        return updateTotalStockForProduct(
                          mergedItem,
                          patch.stock,
                          prev.shopPage.hubs
                        );
                      }
                      return mergedItem;
                    }),
                  },
                }))
              }
              onDeleteProduct={() => {
                if (isReadOnlyAccess) return;
                safeUpdateContent((prev) => ({
                  ...prev,
                  shopPage: {
                    ...prev.shopPage,
                    products: deleteProductFromContent(
                      prev.shopPage.products,
                      activeProductForEditor.id
                    ),
                  },
                }));
                setEditingCardId(null);
              }}
              onOpenCategories={() => {
                if (!isReadOnlyAccess) setEditingCardId('shop-header');
              }}
              onBack={() => setEditingCardId(null)}
              onPublishLive={handleRetryAutoPublish}
            />
          ) : !showSearchCardsOverride && activeModule === 'overview' ? (
            <CmsOverviewPanel
              subtab={activeSubtab as OverviewSubtab}
              timeframe={timeframe}
              adminProfile={adminProfile}
              adminToken={adminToken}
              products={content.shopPage.products}
              categories={content.shopPage.categories}
              hubs={content.shopPage.hubs}
              onChangeTimeframe={setTimeframe}
              onOpenOrders={() => navigateTo('commerce', 'orders')}
              onOpenCatalog={() => navigateTo('commerce', 'catalog')}
              onOpenAnalytics={() => navigateTo('overview', 'analytics')}
            />
          ) : !showSearchCardsOverride &&
            activeModule === 'commerce' &&
            createOrderMode.active &&
            !isReadOnlyAccess ? (
            <CmsCreateOrderEditor
              key={`${createOrderMode.draftId ?? 'new'}-${createOrderSessionKey}`}
              products={content.shopPage.products}
              existingDrafts={effectiveDraftOrders}
              existingOrders={cachedOrders}
              initialDraft={
                createOrderMode.draftId
                  ? effectiveDraftOrders.find((d) => d.id === createOrderMode.draftId) ?? null
                  : null
              }
              shippingSettings={effectiveShippingSettings}
              adminToken={adminToken}
              brandName={content.global.brandName}
              onBack={() => setCreateOrderMode({ active: false, draftId: null })}
              onSaveDraft={(draft) => {
                handleSaveDraftOrder(draft);
                setCreateOrderMode({ active: true, draftId: draft.id });
              }}
              onConvertToOrder={handleConvertDraftToOrder}
              onViewCreatedOrder={(orderId) => {
                setCreateOrderMode({ active: false, draftId: null });
                navigateTo('commerce', 'orders');
                setInitialOrderDetailId(orderId);
              }}
              onCreateAnotherOrder={() => {
                setCreateOrderSessionKey((k) => k + 1);
                setCreateOrderMode({ active: true, draftId: null });
              }}
            />
          ) : !showSearchCardsOverride &&
            activeModule === 'commerce' &&
            activeSubtab === 'orders' ? (
            <CmsOrdersPanel
              adminToken={adminToken}
              brandName={content.global.brandName}
              products={content.shopPage.products}
              readOnly={isReadOnlyAccess}
              initialSelectedOrderId={initialOrderDetailId}
              onClearInitialSelectedOrder={() => setInitialOrderDetailId(null)}
              onCreateOrder={() => {
                if (!isReadOnlyAccess) {
                  setCreateOrderMode({ active: true, draftId: null });
                }
              }}
              onOrdersLoaded={setCachedOrders}
            />
          ) : !showSearchCardsOverride &&
            activeModule === 'commerce' &&
            activeSubtab === 'drafts' ? (
            <CmsDraftOrdersPanel
              drafts={effectiveDraftOrders}
              brandName={content.global.brandName}
              onCreateDraftOrder={() => {
                if (!isReadOnlyAccess) {
                  setCreateOrderMode({ active: true, draftId: null });
                }
              }}
              onEditDraftOrder={(draft) => {
                if (!isReadOnlyAccess) {
                  setCreateOrderMode({ active: true, draftId: draft.id });
                }
              }}
              onUpdateDraft={(nextDraft) => {
                if (!isReadOnlyAccess) handleSaveDraftOrder(nextDraft);
              }}
              onConvertDraftToOrder={handleConvertDraftToOrder}
            />
          ) : !showSearchCardsOverride &&
            activeModule === 'commerce' &&
            activeSubtab === 'shipping-labels' ? (
            <CmsShippingLabelsPanel
              adminToken={adminToken}
              shippingSettings={effectiveShippingSettings}
              onSaveShippingSettings={(nextSettings) =>
                safeUpdateContent((prev) => ({
                  ...prev,
                  shopPage: {
                    ...prev.shopPage,
                    shippingSettings: nextSettings,
                  },
                }))
              }
              onOpenOrderDetail={(oid) => {
                navigateTo('commerce', 'orders');
                setInitialOrderDetailId(oid);
              }}
            />
          ) : !showSearchCardsOverride &&
            activeModule === 'commerce' &&
            activeSubtab === 'hubs' ? (
            <CmsHubsPanel
              hubs={content.shopPage.hubs}
              products={content.shopPage.products}
              categories={content.shopPage.categories}
              transfers={content.shopPage.inventoryTransfers ?? []}
              onChangeHubsAndProducts={(nextHubs, nextProducts) =>
                safeUpdateContent((prev) => ({
                  ...prev,
                  shopPage: {
                    ...prev.shopPage,
                    hubs: nextHubs,
                    products: nextProducts,
                  },
                }))
              }
              onAssignProductHub={(productId, nextHubId) =>
                safeUpdateContent((prev) => ({
                  ...prev,
                  shopPage: {
                    ...prev.shopPage,
                    products: prev.shopPage.products.map((p) =>
                      p.id === productId ? { ...p, hubId: nextHubId } : p
                    ),
                  },
                }))
              }
              onEditProduct={(productId) => {
                if (!isReadOnlyAccess) setEditingCardId(`product:${productId}`);
              }}
            />
          ) : !showSearchCardsOverride &&
            activeModule === 'commerce' &&
            activeSubtab === 'purchase-orders' ? (
            <CmsPurchaseOrdersPanel
              purchaseOrders={content.shopPage.purchaseOrders ?? []}
              products={content.shopPage.products}
              hubs={content.shopPage.hubs}
              onChangePurchaseOrdersAndProducts={(nextPurchaseOrders, nextProducts) =>
                safeUpdateContent((prev) => ({
                  ...prev,
                  shopPage: {
                    ...prev.shopPage,
                    purchaseOrders: nextPurchaseOrders,
                    products: nextProducts,
                  },
                }))
              }
            />
          ) : !showSearchCardsOverride &&
            activeModule === 'commerce' &&
            activeSubtab === 'transfers' ? (
            <CmsTransfersPanel
              transfers={content.shopPage.inventoryTransfers ?? []}
              products={content.shopPage.products}
              hubs={content.shopPage.hubs}
              onChangeTransfersAndProducts={(nextTransfers, nextProducts) =>
                safeUpdateContent((prev) => ({
                  ...prev,
                  shopPage: {
                    ...prev.shopPage,
                    inventoryTransfers: nextTransfers,
                    products: nextProducts,
                  },
                }))
              }
            />
          ) : !showSearchCardsOverride &&
            activeModule === 'commerce' &&
            activeSubtab === 'customers' ? (
            <CmsCustomersPanel
              adminToken={adminToken}
              manualCustomers={peopleConfig.manualCustomers}
              customerNotesByKey={peopleConfig.customerNotesByKey}
              removedCustomerKeys={peopleConfig.removedCustomerKeys ?? []}
              readOnly={isReadOnlyAccess}
              onAddManualCustomer={(nextCustomer) =>
                safeUpdateContent((prev) => {
                  const prevPeople = mergePeopleContent(prev.people);
                  const addedKey = resolveCustomerIdentityKey({
                    email: nextCustomer.email,
                    phone: nextCustomer.phone,
                    fullName: nextCustomer.fullName,
                    fallbackId: nextCustomer.id,
                  });
                  return {
                    ...prev,
                    people: {
                      ...prevPeople,
                      manualCustomers: [nextCustomer, ...prevPeople.manualCustomers],
                      removedCustomerKeys: (prevPeople.removedCustomerKeys ?? []).filter(
                        (k) => k !== addedKey
                      ),
                    },
                  };
                })
              }
              onDeleteManualCustomer={(manualId) =>
                safeUpdateContent((prev) => {
                  const prevPeople = mergePeopleContent(prev.people);
                  return {
                    ...prev,
                    people: {
                      ...prevPeople,
                      manualCustomers: prevPeople.manualCustomers.filter(
                        (c) => c.id !== manualId
                      ),
                    },
                  };
                })
              }
              onDeleteCustomerProfile={({ key, manualId, hideFromOrders }) =>
                safeUpdateContent((prev) => {
                  const prevPeople = mergePeopleContent(prev.people);
                  const nextNotes = { ...prevPeople.customerNotesByKey };
                  delete nextNotes[key];
                  const nextRemoved = hideFromOrders
                    ? Array.from(new Set([...(prevPeople.removedCustomerKeys ?? []), key]))
                    : prevPeople.removedCustomerKeys ?? [];
                  return {
                    ...prev,
                    people: {
                      ...prevPeople,
                      manualCustomers: prevPeople.manualCustomers.filter((c) => {
                        if (manualId && c.id === manualId) return false;
                        const candidateKey = resolveCustomerIdentityKey({
                          email: c.email,
                          phone: c.phone,
                          fullName: c.fullName,
                          fallbackId: c.id,
                        });
                        return candidateKey !== key;
                      }),
                      customerNotesByKey: nextNotes,
                      removedCustomerKeys: nextRemoved,
                    },
                  };
                })
              }
              onSaveCustomerNote={(customerKey, noteText, manualId) =>
                safeUpdateContent((prev) => {
                  const prevPeople = mergePeopleContent(prev.people);
                  return {
                    ...prev,
                    people: {
                      ...prevPeople,
                      customerNotesByKey: {
                        ...prevPeople.customerNotesByKey,
                        [customerKey]: noteText,
                      },
                      manualCustomers: manualId
                        ? prevPeople.manualCustomers.map((c) =>
                            c.id === manualId
                              ? { ...c, note: noteText, updatedAt: new Date().toISOString() }
                              : c
                          )
                        : prevPeople.manualCustomers,
                    },
                  };
                })
              }
              onOpenOrderDetail={(oid) => {
                navigateTo('commerce', 'orders');
                setInitialOrderDetailId(oid);
              }}
            />
          ) : !showSearchCardsOverride &&
            isRealOwner &&
            activeModule === 'commerce' &&
            activeSubtab === 'team-roles' ? (
            <CmsTeamRolesPanel
              coOwner={peopleConfig.coOwner}
              savedPermissions={peopleConfig.managerPermissions}
              activeRole={activeRole}
              adminToken={adminToken}
              onSaveCoOwner={(nextCoOwner) =>
                updateContent((prev) => {
                  const prevPeople = mergePeopleContent(prev.people);
                  return {
                    ...prev,
                    people: {
                      ...prevPeople,
                      coOwner: nextCoOwner,
                    },
                  };
                })
              }
              onSavePermissions={(nextPermissions) =>
                updateContent((prev) => {
                  const prevPeople = mergePeopleContent(prev.people);
                  return {
                    ...prev,
                    people: {
                      ...prevPeople,
                      managerPermissions: nextPermissions,
                      permissionsUpdatedAt: new Date().toISOString(),
                    },
                  };
                })
              }
              onSwitchRole={handleSwitchActiveRole}
            />
          ) : !showSearchCardsOverride && isPromotionsActive ? (
            <CmsPromotionsPanel
              subtab={activeSubtab as PromotionsSubtab}
              promotions={mergePromotionsConfig(content.promotions)}
              products={content.shopPage.products}
              categories={content.shopPage.categories}
              orders={cachedOrders}
              readOnly={isReadOnlyAccess}
              onChangePromotions={(nextPromotions) =>
                safeUpdateContent((prev) => ({
                  ...prev,
                  promotions: nextPromotions,
                }))
              }
            />
          ) : !showSearchCardsOverride && isLogisticsActive ? (
            <CmsLogisticsPanel
              carrier={activeSubtab === 'redx-courier' ? 'redx' : 'pathao'}
              adminToken={adminToken}
              readOnly={isReadOnlyAccess}
              settings={
                activeSubtab === 'redx-courier'
                  ? content.logistics?.redx ?? DEFAULT_LOGISTICS_SETTINGS.redx
                  : content.logistics?.pathao ?? DEFAULT_LOGISTICS_SETTINGS.pathao
              }
              shippingSettings={effectiveShippingSettings}
              onOpenOrderDetail={(oid) => {
                navigateTo('commerce', 'orders');
                setInitialOrderDetailId(oid);
              }}
              onOpenCourierSettings={
                isOwnerRole
                  ? () => navigateTo('system', 'courier-integration')
                  : undefined
              }
            />
          ) : !showSearchCardsOverride && isRealOwner && activeModule === 'system' ? (
            <CmsSystemPanel
              subtab={activeSubtab as SystemSubtab}
              settings={githubSettings}
              content={content}
              storeCards={allCards}
              editingCardId={editingCardId}
              activeStoreSection={storeSettingsSection}
              hasUnsavedChanges={hasUnsavedChanges}
              publishStatus={publishStatus}
              copiedCode={copiedCode}
              adminEmail={adminEmail || adminProfile.email}
              adminToken={adminToken}
              logisticsSettings={content.logistics ?? DEFAULT_LOGISTICS_SETTINGS}
              onChangeSubtab={(sub) => setActiveSubtab(sub)}
              onChangeStoreSection={setStoreSettingsSection}
              onEditCard={(cardId) => setEditingCardId(cardId)}
              onUpdateHero={(nextHero) =>
                safeUpdateContent((prev) => ({
                  ...prev,
                  hero: nextHero,
                }))
              }
              onUpdateAuthShowcase={(nextAuthShowcase) =>
                safeUpdateContent((prev) => ({
                  ...prev,
                  authShowcase: nextAuthShowcase,
                }))
              }
              onAddNewBrand={handleAddNewBrand}
              onSaveCarrierPublicSettings={(carrierKey, nextSettings) =>
                safeUpdateContent((prev) => ({
                  ...prev,
                  logistics: {
                    pathao:
                      carrierKey === 'pathao'
                        ? nextSettings
                        : prev.logistics?.pathao ?? DEFAULT_LOGISTICS_SETTINGS.pathao,
                    redx:
                      carrierKey === 'redx'
                        ? nextSettings
                        : prev.logistics?.redx ?? DEFAULT_LOGISTICS_SETTINGS.redx,
                  },
                }))
              }
              onChangeSettings={handleChangeGitHubSettings}
              onClearToken={handleClearGitHubToken}
              onPublishToGitHub={handleRetryAutoPublish}
              onCopyUpdatedCode={handleCopyUpdatedCode}
              onExportJson={handleExportJson}
              onTriggerImportJson={() => importInputRef.current?.click()}
              onResetContent={() => {
                resetContent();
                setConfirmReset(false);
                setEditingCardId(null);
              }}
              onLockPortal={onLockPortal}
            />
          ) : !showSearchCardsOverride &&
            activeModule === 'commerce' &&
            activeSubtab === 'catalog' ? (
            <ShopifyProductsTable
              products={content.shopPage.products}
              categories={content.shopPage.categories}
              hubs={
                content.shopPage.hubs && content.shopPage.hubs.length > 0
                  ? content.shopPage.hubs
                  : DEFAULT_HUBS
              }
              brandName={safeBrandLabel}
              onSelectProduct={(productId) => setEditingCardId(`product:${productId}`)}
              onAddProduct={() => {
                if (!isReadOnlyAccess) handleAddNewProduct();
              }}
              onOpenCategories={() => {
                if (!isReadOnlyAccess) setEditingCardId('shop-header');
              }}
              onExportJson={handleExportJson}
              onImportJson={() => {
                if (!isReadOnlyAccess) importInputRef.current?.click();
              }}
            />
          ) : (
            /* Storefront & Asset Cards Header + Grid */
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
                    {breadcrumb.subtabLabel}
                  </h1>
                  <p className="mt-0.5 text-[12.5px] text-[#616161]">
                    {activeMod.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">

                  {activeModule === 'assets' && activeSubtab === 'partner-brands' && (
                    <button
                      type="button"
                      data-testid="add-brand-btn"
                      onClick={handleAddNewBrand}
                      className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Brand</span>
                    </button>
                  )}

                  {activeModule === 'storefront' &&
                    activeSubtab === 'landing-copy' &&
                    !showSearchCardsOverride && (
                      <div className="relative">
                        <select
                          aria-label="Filter landing section"
                          value={landingSubtab}
                          onChange={(e) => setLandingSubtab(e.target.value)}
                          className="appearance-none h-8 pl-3 pr-8 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] font-medium text-[#303030] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                        >
                          {LANDING_SUBTABS.map((sub) => (
                            <option key={sub} value={sub}>
                              {sub}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-[#616161] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    )}

                  <div className="inline-flex items-center rounded-[8px] border border-[#D4D4D4] bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setFieldFilter('all')}
                      className={`px-2 py-1 rounded-[6px] text-[11.5px] font-medium cursor-pointer ${
                        fieldFilter === 'all' ? 'bg-[#1A1A1A] text-white' : 'text-[#616161]'
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setFieldFilter('media')}
                      className={`px-2 py-1 rounded-[6px] text-[11.5px] font-medium cursor-pointer ${
                        fieldFilter === 'media' ? 'bg-[#1A1A1A] text-white' : 'text-[#616161]'
                      }`}
                    >
                      Media
                    </button>
                  </div>

                  <div className="flex items-center rounded-[8px] border border-[#D4D4D4] bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('cards')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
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
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
                        viewMode === 'list'
                          ? 'bg-[#1A1A1A] text-white'
                          : 'text-[#616161] hover:text-[#1A1A1A]'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>List</span>
                    </button>
                  </div>
                </div>
              </div>

              {groupedCards.length === 0 ? (
                <div className="py-16 text-center rounded-[12px] border border-dashed border-[#D4D4D4] bg-white">
                  <HelpCircle className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2.5" />
                  <p className="text-[15px] font-medium text-[#1A1A1A]">
                    No matching sections found
                  </p>
                  <p className="mt-1 text-[13px] text-[#616161]">
                    Try clearing your search or switching filters.
                  </p>
                </div>
              ) : (
                <div
                  key={`${activeModule}-${activeSubtab}-${landingSubtab}-${viewMode}`}
                  className="space-y-6"
                >
                  {groupedCards.map(([groupName, groupItems]) => (
                    <section key={groupName} aria-label={groupName}>
                      <div className="flex items-center gap-2 mb-3">
                        <h2 className="text-[13.5px] font-semibold text-[#1A1A1A]">
                          {groupName}
                        </h2>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#E3E3E3] text-[11px] font-medium text-[#616161] tabular-nums">
                          {groupItems.length}
                        </span>
                      </div>

                      {viewMode === 'cards' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                          {groupItems.map((card, idx) => (
                            <motion.button
                              key={card.id}
                              type="button"
                              data-testid={`cms-card-${card.id}`}
                              onClick={() => setEditingCardId(card.id)}
                              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : {
                                      duration: 0.3,
                                      delay: Math.min(idx * 0.03, 0.25),
                                      ease: SELVO_EASE,
                                    }
                              }
                              className={`rounded-[12px] border bg-white p-4 text-left transition-all cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-[#BDBDBD] ${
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
                                    className={`w-11 h-11 rounded-[10px] border border-[#E3E3E3] shrink-0 ${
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
                                  <div className="w-11 h-11 rounded-[10px] border border-[#E3E3E3] shrink-0 bg-[#1A1A1A] text-white flex items-center justify-center text-[13px] font-semibold">
                                    {card.monogram ?? card.title.charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <h3 className="text-[14px] font-semibold text-[#1A1A1A] truncate">
                                    {card.title}
                                  </h3>
                                  <p className="text-[12px] text-[#616161] truncate">
                                    {card.subtitle}
                                  </p>
                                </div>
                              </div>

                              <div className="mt-3.5">
                                <CmsAnimatedProgressBar
                                  percent={card.progressPercent}
                                  tone={BAR_COLOR_TO_TONE[card.barColor]}
                                  delay={0.05 + Math.min(idx * 0.02, 0.18)}
                                />
                                <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-[#616161] tabular-nums">
                                  <span>{card.metricLeft}</span>
                                  <span>{card.metricRight}</span>
                                </div>
                              </div>

                              <div className="mt-3 pt-2.5 border-t border-[#F1F1F1] flex items-center gap-2 text-[12px] text-[#4A4A4A]">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#008060] shrink-0" />
                                <span className="truncate">{card.previewLine}</span>
                              </div>
                            </motion.button>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-[12px] border border-[#E3E3E3] divide-y divide-[#EAEAEA] overflow-hidden bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                          {groupItems.map((card, idx) => (
                            <motion.button
                              key={card.id}
                              type="button"
                              onClick={() => setEditingCardId(card.id)}
                              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : {
                                      duration: 0.22,
                                      delay: Math.min(idx * 0.02, 0.2),
                                      ease: SELVO_EASE,
                                    }
                              }
                              className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {card.thumbnail ? (
                                  <img
                                    src={card.thumbnail}
                                    alt={card.title}
                                    referrerPolicy="no-referrer"
                                    className={`w-9 h-9 rounded-[8px] border border-[#E3E3E3] shrink-0 ${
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
                                  <div className="w-9 h-9 rounded-[8px] border border-[#E3E3E3] shrink-0 bg-[#1A1A1A] text-white flex items-center justify-center text-[11px] font-semibold">
                                    {card.monogram ?? card.title.charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="text-[13.5px] font-medium text-[#1A1A1A] truncate">
                                    {card.title}
                                  </p>
                                  <p className="text-[12px] text-[#616161] truncate">
                                    {card.previewLine}
                                  </p>
                                </div>
                              </div>
                              <span className="px-2.5 py-1 rounded-[7px] bg-[#F5F5F5] border border-[#E3E3E3] text-[12px] font-medium text-[#1A1A1A] shrink-0">
                                Edit
                              </span>
                            </motion.button>
                          ))}
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              )}
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (hidden on desktop md+) */}
      <nav
        aria-label="Mobile admin navigation"
        data-testid="mobile-admin-bottom-nav"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#1A1A1A] border-t border-white/10 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-stretch justify-around h-[58px] px-1">
          {canViewHome && (
            <button
              type="button"
              onClick={() => navigateTo('overview', 'summary')}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium cursor-pointer transition-colors ${
                isHomeActive ? 'text-[#FFFE54]' : 'text-[#B5B5B5]'
              }`}
            >
              <Home className="w-[18px] h-[18px]" />
              <span>Home</span>
            </button>
          )}
          {canViewOrders && (
            <button
              type="button"
              onClick={() => navigateTo('commerce', 'orders')}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium cursor-pointer transition-colors ${
                isOrdersActive ? 'text-[#FFFE54]' : 'text-[#B5B5B5]'
              }`}
            >
              <Package className="w-[18px] h-[18px]" />
              <span>Orders</span>
            </button>
          )}
          {canViewProducts && (
            <button
              type="button"
              onClick={() => navigateTo('commerce', 'catalog')}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium cursor-pointer transition-colors ${
                isProductsActive ? 'text-[#FFFE54]' : 'text-[#B5B5B5]'
              }`}
            >
              <Tag className="w-[18px] h-[18px]" />
              <span>Products</span>
            </button>
          )}
          {canViewCustomerInfo && (
            <button
              type="button"
              onClick={() => navigateTo('commerce', 'customers')}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium cursor-pointer transition-colors ${
                isPeopleActive ? 'text-[#FFFE54]' : 'text-[#B5B5B5]'
              }`}
            >
              <Users className="w-[18px] h-[18px]" />
              <span>Customers</span>
            </button>
          )}
          <button
            type="button"
            aria-label="Open full admin menu"
            aria-expanded={mobileSidebarOpen}
            onClick={() => setMobileSidebarOpen((v) => !v)}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium cursor-pointer transition-colors ${
              mobileSidebarOpen ? 'text-[#FFFE54]' : 'text-[#B5B5B5]'
            }`}
          >
            <Menu className="w-[18px] h-[18px]" />
            <span>Menu</span>
          </button>
        </div>
      </nav>

      {/* Non-intrusive offline indicator (only shown when network drops) */}
      <AdminOfflineBanner />

      {/* Right Slide-Over Editor Drawer (for non-product cards: Storefront, Brands, Policies, Categories) */}
      <AnimatePresence>
        {editingCardId && activeCardDescriptor && !editingCardId.startsWith('product:') && (
          <motion.div
            key="cms-drawer-backdrop"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.2, ease: SELVO_EASE }}
            className="fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[2px]"
            onClick={() => setEditingCardId(null)}
          >
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label={`Edit ${activeCardDescriptor.title}`}
              initial={prefersReducedMotion ? false : { x: 36, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: 36, opacity: 0 }}
              transition={{ duration: 0.26, ease: SELVO_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] h-full bg-white shadow-2xl border-l border-[#E3E3E3] flex flex-col"
            >
              <div className="px-5 py-4 border-b border-[#EAEAEA] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {activeCardDescriptor.thumbnail ? (
                    <img
                      src={activeCardDescriptor.thumbnail}
                      alt={activeCardDescriptor.title}
                      referrerPolicy="no-referrer"
                      className={`w-9 h-9 rounded-[8px] border border-[#E3E3E3] shrink-0 ${
                        activeCardDescriptor.id === 'footer-logo'
                          ? content.global.footerLogoUrl
                            ? 'bg-white'
                            : 'bg-[#01182c]'
                          : activeCardDescriptor.id === 'company-logo'
                          ? 'bg-[#01182c]'
                          : 'bg-[#F5F5F5]'
                      } ${
                        activeCardDescriptor.isLogoThumb ? 'object-contain p-1' : 'object-cover'
                      }`}
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-[8px] border border-[#E3E3E3] shrink-0 bg-[#1A1A1A] text-white flex items-center justify-center text-[11px] font-semibold">
                      {activeCardDescriptor.monogram ??
                        activeCardDescriptor.title.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-[#1A1A1A] truncate">
                      {activeCardDescriptor.title}
                    </p>
                    <p className="text-[12px] text-[#616161] truncate">
                      {activeCardDescriptor.group} · Ready to publish
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close editor drawer"
                  onClick={() => setEditingCardId(null)}
                  className="w-8 h-8 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center text-[#303030] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5">{renderDrawerContent()}</div>

              <div className="px-5 py-3.5 border-t border-[#EAEAEA] bg-[#F7F7F7] flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-[12px] text-[#4A4A4A] font-medium">
                  <MessageSquare className="w-3.5 h-3.5 text-[#008060]" />
                  Preview updated — publish to save live
                </span>
                <button
                  type="button"
                  onClick={() => setEditingCardId(null)}
                  className="px-4 py-1.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[13px] font-medium transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
