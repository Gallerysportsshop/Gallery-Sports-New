import type { CustomerOrderRecord } from './orderStatusCore';
import type { HubLocation, ShopProduct } from './shopData';
import { isProductInStock } from './shopData';

export type CmsModuleId =
  | 'overview'
  | 'commerce'
  | 'storefront'
  | 'assets'
  | 'system';

export type OverviewSubtab = 'summary' | 'analytics';
export type CommerceSubtab =
  | 'orders'
  | 'drafts'
  | 'shipping-labels'
  | 'catalog'
  | 'hubs'
  | 'purchase-orders'
  | 'transfers'
  | 'discounts'
  | 'coupons'
  | 'bundles'
  | 'flash-campaigns'
  | 'customers'
  | 'team-roles'
  | 'pathao-courier'
  | 'redx-courier';
export type StorefrontSubtab = 'header-offer' | 'landing-copy' | 'about-policies';
export type AssetsSubtab = 'site-logos' | 'partner-brands' | 'media-library';
export type SystemSubtab =
  | 'store-settings'
  | 'courier-integration'
  | 'github-webhook'
  | 'backup-security';
export type StoreSettingsSectionFilter =
  | 'all'
  | StorefrontSubtab
  | AssetsSubtab;

export type CmsSubtabId =
  | OverviewSubtab
  | CommerceSubtab
  | StorefrontSubtab
  | AssetsSubtab
  | SystemSubtab;

export type TimeframeFilter = 'today' | '7d' | '30d';
export type CommerceOrderFilter = 'all' | 'pending' | 'dispatched';
export type ContentFieldFilter = 'all' | 'text' | 'media';

export interface AdminProfileOption {
  id: 'whahed' | 'iftekhar';
  fullName: string;
  firstName: string;
  role: string;
  email: string;
  initials: string;
}

export const ADMIN_PROFILES: readonly AdminProfileOption[] = [
  {
    id: 'whahed',
    fullName: 'Whaheduzzaman Shoikot',
    firstName: 'Whahed',
    role: 'Founder & Studio Admin',
    email: 'shoikotzaman@gmail.com',
    initials: 'WS',
  },
  {
    id: 'iftekhar',
    fullName: 'Iftekhar Alam',
    firstName: 'Iftekhar',
    role: 'Director & Operations',
    email: 'iftekhar@gallerysports.club',
    initials: 'IA',
  },
] as const;

export interface CmsSubtabDefinition {
  id: CmsSubtabId;
  label: string;
}

export interface CmsModuleDefinition {
  id: CmsModuleId;
  sectionLabel: 'WORKSPACE' | 'COMMERCE' | 'STOREFRONT' | 'ASSETS' | 'SYSTEM';
  label: string;
  title: string;
  description: string;
  defaultSubtab: CmsSubtabId;
  subtabs: readonly CmsSubtabDefinition[];
}

export const CMS_MODULES: readonly CmsModuleDefinition[] = [
  {
    id: 'overview',
    sectionLabel: 'WORKSPACE',
    label: 'Overview & Analytics',
    title: 'Home',
    description: 'Live order flow, fulfillment progress, and revenue insights in Taka (৳).',
    defaultSubtab: 'summary',
    subtabs: [
      { id: 'summary', label: 'Dashboard Summary' },
      { id: 'analytics', label: 'Sales & Traffic Analytics' },
    ],
  },
  {
    id: 'commerce',
    sectionLabel: 'COMMERCE',
    label: 'Commerce & Orders',
    title: 'Commerce & Orders',
    description: 'Dispatch Pathao parcels, sync WhatsApp confirmations, and manage inventory.',
    defaultSubtab: 'orders',
    subtabs: [
      { id: 'orders', label: 'All Orders' },
      { id: 'drafts', label: 'Drafts' },
      { id: 'shipping-labels', label: 'Shipping labels' },
      { id: 'catalog', label: 'All Products' },
      { id: 'hubs', label: 'Inventory and Hubs' },
      { id: 'purchase-orders', label: 'Purchase Order' },
      { id: 'transfers', label: 'Transfer Products' },
      { id: 'discounts', label: 'Discounts' },
      { id: 'coupons', label: 'Coupons' },
      { id: 'bundles', label: 'Bundles & Combos' },
      { id: 'flash-campaigns', label: 'Flash Campaigns' },
      { id: 'customers', label: 'Customer Info' },
      { id: 'team-roles', label: 'Team & Roles' },
      { id: 'pathao-courier', label: 'Pathao Courier' },
      { id: 'redx-courier', label: 'RedX Courier' },
    ],
  },
  {
    id: 'storefront',
    sectionLabel: 'STOREFRONT',
    label: 'Store Settings',
    title: 'Store Settings',
    description: 'Edit offer bars, landing page copy, about story, and policy articles.',
    defaultSubtab: 'header-offer',
    subtabs: [
      { id: 'header-offer', label: 'Header & Offer Bar' },
      { id: 'landing-copy', label: 'Landing Page Copy' },
      { id: 'about-policies', label: 'About & Policies' },
    ],
  },
  {
    id: 'assets',
    sectionLabel: 'ASSETS',
    label: 'Brand & Media Hub',
    title: 'Brand & Media Hub',
    description: 'Manage site & footer logos, partner brand marks, and studio media.',
    defaultSubtab: 'site-logos',
    subtabs: [
      { id: 'site-logos', label: 'Site & Footer Logos' },
      { id: 'partner-brands', label: 'Partner Brands' },
      { id: 'media-library', label: 'Media Library' },
    ],
  },
  {
    id: 'system',
    sectionLabel: 'SYSTEM',
    label: 'Settings',
    title: 'Settings',
    description:
      'Manage storefront branding, landing content, courier API integrations, live publishing, and backups.',
    defaultSubtab: 'store-settings',
    subtabs: [
      { id: 'store-settings', label: 'Store Settings' },
      { id: 'courier-integration', label: 'Courier Integration' },
      { id: 'github-webhook', label: 'GitHub & Webhook Sync' },
      { id: 'backup-security', label: 'Backup & Security' },
    ],
  },
] as const;

export function getModuleDefinition(moduleId: CmsModuleId): CmsModuleDefinition {
  return CMS_MODULES.find((m) => m.id === moduleId) ?? CMS_MODULES[0];
}

export function resolveBreadcrumbTrail(
  moduleId: CmsModuleId,
  subtabId: CmsSubtabId,
  counts?: { brandCount?: number; mediaCount?: number }
): { moduleLabel: string; subtabLabel: string } {
  const mod = getModuleDefinition(moduleId);
  const sub = mod.subtabs.find((s) => s.id === subtabId) ?? mod.subtabs[0];
  let subLabel = sub.label;
  if (sub.id === 'partner-brands' && typeof counts?.brandCount === 'number') {
    subLabel = `Partner Brands (${counts.brandCount})`;
  } else if (sub.id === 'media-library' && typeof counts?.mediaCount === 'number') {
    subLabel = `Media Library (${counts.mediaCount})`;
  }
  return {
    moduleLabel: mod.label,
    subtabLabel: subLabel,
  };
}

export function resolveGreetingForAdmin(
  adminNameOrEmail: string | undefined,
  date = new Date()
): { greeting: string; firstName: string; dateLabel: string } {
  const hour = date.getHours();
  const timePrefix =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const clean = (adminNameOrEmail ?? '').trim();
  let firstName = 'Whahed';
  if (clean) {
    const matchedProfile = ADMIN_PROFILES.find(
      (p) =>
        p.email.toLowerCase() === clean.toLowerCase() ||
        p.fullName.toLowerCase() === clean.toLowerCase() ||
        p.firstName.toLowerCase() === clean.toLowerCase()
    );
    if (matchedProfile) {
      firstName = matchedProfile.firstName;
    } else if (!clean.includes('@')) {
      firstName = clean.split(/\s+/)[0] || 'Whahed';
    } else if (clean.toLowerCase().includes('iftekhar')) {
      firstName = 'Iftekhar';
    }
  }

  const dateLabel = date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return {
    greeting: `${timePrefix}, ${firstName}`,
    firstName,
    dateLabel,
  };
}

export function resolveInitialAdminProfile(adminEmail?: string): AdminProfileOption {
  const lower = (adminEmail ?? '').trim().toLowerCase();
  if (lower.includes('iftekhar')) {
    return ADMIN_PROFILES[1];
  }
  return ADMIN_PROFILES[0];
}

export function parseOrderTimestampMs(order: CustomerOrderRecord): number | null {
  const candidates = [order.updatedAt, order.placedAt];
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

export function filterOrdersByTimeframe(
  orders: CustomerOrderRecord[],
  timeframe: TimeframeFilter,
  now = new Date()
): CustomerOrderRecord[] {
  const nowMs = now.getTime();
  const windowDays = timeframe === 'today' ? 1 : timeframe === '7d' ? 7 : 30;
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  return orders.filter((order) => {
    const ts = parseOrderTimestampMs(order);
    if (ts === null) return timeframe === '30d';
    if (timeframe === 'today') {
      return ts >= startOfToday.getTime();
    }
    const cutoff = nowMs - windowDays * 24 * 60 * 60 * 1000;
    return ts >= cutoff;
  });
}

export function filterOrdersByCommerceQueue(
  orders: CustomerOrderRecord[],
  queueFilter: CommerceOrderFilter
): CustomerOrderRecord[] {
  if (queueFilter === 'all') return orders;
  if (queueFilter === 'pending') {
    return orders.filter(
      (order) =>
        order.status === 'Order Placed' ||
        (order.status === 'Order Processing' &&
          !order.pathao?.consignmentId &&
          !order.redx?.trackingId)
    );
  }
  return orders.filter(
    (order) =>
      Boolean(order.pathao?.consignmentId || order.redx?.trackingId) ||
      order.status === 'In Transit' ||
      order.status === 'Out For Delivery' ||
      order.status === 'Delivered'
  );
}

export interface OverviewKpiSummary {
  totalOrders: number;
  pendingPathaoCount: number;
  inTransitCount: number;
  deliveredCount: number;
  fulfillmentRatePercent: number;
  totalRevenueTaka: number;
  revenueTargetTaka: number;
  revenueTargetPercent: number;
  activeProductsCount: number;
  inStockProductsCount: number;
  stockHealthPercent: number;
  hubCount: number;
}

export function computeOverviewKpis(
  orders: CustomerOrderRecord[],
  products: ShopProduct[],
  hubs: HubLocation[]
): OverviewKpiSummary {
  const totalOrders = orders.length;
  const pendingPathaoCount = orders.filter(
    (o) => !o.pathao?.consignmentId && !o.redx?.trackingId && o.status !== 'Delivered'
  ).length;
  const inTransitCount = orders.filter(
    (o) => o.status === 'In Transit' || o.status === 'Out For Delivery'
  ).length;
  const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
  const progressedCount = orders.filter(
    (o) => o.status !== 'Order Placed'
  ).length;

  const fulfillmentRatePercent =
    totalOrders > 0 ? Math.round((progressedCount / totalOrders) * 100) : 0;

  const totalRevenueTaka = Math.round(
    orders.reduce((sum, order) => sum + Math.max(0, Number(order.total) || 0), 0)
  );
  const revenueTargetTaka = Math.max(25000, Math.ceil((totalRevenueTaka + 5000) / 5000) * 5000);
  const revenueTargetPercent =
    revenueTargetTaka > 0
      ? Math.min(100, Math.round((totalRevenueTaka / revenueTargetTaka) * 100))
      : 0;

  const activeProductsCount = products.length;
  const inStockProductsCount = products.filter((p) => isProductInStock(p)).length;
  const stockHealthPercent =
    activeProductsCount > 0
      ? Math.round((inStockProductsCount / activeProductsCount) * 100)
      : 0;

  return {
    totalOrders,
    pendingPathaoCount,
    inTransitCount,
    deliveredCount,
    fulfillmentRatePercent,
    totalRevenueTaka,
    revenueTargetTaka,
    revenueTargetPercent,
    activeProductsCount,
    inStockProductsCount,
    stockHealthPercent,
    hubCount: hubs.length,
  };
}

export type LegacyCardPlacement =
  | { module: 'storefront'; subtab: StorefrontSubtab }
  | { module: 'commerce'; subtab: CommerceSubtab }
  | { module: 'assets'; subtab: AssetsSubtab };

export function resolveCardPlacement(cardId: string, pageScope: string): LegacyCardPlacement {
  if (cardId === 'company-logo' || cardId === 'footer-logo') {
    return { module: 'assets', subtab: 'site-logos' };
  }
  if (pageScope === 'brands' || cardId.startsWith('brand:') || cardId === 'brand-marquee-settings') {
    return { module: 'assets', subtab: 'partner-brands' };
  }
  if (pageScope === 'shop' || cardId.startsWith('product:') || cardId === 'shop-header') {
    return { module: 'commerce', subtab: 'catalog' };
  }
  if (cardId === 'announcement-marquee' || cardId === 'global-brand' || cardId === 'contact-page') {
    return { module: 'storefront', subtab: 'header-offer' };
  }
  if (pageScope === 'about' || pageScope === 'policies' || cardId.startsWith('policy:')) {
    return { module: 'storefront', subtab: 'about-policies' };
  }
  return { module: 'storefront', subtab: 'landing-copy' };
}

export function isStorefrontOrAssetCard(card: { pageScope: string }): boolean {
  return card.pageScope !== 'shop';
}

export type SearchScopeFilter =
  | 'all'
  | 'orders'
  | 'products'
  | 'customers'
  | 'content';

export interface GlobalSearchItem {
  id: string;
  scope: Exclude<SearchScopeFilter, 'all'>;
  title: string;
  subtitle: string;
  module: CmsModuleId;
  subtab: CmsSubtabId;
  cardId?: string;
}

export function filterGlobalSearchItems(
  items: readonly GlobalSearchItem[],
  query: string,
  scope: SearchScopeFilter = 'all'
): GlobalSearchItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (scope !== 'all' && item.scope !== scope) {
      return false;
    }
    if (!q) return true;
    const hay = `${item.title} ${item.subtitle} ${item.scope}`.toLowerCase();
    return hay.includes(q);
  });
}

export function appendRecentSearch(
  history: readonly string[],
  term: string,
  maxItems = 5
): string[] {
  const clean = term.trim();
  if (!clean) return [...history];
  const deduped = history.filter(
    (entry) => entry.toLowerCase() !== clean.toLowerCase()
  );
  return [clean, ...deduped].slice(0, Math.max(1, maxItems));
}

export type SidebarExpandableGroup =
  | 'orders'
  | 'products'
  | 'people'
  | 'promotions'
  | 'logistics'
  | 'content';

export type SidebarExpandedGroups = Record<SidebarExpandableGroup, boolean>;

export const DEFAULT_SIDEBAR_EXPANDED_GROUPS: SidebarExpandedGroups = {
  orders: false,
  products: false,
  people: false,
  promotions: false,
  logistics: false,
  content: false,
};

export function resolveSidebarGroupForRoute(
  moduleId: CmsModuleId,
  subtabId: CmsSubtabId
): SidebarExpandableGroup | null {
  if (
    moduleId === 'commerce' &&
    (subtabId === 'orders' || subtabId === 'drafts' || subtabId === 'shipping-labels')
  ) {
    return 'orders';
  }
  if (
    moduleId === 'commerce' &&
    (subtabId === 'catalog' ||
      subtabId === 'hubs' ||
      subtabId === 'purchase-orders' ||
      subtabId === 'transfers')
  ) {
    return 'products';
  }
  if (
    moduleId === 'commerce' &&
    (subtabId === 'discounts' ||
      subtabId === 'coupons' ||
      subtabId === 'bundles' ||
      subtabId === 'flash-campaigns')
  ) {
    return 'promotions';
  }
  if (
    moduleId === 'commerce' &&
    (subtabId === 'customers' || subtabId === 'team-roles')
  ) {
    return 'people';
  }
  if (
    moduleId === 'commerce' &&
    (subtabId === 'pathao-courier' || subtabId === 'redx-courier')
  ) {
    return 'logistics';
  }
  if (moduleId === 'storefront' || moduleId === 'assets') {
    return 'content';
  }
  return null;
}

export function toggleSidebarGroupExpanded(
  current: SidebarExpandedGroups,
  group: SidebarExpandableGroup
): SidebarExpandedGroups {
  return {
    ...current,
    [group]: !current[group],
  };
}

export type ProductTableStatusFilter = 'all' | 'active' | 'out-of-stock' | 'featured';

export interface ProductTableMetrics {
  totalProducts: number;
  inStockCount: number;
  outOfStockCount: number;
  featuredCount: number;
  totalInventoryUnits: number;
  estimatedStockValueTaka: number;
}

export function computeProductTableMetrics(
  products: readonly ShopProduct[]
): ProductTableMetrics {
  let inStockCount = 0;
  let outOfStockCount = 0;
  let featuredCount = 0;
  let totalInventoryUnits = 0;
  let estimatedStockValueTaka = 0;

  for (const product of products) {
    if (isProductInStock(product)) {
      inStockCount += 1;
    } else {
      outOfStockCount += 1;
    }
    if (product.featured) {
      featuredCount += 1;
    }
    const units = typeof product.stock === 'number' && Number.isFinite(product.stock)
      ? Math.max(0, Math.floor(product.stock))
      : 10;
    totalInventoryUnits += units;
    estimatedStockValueTaka += Math.max(0, Number(product.price) || 0) * units;
  }

  return {
    totalProducts: products.length,
    inStockCount,
    outOfStockCount,
    featuredCount,
    totalInventoryUnits,
    estimatedStockValueTaka: Math.round(estimatedStockValueTaka),
  };
}

export function filterProductsForTable(
  products: readonly ShopProduct[],
  options: {
    status?: ProductTableStatusFilter;
    category?: string;
    query?: string;
  }
): ShopProduct[] {
  const status = options.status ?? 'all';
  const category = options.category ?? 'all';
  const q = (options.query ?? '').trim().toLowerCase();

  return products.filter((product) => {
    if (status === 'active' && !isProductInStock(product)) return false;
    if (status === 'out-of-stock' && isProductInStock(product)) return false;
    if (status === 'featured' && !product.featured) return false;

    if (category !== 'all' && product.category !== category) return false;

    if (q) {
      const hay = `${product.name} ${product.edition} ${product.category} ${product.variants.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}


