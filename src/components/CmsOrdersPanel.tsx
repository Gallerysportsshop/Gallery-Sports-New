import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  Package,
  RefreshCw,
  Search,
  Send,
  Truck,
} from 'lucide-react';
import {
  type CommerceOrderFilter,
  filterOrdersByCommerceQueue,
} from '../data/cmsDashboardLogic';
import { formatOrderDateShort } from '../data/analyticsData';
import {
  CustomerOrderRecord,
  ORDER_STATUS_STEPS,
  OrderStatus,
  WhatsAppNotificationRecord,
  formatOrderStageLabel,
  getOrderStatusIndex,
  isPathaoExceptionStatus,
  normalizeOrderId,
} from '../data/customerPortalData';
import { extractSafeErrorMessage } from '../data/githubSync';
import { SELVO_EASE } from './CmsMotionPrimitives';

interface CmsOrdersPanelProps {
  adminToken?: string;
  brandName?: string;
  queueFilter?: CommerceOrderFilter;
  onChangeQueueFilter?: (next: CommerceOrderFilter) => void;
}

interface OrderDraftState {
  status: OrderStatus;
  estimatedDelivery: string;
}

export function CmsOrdersPanel({
  adminToken,
  brandName = 'Gallery Sports',
  queueFilter = 'all',
  onChangeQueueFilter,
}: CmsOrdersPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cloudApiConfigured, setCloudApiConfigured] = useState(false);
  const [pathaoConfigured, setPathaoConfigured] = useState(false);
  const [autoSendWhatsApp, setAutoSendWhatsApp] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [drafts, setDrafts] = useState<Record<string, OrderDraftState>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<
    Record<string, { kind: 'success' | 'error'; message: string }>
  >({});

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
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
        cache: 'no-store',
      });
      const data = (await response.json().catch(() => ({}))) as {
        orders?: CustomerOrderRecord[];
        cloudApiConfigured?: boolean;
        pathaoConfigured?: boolean;
        error?: unknown;
      };
      if (!response.ok || !Array.isArray(data.orders)) {
        setLoadError(extractSafeErrorMessage(data?.error, 'Unable to load customer orders.'));
        return;
      }

      setCloudApiConfigured(Boolean(data.cloudApiConfigured));
      setPathaoConfigured(Boolean(data.pathaoConfigured));
      setOrders(data.orders);
      setDrafts((prev) => {
        const next: Record<string, OrderDraftState> = { ...prev };
        data.orders!.forEach((order) => {
          const id = normalizeOrderId(order.orderId);
          next[id] = {
            status: order.status,
            estimatedDelivery: order.estimatedDelivery ?? '',
          };
        });
        return next;
      });
    } catch {
      setLoadError('Network error while loading customer orders.');
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qId = normalizeOrderId(searchQuery);
    const queueScoped = filterOrdersByCommerceQueue(orders, queueFilter);

    return queueScoped.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeOrderId(order.orderId).includes(qId) ||
        order.customerName.toLowerCase().includes(q) ||
        order.email.toLowerCase().includes(q) ||
        (order.phone && order.phone.toLowerCase().includes(q)) ||
        (order.pathao?.consignmentId &&
          order.pathao.consignmentId.toLowerCase().includes(q)) ||
        order.items.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [orders, searchQuery, statusFilter, queueFilter]);

  const handleUpdateOrderStatus = async (
    orderId: string,
    options?: { overrideStatus?: OrderStatus; forceSendWhatsApp?: boolean }
  ) => {
    if (!adminToken) return;
    const normalizedId = normalizeOrderId(orderId);
    const draft = drafts[normalizedId];
    const targetOrder = orders.find((o) => normalizeOrderId(o.orderId) === normalizedId);
    if (!draft && !options?.overrideStatus) return;

    const nextStatus = options?.overrideStatus ?? draft.status;
    const estDelivery = (draft?.estimatedDelivery ?? targetOrder?.estimatedDelivery ?? '').trim();
    const shouldSendWhatsApp =
      options?.forceSendWhatsApp !== undefined
        ? options.forceSendWhatsApp
        : autoSendWhatsApp;

    setSavingId(normalizedId);
    setSaveFeedback((prev) => {
      const next = { ...prev };
      delete next[normalizedId];
      return next;
    });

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
            sendWhatsApp: shouldSendWhatsApp,
            brandName,
          }),
        }
      );

      const data = (await response.json().catch(() => ({}))) as {
        order?: CustomerOrderRecord;
        whatsappNotification?: WhatsAppNotificationRecord;
        cloudApiConfigured?: boolean;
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

      if (typeof data.cloudApiConfigured === 'boolean') {
        setCloudApiConfigured(data.cloudApiConfigured);
      }

      setOrders((prev) =>
        prev.map((item) =>
          normalizeOrderId(item.orderId) === normalizedId ? data.order! : item
        )
      );
      setDrafts((prev) => ({
        ...prev,
        [normalizedId]: {
          status: data.order!.status,
          estimatedDelivery: data.order!.estimatedDelivery ?? '',
        },
      }));

      const waNote =
        data.whatsappNotification?.status === 'sent'
          ? ` & sent WhatsApp "Order Received" to +${data.whatsappNotification.recipientDigits}`
          : data.whatsappNotification?.status === 'manual'
          ? ` & prepared WhatsApp "Order Received" message for +${data.whatsappNotification.recipientDigits}`
          : '';

      setSaveFeedback((prev) => ({
        ...prev,
        [normalizedId]: {
          kind: 'success',
          message: `Synced to "${formatOrderStageLabel(data.order!.status)}"${waNote}`,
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

  const handleSendToPathao = async (orderId: string) => {
    if (!adminToken) return;
    const normalizedId = normalizeOrderId(orderId);
    setDispatchingId(normalizedId);
    setSaveFeedback((prev) => {
      const next = { ...prev };
      delete next[normalizedId];
      return next;
    });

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
        statusDisplay?: string;
        githubSynced?: boolean;
        pathaoConfigured?: boolean;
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

      if (typeof data.pathaoConfigured === 'boolean') {
        setPathaoConfigured(data.pathaoConfigured);
      }

      setOrders((prev) =>
        prev.map((item) =>
          normalizeOrderId(item.orderId) === normalizedId ? data.order! : item
        )
      );
      setDrafts((prev) => ({
        ...prev,
        [normalizedId]: {
          status: data.order!.status,
          estimatedDelivery: data.order!.estimatedDelivery ?? '',
        },
      }));

      const cid = data.consignmentId || data.order.pathao?.consignmentId || '';
      const ghNote = data.githubSynced ? ' & synced to GitHub' : '';
      setSaveFeedback((prev) => ({
        ...prev,
        [normalizedId]: {
          kind: 'success',
          message: `Dispatched to Pathao (${cid}) · ${data.statusDisplay || 'Dispatched / In Transit'}${ghNote}`,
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

  const inProgressCount = orders.filter((o) => o.status !== 'Delivered').length;
  const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;

  return (
    <div className="max-w-[1120px] mx-auto space-y-4" data-testid="cms-orders-panel">
      {/* Shopify Orders Title Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            Orders
          </h1>
          <p className="text-[12.5px] text-[#616161]">
            Confirm checkouts, dispatch Pathao parcels, and sync live WhatsApp updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onChangeQueueFilter && (
            <div
              role="group"
              aria-label="Order dispatch queue filter"
              data-testid="top-segmented-orders"
              className="inline-flex items-center p-0.5 rounded-[8px] bg-white border border-[#D4D4D4]"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'dispatched', label: 'Dispatched' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`order-queue-btn-${opt.id}`}
                  onClick={() => onChangeQueueFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
                    queueFilter === opt.id
                      ? 'bg-[#1A1A1A] text-white'
                      : 'text-[#4A4A4A] hover:text-[#1A1A1A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            data-testid="cms-orders-refresh-btn"
            onClick={() => void fetchOrders()}
            disabled={loading}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Header Summary Card */}
      <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-[580px]">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#303030] cursor-pointer">
              <input
                type="checkbox"
                data-testid="cms-orders-whatsapp-toggle"
                checked={autoSendWhatsApp}
                onChange={(e) => setAutoSendWhatsApp(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#008060] cursor-pointer"
              />
              <span>Auto-send WhatsApp &ldquo;Order Received&rdquo; on confirm</span>
            </label>
            <span
              data-testid="cms-whatsapp-api-badge"
              className={`px-2 py-0.5 rounded-[6px] text-[11px] font-medium ${
                cloudApiConfigured
                  ? 'bg-[#CDFEE1] text-[#0C5132]'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {cloudApiConfigured
                ? 'WhatsApp Business Cloud API Connected'
                : 'WhatsApp Business Dispatch Link Active'}
            </span>
            <span
              data-testid="cms-pathao-api-badge"
              className={`px-2 py-0.5 rounded-[6px] text-[11px] font-medium ${
                pathaoConfigured
                  ? 'bg-[#CDFEE1] text-[#0C5132]'
                  : 'bg-[#F1F1F1] text-[#4A4A4A]'
              }`}
            >
              {pathaoConfigured
                ? 'Pathao Courier API Connected'
                : 'Pathao Env Keys Pending'}
            </span>
          </div>
          <p className="mt-2 text-[11.5px] text-[#616161]">
            Pathao Webhook URL: <code className="font-mono text-[#1A1A1A]">/api/webhooks/pathao</code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-[10px] bg-[#F7F7F7] border border-[#E3E3E3] px-3.5 py-1.5 text-center">
            <p className="text-[11px] text-[#616161]">Total</p>
            <p className="text-[16px] font-semibold text-[#1A1A1A] tabular-nums">{orders.length}</p>
          </div>
          <div className="rounded-[10px] bg-[#F7F7F7] border border-[#E3E3E3] px-3.5 py-1.5 text-center">
            <p className="text-[11px] text-[#616161]">Active</p>
            <p className="text-[16px] font-semibold text-[#1A1A1A] tabular-nums">{inProgressCount}</p>
          </div>
          <div className="rounded-[10px] bg-[#E3F5EE] border border-[#A7F3D0] px-3.5 py-1.5 text-center">
            <p className="text-[11px] text-[#0C5132]">Delivered</p>
            <p className="text-[16px] font-semibold text-[#008060] tabular-nums">{deliveredCount}</p>
          </div>
        </div>
      </div>

      {/* Search by Order ID & Status Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-[420px]">
          <Search className="w-4 h-4 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            data-testid="cms-orders-search"
            placeholder="Locate by Order ID (e.g. PDL-1042), email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-3.5 rounded-[8px] bg-white border border-[#D4D4D4] text-[13px] text-[#303030] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`h-8 px-3 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#1A1A1A] text-white'
                : 'bg-white border border-[#D4D4D4] text-[#4A4A4A] hover:text-[#1A1A1A]'
            }`}
          >
            All ({orders.length})
          </button>
          {ORDER_STATUS_STEPS.map((stage) => {
            const count = orders.filter((o) => o.status === stage).length;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => setStatusFilter(stage)}
                className={`h-8 px-3 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer ${
                  statusFilter === stage
                    ? 'bg-[#008060] text-white'
                    : 'bg-white border border-[#D4D4D4] text-[#4A4A4A] hover:text-[#1A1A1A]'
                }`}
              >
                {formatOrderStageLabel(stage)} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Error Banner */}
      {loadError && (
        <div
          role="alert"
          className="rounded-[14px] border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Orders List */}
      {loading && orders.length === 0 ? (
        <div className="py-16 text-center rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <Loader2 className="w-6 h-6 animate-spin text-[#616161] mx-auto" />
          <p className="mt-2.5 text-[13.5px] text-[#616161]">Loading customer orders...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-16 text-center rounded-[12px] border border-dashed border-[#D4D4D4] bg-white">
          <Package className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2.5" />
          <p className="text-[15px] font-medium text-[#1A1A1A]">
            No matching orders found
          </p>
          <p className="mt-1 text-[13px] text-[#616161]">
            Try searching a different Order ID or clearing the stage filter.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredOrders.map((order, idx) => {
            const orderId = normalizeOrderId(order.orderId);
            const draft = drafts[orderId] ?? {
              status: order.status,
              estimatedDelivery: order.estimatedDelivery ?? '',
            };
            const feedback = saveFeedback[orderId];
            const isSaving = savingId === orderId;
            const isDispatchingPathao = dispatchingId === orderId;
            const stageStep = getOrderStatusIndex(order.status) + 1;
            const canSendToPathao =
              !order.pathao?.consignmentId &&
              (order.status === 'Order Processing' ||
                order.status === 'In Transit' ||
                order.status === 'Out For Delivery');

            return (
              <motion.article
                key={orderId}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : {
                        duration: 0.28,
                        delay: Math.min(idx, 12) * 0.02,
                        ease: SELVO_EASE,
                      }
                }
                data-testid={`cms-order-row-${orderId}`}
                className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4 hover:bg-[#FAFAFA]/40 transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 pb-3.5 border-b border-black/[0.06]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-[15px] font-semibold text-[#111111] tabular-nums">
                        Order #{orderId}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-green-50 border border-green-200 text-[11.5px] font-medium text-green-800">
                        Step {stageStep}/5 · {formatOrderStageLabel(order.status)}
                      </span>
                      {order.pathao?.consignmentId && (
                        <span
                          data-testid={`cms-order-pathao-badge-${orderId}`}
                          className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border ${
                            isPathaoExceptionStatus(order.pathao.courierStatus)
                              ? 'bg-red-50 border-red-200 text-red-800'
                              : 'bg-sky-50 border-sky-200 text-sky-900'
                          }`}
                        >
                          Pathao: {order.pathao.consignmentId} · {order.pathao.courierStatusLabel}
                        </span>
                      )}
                      <span className="text-[12px] text-[#6B7280]">
                        {formatOrderDateShort(order.placedAt, true)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[13px] text-[#374151]">
                      <span className="font-medium text-[#111111]">{order.customerName}</span>
                      {order.email && (
                        <>
                          {' · '}
                          <span>{order.email}</span>
                        </>
                      )}
                      {order.phone && (
                        <>
                          {' · '}
                          <span className="tabular-nums">{order.phone}</span>
                        </>
                      )}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#6B7280]">
                      Ship to: {order.address ? `${order.address}, ` : ''}
                      {order.city} ·{' '}
                      {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Card'}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[16px] font-semibold text-[#111111] tabular-nums">
                      Total: ৳{Number(order.total).toFixed(2)}
                    </p>
                    <p className="text-[12px] text-[#6B7280] tabular-nums">
                      {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s)
                    </p>
                  </div>
                </div>

                {/* Ordered Items Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {order.items.map((item) => (
                    <div
                      key={`${orderId}-${item.key}`}
                      className="rounded-xl bg-[#FAFAFB] border border-black/[0.05] px-3 py-2 flex items-center justify-between gap-3 text-[12.5px]"
                    >
                      <span className="text-[#374151] truncate">
                        {item.quantity}x {item.name} ({item.variant})
                      </span>
                      <span className="font-medium text-[#111111] tabular-nums shrink-0">
                        ৳{item.price * item.quantity}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Admin Delivery Status Controls */}
                <div className="rounded-xl bg-[#F8FAFC] border border-black/[0.06] p-3.5 flex flex-col md:flex-row md:items-end justify-between gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                    <div>
                      <label
                        htmlFor={`cms-status-${orderId}`}
                        className="block text-[11.5px] font-medium text-[#4B5563] mb-1"
                      >
                        Delivery Stage (Customer Portal Status)
                      </label>
                      <select
                        id={`cms-status-${orderId}`}
                        data-testid={`cms-order-status-select-${orderId}`}
                        value={draft.status}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [orderId]: {
                              ...draft,
                              status: e.target.value as OrderStatus,
                            },
                          }))
                        }
                        className="w-full h-9 px-3 rounded-lg border border-black/[0.12] bg-white text-[13px] font-medium text-[#111111] focus:outline-none focus:ring-2 focus:ring-black/15 cursor-pointer"
                      >
                        {ORDER_STATUS_STEPS.map((stage) => (
                          <option key={stage} value={stage}>
                            {formatOrderStageLabel(stage)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`cms-eta-${orderId}`}
                        className="block text-[11.5px] font-medium text-[#4B5563] mb-1"
                      >
                        Estimated Delivery Label
                      </label>
                      <input
                        id={`cms-eta-${orderId}`}
                        type="text"
                        data-testid={`cms-order-eta-${orderId}`}
                        placeholder="e.g. Dec 08 Tuesday"
                        value={draft.estimatedDelivery}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [orderId]: {
                              ...draft,
                              estimatedDelivery: e.target.value,
                            },
                          }))
                        }
                        className="w-full h-9 px-3 rounded-lg border border-black/[0.12] bg-white text-[13px] text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-black/15"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {order.status === 'Order Placed' && (
                      <button
                        type="button"
                        data-testid={`cms-order-confirm-${orderId}`}
                        disabled={isSaving || isDispatchingPathao}
                        onClick={() =>
                          void handleUpdateOrderStatus(orderId, {
                            overrideStatus: 'Order Processing',
                            forceSendWhatsApp: true,
                          })
                        }
                        className="h-9 px-4 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Confirm &amp; Send WhatsApp</span>
                      </button>
                    )}

                    {canSendToPathao && (
                      <button
                        type="button"
                        data-testid={`cms-order-send-pathao-${orderId}`}
                        disabled={isSaving || isDispatchingPathao}
                        onClick={() => void handleSendToPathao(orderId)}
                        className="h-9 px-4 rounded-lg bg-[#111111] hover:bg-[#01233E] text-[#FFFE54] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isDispatchingPathao ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Dispatching...</span>
                          </>
                        ) : (
                          <>
                            <Truck className="w-3.5 h-3.5" />
                            <span>Send to Pathao</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid={`cms-order-save-${orderId}`}
                      disabled={isSaving || isDispatchingPathao}
                      onClick={() => void handleUpdateOrderStatus(orderId)}
                      className="h-9 px-4 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Updating...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Update Status</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {order.pathao?.consignmentId && (
                  <div
                    data-testid={`cms-order-pathao-card-${orderId}`}
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      isPathaoExceptionStatus(order.pathao.courierStatus)
                        ? 'bg-red-50/70 border-red-200'
                        : 'bg-[#ECFDF5]/60 border-[#A7F3D0]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-[#111827]">
                        <Truck className="w-4 h-4 text-[#059669] shrink-0" />
                        <span>
                          Pathao Consignment:{' '}
                          <code className="font-mono text-[12px] bg-white px-1.5 py-0.5 rounded border border-[#EAECEF]">
                            {order.pathao.consignmentId}
                          </code>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            isPathaoExceptionStatus(order.pathao.courierStatus)
                              ? 'bg-red-600 text-white'
                              : 'bg-[#111827] text-white'
                          }`}
                        >
                          {order.pathao.courierStatusLabel} ({order.pathao.courierStatus})
                        </span>
                      </div>

                      <span className="text-[11.5px] text-[#4B5563] tabular-nums">
                        {order.paymentMethod === 'cod'
                          ? `COD ৳${Math.round(Number(order.total) || 0)}`
                          : 'COD ৳0 (Prepaid)'}
                        {typeof order.pathao.deliveryFee === 'number'
                          ? ` · Fee ৳${order.pathao.deliveryFee}`
                          : ''}
                      </span>
                    </div>

                    {order.pathao.events.length > 0 && (
                      <ul className="space-y-1 text-[11.5px] text-[#374151]">
                        {order.pathao.events.slice(0, 4).map((evt, evtIdx) => (
                          <li key={`${evt.status}-${evt.timestamp}-${evtIdx}`} className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                              <strong className="font-medium text-[#111827]">{evt.status}</strong>
                              {evt.note ? ` — ${evt.note}` : ''}
                            </span>
                            <span className="text-[#6B7280] tabular-nums">
                              {new Date(evt.timestamp).toLocaleString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {order.whatsappNotification && (
                  <div
                    data-testid={`cms-order-whatsapp-status-${orderId}`}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      order.whatsappNotification.status === 'failed'
                        ? 'bg-red-50/70 border-red-200'
                        : 'bg-[#ECFDF5]/70 border-[#A7F3D0]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#111827]">
                        <MessageCircle className="w-4 h-4 text-[#059669] shrink-0" />
                        <span>
                          WhatsApp &ldquo;Order Received&rdquo; ·{' '}
                          {order.whatsappNotification.recipientDigits
                            ? `+${order.whatsappNotification.recipientDigits}`
                            : 'No phone'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            order.whatsappNotification.status === 'sent'
                              ? 'bg-[#10B981] text-white'
                              : order.whatsappNotification.status === 'manual'
                              ? 'bg-[#111827] text-white'
                              : 'bg-red-600 text-white'
                          }`}
                        >
                          {order.whatsappNotification.status === 'sent'
                            ? 'Auto-Sent via Cloud API'
                            : order.whatsappNotification.status === 'manual'
                            ? 'Dispatch Link Ready'
                            : 'Needs Attention'}
                        </span>
                      </div>

                      {order.whatsappNotification.whatsappUrl && (
                        <a
                          href={order.whatsappNotification.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid={`cms-order-whatsapp-link-${orderId}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-[12px] font-medium transition-colors"
                        >
                          <span>Open WhatsApp Business</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    {order.whatsappNotification.note && (
                      <p className="text-[11.5px] text-[#374151]">
                        {order.whatsappNotification.note}
                      </p>
                    )}

                    <pre className="whitespace-pre-wrap rounded-lg bg-white/90 border border-[#EAECEF] px-3 py-2 text-[11.5px] leading-[1.45] text-[#1F2937] font-sans">
                      {order.whatsappNotification.messageText}
                    </pre>
                  </div>
                )}

                {feedback && (
                  <div
                    role="status"
                    data-testid={`cms-order-feedback-${orderId}`}
                    className={`rounded-lg px-3 py-2 text-[12px] font-medium flex items-center gap-1.5 ${
                      feedback.kind === 'success'
                        ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    {feedback.kind === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{feedback.message}</span>
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
