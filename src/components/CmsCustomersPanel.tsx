import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { formatTaka } from '../data/analyticsData';
import { extractSafeErrorMessage } from '../data/githubSync';
import {
  type AdminLoyaltyDirectoryEntry,
  type LoyaltyBalanceSummary,
  formatLoyaltyEntryTypeLabel,
  formatPointsLabel,
  normalizeLoyaltyEmail,
  phonesMatchForLoyalty,
} from '../data/loyaltyLogic';
import type { CustomerOrderRecord } from '../data/orderStatusCore';
import {
  type CustomerSourceFilter,
  type ManualCustomerRecord,
  type RegisteredPortalCustomer,
  type UnifiedCustomerProfile,
  buildManualCustomerRecord,
  filterCustomerDirectory,
  mergeUnifiedCustomerDirectory,
  validateManualCustomerInput,
} from '../data/peopleRoleLogic';
import { SELVO_EASE } from './CmsMotionPrimitives';

interface CmsCustomersPanelProps {
  adminToken?: string;
  manualCustomers: ManualCustomerRecord[];
  customerNotesByKey: Record<string, string>;
  removedCustomerKeys?: string[];
  readOnly?: boolean;
  onAddManualCustomer: (customer: ManualCustomerRecord) => void;
  onDeleteManualCustomer?: (manualId: string) => void;
  onDeleteCustomerProfile?: (target: {
    key: string;
    manualId?: string;
    hideFromOrders: boolean;
  }) => void;
  onSaveCustomerNote: (customerKey: string, note: string, manualId?: string) => void;
  onOpenOrderDetail?: (orderId: string) => void;
}

const PAGE_SIZE = 6;

function normalizeWhatsAppDigits(rawPhone: string): string {
  const digits = rawPhone.replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  return digits;
}

export function CmsCustomersPanel({
  adminToken,
  manualCustomers,
  customerNotesByKey,
  removedCustomerKeys = [],
  readOnly = false,
  onAddManualCustomer,
  onDeleteManualCustomer,
  onDeleteCustomerProfile,
  onSaveCustomerNote,
  onOpenOrderDetail,
}: CmsCustomersPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [registeredCustomers, setRegisteredCustomers] = useState<RegisteredPortalCustomer[]>([]);
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sourceFilter, setSourceFilter] = useState<CustomerSourceFilter>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  // Add customer form state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSavedBanner, setFormSavedBanner] = useState<string | null>(null);

  // Selected profile drawer & deletion state
  const [selectedProfileKey, setSelectedProfileKey] = useState<string | null>(null);
  const [drawerNoteDraft, setDrawerNoteDraft] = useState('');
  const [noteSavedToast, setNoteSavedToast] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [confirmingDeleteKey, setConfirmingDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [confirmingDrawerDelete, setConfirmingDrawerDelete] = useState(false);
  const [actionBanner, setActionBanner] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  // Loyalty directory & drawer state
  const [loyaltyBalances, setLoyaltyBalances] = useState<AdminLoyaltyDirectoryEntry[]>([]);
  const [loyaltyStorageReady, setLoyaltyStorageReady] = useState<boolean>(true);
  const [loyaltyStorageWarning, setLoyaltyStorageWarning] = useState<string | null>(null);
  const [drawerLoyalty, setDrawerLoyalty] = useState<LoyaltyBalanceSummary | null>(null);
  const [drawerLoyaltyLoading, setDrawerLoyaltyLoading] = useState(false);
  const [adjustDeltaDraft, setAdjustDeltaDraft] = useState('');
  const [adjustReasonDraft, setAdjustReasonDraft] = useState('');
  const [adjustSubmitting, setAdjustSubmitting] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [adjustSuccess, setAdjustSuccess] = useState<string | null>(null);

  const fetchCustomerSources = useCallback(async () => {
    if (!adminToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [custRes, ordersRes, loyaltyRes] = await Promise.all([
        fetch('/api/admin/customers', {
          headers: { Authorization: `Bearer ${adminToken}` },
          cache: 'no-store',
        }),
        fetch('/api/admin/orders', {
          headers: { Authorization: `Bearer ${adminToken}` },
          cache: 'no-store',
        }),
        fetch('/api/admin/loyalty/customers', {
          headers: { Authorization: `Bearer ${adminToken}` },
          cache: 'no-store',
        }).catch(() => null),
      ]);

      const custData = (await custRes.json().catch(() => ({}))) as {
        customers?: RegisteredPortalCustomer[];
        error?: unknown;
      };
      const ordersData = (await ordersRes.json().catch(() => ({}))) as {
        orders?: CustomerOrderRecord[];
        error?: unknown;
      };

      if (!custRes.ok && !ordersRes.ok) {
        setError(
          extractSafeErrorMessage(
            custData?.error || ordersData?.error,
            'Unable to load customer directory.'
          )
        );
      }
      if (custRes.ok && Array.isArray(custData.customers)) {
        setRegisteredCustomers(custData.customers);
      }
      if (ordersRes.ok && Array.isArray(ordersData.orders)) {
        setOrders(ordersData.orders);
      }
      if (loyaltyRes && loyaltyRes.ok) {
        const lData = (await loyaltyRes.json().catch(() => ({}))) as {
          balances?: AdminLoyaltyDirectoryEntry[];
          storageReady?: boolean;
          storageWarning?: string;
        };
        if (Array.isArray(lData.balances)) {
          setLoyaltyBalances(lData.balances);
        }
        setLoyaltyStorageReady(lData.storageReady !== false);
        setLoyaltyStorageWarning(lData.storageWarning ?? null);
      }
    } catch {
      setError('Network error while loading customer directory.');
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void fetchCustomerSources();
  }, [fetchCustomerSources]);

  const unifiedCustomers = useMemo<UnifiedCustomerProfile[]>(
    () =>
      mergeUnifiedCustomerDirectory({
        orders,
        registeredCustomers,
        manualCustomers,
        notesByKey: customerNotesByKey,
        removedCustomerKeys,
      }),
    [orders, registeredCustomers, manualCustomers, customerNotesByKey, removedCustomerKeys]
  );

  const filteredCustomers = useMemo(
    () =>
      filterCustomerDirectory(unifiedCustomers, {
        sourceFilter,
        query,
      }),
    [unifiedCustomers, sourceFilter, query]
  );

  const totalCount = filteredCustomers.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [sourceFilter, query]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const pagedCustomers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredCustomers.slice(start, start + PAGE_SIZE);
  }, [filteredCustomers, safePage]);

  const showingStart = totalCount === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const showingEnd = Math.min(totalCount, safePage * PAGE_SIZE);

  const selectedProfile = useMemo(
    () => unifiedCustomers.find((c) => c.key === selectedProfileKey) ?? null,
    [unifiedCustomers, selectedProfileKey]
  );

  const getLoyaltyBalanceForProfile = useCallback(
    (cust: UnifiedCustomerProfile): AdminLoyaltyDirectoryEntry | null => {
      const emailNorm = normalizeLoyaltyEmail(cust.email);
      if (cust.registeredId) {
        const byId = loyaltyBalances.find(
          (b) => b.customerId && b.customerId === cust.registeredId
        );
        if (byId) return byId;
      }
      if (emailNorm) {
        const byEmail = loyaltyBalances.find(
          (b) => normalizeLoyaltyEmail(b.email) === emailNorm
        );
        if (byEmail) return byEmail;
      }
      if (cust.phone) {
        const byPhone = loyaltyBalances.find((b) =>
          phonesMatchForLoyalty(b.phone, cust.phone)
        );
        if (byPhone) return byPhone;
      }
      return null;
    },
    [loyaltyBalances]
  );

  const fetchDrawerLoyalty = useCallback(
    async (cust: UnifiedCustomerProfile) => {
      if (!adminToken) return;
      setDrawerLoyaltyLoading(true);
      try {
        const params = new URLSearchParams();
        if (cust.registeredId) params.set('customerId', cust.registeredId);
        if (cust.email) params.set('email', cust.email);
        if (cust.phone) params.set('phone', cust.phone);
        if (!params.toString()) {
          params.set('key', cust.key);
        }
        const res = await fetch(`/api/admin/loyalty/customer?${params.toString()}`, {
          headers: { Authorization: `Bearer ${adminToken}` },
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as {
          loyalty?: LoyaltyBalanceSummary;
        };
        if (data.loyalty) {
          setDrawerLoyalty(data.loyalty);
        }
      } catch {
        // Keep last loaded drawer loyalty
      } finally {
        setDrawerLoyaltyLoading(false);
      }
    },
    [adminToken]
  );

  useEffect(() => {
    if (selectedProfile) {
      setDrawerNoteDraft(selectedProfile.note);
      setNoteSavedToast(false);
      setCopiedAddress(false);
      setConfirmingDrawerDelete(false);
      setAdjustDeltaDraft('');
      setAdjustReasonDraft('');
      setAdjustError(null);
      setAdjustSuccess(null);
      setDrawerLoyalty(null);
      void fetchDrawerLoyalty(selectedProfile);
    }
  }, [selectedProfile, fetchDrawerLoyalty]);

  const handleManualAdjustPoints = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProfile || !adminToken || readOnly) return;
    setAdjustError(null);
    setAdjustSuccess(null);
    const delta = Math.trunc(Number(adjustDeltaDraft));
    if (!Number.isFinite(delta) || delta === 0) {
      setAdjustError('Enter a non-zero whole number of points (e.g. 50 or -20).');
      return;
    }
    const reason = adjustReasonDraft.trim();
    if (reason.length < 3) {
      setAdjustError('A reason (at least 3 characters) is required.');
      return;
    }

    setAdjustSubmitting(true);
    try {
      const res = await fetch('/api/admin/loyalty/adjust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          customerKey: drawerLoyalty?.customerKey,
          customerId: selectedProfile.registeredId,
          email: selectedProfile.email,
          phone: selectedProfile.phone,
          fullName: selectedProfile.fullName,
          delta,
          reason,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        loyalty?: LoyaltyBalanceSummary;
      };
      if (!res.ok || !data.loyalty) {
        setAdjustError(data.error || 'Failed to adjust loyalty points.');
        return;
      }
      setDrawerLoyalty(data.loyalty);
      setAdjustDeltaDraft('');
      setAdjustReasonDraft('');
      setAdjustSuccess(`Updated balance to ${formatPointsLabel(data.loyalty.availablePoints)}.`);
      void fetchCustomerSources();
      window.setTimeout(() => setAdjustSuccess(null), 3500);
    } catch {
      setAdjustError('Network error while adjusting loyalty points.');
    } finally {
      setAdjustSubmitting(false);
    }
  };

  const handleSaveManualCustomer = (e: FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setFormError(null);
    setFormSavedBanner(null);

    const validation = validateManualCustomerInput({
      firstName,
      lastName,
      email,
      phone,
    });
    if (!validation.valid) {
      setFormError(validation.error ?? 'Please check customer details.');
      return;
    }

    const record = buildManualCustomerRecord({
      firstName,
      lastName,
      email,
      phone,
      address,
      note,
    });

    onAddManualCustomer(record);
    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setAddress('');
    setNote('');
    setFormSavedBanner(`Saved ${record.fullName} to directory.`);
    window.setTimeout(() => setFormSavedBanner(null), 3500);
  };

  const handleCopyAddress = async (addr: string) => {
    if (!addr) return;
    try {
      await navigator.clipboard.writeText(addr);
      setCopiedAddress(true);
      window.setTimeout(() => setCopiedAddress(false), 2000);
    } catch {
      // Ignore clipboard permission failures
    }
  };

  const handleDeleteCustomer = async (cust: UnifiedCustomerProfile) => {
    if (readOnly) return;
    setDeletingKey(cust.key);
    setActionBanner(null);
    try {
      if (cust.registeredId && adminToken) {
        const res = await fetch(
          `/api/admin/customers/${encodeURIComponent(cust.registeredId)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${adminToken}` },
          }
        );
        if (!res.ok && res.status !== 404) {
          const data = (await res.json().catch(() => ({}))) as { error?: unknown };
          setActionBanner({
            kind: 'error',
            message: extractSafeErrorMessage(data?.error, 'Failed to delete customer account.'),
          });
          return;
        }
        setRegisteredCustomers((prev) =>
          prev.filter((item) => item.id !== cust.registeredId)
        );
      }

      if (onDeleteCustomerProfile) {
        onDeleteCustomerProfile({
          key: cust.key,
          manualId: cust.manualId,
          hideFromOrders: cust.orders.length > 0,
        });
      } else if (cust.manualId && onDeleteManualCustomer) {
        onDeleteManualCustomer(cust.manualId);
      }

      if (selectedProfileKey === cust.key) {
        setSelectedProfileKey(null);
      }
      setConfirmingDeleteKey(null);
      setConfirmingDrawerDelete(false);
      setActionBanner({
        kind: 'success',
        message: `Deleted customer ${cust.fullName}.`,
      });
      window.setTimeout(() => setActionBanner(null), 3500);
    } catch {
      setActionBanner({
        kind: 'error',
        message: 'Network error while deleting customer.',
      });
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="space-y-4" data-testid="cms-customers-panel">
      {/* Header */}
      <div>
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
          Customer Info
        </h1>
        <p className="mt-0.5 text-[12.5px] text-[#616161]">
          Manage customers added by your team or captured automatically from orders.
        </p>
      </div>

      {/* Top Automatic Sync Banner Card */}
      <div className="rounded-[12px] border border-[#E3E3E3] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-wrap items-center gap-3.5">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D9FBE8] text-[#0E6245] text-[12px] font-medium shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#0E6245]" aria-hidden="true" />
          <span>Automatic</span>
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#1A1A1A]">
            Customers from orders
          </p>
          <p className="text-[12px] text-[#616161]">
            Contact details from new orders appear in this directory automatically.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] text-red-800 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loyaltyStorageReady && (
        <div
          role="status"
          data-testid="loyalty-storage-warning-banner"
          className="rounded-[12px] border border-amber-200 bg-amber-50 px-4 py-3 text-[12.5px] text-amber-900 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {loyaltyStorageWarning ||
              'Durable loyalty storage is not configured yet. Run the Supabase loyalty SQL setup before enabling live balances.'}
          </span>
        </div>
      )}

      {actionBanner && (
        <div
          role="status"
          data-testid="customers-action-banner"
          className={`rounded-[12px] px-4 py-2.5 text-[12.5px] font-medium border ${
            actionBanner.kind === 'success'
              ? 'bg-[#E3F5EE] border-[#B7E1D2] text-[#008060]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {actionBanner.message}
        </div>
      )}

      {/* 2-Column Split Layout: Left 65% Directory + Right 35% Add Customer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Card: Customer directory */}
        <section
          aria-label="Customer directory"
          className="xl:col-span-8 rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden"
        >
          <div className="px-5 pt-4 pb-3 border-b border-[#EAEAEA]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[14.5px] font-semibold text-[#1A1A1A]">
                  Customer directory
                </h2>
                <p className="mt-0.5 text-[12px] text-[#616161]">
                  Browse customer contact details and see how each profile was added.
                </p>
              </div>
              <button
                type="button"
                aria-label="Refresh customer directory"
                onClick={() => void fetchCustomerSources()}
                disabled={loading}
                className="w-8 h-8 rounded-[8px] border border-[#E3E3E3] bg-white hover:bg-[#F7F7F7] text-[#4A4A4A] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
              {/* Filter Tabs */}
              <div
                role="tablist"
                aria-label="Filter customer source"
                className="inline-flex items-center gap-1"
              >
                {(
                  [
                    { id: 'all', label: 'All customers' },
                    { id: 'orders', label: 'From orders' },
                    { id: 'manual', label: 'Manual' },
                  ] as const
                ).map((tab) => {
                  const active = sourceFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`customer-filter-${tab.id}`}
                      onClick={() => setSourceFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-[8px] text-[12.5px] transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#EBEBEB] text-[#1A1A1A] font-medium'
                          : 'text-[#4A4A4A] hover:text-[#1A1A1A] hover:bg-[#F5F5F5]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Search Input */}
              <div className="relative w-full sm:w-[235px]">
                <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  data-testid="cms-customers-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name or email"
                  className="w-full h-8 pl-8 pr-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
              </div>
            </div>
          </div>

          {loading && unifiedCustomers.length === 0 ? (
            <div className="py-16 text-center">
              <Loader2 className="w-5 h-5 animate-spin text-[#616161] mx-auto" />
              <p className="mt-2 text-[13px] text-[#616161]">
                Syncing customers from orders...
              </p>
            </div>
          ) : pagedCustomers.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <Users className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2" />
              <p className="text-[14px] font-medium text-[#1A1A1A]">
                No matching customers
              </p>
              <p className="mt-1 text-[12.5px] text-[#616161]">
                {query || sourceFilter !== 'all'
                  ? 'Try clearing your search or switching the source filter.'
                  : 'Customer profiles from storefront orders or manual entry appear here.'}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile stacked rows (< 640px) — prevents mid-word clipping of Last activity & Action */}
              <div className="sm:hidden divide-y divide-[#EAEAEA]">
                {pagedCustomers.map((cust, idx) => (
                  <div
                    key={`mobile-${cust.key}`}
                    className="px-4 py-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setSelectedProfileKey(cust.key)}
                          className="text-[13.5px] font-medium text-[#005BD3] hover:underline text-left cursor-pointer"
                        >
                          {cust.fullName}
                        </button>
                        {cust.source === 'From order' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F2FF] text-[#005BD3] text-[11px] font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#005BD3]" aria-hidden="true" />
                            <span>From order</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFEFEF] text-[#4A4A4A] text-[11px] font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#616161]" aria-hidden="true" />
                            <span>Manual</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[#616161] mt-0.5 truncate">
                        {cust.email || cust.phone || '—'}
                      </p>
                      <p className="text-[11.5px] text-[#737373] mt-1 tabular-nums">
                        Last activity: {cust.lastActivity}
                      </p>
                      <p className="text-[11.5px] text-[#303030] font-medium mt-0.5 tabular-nums">
                        Loyalty: {formatPointsLabel(getLoyaltyBalanceForProfile(cust)?.availablePoints ?? 0)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid={`mobile-view-profile-btn-${idx}`}
                        onClick={() => setSelectedProfileKey(cust.key)}
                        className="h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[12px] font-medium text-[#1A1A1A] shrink-0 cursor-pointer"
                      >
                        View profile
                      </button>
                      {!readOnly &&
                        (confirmingDeleteKey === cust.key ? (
                          <>
                            <button
                              type="button"
                              data-testid={`mobile-confirm-delete-customer-btn-${idx}`}
                              disabled={deletingKey === cust.key}
                              onClick={() => void handleDeleteCustomer(cust)}
                              className="h-8 px-2.5 rounded-[8px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[11.5px] font-medium cursor-pointer disabled:opacity-60"
                            >
                              {deletingKey === cust.key ? '...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingDeleteKey(null)}
                              className="h-8 px-2 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[11.5px] text-[#616161] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Delete ${cust.fullName}`}
                            data-testid={`mobile-delete-customer-btn-${idx}`}
                            onClick={() => setConfirmingDeleteKey(cust.key)}
                            className="w-8 h-8 rounded-[8px] border border-[#E3E3E3] bg-white hover:border-red-200 hover:bg-red-50 text-[#737373] hover:text-red-700 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            title="Delete customer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table (>= 640px) */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                      <th className="py-2.5 px-5 font-medium">Customer</th>
                      <th className="py-2.5 px-3 font-medium">Source</th>
                      <th className="py-2.5 px-3 font-medium">Last activity</th>
                      <th className="py-2.5 px-3 font-medium whitespace-nowrap">Loyalty Points</th>
                      <th className="py-2.5 px-5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {pagedCustomers.map((cust, idx) => (
                      <motion.tr
                        key={cust.key}
                        data-testid={`customer-row-${cust.key}`}
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { duration: 0.16, delay: Math.min(idx, 6) * 0.02, ease: SELVO_EASE }
                        }
                        className="hover:bg-[#FAFAFA] transition-colors"
                      >
                        <td className="py-3 px-5">
                          <button
                            type="button"
                            onClick={() => setSelectedProfileKey(cust.key)}
                            className="text-[13px] font-medium text-[#005BD3] hover:underline text-left cursor-pointer"
                          >
                            {cust.fullName}
                          </button>
                          <p className="text-[12px] text-[#616161] mt-0.5 truncate max-w-[260px]">
                            {cust.email || cust.phone || '—'}
                          </p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {cust.source === 'From order' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E8F2FF] text-[#005BD3] text-[11.5px] font-medium">
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#005BD3]"
                                aria-hidden="true"
                              />
                              <span>From order</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EFEFEF] text-[#4A4A4A] text-[11.5px] font-medium">
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#616161]"
                                aria-hidden="true"
                              />
                              <span>Manual</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-[12.5px] text-[#4A4A4A] whitespace-nowrap tabular-nums">
                          {cust.lastActivity}
                        </td>
                        <td
                          data-testid={`customer-loyalty-cell-${idx}`}
                          className="py-3 px-3 text-[12.5px] font-medium text-[#1A1A1A] whitespace-nowrap tabular-nums"
                        >
                          {formatPointsLabel(getLoyaltyBalanceForProfile(cust)?.availablePoints ?? 0)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              data-testid={`view-profile-btn-${idx}`}
                              onClick={() => setSelectedProfileKey(cust.key)}
                              className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[12.5px] font-medium text-[#1A1A1A] transition-colors cursor-pointer"
                            >
                              View profile
                            </button>
                            {!readOnly &&
                              (confirmingDeleteKey === cust.key ? (
                                <>
                                  <button
                                    type="button"
                                    data-testid={`confirm-delete-customer-btn-${idx}`}
                                    disabled={deletingKey === cust.key}
                                    onClick={() => void handleDeleteCustomer(cust)}
                                    className="h-8 px-2.5 rounded-[8px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[12px] font-medium cursor-pointer disabled:opacity-60"
                                  >
                                    {deletingKey === cust.key ? '...' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmingDeleteKey(null)}
                                    className="h-8 px-2 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[12px] text-[#616161] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  aria-label={`Delete ${cust.fullName}`}
                                  data-testid={`delete-customer-btn-${idx}`}
                                  onClick={() => setConfirmingDeleteKey(cust.key)}
                                  className="w-8 h-8 rounded-[8px] border border-[#D4D4D4] bg-white hover:border-red-200 hover:bg-red-50 text-[#737373] hover:text-red-700 inline-flex items-center justify-center transition-colors cursor-pointer"
                                  title="Delete customer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Pagination Footer */}
          <div className="px-5 py-3 border-t border-[#EAEAEA] flex items-center justify-between gap-3">
            <span className="text-[12px] text-[#616161] tabular-nums">
              {totalCount === 0
                ? 'Showing 0 of 0 customers'
                : `Showing ${showingStart}–${showingEnd} of ${totalCount} customer${
                    totalCount === 1 ? '' : 's'
                  }`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous customer page"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="w-8 h-8 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[#303030] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next customer page"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="w-8 h-8 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[#303030] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Right Card: Add customer */}
        <section
          aria-label="Add customer"
          className="xl:col-span-4 rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <h2 className="text-[14.5px] font-semibold text-[#1A1A1A]">
            Add customer
          </h2>
          <p className="mt-0.5 text-[12px] text-[#616161]">
            Enter customer details to create a profile manually.
          </p>

          {readOnly && (
            <div className="mt-3 rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900">
              View-only access: only Store owner or authorized editors can add new customers.
            </div>
          )}

          <form onSubmit={handleSaveManualCustomer} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="add-cust-first"
                  className="block text-[12px] font-medium text-[#1A1A1A] mb-1"
                >
                  First name
                </label>
                <input
                  id="add-cust-first"
                  type="text"
                  data-testid="add-customer-first-name"
                  disabled={readOnly}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. Olivia"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] placeholder:text-[#8A8A8A] disabled:bg-[#F5F5F5] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
              </div>
              <div>
                <label
                  htmlFor="add-cust-last"
                  className="block text-[12px] font-medium text-[#1A1A1A] mb-1"
                >
                  Last name
                </label>
                <input
                  id="add-cust-last"
                  type="text"
                  data-testid="add-customer-last-name"
                  disabled={readOnly}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Bennett"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] placeholder:text-[#8A8A8A] disabled:bg-[#F5F5F5] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="add-cust-email"
                className="block text-[12px] font-medium text-[#1A1A1A] mb-1"
              >
                Email
              </label>
              <input
                id="add-cust-email"
                type="email"
                data-testid="add-customer-email"
                disabled={readOnly}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] placeholder:text-[#8A8A8A] disabled:bg-[#F5F5F5] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>

            <div>
              <label
                htmlFor="add-cust-phone"
                className="block text-[12px] font-medium text-[#1A1A1A] mb-1"
              >
                Phone
              </label>
              <input
                id="add-cust-phone"
                type="text"
                data-testid="add-customer-phone"
                disabled={readOnly}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter phone number"
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] placeholder:text-[#8A8A8A] disabled:bg-[#F5F5F5] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
              <p className="mt-1 text-[11.5px] text-[#616161]">
                Enter at least an email address or phone number.
              </p>
            </div>

            <div>
              <label
                htmlFor="add-cust-address"
                className="block text-[12px] font-medium text-[#1A1A1A] mb-1"
              >
                Address (optional)
              </label>
              <input
                id="add-cust-address"
                type="text"
                data-testid="add-customer-address"
                disabled={readOnly}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter street address or city"
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] placeholder:text-[#8A8A8A] disabled:bg-[#F5F5F5] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>

            <div>
              <label
                htmlFor="add-cust-note"
                className="block text-[12px] font-medium text-[#1A1A1A] mb-1"
              >
                Note (optional)
              </label>
              <textarea
                id="add-cust-note"
                rows={3}
                data-testid="add-customer-note"
                disabled={readOnly}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add an internal note"
                className="w-full px-3 py-2 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] placeholder:text-[#8A8A8A] disabled:bg-[#F5F5F5] focus:outline-none focus:ring-2 focus:ring-[#005BD3] resize-none"
              />
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-[8px] bg-red-50 border border-red-200 px-3 py-2 text-[12px] text-red-700"
              >
                {formError}
              </p>
            )}

            {formSavedBanner && (
              <p
                role="status"
                className="rounded-[8px] bg-[#E3F5EE] border border-[#B7E1D2] px-3 py-2 text-[12px] text-[#008060] font-medium"
              >
                {formSavedBanner}
              </p>
            )}

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                data-testid="save-customer-btn"
                disabled={readOnly}
                className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[12.5px] font-medium transition-colors cursor-pointer"
              >
                Save customer
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Customer Profile Slide-Over Drawer */}
      <AnimatePresence>
        {selectedProfile && (
          <motion.div
            key="customer-profile-backdrop"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: SELVO_EASE }}
            onClick={() => setSelectedProfileKey(null)}
            className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[2px] flex justify-end"
          >
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label={`${selectedProfile.fullName} profile`}
              data-testid="customer-profile-drawer"
              initial={prefersReducedMotion ? false : { x: 32, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: 32, opacity: 0 }}
              transition={{ duration: 0.24, ease: SELVO_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[480px] h-full bg-white border-l border-[#E3E3E3] shadow-2xl flex flex-col"
            >
              {/* Drawer Header */}
              <div className="px-5 py-4 border-b border-[#EAEAEA] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-[16px] font-semibold text-[#1A1A1A] truncate">
                      {selectedProfile.fullName}
                    </h2>
                    {selectedProfile.source === 'From order' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F2FF] text-[#005BD3] text-[11px] font-medium">
                        • From order
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFEFEF] text-[#4A4A4A] text-[11px] font-medium">
                        • Manual
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[#616161] mt-0.5">
                    Last activity: {selectedProfile.lastActivity}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close customer profile"
                  onClick={() => setSelectedProfileKey(null)}
                  className="w-8 h-8 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center text-[#303030] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Body */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[10px] border border-[#EAEAEA] bg-[#FAFAFA] p-3">
                    <p className="text-[11.5px] font-medium text-[#616161]">
                      Total spent
                    </p>
                    <p className="mt-1 text-[18px] font-semibold text-[#1A1A1A] tabular-nums">
                      {formatTaka(selectedProfile.totalSpentTaka)}
                    </p>
                  </div>
                  <div className="rounded-[10px] border border-[#EAEAEA] bg-[#FAFAFA] p-3">
                    <p className="text-[11.5px] font-medium text-[#616161]">
                      Orders placed
                    </p>
                    <p className="mt-1 text-[18px] font-semibold text-[#1A1A1A] tabular-nums">
                      {selectedProfile.orderCount}
                    </p>
                  </div>
                </div>

                {/* Contact & Delivery Card */}
                <div className="rounded-[10px] border border-[#EAEAEA] bg-white p-3.5 space-y-2.5">
                  <p className="text-[12.5px] font-semibold text-[#1A1A1A]">
                    Contact &amp; delivery
                  </p>

                  <div className="flex items-center justify-between gap-2 text-[12.5px]">
                    <span className="flex items-center gap-2 text-[#4A4A4A] min-w-0 truncate">
                      <Mail className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                      <span className="truncate">
                        {selectedProfile.email || 'No email provided'}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[12.5px]">
                    <span className="flex items-center gap-2 text-[#4A4A4A] tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                      <span>{selectedProfile.phone || 'No phone provided'}</span>
                    </span>
                    {normalizeWhatsAppDigits(selectedProfile.phone) && (
                      <a
                        href={`https://wa.me/${normalizeWhatsAppDigits(
                          selectedProfile.phone
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#E3F5EE] hover:bg-[#D1EFE3] text-[#008060] text-[11.5px] font-medium shrink-0"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>WhatsApp</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-2 text-[12.5px] pt-1 border-t border-[#F1F1F1]">
                    <span className="flex items-start gap-2 text-[#4A4A4A] min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0 mt-0.5" />
                      <span>
                        {selectedProfile.address || 'No delivery address recorded'}
                      </span>
                    </span>
                    {selectedProfile.address && (
                      <button
                        type="button"
                        onClick={() => void handleCopyAddress(selectedProfile.address)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[11px] font-medium text-[#303030] shrink-0 cursor-pointer"
                      >
                        {copiedAddress ? (
                          <>
                            <Check className="w-3 h-3 text-[#008060]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Editable Internal Note */}
                <div className="rounded-[10px] border border-[#EAEAEA] bg-white p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="drawer-customer-note"
                      className="text-[12.5px] font-semibold text-[#1A1A1A]"
                    >
                      Internal note
                    </label>
                    {noteSavedToast && (
                      <span className="text-[11.5px] font-medium text-[#008060]">
                        Note saved
                      </span>
                    )}
                  </div>
                  <textarea
                    id="drawer-customer-note"
                    rows={3}
                    disabled={readOnly}
                    value={drawerNoteDraft}
                    onChange={(e) => setDrawerNoteDraft(e.target.value)}
                    placeholder="Add VIP notes, delivery preferences, or racket grip sizing..."
                    className="w-full px-3 py-2 rounded-[8px] border border-[#D4D4D4] bg-[#FAFAFA] focus:bg-white text-[12.5px] text-[#1A1A1A] placeholder:text-[#8A8A8A] disabled:opacity-70 focus:outline-none focus:ring-2 focus:ring-[#005BD3] resize-none"
                  />
                  {!readOnly && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        data-testid="save-customer-note-btn"
                        onClick={() => {
                          onSaveCustomerNote(
                            selectedProfile.key,
                            drawerNoteDraft.trim(),
                            selectedProfile.manualId
                          );
                          setNoteSavedToast(true);
                          window.setTimeout(() => setNoteSavedToast(false), 2500);
                        }}
                        className="h-8 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12px] font-medium cursor-pointer"
                      >
                        Save note
                      </button>
                    </div>
                  )}
                </div>

                {/* Loyalty Points, History & Manual Adjustment */}
                <div
                  data-testid="drawer-loyalty-section"
                  className="rounded-[10px] border border-[#EAEAEA] bg-white p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12.5px] font-semibold text-[#1A1A1A]">
                      Loyalty points
                    </p>
                    {drawerLoyaltyLoading && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#616161]" />
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-[8px] border border-[#EAEAEA] bg-[#FAFAFA] p-2.5">
                      <p className="text-[11px] text-[#616161]">Available</p>
                      <p
                        data-testid="drawer-loyalty-available"
                        className="mt-0.5 text-[15px] font-semibold text-[#1A1A1A] tabular-nums"
                      >
                        {drawerLoyalty?.availablePoints ??
                          getLoyaltyBalanceForProfile(selectedProfile)?.availablePoints ??
                          0}
                      </p>
                    </div>
                    <div className="rounded-[8px] border border-[#EAEAEA] bg-[#FAFAFA] p-2.5">
                      <p className="text-[11px] text-[#616161]">Pending</p>
                      <p
                        data-testid="drawer-loyalty-pending"
                        className="mt-0.5 text-[15px] font-semibold text-[#1A1A1A] tabular-nums"
                      >
                        {drawerLoyalty?.pendingPoints ??
                          getLoyaltyBalanceForProfile(selectedProfile)?.pendingPoints ??
                          0}
                      </p>
                    </div>
                    <div className="rounded-[8px] border border-[#EAEAEA] bg-[#FAFAFA] p-2.5">
                      <p className="text-[11px] text-[#616161]">Value</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-[#008060] tabular-nums">
                        {formatTaka(
                          drawerLoyalty?.takaValue ??
                            getLoyaltyBalanceForProfile(selectedProfile)?.takaValue ??
                            0
                        )}
                      </p>
                    </div>
                  </div>

                  {!readOnly && (
                    <form
                      onSubmit={handleManualAdjustPoints}
                      className="pt-2 border-t border-[#F1F1F1] space-y-2"
                    >
                      <p className="text-[11.5px] font-medium text-[#303030]">
                        Manual point adjustment
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="number"
                          step={1}
                          data-testid="drawer-loyalty-adjust-delta"
                          placeholder="+50 or -20"
                          value={adjustDeltaDraft}
                          onChange={(e) => setAdjustDeltaDraft(e.target.value)}
                          className="h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                        />
                        <input
                          type="text"
                          data-testid="drawer-loyalty-adjust-reason"
                          placeholder="Required reason"
                          value={adjustReasonDraft}
                          onChange={(e) => setAdjustReasonDraft(e.target.value)}
                          className="sm:col-span-2 h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                        />
                      </div>
                      {adjustError && (
                        <p className="text-[11.5px] text-red-700" role="alert">
                          {adjustError}
                        </p>
                      )}
                      {adjustSuccess && (
                        <p className="text-[11.5px] text-[#008060] font-medium" role="status">
                          {adjustSuccess}
                        </p>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          data-testid="drawer-loyalty-adjust-submit"
                          disabled={adjustSubmitting || !loyaltyStorageReady}
                          className="h-8 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] disabled:opacity-50 text-white text-[12px] font-medium cursor-pointer"
                        >
                          {adjustSubmitting ? 'Saving...' : 'Apply adjustment'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="pt-2 border-t border-[#F1F1F1] space-y-1.5">
                    <p className="text-[11.5px] font-medium text-[#616161]">
                      Loyalty history
                    </p>
                    {!drawerLoyalty || drawerLoyalty.history.length === 0 ? (
                      <p className="text-[12px] text-[#737373] py-1">
                        No loyalty transactions recorded yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#F1F1F1] max-h-[210px] overflow-y-auto pr-1">
                        {drawerLoyalty.history.map((entry) => (
                          <div
                            key={entry.id}
                            className="py-2 flex items-start justify-between gap-2 text-[12px]"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[#1A1A1A]">
                                {formatLoyaltyEntryTypeLabel(entry.type)}
                                {entry.orderId ? ` · #${entry.orderId}` : ''}
                              </p>
                              <p className="text-[11px] text-[#616161] leading-snug">
                                {entry.note}
                              </p>
                              <p className="text-[10.5px] text-[#8A8A8A]">
                                {new Date(entry.createdAt).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}
                                {entry.actor ? ` · by ${entry.actor}` : ''} · {entry.status}
                              </p>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <p
                                className={`font-semibold ${
                                  entry.status === 'pending'
                                    ? 'text-[#616161]'
                                    : entry.pointsDelta > 0
                                    ? 'text-[#008060]'
                                    : entry.pointsDelta < 0
                                    ? 'text-[#B91C1C]'
                                    : 'text-[#616161]'
                                }`}
                              >
                                {entry.pointsDelta > 0
                                  ? `+${entry.pointsDelta}`
                                  : entry.pointsDelta}{' '}
                                {Math.abs(entry.pointsDelta) === 1 ? 'pt' : 'pts'}
                              </p>
                              <p className="text-[10.5px] text-[#616161]">
                                Bal: {entry.resultingBalance}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Order History */}
                <div className="rounded-[10px] border border-[#EAEAEA] bg-white p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[12.5px] font-semibold text-[#1A1A1A]">
                      Order history
                    </p>
                    <span className="text-[11.5px] text-[#616161] tabular-nums">
                      {selectedProfile.orders.length} order
                      {selectedProfile.orders.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {selectedProfile.orders.length === 0 ? (
                    <div className="py-5 text-center text-[12px] text-[#616161]">
                      <ShoppingBag className="w-5 h-5 text-[#9A9A9A] mx-auto mb-1.5" />
                      No completed storefront orders linked to this contact yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#EAEAEA]">
                      {selectedProfile.orders.map((ord) => (
                        <div
                          key={ord.orderId}
                          className="py-2.5 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[12.5px] font-semibold text-[#1A1A1A] tabular-nums">
                                #{ord.orderId}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#F1F1F1] text-[#4A4A4A] text-[10.5px] font-medium">
                                {ord.status}
                              </span>
                            </div>
                            <p className="text-[11.5px] text-[#616161] mt-0.5 truncate max-w-[260px]">
                              {ord.itemsSummary}
                            </p>
                            <p className="text-[11px] text-[#8A8A8A] mt-0.5">
                              {ord.placedAt} · {ord.paymentLabel}
                            </p>
                          </div>
                          <div className="text-right shrink-0 space-y-1">
                            <p className="text-[13px] font-semibold text-[#1A1A1A] tabular-nums">
                              {formatTaka(ord.total)}
                            </p>
                            {onOpenOrderDetail && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedProfileKey(null);
                                  onOpenOrderDetail(ord.orderId);
                                }}
                                className="text-[11.5px] font-medium text-[#005BD3] hover:underline cursor-pointer"
                              >
                                View order
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Drawer Footer */}
              <div className="px-5 py-3.5 border-t border-[#EAEAEA] bg-[#F7F7F7] flex items-center justify-between gap-2">
                {!readOnly ? (
                  confirmingDrawerDelete ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="drawer-confirm-delete-customer-btn"
                        disabled={deletingKey === selectedProfile.key}
                        onClick={() => void handleDeleteCustomer(selectedProfile)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[12px] font-medium cursor-pointer disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {deletingKey === selectedProfile.key ? 'Deleting...' : 'Confirm delete'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingDrawerDelete(false)}
                        className="px-2.5 py-1.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[12px] text-[#4A4A4A] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="drawer-delete-customer-btn"
                      onClick={() => setConfirmingDrawerDelete(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-red-200 bg-white text-[12px] font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete customer</span>
                    </button>
                  )
                ) : (
                  <span className="text-[12px] text-[#616161]">
                    Synced with Gallery Sports directory
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedProfileKey(null)}
                  className="px-4 py-1.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
