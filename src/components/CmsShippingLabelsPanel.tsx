import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Loader2,
  Package,
  Printer,
  Search,
  Settings,
  Truck,
  X,
} from 'lucide-react';
import { formatOrderDateShort } from '../data/analyticsData';
import { type CustomerOrderRecord, normalizeOrderId } from '../data/orderStatusCore';
import {
  DEFAULT_SHIPPING_SETTINGS,
  SHIPPING_CARRIERS,
  type ShippingCarrierName,
  type ShippingLabelRow,
  type ShippingLabelSettings,
  type ShippingLabelTab,
  buildBulkLabelInfoForOrder,
  computeShippingLabelKpis,
  deriveShippingLabelsFromOrders,
  filterShippingLabels,
  formatBdt,
  isInsideDhakaDistrict,
} from '../data/ordersWorkflowLogic';
import { CmsMetricCounter, SELVO_EASE } from './CmsMotionPrimitives';
import { ShippingLabelModal } from './CmsPrintableDocuments';

interface CmsShippingLabelsPanelProps {
  adminToken?: string;
  shippingSettings?: ShippingLabelSettings;
  onSaveShippingSettings: (next: ShippingLabelSettings) => void;
  onOpenOrderDetail: (orderId: string) => void;
}

export function CmsShippingLabelsPanel({
  adminToken,
  shippingSettings = DEFAULT_SHIPPING_SETTINGS,
  onSaveShippingSettings,
  onOpenOrderDetail,
}: CmsShippingLabelsPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ShippingLabelTab>('all');
  const [carrierFilter, setCarrierFilter] = useState<ShippingCarrierName | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [checkedOrderIds, setCheckedOrderIds] = useState<Record<string, boolean>>({});

  const [previewLabel, setPreviewLabel] = useState<ShippingLabelRow | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<ShippingLabelSettings>(shippingSettings);

  // Bulk generator state
  const [bulkCarrier, setBulkCarrier] = useState<ShippingCarrierName>(
    shippingSettings.defaultCarrier
  );
  const [bulkSelectedOrders, setBulkSelectedOrders] = useState<Record<string, boolean>>({});
  const [busyAction, setBusyAction] = useState(false);

  const fetchOrders = useCallback(async () => {
    if (!adminToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        orders?: CustomerOrderRecord[];
      };
      if (res.ok && Array.isArray(data.orders)) {
        setOrders(data.orders);
      }
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    setSettingsDraft(shippingSettings);
  }, [shippingSettings]);

  const allLabels = useMemo(() => deriveShippingLabelsFromOrders(orders), [orders]);
  const kpis = useMemo(() => computeShippingLabelKpis(allLabels), [allLabels]);

  const tabCounts = useMemo(
    () => ({
      all: allLabels.length,
      'ready-to-print': allLabels.filter((l) => l.status === 'Ready to print').length,
      booked: allLabels.filter(
        (l) => l.status === 'In transit' || l.status === 'Delivered'
      ).length,
      voided: allLabels.filter((l) => l.status === 'Voided').length,
    }),
    [allLabels]
  );

  const filteredLabels = useMemo(
    () =>
      filterShippingLabels(allLabels, {
        tab: activeTab,
        carrier: carrierFilter,
        query: searchQuery,
      }),
    [allLabels, activeTab, carrierFilter, searchQuery]
  );

  const eligibleBulkOrders = useMemo(
    () =>
      orders.filter(
        (ord) => !ord.archived && (!ord.labelInfo || ord.labelInfo.status === 'Voided')
      ),
    [orders]
  );

  const patchOrderLabelInfo = async (
    orderId: string,
    labelInfo: CustomerOrderRecord['labelInfo']
  ) => {
    if (!adminToken) return;
    const res = await fetch(
      `/api/admin/orders/${encodeURIComponent(normalizeOrderId(orderId))}/details`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ labelInfo }),
      }
    );
    const data = (await res.json().catch(() => ({}))) as { order?: CustomerOrderRecord };
    if (res.ok && data.order) {
      setOrders((prev) =>
        prev.map((o) =>
          normalizeOrderId(o.orderId) === normalizeOrderId(orderId) ? data.order! : o
        )
      );
    }
  };

  const handleBulkCreate = async () => {
    const chosen = eligibleBulkOrders.filter(
      (o) => bulkSelectedOrders[normalizeOrderId(o.orderId)]
    );
    if (chosen.length === 0) return;
    setBusyAction(true);
    for (let idx = 0; idx < chosen.length; idx += 1) {
      const ord = chosen[idx];
      const labelInfo = buildBulkLabelInfoForOrder(ord, bulkCarrier, shippingSettings, idx);
      await patchOrderLabelInfo(ord.orderId, labelInfo);
    }
    setBusyAction(false);
    setBulkSelectedOrders({});
    setShowBulkModal(false);
  };

  const handleVoidLabel = async (row: ShippingLabelRow) => {
    setBusyAction(true);
    await patchOrderLabelInfo(row.orderId, {
      labelId: row.labelId,
      carrier: row.service,
      trackingNumber: row.trackingNumber,
      status: 'Voided',
      cost: 0,
      createdAt: row.createdAt,
    });
    setBusyAction(false);
  };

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
    <div className="max-w-[1120px] mx-auto space-y-4" data-testid="cms-shipping-labels-panel">
      {/* Header matching Shipping Labels.jpg */}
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
            Shipping labels
          </h1>
          <p className="text-[12.5px] text-[#616161]">
            Purchase, print, track, and manage carrier shipping labels across orders
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="shipping-settings-btn"
            onClick={() => setShowSettingsModal(true)}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Shipping settings</span>
          </button>
          <button
            type="button"
            data-testid="shipping-bulk-create-btn"
            onClick={() => {
              const initial: Record<string, boolean> = {};
              eligibleBulkOrders.slice(0, 5).forEach((o) => {
                initial[normalizeOrderId(o.orderId)] = true;
              });
              setBulkSelectedOrders(initial);
              setShowBulkModal(true);
            }}
            className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Create labels in bulk</span>
          </button>
        </div>
      </motion.div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <motion.div
          {...cardMotion(0)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">
              Labels created (30d)
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#008060]" />
              Live
            </span>
          </div>
          <p className="text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
            <CmsMetricCounter value={kpis.created30dCount} />
          </p>
          <p className="text-[11.5px] text-[#616161]">
            Across Pathao &amp; RedX partners
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(1)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">
              Delivery spend (30d)
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#005BD3] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
              Avg {formatBdt(kpis.avgCost)}
            </span>
          </div>
          <p className="text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
            {formatBdt(kpis.deliverySpend30d)}
          </p>
          <p className="text-[11.5px] text-[#616161]">Direct merchant BDT courier rates</p>
        </motion.div>

        <motion.div
          {...cardMotion(2)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">Ready to print</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B45309]" />
              Queued
            </span>
          </div>
          <p className="text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
            <CmsMetricCounter value={kpis.readyToPrintCount} />
          </p>
          <p className="text-[11.5px] text-[#616161]">
            {kpis.readyToPrintCount === 0
              ? 'No labels queued yet'
              : `${kpis.readyToPrintCount} queued for hub pickup`}
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(3)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">In transit</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#008060]" />
              On time
            </span>
          </div>
          <p className="text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
            <CmsMetricCounter value={kpis.inTransitCount} />
          </p>
          <p className="text-[11.5px] text-[#616161]">Live Pathao &amp; parcel handoffs</p>
        </motion.div>
      </div>

      {/* Table Card */}
      <motion.div
        {...cardMotion(4)}
        className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#EAEAEA] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Label filters">
            {(
              [
                { id: 'all', label: `All (${tabCounts.all})` },
                { id: 'ready-to-print', label: `Ready to print (${tabCounts['ready-to-print']})` },
                { id: 'booked', label: `Booked / Purchased (${tabCounts.booked})` },
                { id: 'voided', label: `Voided (${tabCounts.voided})` },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium cursor-pointer transition-colors ${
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
            <div className="relative flex-1 sm:flex-initial sm:w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="shipping-labels-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tracking or #order..."
                className="w-full h-8 pl-8 pr-2.5 rounded-[8px] border border-[#D4D4D4] bg-[#FAFAFA] text-[12px] text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:outline-none focus:bg-white"
              />
            </div>

            <select
              aria-label="Filter by carrier"
              data-testid="shipping-carrier-filter"
              value={carrierFilter}
              onChange={(e) =>
                setCarrierFilter(e.target.value as ShippingCarrierName | 'all')
              }
              className="h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12px] font-medium text-[#303030] cursor-pointer"
            >
              <option value="all">Carrier: All</option>
              {SHIPPING_CARRIERS.map((carrier) => (
                <option key={carrier} value={carrier}>
                  {carrier}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#616161] mx-auto" />
            <p className="mt-2 text-[12.5px] text-[#616161]">Loading shipping labels...</p>
          </div>
        ) : filteredLabels.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Truck className="w-8 h-8 text-[#8A8A8A] mx-auto" />
            <p className="text-[14px] font-medium text-[#1A1A1A]">
              {allLabels.length === 0 ? 'No labels queued yet' : 'No shipping labels in this view'}
            </p>
            <p className="text-[12px] text-[#616161]">
              Dispatch orders to Pathao or RedX, or click &quot;Create labels in bulk&quot; above.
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
                      aria-label="Select all labels"
                      checked={
                        filteredLabels.length > 0 &&
                        filteredLabels.every((l) => Boolean(checkedOrderIds[l.orderId]))
                      }
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const next: Record<string, boolean> = {};
                        if (checked) {
                          filteredLabels.forEach((l) => {
                            next[l.orderId] = true;
                          });
                        }
                        setCheckedOrderIds(next);
                      }}
                      className="w-3.5 h-3.5 rounded border-[#D4D4D4] accent-[#1A1A1A] cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-3 font-medium">Label ID</th>
                  <th className="py-2.5 px-3 font-medium">Order</th>
                  <th className="py-2.5 px-3 font-medium">Created</th>
                  <th className="py-2.5 px-3 font-medium">Service</th>
                  <th className="py-2.5 px-3 font-medium">Tracking #</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium">Cost</th>
                  <th className="py-2.5 pl-3 pr-4 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF] text-[12.5px]">
                {filteredLabels.map((row) => (
                  <tr
                    key={`${row.labelId}-${row.orderId}`}
                    data-testid={`shipping-label-row-${row.orderId}`}
                    className="hover:bg-[#FAFAFA] transition-colors"
                  >
                    <td className="py-3 pl-4 pr-2">
                      <input
                        type="checkbox"
                        aria-label={`Select label ${row.labelId}`}
                        checked={Boolean(checkedOrderIds[row.orderId])}
                        onChange={(e) =>
                          setCheckedOrderIds((prev) => ({
                            ...prev,
                            [row.orderId]: e.target.checked,
                          }))
                        }
                        className="w-3.5 h-3.5 rounded border-[#D4D4D4] accent-[#1A1A1A] cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#1A1A1A] tabular-nums">
                      {row.labelId}
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => onOpenOrderDetail(row.orderId)}
                        className="font-medium text-[#005BD3] hover:underline cursor-pointer tabular-nums"
                      >
                        #{row.orderId}
                      </button>
                    </td>
                    <td className="py-3 px-3 text-[#616161] whitespace-nowrap">
                      {formatOrderDateShort(row.createdAt, true)}
                    </td>
                    <td className="py-3 px-3 text-[#1A1A1A]">{row.service}</td>
                    <td className="py-3 px-3 font-mono text-[12px] text-[#4A4A4A]">
                      {row.trackingNumber}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                          row.status === 'Delivered'
                            ? 'bg-[#D1F7C4] text-[#008060]'
                            : row.status === 'In transit'
                            ? 'bg-[#EEF4FF] text-[#005BD3]'
                            : row.status === 'Voided'
                            ? 'bg-[#FDE2E1] text-[#8E1F1F]'
                            : 'bg-[#FEF3C7] text-[#B45309]'
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#1A1A1A] tabular-nums">
                      {formatBdt(row.cost)}
                    </td>
                    <td className="py-3 pl-3 pr-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`print-label-btn-${row.orderId}`}
                          onClick={() => setPreviewLabel(row)}
                          className="h-7 px-2.5 rounded-[7px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[11.5px] font-medium text-[#1A1A1A] cursor-pointer"
                        >
                          {row.status === 'Ready to print'
                            ? 'Print label'
                            : row.status === 'In transit'
                            ? 'Print'
                            : 'View'}
                        </button>
                        {row.status === 'Ready to print' && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleVoidLabel(row)}
                            className="h-7 px-2 rounded-[7px] text-[11px] font-medium text-[#616161] hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            Void
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* Printable Label Modal */}
      {previewLabel && (
        <ShippingLabelModal
          label={previewLabel}
          settings={shippingSettings}
          onClose={() => setPreviewLabel(null)}
        />
      )}

      {/* Shipping Settings Modal */}
      {showSettingsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Shipping settings"
          className="cms-modal-backdrop fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setShowSettingsModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cms-modal-panel w-full max-w-[460px] rounded-[14px] border border-[#E3E3E3] bg-white shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#EAEAEA] flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
                Shipping Label &amp; Rate Settings
              </h2>
              <button
                type="button"
                aria-label="Close shipping settings"
                onClick={() => setShowSettingsModal(false)}
                className="w-8 h-8 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-[12.5px]">
              <div>
                <label className="block font-medium text-[#303030] mb-1">Sender name</label>
                <input
                  type="text"
                  value={settingsDraft.senderName}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, senderName: e.target.value }))
                  }
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#303030] mb-1">Sender phone</label>
                <input
                  type="text"
                  value={settingsDraft.senderPhone}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, senderPhone: e.target.value }))
                  }
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4]"
                />
              </div>
              <div>
                <label className="block font-medium text-[#303030] mb-1">
                  Fulfillment hub address
                </label>
                <input
                  type="text"
                  value={settingsDraft.senderAddress}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, senderAddress: e.target.value }))
                  }
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#303030] mb-1">
                    Inside Dhaka (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsDraft.insideDhakaRate}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({
                        ...s,
                        insideDhakaRate: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#303030] mb-1">
                    Outside Dhaka (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsDraft.outsideDhakaRate}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({
                        ...s,
                        outsideDhakaRate: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#303030] mb-1">
                    Default carrier
                  </label>
                  <select
                    value={settingsDraft.defaultCarrier}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({
                        ...s,
                        defaultCarrier: e.target.value as ShippingCarrierName,
                      }))
                    }
                    className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white"
                  >
                    {SHIPPING_CARRIERS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#303030] mb-1">
                    Label format
                  </label>
                  <select
                    value={settingsDraft.labelFormat}
                    onChange={(e) =>
                      setSettingsDraft((s) => ({
                        ...s,
                        labelFormat: e.target.value as '4x6' | 'A4',
                      }))
                    }
                    className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white"
                  >
                    <option value="4x6">Thermal 4×6 in</option>
                    <option value="A4">Standard A4</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[#EAEAEA] bg-[#FAFAFA] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveShippingSettings(settingsDraft);
                  setShowSettingsModal(false);
                }}
                className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] text-white text-[12.5px] font-medium cursor-pointer"
              >
                Save settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Labels Modal */}
      {showBulkModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create labels in bulk"
          className="cms-modal-backdrop fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setShowBulkModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cms-modal-panel w-full max-w-[520px] rounded-[14px] border border-[#E3E3E3] bg-white shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#EAEAEA] flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
                Create Shipping Labels in Bulk
              </h2>
              <button
                type="button"
                aria-label="Close bulk labels modal"
                onClick={() => setShowBulkModal(false)}
                className="w-8 h-8 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-[12.5px]">
              <div>
                <label className="block font-medium text-[#303030] mb-1">Carrier service</label>
                <select
                  value={bulkCarrier}
                  onChange={(e) => setBulkCarrier(e.target.value as ShippingCarrierName)}
                  className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white"
                >
                  {SHIPPING_CARRIERS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="max-h-[240px] overflow-y-auto rounded-[10px] border border-[#EAEAEA] divide-y divide-[#EFEFEF]">
                {eligibleBulkOrders.length === 0 ? (
                  <div className="py-8 text-center text-[#616161]">
                    <Package className="w-6 h-6 mx-auto mb-1.5 text-[#8A8A8A]" />
                    All unarchived orders already have shipping labels.
                  </div>
                ) : (
                  eligibleBulkOrders.map((ord) => {
                    const oid = normalizeOrderId(ord.orderId);
                    return (
                      <label
                        key={oid}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-[#FAFAFA] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={Boolean(bulkSelectedOrders[oid])}
                            onChange={(e) =>
                              setBulkSelectedOrders((prev) => ({
                                ...prev,
                                [oid]: e.target.checked,
                              }))
                            }
                            className="w-3.5 h-3.5 accent-[#1A1A1A]"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-[#1A1A1A] truncate">
                              #{oid} — {ord.customerName}
                            </p>
                            <p className="text-[11px] text-[#616161] truncate">
                              {ord.city} · {formatBdt(ord.total)}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-[#4A4A4A] tabular-nums">
                          {isInsideDhakaDistrict(ord.city)
                            ? formatBdt(shippingSettings.insideDhakaRate)
                            : formatBdt(shippingSettings.outsideDhakaRate)}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[#EAEAEA] bg-[#FAFAFA] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction || eligibleBulkOrders.length === 0}
                onClick={() => void handleBulkCreate()}
                className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {busyAction ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>Generate Selected Labels</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
