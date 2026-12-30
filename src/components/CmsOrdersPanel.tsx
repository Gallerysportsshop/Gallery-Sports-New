import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Download,
  Loader2,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { formatOrderDateShort } from '../data/analyticsData';
import {
  type CustomerOrderRecord,
  type OrderStatus,
  type WhatsAppNotificationRecord,
  formatOrderStageLabel,
  normalizeOrderId,
} from '../data/customerPortalData';
import {
  ORDER_CHANNELS,
  type OrderChannel,
  type OrderListTab,
  type OrderSortOption,
  buildOrderTabCounts,
  buildOrdersCsv,
  computeOrdersKpiSummary,
  filterAndSortOrders,
  formatBdt,
  resolveOrderChannel,
  resolveOrderDeliveryMethod,
  resolveOrderFulfillmentStatus,
  resolveOrderPaymentStatus,
} from '../data/ordersWorkflowLogic';
import type { ShopProduct } from '../data/shopData';
import { extractSafeErrorMessage } from '../data/githubSync';
import { CmsMetricCounter, SELVO_EASE } from './CmsMotionPrimitives';
import { CmsOrderDetailSplitView } from './CmsOrderDetailSplitView';
import { PackingSlipsModal } from './CmsPrintableDocuments';

interface CmsOrdersPanelProps {
  adminToken?: string;
  brandName?: string;
  products?: readonly ShopProduct[];
  readOnly?: boolean;
  initialSelectedOrderId?: string | null;
  onClearInitialSelectedOrder?: () => void;
  onCreateOrder: () => void;
  onOrdersLoaded?: (orders: CustomerOrderRecord[]) => void;
}

export function CmsOrdersPanel({
  adminToken,
  brandName = 'Gallery Sports',
  products,
  readOnly = false,
  initialSelectedOrderId,
  onClearInitialSelectedOrder,
  onCreateOrder,
  onOrdersLoaded,
}: CmsOrdersPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    initialSelectedOrderId ?? null
  );
  const [activeTab, setActiveTab] = useState<OrderListTab>('all');
  const [channelFilter, setChannelFilter] = useState<OrderChannel | 'all'>('all');
  const [sortBy, setSortBy] = useState<OrderSortOption>('date-desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [showPackingSlipsModal, setShowPackingSlipsModal] = useState(false);

  const [savingId, setSavingId] = useState<string | null>(null);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [dispatchingRedxId, setDispatchingRedxId] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [confirmingBulkDelete, setConfirmingBulkDelete] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [actionBanner, setActionBanner] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<
    Record<string, { kind: 'success' | 'error'; message: string }>
  >({});

  useEffect(() => {
    if (initialSelectedOrderId) {
      setSelectedOrderId(normalizeOrderId(initialSelectedOrderId));
      onClearInitialSelectedOrder?.();
    }
  }, [initialSelectedOrderId, onClearInitialSelectedOrder]);

  const fetchOrders = useCallback(async () => {
    if (!adminToken) {
      setLoadError('Admin session token is missing. Please re-authenticate.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      });
      const data = (await response.json().catch(() => ({}))) as {
        orders?: CustomerOrderRecord[];
        error?: unknown;
      };
      if (!response.ok || !Array.isArray(data.orders)) {
        setLoadError(extractSafeErrorMessage(data?.error, 'Unable to load customer orders.'));
        return;
      }
      setOrders(data.orders);
      onOrdersLoaded?.(data.orders);
    } catch {
      setLoadError('Network error while loading customer orders.');
    } finally {
      setLoading(false);
    }
  }, [adminToken, onOrdersLoaded]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    if (!loading) {
      onOrdersLoaded?.(orders);
    }
  }, [orders, loading, onOrdersLoaded]);

  const kpis = useMemo(() => computeOrdersKpiSummary(orders), [orders]);
  const tabCounts = useMemo(() => buildOrderTabCounts(orders), [orders]);

  const filteredOrders = useMemo(
    () =>
      filterAndSortOrders(orders, {
        tab: activeTab,
        channel: channelFilter,
        query: searchQuery,
        sortBy,
      }),
    [orders, activeTab, channelFilter, searchQuery, sortBy]
  );

  const selectedOrder = useMemo(
    () =>
      selectedOrderId
        ? orders.find((o) => normalizeOrderId(o.orderId) === normalizeOrderId(selectedOrderId)) ??
          null
        : null,
    [orders, selectedOrderId]
  );

  const handleUpdateOrderStatus = async (
    orderId: string,
    nextStatus: OrderStatus,
    estDelivery: string,
    forceSendWhatsApp = true
  ) => {
    if (!adminToken) return;
    const normalizedId = normalizeOrderId(orderId);
    setSavingId(normalizedId);
    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(normalizedId)}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            status: nextStatus,
            estimatedDelivery: estDelivery,
            sendWhatsApp: forceSendWhatsApp,
            brandName,
          }),
        }
      );

      const data = (await response.json().catch(() => ({}))) as {
        order?: CustomerOrderRecord;
        whatsappNotification?: WhatsAppNotificationRecord;
        error?: unknown;
      };

      if (!response.ok || !data.order) {
        setSaveFeedback((prev) => ({
          ...prev,
          [normalizedId]: {
            kind: 'error',
            message: extractSafeErrorMessage(data?.error, 'Failed to update status.'),
          },
        }));
        return;
      }

      setOrders((prev) =>
        prev.map((item) =>
          normalizeOrderId(item.orderId) === normalizedId ? data.order! : item
        )
      );
      setSaveFeedback((prev) => ({
        ...prev,
        [normalizedId]: {
          kind: 'success',
          message: `Synced to "${formatOrderStageLabel(data.order!.status)}"`,
        },
      }));
    } catch {
      setSaveFeedback((prev) => ({
        ...prev,
        [normalizedId]: {
          kind: 'error',
          message: 'Network error while updating status.',
        },
      }));
    } finally {
      setSavingId(null);
    }
  };

  const handlePatchOrderDetails = async (
    orderId: string,
    patch: Record<string, unknown>
  ) => {
    if (!adminToken) return;
    const normalizedId = normalizeOrderId(orderId);
    setSavingId(normalizedId);
    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(normalizedId)}/details`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(patch),
        }
      );

      const data = (await response.json().catch(() => ({}))) as {
        order?: CustomerOrderRecord;
        error?: unknown;
      };

      if (!response.ok || !data.order) {
        setSaveFeedback((prev) => ({
          ...prev,
          [normalizedId]: {
            kind: 'error',
            message: extractSafeErrorMessage(data?.error, 'Failed to update order details.'),
          },
        }));
        return;
      }

      setOrders((prev) =>
        prev.map((item) =>
          normalizeOrderId(item.orderId) === normalizedId ? data.order! : item
        )
      );
      setSaveFeedback((prev) => ({
        ...prev,
        [normalizedId]: {
          kind: 'success',
          message: 'Order details saved.',
        },
      }));
    } catch {
      setSaveFeedback((prev) => ({
        ...prev,
        [normalizedId]: {
          kind: 'error',
          message: 'Network error while saving order details.',
        },
      }));
    } finally {
      setSavingId(null);
    }
  };

  const handleSendToPathao = async (orderId: string) => {
    if (!adminToken) return;
    const normalizedId = normalizeOrderId(orderId);
    setDispatchingId(normalizedId);
    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(normalizedId)}/pathao`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({}),
        }
      );

      const data = (await response.json().catch(() => ({}))) as {
        order?: CustomerOrderRecord;
        consignmentId?: string;
        error?: unknown;
      };

      if (!response.ok || !data.order) {
        setSaveFeedback((prev) => ({
          ...prev,
          [normalizedId]: {
            kind: 'error',
            message: extractSafeErrorMessage(
              data?.error,
              'Failed to dispatch order to Pathao Courier.'
            ),
          },
        }));
        return;
      }

      setOrders((prev) =>
        prev.map((item) =>
          normalizeOrderId(item.orderId) === normalizedId ? data.order! : item
        )
      );
      const cid = data.consignmentId || data.order.pathao?.consignmentId || '';
      setSaveFeedback((prev) => ({
        ...prev,
        [normalizedId]: {
          kind: 'success',
          message: `Booked Pathao Courier (${cid}) · Dispatched / In Transit`,
        },
      }));
    } catch {
      setSaveFeedback((prev) => ({
        ...prev,
        [normalizedId]: {
          kind: 'error',
          message: 'Network error while dispatching order to Pathao Courier.',
        },
      }));
    } finally {
      setDispatchingId(null);
    }
  };

  const handleSendToRedx = async (orderId: string) => {
    if (!adminToken) return;
    const normalizedId = normalizeOrderId(orderId);
    setDispatchingRedxId(normalizedId);
    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(normalizedId)}/redx`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({}),
        }
      );

      const data = (await response.json().catch(() => ({}))) as {
        order?: CustomerOrderRecord;
        trackingId?: string;
        error?: unknown;
      };

      if (!response.ok || !data.order) {
        setSaveFeedback((prev) => ({
          ...prev,
          [normalizedId]: {
            kind: 'error',
            message: extractSafeErrorMessage(
              data?.error,
              'Failed to dispatch order to RedX Courier.'
            ),
          },
        }));
        return;
      }

      setOrders((prev) =>
        prev.map((item) =>
          normalizeOrderId(item.orderId) === normalizedId ? data.order! : item
        )
      );
      const tid = data.trackingId || data.order.redx?.trackingId || '';
      setSaveFeedback((prev) => ({
        ...prev,
        [normalizedId]: {
          kind: 'success',
          message: `Booked RedX Courier (${tid}) · Dispatched / In Transit`,
        },
      }));
    } catch {
      setSaveFeedback((prev) => ({
        ...prev,
        [normalizedId]: {
          kind: 'error',
          message: 'Network error while dispatching order to RedX Courier.',
        },
      }));
    } finally {
      setDispatchingRedxId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!adminToken || readOnly) return;
    const normalizedId = normalizeOrderId(orderId);
    setSavingId(normalizedId);
    setActionBanner(null);
    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(normalizedId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminToken}` },
        }
      );
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: unknown;
      };
      if (!response.ok || !data.ok) {
        const msg = extractSafeErrorMessage(data?.error, 'Failed to delete order.');
        setSaveFeedback((prev) => ({
          ...prev,
          [normalizedId]: { kind: 'error', message: msg },
        }));
        setActionBanner({ kind: 'error', message: msg });
        return;
      }

      setOrders((prev) =>
        prev.filter((item) => normalizeOrderId(item.orderId) !== normalizedId)
      );
      setCheckedIds((prev) => {
        const next = { ...prev };
        delete next[normalizedId];
        return next;
      });
      setConfirmingDeleteId(null);
      if (selectedOrderId && normalizeOrderId(selectedOrderId) === normalizedId) {
        setSelectedOrderId(null);
      }
      setActionBanner({ kind: 'success', message: `Deleted order #${normalizedId}.` });
      window.setTimeout(() => setActionBanner(null), 3500);
    } catch {
      setActionBanner({ kind: 'error', message: 'Network error while deleting order.' });
    } finally {
      setSavingId(null);
    }
  };

  const handleBulkDeleteOrders = async (orderIds: string[]) => {
    if (!adminToken || readOnly || orderIds.length === 0) return;
    setBulkDeleting(true);
    setActionBanner(null);
    try {
      const response = await fetch('/api/admin/orders/bulk-delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ orderIds }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        deletedOrderIds?: string[];
        error?: unknown;
      };
      if (!response.ok || !data.ok) {
        setActionBanner({
          kind: 'error',
          message: extractSafeErrorMessage(data?.error, 'Failed to delete selected orders.'),
        });
        return;
      }

      const deletedSet = new Set(
        (data.deletedOrderIds ?? orderIds).map((id) => normalizeOrderId(id))
      );
      setOrders((prev) =>
        prev.filter((o) => !deletedSet.has(normalizeOrderId(o.orderId)))
      );
      setCheckedIds({});
      setConfirmingBulkDelete(false);
      setActionBanner({
        kind: 'success',
        message: `Deleted ${deletedSet.size} order${deletedSet.size === 1 ? '' : 's'}.`,
      });
      window.setTimeout(() => setActionBanner(null), 3500);
    } catch {
      setActionBanner({ kind: 'error', message: 'Network error while deleting orders.' });
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleExportCsv = () => {
    const csv = buildOrdersCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gallery-sports-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (selectedOrder) {
    return (
      <CmsOrderDetailSplitView
        key={normalizeOrderId(selectedOrder.orderId)}
        order={selectedOrder}
        products={products}
        adminToken={adminToken}
        autoSendWhatsApp
        readOnly={readOnly}
        isSaving={savingId === normalizeOrderId(selectedOrder.orderId)}
        isDispatchingPathao={dispatchingId === normalizeOrderId(selectedOrder.orderId)}
        isDispatchingRedx={dispatchingRedxId === normalizeOrderId(selectedOrder.orderId)}
        feedback={saveFeedback[normalizeOrderId(selectedOrder.orderId)]}
        onBack={() => setSelectedOrderId(null)}
        onUpdateStatus={handleUpdateOrderStatus}
        onPatchDetails={handlePatchOrderDetails}
        onSendToPathao={handleSendToPathao}
        onSendToRedx={handleSendToRedx}
        onDeleteOrder={handleDeleteOrder}
      />
    );
  }

  const checkedOrders = filteredOrders.filter((o) => checkedIds[normalizeOrderId(o.orderId)]);
  const slipsTargetOrders = checkedOrders.length > 0 ? checkedOrders : filteredOrders;
  const allChecked =
    filteredOrders.length > 0 &&
    filteredOrders.every((o) => Boolean(checkedIds[normalizeOrderId(o.orderId)]));

  const cardMotion = (index: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: 0.28,
            delay: index * 0.035,
            ease: SELVO_EASE,
          },
        };

  return (
    <div className="max-w-[1120px] mx-auto space-y-4" data-testid="cms-orders-panel">
      {/* Header Row matching Main Order Section.jpg */}
      <motion.div
        {...(prefersReducedMotion
          ? {}
          : {
              initial: { opacity: 0, y: 8 },
              animate: { opacity: 1, y: 0 },
              transition: { duration: 0.22, ease: SELVO_EASE },
            })}
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            Orders &amp; Fulfillment
          </h1>
          <p className="text-[12.5px] text-[#616161]">
            Process incoming orders, verify payments, and print shipping labels across locations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="orders-refresh-btn"
            onClick={() => void fetchOrders()}
            aria-label="Refresh orders"
            className="h-8 w-8 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] flex items-center justify-center text-[#303030] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            data-testid="orders-export-btn"
            onClick={handleExportCsv}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
          <button
            type="button"
            data-testid="orders-print-packing-slips-btn"
            disabled={slipsTargetOrders.length === 0}
            onClick={() => setShowPackingSlipsModal(true)}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print packing slips</span>
          </button>
          <button
            type="button"
            data-testid="orders-create-order-btn"
            onClick={onCreateOrder}
            className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create order</span>
          </button>
        </div>
      </motion.div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <motion.div
          {...cardMotion(0)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">Orders today</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#008060]" />
              {kpis.vsYesterdayLabel}
            </span>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums">
            <CmsMetricCounter value={kpis.ordersTodayCount} />
          </p>
          <p className="text-[11.5px] text-[#616161]">
            {orders.length} total recorded orders
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(1)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">Ordered items</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#005BD3] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
              {kpis.avgItemsPerOrder}
            </span>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums">
            <CmsMetricCounter value={kpis.orderedItemsCount} />
          </p>
          <p className="text-[11.5px] text-[#616161]">
            Across {orders.length} customer orders
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(2)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">Unfulfilled</span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                kpis.unfulfilledCount > 0
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[#D1F7C4] text-[#008060]'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {kpis.unfulfilledCount > 0 ? 'Urgent' : 'Clear'}
            </span>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums">
            <CmsMetricCounter value={kpis.unfulfilledCount} />
          </p>
          <p className="text-[11.5px] text-[#616161]">Ready for Pathao courier pickup</p>
        </motion.div>

        <motion.div
          {...cardMotion(3)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">Delivered (7d)</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#008060]" />
              {kpis.deliveredSlaPercent === null ? '—' : `${kpis.deliveredSlaPercent}%`}
            </span>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums">
            <CmsMetricCounter value={kpis.delivered7dCount} />
          </p>
          <p className="text-[11.5px] text-[#616161]">On-time SLA across couriers</p>
        </motion.div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {actionBanner && (
        <div
          role="status"
          data-testid="orders-action-banner"
          className={`rounded-[12px] px-4 py-2.5 text-[12.5px] font-medium border ${
            actionBanner.kind === 'success'
              ? 'bg-[#E3F5EE] border-[#B7E1D2] text-[#008060]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {actionBanner.message}
        </div>
      )}

      {/* Filter & Orders Table Card */}
      <motion.div
        {...cardMotion(4)}
        className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden"
      >
        {/* Filter Tabs + Search + Channel + Sort */}
        <div className="px-4 py-3 border-b border-[#EAEAEA] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Order filters">
            {(
              [
                { id: 'all', label: `All (${tabCounts.all})` },
                { id: 'unfulfilled', label: `Unfulfilled (${tabCounts.unfulfilled})` },
                { id: 'unpaid', label: `Unpaid (${tabCounts.unpaid})` },
                { id: 'open', label: `Open (${tabCounts.open})` },
                { id: 'archived', label: `Archived (${tabCounts.archived})` },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`orders-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E3E3E3] text-[#1A1A1A] font-semibold'
                      : 'text-[#616161] hover:text-[#1A1A1A] hover:bg-[#F5F5F5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial sm:w-[210px]">
              <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="cms-orders-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search #order or customer..."
                className="w-full h-8 pl-8 pr-2.5 rounded-[8px] border border-[#D4D4D4] bg-[#FAFAFA] text-[12px] text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1A1A1A]/15"
              />
            </div>

            <select
              aria-label="Filter by channel"
              data-testid="orders-channel-filter"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as OrderChannel | 'all')}
              className="h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12px] font-medium text-[#303030] cursor-pointer"
            >
              <option value="all">Channel: All</option>
              {ORDER_CHANNELS.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort orders"
              data-testid="orders-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as OrderSortOption)}
              className="h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12px] font-medium text-[#303030] cursor-pointer"
            >
              <option value="date-desc">Sort: Date</option>
              <option value="date-asc">Sort: Oldest</option>
              <option value="total-desc">Sort: Highest Total</option>
              <option value="total-asc">Sort: Lowest Total</option>
            </select>
          </div>
        </div>

        {/* Bulk selection toolbar */}
        {!readOnly && checkedOrders.length > 0 && (
          <div
            data-testid="orders-bulk-bar"
            className="px-4 py-2.5 border-b border-[#EAEAEA] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2"
          >
            <span className="text-[12px] font-medium text-[#1A1A1A] tabular-nums">
              {checkedOrders.length} order{checkedOrders.length === 1 ? '' : 's'} selected
            </span>
            <div className="flex items-center gap-2">
              {confirmingBulkDelete ? (
                <>
                  <button
                    type="button"
                    data-testid="orders-bulk-confirm-delete-btn"
                    disabled={bulkDeleting}
                    onClick={() =>
                      void handleBulkDeleteOrders(
                        checkedOrders.map((o) => normalizeOrderId(o.orderId))
                      )
                    }
                    className="h-7 px-3 rounded-[7px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {bulkDeleting ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                    <span>Confirm delete ({checkedOrders.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingBulkDelete(false)}
                    className="h-7 px-2.5 rounded-[7px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[12px] font-medium text-[#4A4A4A] cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  data-testid="orders-bulk-delete-btn"
                  onClick={() => setConfirmingBulkDelete(true)}
                  className="h-7 px-3 rounded-[7px] border border-red-200 bg-white hover:bg-red-50 text-red-700 text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete selected</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Table Content */}
        {loading && orders.length === 0 ? (
          <div className="py-16 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#616161] mx-auto" />
            <p className="mt-2 text-[13px] text-[#616161]">Loading orders...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-16 text-center">
            <Package className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2" />
            <p className="text-[14px] font-medium text-[#1A1A1A]">No orders match this view</p>
            <p className="mt-1 text-[12.5px] text-[#616161]">
              Try clearing filters or create a manual WhatsApp / Phone order.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-[#EAEAEA] text-[11.5px] font-medium text-[#616161]">
                  <th className="w-10 py-2.5 pl-4 pr-2">
                    <input
                      type="checkbox"
                      aria-label="Select all orders"
                      checked={allChecked}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const next: Record<string, boolean> = {};
                        if (checked) {
                          filteredOrders.forEach((o) => {
                            next[normalizeOrderId(o.orderId)] = true;
                          });
                        }
                        setCheckedIds(next);
                      }}
                      className="w-3.5 h-3.5 rounded border-[#D4D4D4] accent-[#1A1A1A] cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-3 font-medium">Order</th>
                  <th className="py-2.5 px-3 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium">Customer</th>
                  <th className="py-2.5 px-3 font-medium">Channel</th>
                  <th className="py-2.5 px-3 font-medium">Total</th>
                  <th className="py-2.5 px-3 font-medium">Payment</th>
                  <th className="py-2.5 px-3 font-medium">Fulfillment</th>
                  <th className="py-2.5 px-3 font-medium">Delivery</th>
                  {!readOnly && <th className="py-2.5 pl-2 pr-4 font-medium text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF] text-[12.5px]">
                {filteredOrders.map((order) => {
                  const oid = normalizeOrderId(order.orderId);
                  const payment = resolveOrderPaymentStatus(order);
                  const fulfillment = resolveOrderFulfillmentStatus(order);
                  const channel = resolveOrderChannel(order);
                  const delivery = resolveOrderDeliveryMethod(order);
                  const isRowConfirming = confirmingDeleteId === oid;
                  const isRowDeleting = savingId === oid;

                  return (
                    <tr
                      key={oid}
                      data-testid={`cms-order-row-${oid}`}
                      className="hover:bg-[#FAFAFA] transition-colors group"
                    >
                      <td className="py-3 pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select order #${oid}`}
                          checked={Boolean(checkedIds[oid])}
                          onChange={(e) =>
                            setCheckedIds((prev) => ({ ...prev, [oid]: e.target.checked }))
                          }
                          className="w-3.5 h-3.5 rounded border-[#D4D4D4] accent-[#1A1A1A] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          data-testid={`open-order-detail-${oid}`}
                          onClick={() => setSelectedOrderId(oid)}
                          className="font-semibold text-[#1A1A1A] hover:text-[#005BD3] hover:underline tabular-nums cursor-pointer text-left"
                        >
                          #{oid}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-[#616161] whitespace-nowrap">
                        {formatOrderDateShort(order.placedAt, true)}
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(oid)}
                          className="font-medium text-[#1A1A1A] hover:underline cursor-pointer text-left"
                        >
                          {order.customerName}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-[#616161]">{channel}</td>
                      <td className="py-3 px-3 font-semibold text-[#1A1A1A] tabular-nums">
                        {formatBdt(order.total)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                            payment === 'Paid'
                              ? 'bg-[#D1F7C4] text-[#008060]'
                              : payment === 'Refunded'
                              ? 'bg-[#FDE2E1] text-[#8E1F1F]'
                              : 'bg-[#FEF3C7] text-[#B45309]'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {payment}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                            fulfillment === 'Fulfilled'
                              ? 'bg-[#D1F7C4] text-[#008060]'
                              : fulfillment === 'Partial'
                              ? 'bg-[#EEF4FF] text-[#005BD3]'
                              : fulfillment === 'Restocked'
                              ? 'bg-[#F3F4F6] text-[#4B5563]'
                              : 'bg-[#FEF3C7] text-[#B45309]'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {fulfillment}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#4A4A4A] whitespace-nowrap">
                        {delivery}
                      </td>
                      {!readOnly && (
                        <td className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                          {isRowConfirming ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                data-testid={`confirm-delete-order-btn-${oid}`}
                                disabled={isRowDeleting}
                                onClick={() => void handleDeleteOrder(oid)}
                                className="h-7 px-2.5 rounded-[6px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[11.5px] font-medium cursor-pointer disabled:opacity-60"
                              >
                                {isRowDeleting ? '...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmingDeleteId(null)}
                                className="h-7 px-2 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[11.5px] text-[#616161] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Delete order #${oid}`}
                              data-testid={`delete-order-btn-${oid}`}
                              onClick={() => setConfirmingDeleteId(oid)}
                              className="w-7 h-7 rounded-[6px] border border-transparent hover:border-red-200 hover:bg-red-50 text-[#737373] hover:text-red-700 inline-flex items-center justify-center transition-colors cursor-pointer"
                              title="Delete order"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {showPackingSlipsModal && (
        <PackingSlipsModal
          orders={slipsTargetOrders}
          senderName={brandName}
          onClose={() => setShowPackingSlipsModal(false)}
        />
      )}
    </div>
  );
}
