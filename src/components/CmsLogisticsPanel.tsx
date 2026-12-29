import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  PackageCheck,
  Printer,
  RefreshCw,
  Search,
  Send,
  Settings,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  type CourierCarrierId,
  type CourierParcelFilterTab,
  type CourierPublicSettings,
  type CustomerOrderRecord,
  computeCarrierLogisticsKpis,
  filterOrdersForCourierTable,
  formatPathaoStatusLabel,
  formatRedxStatusLabel,
  isCarrierDeliveredOrder,
  isCarrierReturnedOrder,
  isOrderAssignedToCarrier,
  isPathaoExceptionStatus,
  isRedxExceptionStatus,
  normalizeOrderId,
} from '../data/orderStatusCore';
import {
  DEFAULT_SHIPPING_SETTINGS,
  type ShippingLabelRow,
  type ShippingLabelSettings,
  deriveShippingLabelsFromOrders,
  formatBdt,
  isInsideDhakaDistrict,
} from '../data/ordersWorkflowLogic';
import { SELVO_EASE } from './CmsMotionPrimitives';
import { ShippingLabelModal } from './CmsPrintableDocuments';

interface CarrierStatusSummary {
  carrier: CourierCarrierId;
  active: boolean;
  connected: boolean;
  storeId: string;
}

interface CourierChannelDescriptor {
  id: CourierCarrierId;
  title: string;
  shortName: string;
  subtitle: string;
  carrierLabel: 'Pathao Parcel' | 'RedX Standard';
  trackingPrefix: string;
}

// Modular courier channel registry (ready to extend with Daraz or other channels later)
export const COURIER_CHANNEL_REGISTRY: Record<CourierCarrierId, CourierChannelDescriptor> = {
  pathao: {
    id: 'pathao',
    title: 'Pathao Courier',
    shortName: 'Pathao',
    subtitle:
      'Monitor active Pathao parcels, track COD collections, print airway labels, and dispatch ready orders.',
    carrierLabel: 'Pathao Parcel',
    trackingPrefix: 'PTH',
  },
  redx: {
    id: 'redx',
    title: 'RedX Courier',
    shortName: 'RedX',
    subtitle:
      'Monitor RedX parcels, track pending COD balances, sync live status updates, and dispatch ready orders.',
    carrierLabel: 'RedX Standard',
    trackingPrefix: 'RDX',
  },
};

interface CmsLogisticsPanelProps {
  carrier: CourierCarrierId;
  adminToken?: string;
  readOnly?: boolean;
  settings?: CourierPublicSettings;
  shippingSettings?: ShippingLabelSettings;
  onOpenOrderDetail: (orderId: string) => void;
  onOpenCourierSettings?: () => void;
}

export function CmsLogisticsPanel({
  carrier,
  adminToken,
  readOnly = false,
  settings,
  shippingSettings = DEFAULT_SHIPPING_SETTINGS,
  onOpenOrderDetail,
  onOpenCourierSettings,
}: CmsLogisticsPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const channel = COURIER_CHANNEL_REGISTRY[carrier];
  const isRedx = carrier === 'redx';

  const [carrierStatus, setCarrierStatus] = useState<CarrierStatusSummary | null>(null);
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFeedback, setStatusFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const [parcelTab, setParcelTab] = useState<CourierParcelFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dispatchingOrderId, setDispatchingOrderId] = useState<string | null>(null);
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [previewLabel, setPreviewLabel] = useState<ShippingLabelRow | null>(null);

  useEffect(() => {
    setParcelTab('all');
    setSearchQuery('');
    setStatusFeedback(null);
  }, [carrier]);

  const loadLogisticsData = useCallback(async () => {
    if (!adminToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [statusRes, ordersRes] = await Promise.all([
        fetch('/api/admin/logistics/status', {
          headers: { Authorization: `Bearer ${adminToken}` },
          cache: 'no-store',
        }),
        fetch('/api/admin/orders', {
          headers: { Authorization: `Bearer ${adminToken}` },
          cache: 'no-store',
        }),
      ]);

      if (statusRes.ok) {
        const data = (await statusRes.json().catch(() => ({}))) as {
          pathao?: CarrierStatusSummary;
          redx?: CarrierStatusSummary;
        };
        const activeStatus = isRedx ? data.redx : data.pathao;
        if (activeStatus) {
          setCarrierStatus(activeStatus);
        }
      }

      if (ordersRes.ok) {
        const ordData = (await ordersRes.json().catch(() => ({}))) as {
          orders?: CustomerOrderRecord[];
        };
        if (Array.isArray(ordData.orders)) {
          setOrders(ordData.orders);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [adminToken, isRedx]);

  useEffect(() => {
    void loadLogisticsData();
  }, [loadLogisticsData]);

  // Use real backend carrier status only (never hardcode active/inactive before response loads).
  const statusLoaded = carrierStatus !== null;
  const isCourierActive = statusLoaded
    ? Boolean(carrierStatus.active)
    : false;

  const kpis = useMemo(
    () => computeCarrierLogisticsKpis(orders, carrier, isCourierActive),
    [carrier, isCourierActive, orders]
  );

  const filteredParcels = useMemo(
    () =>
      filterOrdersForCourierTable(orders, {
        carrier,
        isActive: isCourierActive,
        tab: parcelTab,
        query: searchQuery,
      }),
    [carrier, isCourierActive, orders, parcelTab, searchQuery]
  );

  const handleDispatchOrder = async (order: CustomerOrderRecord) => {
    if (readOnly || !adminToken || !isCourierActive) return;
    const oid = normalizeOrderId(order.orderId);
    setDispatchingOrderId(oid);
    setStatusFeedback(null);
    try {
      const endpoint = isRedx
        ? `/api/admin/orders/${encodeURIComponent(oid)}/redx`
        : `/api/admin/orders/${encodeURIComponent(oid)}/pathao`;
      const configuredStoreId = (carrierStatus?.storeId || settings?.storeId || '').trim();
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(
          isRedx && configuredStoreId && Number.isInteger(Number(configuredStoreId))
            ? { pickupStoreId: Number(configuredStoreId) }
            : {}
        ),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        order?: CustomerOrderRecord;
        trackingId?: string;
        consignmentId?: string;
      };
      if (!res.ok) {
        setStatusFeedback({
          tone: 'error',
          text: data.error || `Could not dispatch #${oid} via ${channel.shortName}.`,
        });
        return;
      }
      if (data.order) {
        setOrders((prev) =>
          prev.map((o) => (normalizeOrderId(o.orderId) === oid ? data.order! : o))
        );
      } else {
        await loadLogisticsData();
      }
      const refId = isRedx ? data.trackingId : data.consignmentId;
      setStatusFeedback({
        tone: 'success',
        text: `Booked #${oid} with ${channel.shortName}${refId ? ` (${refId})` : ''}.`,
      });
    } catch {
      setStatusFeedback({
        tone: 'error',
        text: `Network error while booking #${oid}.`,
      });
    } finally {
      setDispatchingOrderId(null);
    }
  };

  const handleRefreshParcelTracking = async (order: CustomerOrderRecord) => {
    if (!adminToken || !isCourierActive) return;
    const oid = normalizeOrderId(order.orderId);
    if (!isRedx) {
      onOpenOrderDetail(oid);
      return;
    }
    setTrackingOrderId(oid);
    setStatusFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(oid)}/redx/track`,
        {
          headers: { Authorization: `Bearer ${adminToken}` },
          cache: 'no-store',
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        order?: CustomerOrderRecord;
        tracking?: { statusLabel?: string };
      };
      if (!res.ok) {
        setStatusFeedback({
          tone: 'error',
          text: data.error || `Could not refresh RedX status for #${oid}.`,
        });
        return;
      }
      if (data.order) {
        setOrders((prev) =>
          prev.map((o) => (normalizeOrderId(o.orderId) === oid ? data.order! : o))
        );
      }
      setStatusFeedback({
        tone: 'success',
        text: `Synced RedX status for #${oid}${
          data.tracking?.statusLabel ? `: ${data.tracking.statusLabel}` : ''
        }.`,
      });
    } catch {
      setStatusFeedback({
        tone: 'error',
        text: `Network error while tracking #${oid}.`,
      });
    } finally {
      setTrackingOrderId(null);
    }
  };

  const handleOpenPrintLabel = (order: CustomerOrderRecord) => {
    const oid = normalizeOrderId(order.orderId);
    const derived = deriveShippingLabelsFromOrders([
      order.labelInfo || order.pathao?.consignmentId || order.redx?.trackingId
        ? order
        : {
            ...order,
            labelInfo: {
              labelId: `#LBL-${oid.replace(/[^0-9]/g, '').slice(-4) || '4090'}`,
              carrier: channel.carrierLabel,
              trackingNumber: `${channel.trackingPrefix}-${oid}`,
              status: 'Ready to print',
              cost: isInsideDhakaDistrict(order.city)
                ? shippingSettings.insideDhakaRate
                : shippingSettings.outsideDhakaRate,
              createdAt: order.placedAt,
            },
          },
    ]);
    if (derived[0]) {
      setPreviewLabel(derived[0]);
    }
  };

  const cardMotion = (idx: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.22, delay: idx * 0.035, ease: SELVO_EASE },
        };

  return (
    <div
      data-testid={`cms-logistics-${carrier}-panel`}
      className="max-w-[1120px] mx-auto space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
              {channel.title}
            </h1>
            <span
              data-testid={`logistics-${carrier}-connection-pill`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${
                !statusLoaded && loading
                  ? 'bg-[#F3F4F6] text-[#6B7280] border-[#E5E7EB]'
                  : isCourierActive
                  ? 'bg-[#D1F7C4] text-[#008060] border-[#A7E6BE]'
                  : 'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  !statusLoaded && loading
                    ? 'bg-[#9CA3AF]'
                    : isCourierActive
                    ? 'bg-[#008060]'
                    : 'bg-[#6B7280]'
                }`}
              />
              {!statusLoaded && loading
                ? 'Checking...'
                : isCourierActive
                ? 'Active'
                : 'Not Active'}
            </span>
          </div>
          <p className="text-[12.5px] text-[#616161]">{channel.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid={`logistics-${carrier}-refresh-btn`}
            onClick={() => void loadLogisticsData()}
            disabled={loading}
            className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Inactive Status Banner (Shown cleanly when Not Active) */}
      {!loading && !isCourierActive && (
        <div
          role="status"
          data-testid={`logistics-${carrier}-inactive-banner`}
          className="rounded-[12px] border border-[#E5E7EB] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-[9px] bg-[#F3F4F6] border border-[#E5E7EB] text-[#4B5563] flex items-center justify-center shrink-0">
              <AlertCircle className="w-4 h-4" />
            </span>
            <p className="text-[13px] font-medium text-[#1F2937]">
              {channel.title} is currently{' '}
              <span className="font-semibold">Not Active</span>. Enable it in{' '}
              <span className="font-semibold">Settings → Courier Integration</span>.
            </p>
          </div>
          {onOpenCourierSettings && (
            <button
              type="button"
              data-testid={`logistics-${carrier}-open-settings-btn`}
              onClick={onOpenCourierSettings}
              className="h-8 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Configure in Settings</span>
            </button>
          )}
        </div>
      )}

      {statusFeedback && (
        <div
          role="status"
          data-testid={`logistics-${carrier}-feedback`}
          className={`rounded-[10px] px-4 py-2.5 text-[12.5px] font-medium border flex items-center gap-2 ${
            statusFeedback.tone === 'success'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {statusFeedback.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusFeedback.text}</span>
        </div>
      )}

      {/* 4-Card KPI Strip (Per Courier) */}
      <div
        data-testid={`logistics-${carrier}-kpi-strip`}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
      >
        <motion.div
          {...cardMotion(0)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#616161]">Total Parcels</span>
            <span className="px-2 py-0.5 rounded-full bg-[#F5F5F5] text-[#4A4A4A] text-[11px] font-medium">
              {channel.shortName}
            </span>
          </div>
          <p
            data-testid={`logistics-${carrier}-kpi-total-parcels`}
            className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums"
          >
            {kpis.totalParcels}
          </p>
          <p className="mt-1 text-[11.5px] text-[#616161]">
            {kpis.readyCount > 0
              ? `${kpis.readyCount} ready to dispatch`
              : `Assigned via ${channel.title}`}
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(1)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#616161]">
              Total Order Value (৳)
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[11px] font-medium">
              Gross
            </span>
          </div>
          <p
            data-testid={`logistics-${carrier}-kpi-total-value`}
            className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums"
          >
            {formatBdt(kpis.totalOrderValueTaka)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#616161]">
            Combined value of courier shipments
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(2)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#616161]">
              In Transit / Pending COD (৳)
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] text-[11px] font-medium inline-flex items-center gap-1">
              <Wallet className="w-3 h-3" />
              <span>{kpis.inTransitCount} active</span>
            </span>
          </div>
          <p
            data-testid={`logistics-${carrier}-kpi-pending-cod`}
            className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums"
          >
            {formatBdt(kpis.pendingCodValueTaka)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#616161]">
            Collectible COD across active parcels
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(3)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#616161]">
              Delivered Value (৳)
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium inline-flex items-center gap-1">
              <PackageCheck className="w-3 h-3" />
              <span>{kpis.deliveredCount} settled</span>
            </span>
          </div>
          <p
            data-testid={`logistics-${carrier}-kpi-delivered-value`}
            className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums"
          >
            {formatBdt(kpis.deliveredValueTaka)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#616161]">
            Completed deliveries settled via {channel.shortName}
          </p>
        </motion.div>
      </div>

      {/* Parcel Dispatch & Tracking Table */}
      <motion.section
        {...cardMotion(4)}
        aria-label={`${channel.title} Parcel Dispatch & Tracking`}
        className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#EAEAEA] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
              Parcel Dispatch &amp; Tracking
            </h2>
            <p className="text-[12px] text-[#616161]">
              Monitor {channel.title} consignments, dispatch ready orders, and print shipping labels.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center p-0.5 rounded-[8px] bg-[#F5F5F5] border border-[#E3E3E3]">
              {(
                [
                  { id: 'all', label: `All (${isCourierActive ? kpis.totalParcels + kpis.readyCount : 0})` },
                  { id: 'ready', label: `Ready to Dispatch (${kpis.readyCount})` },
                  { id: 'in-transit', label: `In Transit (${kpis.inTransitCount})` },
                  { id: 'delivered', label: `Delivered (${kpis.deliveredCount})` },
                  { id: 'returned', label: `Returned (${kpis.returnedCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`logistics-${carrier}-filter-${tab.id}`}
                  onClick={() => setParcelTab(tab.id)}
                  className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
                    parcelTab === tab.id
                      ? 'bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#616161] hover:text-[#1A1A1A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                data-testid={`logistics-${carrier}-search`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search consignment, order #, phone..."
                className="h-8 pl-8 pr-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] w-[230px] focus:outline-none focus:border-[#1A1A1A]"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EAEAEA] bg-[#FAFAFA] text-[11.5px] font-semibold text-[#616161]">
                <th className="py-2.5 px-4">Consignment / Tracking ID</th>
                <th className="py-2.5 px-4">Order #</th>
                <th className="py-2.5 px-4">Customer &amp; Phone</th>
                <th className="py-2.5 px-4">Delivery Area</th>
                <th className="py-2.5 px-4 text-right">Parcel Value / COD ৳</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0] text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#616161]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading courier parcels...
                    </span>
                  </td>
                </tr>
              ) : !isCourierActive ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#616161]">
                    <div className="flex flex-col items-center gap-1.5">
                      <Truck className="w-6 h-6 text-[#9E9E9E]" />
                      <p className="font-medium text-[#303030]">
                        No parcels active for {channel.title}
                      </p>
                      <p className="text-[12px] text-[#616161]">
                        Enable {channel.title} in Settings → Courier Integration to dispatch and track parcels here.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : filteredParcels.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#616161]">
                    <div className="flex flex-col items-center gap-1.5">
                      <Truck className="w-6 h-6 text-[#9E9E9E]" />
                      <p className="font-medium text-[#303030]">
                        No parcels match this filter yet
                      </p>
                      <p className="text-[12px] text-[#616161]">
                        Create or confirm an order to dispatch it with {channel.title}.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredParcels.map((order) => {
                  const oid = normalizeOrderId(order.orderId);
                  const trackingId = isRedx
                    ? order.redx?.trackingId
                    : order.pathao?.consignmentId;
                  const areaLabel = isRedx
                    ? order.redx?.deliveryArea || order.city || 'Dhaka'
                    : [order.pathao?.recipientZone, order.pathao?.recipientCity]
                        .filter(Boolean)
                        .join(', ') ||
                      order.city ||
                      'Dhaka';
                  const orderValue = Math.max(0, Math.round(Number(order.total) || 0));
                  const isCodCollectible =
                    order.paymentMethod === 'cod' && order.paymentStatus !== 'Paid';
                  const isBooked = isOrderAssignedToCarrier(order, carrier);
                  const rawStatus = isRedx
                    ? order.redx?.courierStatus || ''
                    : order.pathao?.courierStatus || '';
                  const delivered = isBooked && isCarrierDeliveredOrder(order, carrier);
                  const returned = isBooked && isCarrierReturnedOrder(order, carrier);
                  const statusLabel = isBooked
                    ? isRedx
                      ? order.redx?.courierStatusLabel || formatRedxStatusLabel(rawStatus)
                      : order.pathao?.courierStatusLabel || formatPathaoStatusLabel(rawStatus)
                    : 'Ready to Dispatch';
                  const isException = isBooked
                    ? returned ||
                      (isRedx
                        ? isRedxExceptionStatus(rawStatus)
                        : isPathaoExceptionStatus(rawStatus))
                    : false;

                  return (
                    <tr
                      key={oid}
                      data-testid={`logistics-${carrier}-row-${oid}`}
                      className="hover:bg-[#FAFAFA] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-[12px] font-semibold text-[#1A1A1A]">
                        {trackingId || (
                          <span className="font-sans font-normal text-[#8A8A8A]">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenOrderDetail(oid)}
                          className="font-semibold text-[#1A1A1A] hover:underline cursor-pointer"
                        >
                          #{oid}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#1A1A1A]">{order.customerName}</p>
                        <p className="text-[11.5px] text-[#616161] tabular-nums">
                          {order.phone || order.email}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[#4A4A4A]">{areaLabel}</td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <p className="font-semibold text-[#1A1A1A]">
                          {formatBdt(orderValue)}
                        </p>
                        <p className="text-[11px] text-[#616161]">
                          {isCodCollectible ? 'COD Pending' : 'Prepaid / Settled'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                            !isBooked
                              ? 'bg-[#F5F5F5] text-[#4A4A4A] border-[#E3E3E3]'
                              : isException
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : delivered
                              ? 'bg-[#D1F7C4] text-[#008060] border-[#A7E6BE]'
                              : 'bg-[#E3F5EE] text-[#008060] border-[#B7E1D2]'
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {isBooked ? (
                            <button
                              type="button"
                              data-testid={`logistics-${carrier}-track-${oid}`}
                              onClick={() => void handleRefreshParcelTracking(order)}
                              disabled={trackingOrderId === oid}
                              className="h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            >
                              {trackingOrderId === oid ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Truck className="w-3 h-3 text-[#008060]" />
                              )}
                              <span>Track</span>
                            </button>
                          ) : (
                            !readOnly && (
                              <button
                                type="button"
                                data-testid={`logistics-${carrier}-book-${oid}`}
                                onClick={() => void handleDispatchOrder(order)}
                                disabled={dispatchingOrderId === oid}
                                className="h-8 px-2.5 rounded-[7px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                {dispatchingOrderId === oid ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Send className="w-3 h-3" />
                                )}
                                <span>Book {channel.shortName}</span>
                              </button>
                            )
                          )}
                          <button
                            type="button"
                            data-testid={`logistics-${carrier}-label-${oid}`}
                            onClick={() => handleOpenPrintLabel(order)}
                            className="h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#303030] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" />
                            <span>Print Label</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </motion.section>

      {previewLabel && (
        <ShippingLabelModal
          label={previewLabel}
          settings={shippingSettings}
          onClose={() => setPreviewLabel(null)}
        />
      )}
    </div>
  );
}
