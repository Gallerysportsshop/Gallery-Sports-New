import type { CmsModuleId, CmsSubtabId } from './cmsDashboardLogic';
import type { CustomerOrderRecord } from './orderStatusCore';

export type CustomerDirectorySource = 'From order' | 'Manual';

export interface ManualCustomerRecord {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface RegisteredPortalCustomer {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  createdAt: string;
}

export interface CustomerOrderSummaryItem {
  orderId: string;
  placedAt: string;
  status: string;
  total: number;
  itemsSummary: string;
  paymentLabel: string;
}

export interface UnifiedCustomerProfile {
  key: string;
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  source: CustomerDirectorySource;
  lastActivity: string;
  lastActivityMs: number;
  orderCount: number;
  totalSpentTaka: number;
  orders: CustomerOrderSummaryItem[];
  note: string;
  manualId?: string;
  registeredId?: string;
}

export type AdminRoleType = 'owner' | 'manager';

export type PermissionLevel = 'hidden' | 'view' | 'edit';

export type PermissionAreaId =
  | 'home'
  | 'orders'
  | 'products'
  | 'customer-info'
  | 'content'
  | 'marketing'
  | 'promotions'
  | 'analytics'
  | 'logistics'
  | 'sales-channels';

export type ManagerPermissionMap = Record<PermissionAreaId, PermissionLevel>;

export interface CoOwnerProfile {
  name: string;
  email: string;
  phone: string;
}

export interface PeopleContentConfig {
  manualCustomers: ManualCustomerRecord[];
  customerNotesByKey: Record<string, string>;
  removedCustomerKeys?: string[];
  coOwner: CoOwnerProfile;
  managerPermissions: ManagerPermissionMap;
  permissionsUpdatedAt?: string;
}

export interface PermissionAreaMeta {
  id: PermissionAreaId;
  label: string;
  allowEdit: boolean;
}

export const PERMISSION_AREA_ROWS: readonly PermissionAreaMeta[] = [
  { id: 'home', label: 'Home', allowEdit: false },
  { id: 'orders', label: 'Orders', allowEdit: true },
  { id: 'products', label: 'Products', allowEdit: true },
  { id: 'customer-info', label: 'Customer Info', allowEdit: true },
  { id: 'content', label: 'Content', allowEdit: true },
  { id: 'marketing', label: 'Marketing', allowEdit: true },
  { id: 'promotions', label: 'Promotions', allowEdit: true },
  { id: 'analytics', label: 'Analytics', allowEdit: true },
  { id: 'logistics', label: 'Logistics', allowEdit: true },
  { id: 'sales-channels', label: 'Sales channels', allowEdit: true },
] as const;

export const LOCKED_OWNER_ONLY_AREAS: readonly { id: string; label: string }[] = [
  { id: 'team-roles', label: 'Team & Roles' },
  { id: 'settings-billing', label: 'Settings & billing' },
] as const;

export const DEFAULT_CO_OWNER_PROFILE: CoOwnerProfile = {
  name: '',
  email: '',
  phone: '',
};

export const DEFAULT_MANAGER_PERMISSIONS: ManagerPermissionMap = {
  home: 'view',
  orders: 'edit',
  products: 'edit',
  'customer-info': 'view',
  content: 'hidden',
  marketing: 'hidden',
  promotions: 'hidden',
  analytics: 'hidden',
  logistics: 'hidden',
  'sales-channels': 'hidden',
};

export const DEFAULT_PEOPLE_CONTENT: PeopleContentConfig = {
  manualCustomers: [],
  customerNotesByKey: {},
  removedCustomerKeys: [],
  coOwner: DEFAULT_CO_OWNER_PROFILE,
  managerPermissions: DEFAULT_MANAGER_PERMISSIONS,
};

export function normalizeManagerPermissions(
  raw: (Partial<Record<PermissionAreaId, unknown>> & { discounts?: unknown }) | undefined
): ManagerPermissionMap {
  const next: ManagerPermissionMap = { ...DEFAULT_MANAGER_PERMISSIONS };
  if (!raw || typeof raw !== 'object') return next;
  for (const row of PERMISSION_AREA_ROWS) {
    const val =
      row.id === 'promotions' && raw.promotions === undefined
        ? raw.discounts
        : raw[row.id];
    if (val === 'hidden' || val === 'view' || val === 'edit') {
      if (!row.allowEdit && val === 'edit') {
        next[row.id] = 'view';
      } else {
        next[row.id] = val;
      }
    }
  }
  return next;
}

export function mergePeopleContent(raw: unknown): PeopleContentConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      manualCustomers: [],
      customerNotesByKey: {},
      coOwner: { ...DEFAULT_CO_OWNER_PROFILE },
      managerPermissions: { ...DEFAULT_MANAGER_PERMISSIONS },
    };
  }
  const input = raw as Partial<PeopleContentConfig>;
  const manualCustomers = Array.isArray(input.manualCustomers)
    ? input.manualCustomers.filter(
        (c): c is ManualCustomerRecord =>
          Boolean(c && typeof c === 'object' && typeof c.id === 'string' && typeof c.fullName === 'string')
      )
    : [];
  const notesRaw =
    input.customerNotesByKey && typeof input.customerNotesByKey === 'object'
      ? input.customerNotesByKey
      : {};
  const customerNotesByKey: Record<string, string> = {};
  for (const [k, v] of Object.entries(notesRaw)) {
    if (typeof k === 'string' && typeof v === 'string') {
      customerNotesByKey[k] = v;
    }
  }
  const coOwner: CoOwnerProfile = {
    name: typeof input.coOwner?.name === 'string' ? input.coOwner.name : '',
    email: typeof input.coOwner?.email === 'string' ? input.coOwner.email : '',
    phone: typeof input.coOwner?.phone === 'string' ? input.coOwner.phone : '',
  };
  const removedCustomerKeys = Array.isArray(input.removedCustomerKeys)
    ? Array.from(
        new Set(
          input.removedCustomerKeys.filter(
            (k): k is string => typeof k === 'string' && k.trim().length > 0
          )
        )
      )
    : [];
  return {
    manualCustomers,
    customerNotesByKey,
    removedCustomerKeys,
    coOwner,
    managerPermissions: normalizeManagerPermissions(input.managerPermissions),
    permissionsUpdatedAt:
      typeof input.permissionsUpdatedAt === 'string' ? input.permissionsUpdatedAt : undefined,
  };
}

export function normalizeCustomerPhoneKey(phone: string | undefined): string {
  const digits = (phone ?? '').replace(/\D+/g, '');
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function resolveCustomerIdentityKey(input: {
  email?: string;
  phone?: string;
  fullName?: string;
  fallbackId?: string;
}): string {
  const email = (input.email ?? '').trim().toLowerCase();
  if (email && email.includes('@')) return `email:${email}`;
  const phoneKey = normalizeCustomerPhoneKey(input.phone);
  if (phoneKey.length >= 6) return `phone:${phoneKey}`;
  const nameKey = (input.fullName ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (nameKey) return `name:${nameKey}`;
  return `id:${input.fallbackId ?? 'guest'}`;
}

export function parseActivityTimestampMs(raw?: string): number {
  if (!raw || typeof raw !== 'string') return 0;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatShortCustomerDate(raw?: string): string {
  const ms = parseActivityTimestampMs(raw);
  if (!ms) return raw?.trim() || 'Recent';
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function validateManualCustomerInput(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}): { valid: boolean; error?: string } {
  const first = input.firstName.trim();
  const last = input.lastName.trim();
  const email = input.email.trim();
  const phone = input.phone.trim();

  if (!first && !last) {
    return { valid: false, error: 'Enter a customer first or last name.' };
  }
  if (!email && !phone) {
    return {
      valid: false,
      error: 'Enter at least an email address or phone number.',
    };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { valid: false, error: 'Enter a valid email address.' };
  }
  return { valid: true };
}

export function buildManualCustomerRecord(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address?: string;
  note?: string;
  nowIso?: string;
  id?: string;
}): ManualCustomerRecord {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const fullName = [firstName, lastName].filter(Boolean).join(' ').trim() || 'Manual Customer';
  return {
    id:
      input.id ??
      `mc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    firstName,
    lastName,
    fullName,
    email: input.email.trim(),
    phone: input.phone.trim(),
    address: (input.address ?? '').trim(),
    note: (input.note ?? '').trim(),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function mergeUnifiedCustomerDirectory(params: {
  orders?: readonly CustomerOrderRecord[];
  registeredCustomers?: readonly RegisteredPortalCustomer[];
  manualCustomers?: readonly ManualCustomerRecord[];
  notesByKey?: Record<string, string>;
  removedCustomerKeys?: readonly string[];
}): UnifiedCustomerProfile[] {
  const orders = params.orders ?? [];
  const registered = params.registeredCustomers ?? [];
  const manuals = params.manualCustomers ?? [];
  const notesByKey = params.notesByKey ?? {};
  const removedKeys = new Set(params.removedCustomerKeys ?? []);

  const map = new Map<string, UnifiedCustomerProfile>();

  const findExistingKey = (candidate: {
    email?: string;
    phone?: string;
    fullName?: string;
    fallbackId?: string;
  }): string => {
    const email = (candidate.email ?? '').trim().toLowerCase();
    const phoneKey = normalizeCustomerPhoneKey(candidate.phone);

    if (email && email.includes('@')) {
      const emailKey = `email:${email}`;
      if (map.has(emailKey)) return emailKey;
      // Check if an existing entry has the same phone so we merge seamlessly
      if (phoneKey.length >= 6) {
        for (const [existingKey, existing] of map.entries()) {
          if (normalizeCustomerPhoneKey(existing.phone) === phoneKey) {
            return existingKey;
          }
        }
      }
      return emailKey;
    }

    if (phoneKey.length >= 6) {
      const pKey = `phone:${phoneKey}`;
      if (map.has(pKey)) return pKey;
      for (const [existingKey, existing] of map.entries()) {
        if (normalizeCustomerPhoneKey(existing.phone) === phoneKey) {
          return existingKey;
        }
      }
      return pKey;
    }

    return resolveCustomerIdentityKey(candidate);
  };

  // 1. Capture customers from orders automatically
  for (const order of orders) {
    const email = (order.email ?? '').trim();
    const phone = (order.phone ?? '').trim();
    const fullName = (order.customerName ?? '').trim() || 'Guest Customer';
    const key = findExistingKey({
      email,
      phone,
      fullName,
      fallbackId: order.orderId,
    });

    const activityDateRaw = order.updatedAt || order.placedAt;
    const activityMs = parseActivityTimestampMs(activityDateRaw);
    const itemsSummary =
      Array.isArray(order.items) && order.items.length > 0
        ? order.items
            .map((i) => `${i.name}${i.variant ? ` (${i.variant})` : ''} × ${i.quantity}`)
            .join(', ')
        : 'Order items';

    const orderSummary: CustomerOrderSummaryItem = {
      orderId: order.orderId,
      placedAt: order.placedAt || formatShortCustomerDate(activityDateRaw),
      status: order.status,
      total: Math.max(0, Number(order.total) || 0),
      itemsSummary,
      paymentLabel:
        order.paymentStatus || (order.paymentMethod === 'card' ? 'Paid' : 'Pending'),
    };

    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        id: key,
        fullName,
        email,
        phone,
        address: [order.address, order.city].filter(Boolean).join(', '),
        city: order.city || '',
        source: 'From order',
        lastActivity: formatShortCustomerDate(activityDateRaw),
        lastActivityMs: activityMs,
        orderCount: 1,
        totalSpentTaka: orderSummary.total,
        orders: [orderSummary],
        note: notesByKey[key] ?? '',
      });
    } else {
      const nextMs = Math.max(existing.lastActivityMs, activityMs);
      const addressCandidate = [order.address, order.city].filter(Boolean).join(', ');
      map.set(key, {
        ...existing,
        fullName: existing.fullName === 'Guest Customer' && fullName ? fullName : existing.fullName,
        email: existing.email || email,
        phone: existing.phone || phone,
        address: existing.address || addressCandidate,
        city: existing.city || order.city || '',
        source: 'From order',
        lastActivity:
          activityMs >= existing.lastActivityMs
            ? formatShortCustomerDate(activityDateRaw)
            : existing.lastActivity,
        lastActivityMs: nextMs,
        orderCount: existing.orderCount + 1,
        totalSpentTaka: existing.totalSpentTaka + orderSummary.total,
        orders: [orderSummary, ...existing.orders],
      });
    }
  }

  // 2. Merge registered portal customers (if not already present)
  for (const reg of registered) {
    const key = findExistingKey({
      email: reg.email,
      phone: reg.phone,
      fullName: reg.fullName,
      fallbackId: reg.id,
    });
    const activityMs = parseActivityTimestampMs(reg.createdAt);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        id: reg.id || key,
        registeredId: reg.id,
        fullName: reg.fullName || 'Registered Customer',
        email: reg.email || '',
        phone: reg.phone || '',
        address: reg.city || '',
        city: reg.city || '',
        source: 'From order',
        lastActivity: formatShortCustomerDate(reg.createdAt),
        lastActivityMs: activityMs,
        orderCount: 0,
        totalSpentTaka: 0,
        orders: [],
        note: notesByKey[key] ?? '',
      });
    } else {
      map.set(key, {
        ...existing,
        registeredId: reg.id,
        fullName: existing.fullName || reg.fullName,
        email: existing.email || reg.email,
        phone: existing.phone || reg.phone,
        city: existing.city || reg.city,
        address: existing.address || reg.city || '',
      });
    }
  }

  // 3. Merge manual customer profiles
  for (const manual of manuals) {
    const key = findExistingKey({
      email: manual.email,
      phone: manual.phone,
      fullName: manual.fullName,
      fallbackId: manual.id,
    });
    const activityMs = parseActivityTimestampMs(manual.updatedAt || manual.createdAt);
    const existing = map.get(key);
    const resolvedNote =
      notesByKey[key] !== undefined ? notesByKey[key] : manual.note || '';

    if (!existing) {
      map.set(key, {
        key,
        id: manual.id,
        manualId: manual.id,
        fullName: manual.fullName,
        email: manual.email,
        phone: manual.phone,
        address: manual.address,
        city: '',
        source: 'Manual',
        lastActivity: formatShortCustomerDate(manual.updatedAt || manual.createdAt),
        lastActivityMs: activityMs,
        orderCount: 0,
        totalSpentTaka: 0,
        orders: [],
        note: resolvedNote,
      });
    } else {
      map.set(key, {
        ...existing,
        manualId: manual.id,
        address: existing.address || manual.address,
        note: resolvedNote || existing.note,
      });
    }
  }

  return Array.from(map.values())
    .filter((profile) => !removedKeys.has(profile.key))
    .sort((a, b) => {
      if (b.lastActivityMs !== a.lastActivityMs) {
        return b.lastActivityMs - a.lastActivityMs;
      }
      return a.fullName.localeCompare(b.fullName);
    });
}

export type CustomerSourceFilter = 'all' | 'orders' | 'manual';

export function filterCustomerDirectory(
  customers: readonly UnifiedCustomerProfile[],
  options: {
    sourceFilter?: CustomerSourceFilter;
    query?: string;
  }
): UnifiedCustomerProfile[] {
  const sourceFilter = options.sourceFilter ?? 'all';
  const q = (options.query ?? '').trim().toLowerCase();

  return customers.filter((customer) => {
    if (sourceFilter === 'orders' && customer.source !== 'From order') return false;
    if (sourceFilter === 'manual' && customer.source !== 'Manual') return false;
    if (q) {
      const hay = `${customer.fullName} ${customer.email} ${customer.phone} ${customer.address} ${customer.city}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface ManagerPreviewItem {
  id: PermissionAreaId;
  label: string;
  level: Exclude<PermissionLevel, 'hidden'>;
  badgeLabel: 'View only' | 'Edit';
}

export function resolveVisibleManagerPreviewItems(
  permissions: ManagerPermissionMap
): ManagerPreviewItem[] {
  const result: ManagerPreviewItem[] = [];
  for (const row of PERMISSION_AREA_ROWS) {
    const level = permissions[row.id] ?? 'hidden';
    if (level === 'hidden') continue;
    const effectiveLevel: Exclude<PermissionLevel, 'hidden'> =
      !row.allowEdit && level === 'edit' ? 'view' : level;
    result.push({
      id: row.id,
      label: row.label,
      level: effectiveLevel,
      badgeLabel: effectiveLevel === 'edit' ? 'Edit' : 'View only',
    });
  }
  return result;
}

export type RoutePermissionScope =
  | PermissionAreaId
  | 'team-roles'
  | 'settings-billing';

export function resolvePermissionScopeForRoute(
  moduleId: CmsModuleId,
  subtabId: CmsSubtabId
): RoutePermissionScope {
  if (moduleId === 'system') return 'settings-billing';
  if (moduleId === 'overview') {
    return subtabId === 'analytics' ? 'analytics' : 'home';
  }
  if (moduleId === 'storefront' || moduleId === 'assets') {
    return 'content';
  }
  if (moduleId === 'commerce') {
    if (subtabId === 'orders' || subtabId === 'drafts' || subtabId === 'shipping-labels') {
      return 'orders';
    }
    if (
      subtabId === 'catalog' ||
      subtabId === 'hubs' ||
      subtabId === 'purchase-orders' ||
      subtabId === 'transfers'
    ) {
      return 'products';
    }
    if (
      subtabId === 'discounts' ||
      subtabId === 'coupons' ||
      subtabId === 'bundles' ||
      subtabId === 'flash-campaigns'
    ) {
      return 'promotions';
    }
    if (subtabId === 'customers') {
      return 'customer-info';
    }
    if (subtabId === 'team-roles') {
      return 'team-roles';
    }
    if (subtabId === 'pathao-courier' || subtabId === 'redx-courier') {
      return 'logistics';
    }
  }
  return 'home';
}

export function resolveEffectiveAreaPermission(
  role: AdminRoleType,
  permissions: ManagerPermissionMap,
  area: RoutePermissionScope
): PermissionLevel {
  if (role === 'owner') return 'edit';
  if (area === 'team-roles' || area === 'settings-billing') return 'hidden';
  const raw = permissions[area] ?? 'hidden';
  if (area === 'home' && raw === 'edit') return 'view';
  return raw;
}

export function resolveFirstAccessibleRouteForRole(
  role: AdminRoleType,
  permissions: ManagerPermissionMap
): { module: CmsModuleId; subtab: CmsSubtabId } | null {
  if (role === 'owner') {
    return { module: 'overview', subtab: 'summary' };
  }
  const candidates: { area: PermissionAreaId; module: CmsModuleId; subtab: CmsSubtabId }[] = [
    { area: 'home', module: 'overview', subtab: 'summary' },
    { area: 'orders', module: 'commerce', subtab: 'orders' },
    { area: 'products', module: 'commerce', subtab: 'catalog' },
    { area: 'promotions', module: 'commerce', subtab: 'discounts' },
    { area: 'customer-info', module: 'commerce', subtab: 'customers' },
    { area: 'content', module: 'storefront', subtab: 'landing-copy' },
    { area: 'analytics', module: 'overview', subtab: 'analytics' },
    { area: 'logistics', module: 'commerce', subtab: 'pathao-courier' },
  ];
  for (const item of candidates) {
    if (resolveEffectiveAreaPermission('manager', permissions, item.area) !== 'hidden') {
      return { module: item.module, subtab: item.subtab };
    }
  }
  return null;
}

export function formatCoOwnerSubtitle(coOwner: CoOwnerProfile): string {
  const cleanName = coOwner.name.trim();
  const cleanEmail = coOwner.email.trim();
  const cleanPhone = coOwner.phone.trim();
  const parts = [cleanName, cleanEmail || cleanPhone].filter(Boolean);
  if (parts.length === 0) {
    return 'Name and email not provided';
  }
  return parts.join(' · ');
}
