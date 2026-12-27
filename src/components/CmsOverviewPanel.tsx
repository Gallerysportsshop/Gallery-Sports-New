import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Truck,
} from 'lucide-react';
import type {
  AdminProfileOption,
  OverviewSubtab,
  TimeframeFilter,
} from '../data/cmsDashboardLogic';
import {
  computeOverviewKpis,
  filterOrdersByTimeframe,
  resolveGreetingForAdmin,
} from '../data/cmsDashboardLogic';
import { formatOrderDateShort, formatTaka } from '../data/analyticsData';
import type { CustomerOrderRecord } from '../data/customerPortalData';
import { formatOrderStageLabel, normalizeOrderId } from '../data/customerPortalData';
import { extractSafeErrorMessage } from '../data/githubSync';
import { DEFAULT_HUBS, type HubLocation, type ShopProduct } from '../data/shopData';
import { CmsAnalyticsPanel } from './CmsAnalyticsPanel';
import {
  CmsAnimatedProgressBar,
  CmsMetricCounter,
  SELVO_EASE,
} from './CmsMotionPrimitives';

interface CmsOverviewPanelProps {
  subtab: OverviewSubtab;
  timeframe: TimeframeFilter;
  adminProfile: AdminProfileOption;
  adminToken?: string;
  products: ShopProduct[];
  categories?: { id: string; label: string }[];
  hubs?: HubLocation[];
  onChangeTimeframe: (next: TimeframeFilter) => void;
  onOpenOrders: () => void;
  onOpenCatalog: () => void;
  onOpenAnalytics: () => void;
}

export function CmsOverviewPanel({
  subtab,
  timeframe,
  adminProfile,
  adminToken,
  products,
  categories,
  hubs,
  onChangeTimeframe,
  onOpenOrders,
  onOpenCatalog,
  onOpenAnalytics,
}: CmsOverviewPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const activeHubs = useMemo(
    () => (Array.isArray(hubs) && hubs.length > 0 ? hubs : DEFAULT_HUBS),
    [hubs]
  );

  const fetchOrders = useCallback(async () => {
    if (!adminToken) {
      setLoadingOrders(false);
      return;
    }
    setLoadingOrders(true);
    setOrdersError(null);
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
        setOrdersError(extractSafeErrorMessage(data?.error, 'Unable to load workspace orders.'));
        return;
      }
      setOrders(data.orders);
    } catch {
      setOrdersError('Network error while loading orders.');
    } finally {
      setLoadingOrders(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const greetingInfo = useMemo(
    () => resolveGreetingForAdmin(adminProfile.fullName),
    [adminProfile.fullName]
  );

  const scopedOrders = useMemo(
    () => filterOrdersByTimeframe(orders, timeframe),
    [orders, timeframe]
  );

  const kpis = useMemo(
    () => computeOverviewKpis(scopedOrders, products, activeHubs),
    [scopedOrders, products, activeHubs]
  );

  if (subtab === 'analytics') {
    return (
      <CmsAnalyticsPanel
        adminToken={adminToken}
        products={products}
        categories={categories}
        hubs={activeHubs}
        timeframe={timeframe}
        onChangeTimeframe={onChangeTimeframe}
      />
    );
  }

  const timeframeLabel =
    timeframe === 'today' ? 'Today' : timeframe === '7d' ? 'Last 7 days' : 'Last 30 days';

  const cardMotion = (index: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: 0.3,
            delay: index * 0.03,
            ease: SELVO_EASE,
          },
        };

  return (
    <div
      key={`overview-summary-${timeframe}-${adminProfile.id}`}
      className="max-w-[1120px] mx-auto space-y-5"
      data-testid="cms-overview-summary"
    >
      {/* Shopify Home Header Row */}
      <motion.div
        {...(prefersReducedMotion
          ? {}
          : {
              initial: { opacity: 0, y: 8 },
              animate: { opacity: 1, y: 0 },
              transition: { duration: 0.25, ease: SELVO_EASE },
            })}
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <div>
          <p className="text-[12px] font-medium text-[#616161]">{greetingInfo.dateLabel}</p>
          <h1
            data-testid="cms-overview-greeting"
            className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.02em] text-[#1A1A1A]"
          >
            {greetingInfo.greeting}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Timeframe filter"
            data-testid="top-segmented-timeframe"
            className="inline-flex items-center p-0.5 rounded-[8px] bg-white border border-[#D4D4D4]"
          >
            {(
              [
                { id: 'today', label: 'Today' },
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`timeframe-btn-${opt.id}`}
                onClick={() => onChangeTimeframe(opt.id)}
                className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
                  timeframe === opt.id
                    ? 'bg-[#1A1A1A] text-white'
                    : 'text-[#4A4A4A] hover:text-[#1A1A1A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="cms-overview-refresh-btn"
            onClick={() => void fetchOrders()}
            disabled={loadingOrders}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12px] font-medium text-[#303030] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
            <span>Sync Live</span>
          </button>
        </div>
      </motion.div>

      {ordersError && (
        <div
          role="alert"
          className="rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] text-red-800"
        >
          {ordersError}
        </div>
      )}

      {/* 4 Shopify Rounded-xl KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* KPI 1: Total Sales */}
        <motion.div
          {...cardMotion(0)}
          data-testid="kpi-card-revenue"
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#616161]">
              Total sales ({timeframeLabel})
            </span>
            <span className="w-7 h-7 rounded-[7px] bg-[#E3F5EE] text-[#008060] flex items-center justify-center font-semibold text-[13px]">
              ৳
            </span>
          </div>
          <div className="mt-2.5">
            <p className="text-[26px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
              <CmsMetricCounter value={kpis.totalRevenueTaka} prefix="৳" />
            </p>
            <p className="mt-0.5 text-[12px] text-[#616161] tabular-nums">
              Target {formatTaka(kpis.revenueTargetTaka)}
            </p>
          </div>
          <div className="mt-3 space-y-1.5">
            <CmsAnimatedProgressBar
              percent={kpis.revenueTargetPercent}
              tone="mint"
              delay={0.08}
            />
            <div className="flex items-center justify-between text-[11px] text-[#616161] tabular-nums">
              <span>Monthly progress</span>
              <span className="font-semibold text-[#1A1A1A]">{kpis.revenueTargetPercent}%</span>
            </div>
          </div>
        </motion.div>

        {/* KPI 2: Orders */}
        <motion.div
          {...cardMotion(1)}
          data-testid="kpi-card-orders"
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#616161]">Orders</span>
            <span className="w-7 h-7 rounded-[7px] bg-[#F1F1F1] text-[#303030] flex items-center justify-center">
              <Package className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="mt-2.5">
            <p className="text-[26px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
              <CmsMetricCounter value={kpis.totalOrders} />
            </p>
            <p className="mt-0.5 text-[12px] text-[#616161] tabular-nums">
              {kpis.deliveredCount} delivered · {kpis.inTransitCount} in transit
            </p>
          </div>
          <div className="mt-3 space-y-1.5">
            <CmsAnimatedProgressBar
              percent={kpis.fulfillmentRatePercent}
              tone="dark"
              delay={0.12}
            />
            <div className="flex items-center justify-between text-[11px] text-[#616161] tabular-nums">
              <span>Orders to fulfill</span>
              <span className="font-semibold text-[#1A1A1A]">{kpis.fulfillmentRatePercent}%</span>
            </div>
          </div>
        </motion.div>

        {/* KPI 3: Pending Pathao Parcels */}
        <motion.div
          {...cardMotion(2)}
          data-testid="kpi-card-pathao"
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#616161]">
              Pending courier parcels
            </span>
            <span className="w-7 h-7 rounded-[7px] bg-[#F1F1F1] text-[#303030] flex items-center justify-center">
              <Truck className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="mt-2.5">
            <p className="text-[26px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
              <CmsMetricCounter value={kpis.pendingPathaoCount} />
            </p>
            <p className="mt-0.5 text-[12px] text-[#616161] tabular-nums">
              Awaiting courier booking · {kpis.inTransitCount} active
            </p>
          </div>
          <div className="mt-3 space-y-1.5">
            <CmsAnimatedProgressBar
              percent={
                kpis.totalOrders > 0
                  ? Math.round(
                      ((kpis.totalOrders - kpis.pendingPathaoCount) / kpis.totalOrders) * 100
                    )
                  : 0
              }
              tone="amber"
              delay={0.16}
            />
            <div className="flex items-center justify-between text-[11px] text-[#616161] tabular-nums">
              <span>Dispatched share</span>
              <span className="font-semibold text-[#1A1A1A]">
                {kpis.totalOrders > 0
                  ? Math.round(
                      ((kpis.totalOrders - kpis.pendingPathaoCount) / kpis.totalOrders) * 100
                    )
                  : 0}
                %
              </span>
            </div>
          </div>
        </motion.div>

        {/* KPI 4: Active Products */}
        <motion.div
          {...cardMotion(3)}
          data-testid="kpi-card-products"
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#616161]">Active products</span>
            <span className="w-7 h-7 rounded-[7px] bg-[#F1F1F1] text-[#303030] flex items-center justify-center">
              <ShoppingBag className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="mt-2.5">
            <p className="text-[26px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
              <CmsMetricCounter value={kpis.activeProductsCount} />
            </p>
            <p className="mt-0.5 text-[12px] text-[#616161] tabular-nums">
              {kpis.inStockProductsCount} in stock · {kpis.hubCount} hubs
            </p>
          </div>
          <div className="mt-3 space-y-1.5">
            <CmsAnimatedProgressBar
              percent={kpis.stockHealthPercent}
              tone="blue"
              delay={0.2}
            />
            <div className="flex items-center justify-between text-[11px] text-[#616161] tabular-nums">
              <span>Inventory stocked</span>
              <span className="font-semibold text-[#1A1A1A]">{kpis.stockHealthPercent}%</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* 2-Column Home Workspace Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <motion.section
          {...cardMotion(4)}
          aria-label="Fulfillment and targets"
          className="xl:col-span-5 rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between space-y-5"
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[14.5px] font-semibold text-[#1A1A1A]">
                  Fulfillment vs goals
                </h2>
                <p className="mt-0.5 text-[12px] text-[#616161]">
                  Live tracking across orders, Pathao dispatch, and hub inventory
                </p>
              </div>
              <span className="text-[20px] font-semibold tracking-[-0.02em] text-[#008060] tabular-nums">
                <CmsMetricCounter value={kpis.fulfillmentRatePercent} suffix="%" />
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-medium text-[#303030]">Order fulfillment rate</span>
                  <span className="font-semibold text-[#1A1A1A] tabular-nums">
                    {kpis.fulfillmentRatePercent}%
                  </span>
                </div>
                <CmsAnimatedProgressBar
                  percent={kpis.fulfillmentRatePercent}
                  tone="mint"
                  heightClass="h-2"
                  delay={0.18}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-medium text-[#303030]">Monthly Taka goal</span>
                  <span className="font-semibold text-[#1A1A1A] tabular-nums">
                    {formatTaka(kpis.totalRevenueTaka)} / {formatTaka(kpis.revenueTargetTaka)}
                  </span>
                </div>
                <CmsAnimatedProgressBar
                  percent={kpis.revenueTargetPercent}
                  tone="dark"
                  heightClass="h-2"
                  delay={0.22}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-medium text-[#303030]">Inventory stock health</span>
                  <span className="font-semibold text-[#1A1A1A] tabular-nums">
                    {kpis.inStockProductsCount}/{kpis.activeProductsCount} ready
                  </span>
                </div>
                <CmsAnimatedProgressBar
                  percent={kpis.stockHealthPercent}
                  tone="blue"
                  heightClass="h-2"
                  delay={0.26}
                />
              </div>
            </div>
          </div>

          <div className="pt-3.5 border-t border-[#EAEAEA] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenAnalytics}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#005BD3] hover:underline cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>View Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onOpenCatalog}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#303030] hover:text-[#1A1A1A] cursor-pointer"
            >
              <span>Manage Products</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.section>

        <motion.section
          {...cardMotion(5)}
          aria-label="Recent Customer Orders"
          className="xl:col-span-7 rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden flex flex-col"
        >
          <div className="px-5 py-3.5 border-b border-[#EAEAEA] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#1A1A1A]">Recent orders</h2>
              <p className="text-[12px] text-[#616161]">
                Live checkout &amp; courier parcel status ({scopedOrders.length} in window)
              </p>
            </div>

            <button
              type="button"
              data-testid="overview-open-orders-btn"
              onClick={onOpenOrders}
              className="h-8 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>View orders</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {scopedOrders.length === 0 ? (
            <div className="flex-1 py-12 px-5 text-center flex flex-col items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-[#008060] mb-2" />
              <p className="text-[14px] font-medium text-[#1A1A1A]">
                Your orders will show here
              </p>
              <p className="mt-1 text-[12px] text-[#616161]">
                Switch the top filter to 30 Days or open Orders to review all customer orders.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EAEAEA]">
              {scopedOrders.slice(0, 6).map((order) => {
                const orderId = normalizeOrderId(order.orderId);
                return (
                  <button
                    key={orderId}
                    type="button"
                    onClick={onOpenOrders}
                    className="w-full px-5 py-3 flex items-center justify-between gap-4 hover:bg-[#F9F9F9] transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[13px]">
                        <span className="font-semibold text-[#1A1A1A] tabular-nums">
                          #{orderId}
                        </span>
                        <span className="text-[#8A8A8A]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-medium text-[#303030] truncate">
                          {order.customerName}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#616161] truncate">
                        <span>{order.city || 'Dhaka'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatOrderStageLabel(order.status)}</span>
                        {order.pathao?.consignmentId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#008060] font-medium">
                              Pathao {order.pathao.courierStatusLabel}
                            </span>
                          </>
                        )}
                        {order.redx?.trackingId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#008060] font-medium">
                              RedX {order.redx.courierStatusLabel}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[13px] font-semibold text-[#1A1A1A] tabular-nums">
                        {formatTaka(Number(order.total) || 0)}
                      </p>
                      <p className="text-[11px] text-[#616161] tabular-nums">
                        {formatOrderDateShort(order.placedAt, true)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </motion.section>
      </div>
    </div>
  );
}
