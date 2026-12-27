import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  BarChart2,
  GripVertical,
  Loader2,
  RefreshCw,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeSalesAnalytics, formatTaka } from '../data/analyticsData';
import {
  type TimeframeFilter,
  filterOrdersByTimeframe,
} from '../data/cmsDashboardLogic';
import type { CustomerOrderRecord } from '../data/customerPortalData';
import { extractSafeErrorMessage } from '../data/githubSync';
import { DEFAULT_HUBS, type HubLocation, type ShopProduct } from '../data/shopData';
import { CmsMetricCounter, SELVO_EASE } from './CmsMotionPrimitives';

interface CmsAnalyticsPanelProps {
  adminToken?: string;
  products: ShopProduct[];
  categories?: { id: string; label: string }[];
  hubs?: HubLocation[];
  timeframe?: TimeframeFilter;
  onChangeTimeframe?: (next: TimeframeFilter) => void;
}

type MetricCardId =
  | 'total-sales'
  | 'avg-order'
  | 'total-orders'
  | 'units-sold'
  | 'popular-products';

const METRICS_LIBRARY_GROUPS: {
  heading: string;
  items: { id: MetricCardId; label: string; kind: 'line' | 'bar' }[];
}[] = [
  {
    heading: 'Sales',
    items: [
      { id: 'total-sales', label: 'Total sales', kind: 'line' },
      { id: 'avg-order', label: 'Average order value', kind: 'line' },
      { id: 'popular-products', label: 'Popular products by revenue', kind: 'bar' },
    ],
  },
  {
    heading: 'Orders & Fulfillment',
    items: [
      { id: 'total-orders', label: 'Orders over time', kind: 'line' },
      { id: 'units-sold', label: 'Ordered items over time', kind: 'line' },
    ],
  },
];

export function CmsAnalyticsPanel({
  adminToken,
  products,
  categories = [],
  hubs,
  timeframe = '30d',
  onChangeTimeframe,
}: CmsAnalyticsPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const resolveCategoryLabel = (categoryId: string) => {
    const matched = categories.find((c) => c.id === categoryId)?.label;
    if (matched) return matched;
    if (categoryId === 'outdoor') return 'Indoor Games';
    if (categoryId === 'indoor') return 'Outdoor Games';
    if (categoryId === 'jersey') return 'Clothing';
    return categoryId;
  };
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hiddenCards, setHiddenCards] = useState<MetricCardId[]>([]);
  const [focusedCard, setFocusedCard] = useState<MetricCardId | null>(null);

  const activeHubs = useMemo(
    () => (Array.isArray(hubs) && hubs.length > 0 ? hubs : DEFAULT_HUBS),
    [hubs]
  );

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
        error?: unknown;
      };
      if (!response.ok || !Array.isArray(data.orders)) {
        setLoadError(extractSafeErrorMessage(data?.error, 'Unable to load sales analytics.'));
        return;
      }
      setOrders(data.orders);
    } catch {
      setLoadError('Network error while loading sales analytics.');
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const scopedOrders = useMemo(
    () => filterOrdersByTimeframe(orders, timeframe),
    [orders, timeframe]
  );

  const analytics = useMemo(
    () => computeSalesAnalytics(scopedOrders, products, activeHubs),
    [scopedOrders, products, activeHubs]
  );

  const timeframeLabel =
    timeframe === 'today' ? 'Today' : timeframe === '7d' ? 'Last 7 days' : 'Last 30 days';

  const dateRangeBadge = useMemo(() => {
    const today = new Date();
    const start = new Date(today);
    if (timeframe === '7d') start.setDate(today.getDate() - 7);
    else if (timeframe === '30d') start.setDate(today.getDate() - 30);
    const fmt = (d: Date) =>
      d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return timeframe === 'today' ? fmt(today) : `${fmt(start)} – ${fmt(today)}`;
  }, [timeframe]);

  const toggleCardVisibility = (id: MetricCardId) => {
    setHiddenCards((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const ensureCardVisible = (id: MetricCardId) => {
    setHiddenCards((prev) => prev.filter((item) => item !== id));
    setFocusedCard(id);
  };

  const cardMotion = (idx: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.28, delay: idx * 0.03, ease: SELVO_EASE },
        };

  return (
    <div
      key={`analytics-${timeframe}`}
      className="flex flex-col lg:flex-row gap-5 items-start"
      data-testid="cms-analytics-panel"
    >
      {/* Left Shopify Metrics Library Rail (Matches UI3_eb43a48b.jpg) */}
      <aside
        aria-label="Metrics library"
        className="w-full lg:w-[228px] shrink-0 rounded-[12px] border border-[#E3E3E3] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4"
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-[#EAEAEA]">
          <span className="text-[13.5px] font-semibold text-[#1A1A1A]">Metrics library</span>
          {hiddenCards.length > 0 && (
            <button
              type="button"
              onClick={() => setHiddenCards([])}
              className="text-[11.5px] font-medium text-[#005BD3] hover:underline cursor-pointer"
            >
              Show all
            </button>
          )}
        </div>

        <div className="space-y-4">
          {METRICS_LIBRARY_GROUPS.map((group) => (
            <div key={group.heading} className="space-y-1">
              <p className="px-1.5 text-[12px] font-semibold text-[#1A1A1A]">
                {group.heading}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const isHidden = hiddenCards.includes(item.id);
                  const isFocused = focusedCard === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => ensureCardVisible(item.id)}
                        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-[7px] text-left text-[12.5px] transition-colors cursor-pointer ${
                          isFocused
                            ? 'bg-[#F1F1F1] font-medium text-[#1A1A1A]'
                            : isHidden
                            ? 'text-[#8A8A8A] hover:bg-[#F7F7F7]'
                            : 'text-[#303030] hover:bg-[#F7F7F7]'
                        }`}
                      >
                        {item.kind === 'bar' ? (
                          <BarChart2 className="w-3.5 h-3.5 text-[#616161] shrink-0" />
                        ) : (
                          <TrendingUp className="w-3.5 h-3.5 text-[#616161] shrink-0" />
                        )}
                        <span className="truncate">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Analytics Canvas */}
      <div className="flex-1 min-w-0 w-full space-y-4">
        {/* Top Row: Analytics Heading + Timeframe & Refresh */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
              Analytics
            </h1>
            <span className="px-2.5 py-1 rounded-[7px] bg-white border border-[#E3E3E3] text-[12px] font-medium text-[#4A4A4A]">
              {timeframeLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onChangeTimeframe && (
              <div
                role="group"
                aria-label="Analytics timeframe"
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
                    className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium cursor-pointer transition-colors ${
                      timeframe === opt.id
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
              data-testid="cms-analytics-refresh-btn"
              onClick={() => void fetchOrders()}
              disabled={loading}
              className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {loadError && (
          <div
            role="alert"
            className="rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] text-red-800 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {loading && orders.length === 0 ? (
          <div className="py-16 text-center rounded-[12px] border border-[#E3E3E3] bg-white">
            <Loader2 className="w-6 h-6 animate-spin text-[#616161] mx-auto" />
            <p className="mt-2.5 text-[13px] text-[#616161]">Loading Taka analytics...</p>
          </div>
        ) : (
          <>
            {/* 2-Column Shopify Analytics Cards Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {/* Card 1: Total Sales (Sky Blue Line/Area Chart) */}
              {!hiddenCards.includes('total-sales') && (
                <motion.section
                  {...cardMotion(0)}
                  aria-label="Total sales"
                  className={`rounded-[12px] border bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors ${
                    focusedCard === 'total-sales'
                      ? 'border-[#0095D9] ring-1 ring-[#0095D9]/25'
                      : 'border-[#E3E3E3]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <GripVertical className="w-3.5 h-3.5 text-[#9A9A9A]" />
                      <h2 className="text-[13px] font-medium text-[#303030] underline decoration-dotted decoration-[#B5B5B5] underline-offset-4">
                        Total sales
                      </h2>
                    </div>
                    <button
                      type="button"
                      aria-label="Hide Total sales card"
                      onClick={() => toggleCardVisibility('total-sales')}
                      className="w-6 h-6 rounded-md border border-[#E3E3E3] text-[#616161] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>

                  <p
                    data-testid="analytics-total-revenue"
                    className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums"
                  >
                    <CmsMetricCounter value={analytics.totalRevenueTaka} prefix="৳" />
                  </p>

                  <div className="mt-3 w-full h-[210px]">
                    {analytics.revenueByDate.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-[12.5px] text-[#616161]">
                        No sales recorded in {timeframeLabel.toLowerCase()}.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height={200} minWidth={0} minHeight={190}>
                        <AreaChart
                          data={analytics.revenueByDate}
                          margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                        >
                          <defs>
                            <linearGradient id="shopifyBlueGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#0095D9" stopOpacity={0.18} />
                              <stop offset="95%" stopColor="#0095D9" stopOpacity={0.01} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="#F0F0F0" vertical={false} />
                          <XAxis
                            dataKey="dateLabel"
                            tick={{ fontSize: 11, fill: '#707070' }}
                            axisLine={{ stroke: '#E5E5E5' }}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: '#707070' }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(val: number) => `৳${val}`}
                          />
                          <Tooltip
                            formatter={(value: unknown) => [
                              formatTaka(Number(value) || 0),
                              'Total sales',
                            ]}
                            contentStyle={{
                              borderRadius: '8px',
                              border: '1px solid #E3E3E3',
                              fontSize: '12px',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="revenue"
                            stroke="#0095D9"
                            strokeWidth={2.2}
                            fill="url(#shopifyBlueGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-end">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#F5F5F5] text-[11px] font-medium text-[#4A4A4A]">
                      <span className="w-2.5 h-0.5 bg-[#0095D9] rounded-full" />
                      <span>{dateRangeBadge}</span>
                    </span>
                  </div>
                </motion.section>
              )}

              {/* Card 2: Total Orders */}
              {!hiddenCards.includes('total-orders') && (
                <motion.section
                  {...cardMotion(1)}
                  aria-label="Orders over time"
                  className={`rounded-[12px] border bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors ${
                    focusedCard === 'total-orders'
                      ? 'border-[#0095D9] ring-1 ring-[#0095D9]/25'
                      : 'border-[#E3E3E3]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <GripVertical className="w-3.5 h-3.5 text-[#9A9A9A]" />
                      <h2 className="text-[13px] font-medium text-[#303030] underline decoration-dotted decoration-[#B5B5B5] underline-offset-4">
                        Orders over time
                      </h2>
                    </div>
                    <button
                      type="button"
                      aria-label="Hide Orders over time card"
                      onClick={() => toggleCardVisibility('total-orders')}
                      className="w-6 h-6 rounded-md border border-[#E3E3E3] text-[#616161] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>

                  <p className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums">
                    <CmsMetricCounter value={analytics.totalOrders} />
                  </p>

                  <div className="mt-3 w-full h-[210px]">
                    {analytics.revenueByDate.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-[12.5px] text-[#616161]">
                        No orders recorded in {timeframeLabel.toLowerCase()}.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height={200} minWidth={0} minHeight={190}>
                        <AreaChart
                          data={analytics.revenueByDate}
                          margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                        >
                          <CartesianGrid stroke="#F0F0F0" vertical={false} />
                          <XAxis
                            dataKey="dateLabel"
                            tick={{ fontSize: 11, fill: '#707070' }}
                            axisLine={{ stroke: '#E5E5E5' }}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: '#707070' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            formatter={(value: unknown) => [Number(value) || 0, 'Orders']}
                            contentStyle={{
                              borderRadius: '8px',
                              border: '1px solid #E3E3E3',
                              fontSize: '12px',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="orders"
                            stroke="#0095D9"
                            strokeWidth={2.2}
                            fill="#0095D9"
                            fillOpacity={0.08}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-end">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#F5F5F5] text-[11px] font-medium text-[#4A4A4A]">
                      <span className="w-2.5 h-0.5 bg-[#0095D9] rounded-full" />
                      <span>{dateRangeBadge}</span>
                    </span>
                  </div>
                </motion.section>
              )}

              {/* Card 3: Average Order Value */}
              {!hiddenCards.includes('avg-order') && (
                <motion.section
                  {...cardMotion(2)}
                  aria-label="Average order value"
                  className={`rounded-[12px] border bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
                    focusedCard === 'avg-order'
                      ? 'border-[#0095D9] ring-1 ring-[#0095D9]/25'
                      : 'border-[#E3E3E3]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <GripVertical className="w-3.5 h-3.5 text-[#9A9A9A]" />
                      <h2 className="text-[13px] font-medium text-[#303030] underline decoration-dotted decoration-[#B5B5B5] underline-offset-4">
                        Average order value
                      </h2>
                    </div>
                    <button
                      type="button"
                      aria-label="Hide Average order value card"
                      onClick={() => toggleCardVisibility('avg-order')}
                      className="w-6 h-6 rounded-md border border-[#E3E3E3] text-[#616161] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums">
                    <CmsMetricCounter value={analytics.averageOrderValueTaka} prefix="৳" />
                  </p>
                  <p className="mt-1 text-[12px] text-[#616161]">
                    Calculated across {analytics.totalOrders} store order
                    {analytics.totalOrders === 1 ? '' : 's'}
                  </p>
                </motion.section>
              )}

              {/* Card 4: Ordered Items Over Time (Units Sold) */}
              {!hiddenCards.includes('units-sold') && (
                <motion.section
                  {...cardMotion(3)}
                  aria-label="Ordered items over time"
                  className={`rounded-[12px] border bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
                    focusedCard === 'units-sold'
                      ? 'border-[#0095D9] ring-1 ring-[#0095D9]/25'
                      : 'border-[#E3E3E3]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <GripVertical className="w-3.5 h-3.5 text-[#9A9A9A]" />
                      <h2 className="text-[13px] font-medium text-[#303030] underline decoration-dotted decoration-[#B5B5B5] underline-offset-4">
                        Ordered items over time
                      </h2>
                    </div>
                    <button
                      type="button"
                      aria-label="Hide Ordered items card"
                      onClick={() => toggleCardVisibility('units-sold')}
                      className="w-6 h-6 rounded-md border border-[#E3E3E3] text-[#616161] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums">
                    <CmsMetricCounter value={analytics.totalUnitsSold} />
                  </p>
                  <p className="mt-1 text-[12px] text-[#616161]">
                    Total gear units ordered in {timeframeLabel.toLowerCase()}
                  </p>
                </motion.section>
              )}
            </div>

            {/* Popular Products Bar Chart */}
            {!hiddenCards.includes('popular-products') && (
              <motion.section
                {...cardMotion(4)}
                aria-label="Popular products by revenue"
                className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
              >
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-1.5">
                    <GripVertical className="w-3.5 h-3.5 text-[#9A9A9A]" />
                    <h3 className="text-[13.5px] font-medium text-[#303030] underline decoration-dotted decoration-[#B5B5B5] underline-offset-4">
                      Popular products by revenue (৳)
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Hide Popular products chart"
                    onClick={() => toggleCardVisibility('popular-products')}
                    className="w-6 h-6 rounded-md border border-[#E3E3E3] text-[#616161] hover:bg-[#F5F5F5] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                <div className="w-full h-[250px]">
                  {analytics.popularProducts.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[13px] text-[#616161]">
                      No popular products data in {timeframeLabel.toLowerCase()}.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={240} minWidth={0} minHeight={220}>
                      <BarChart
                        data={analytics.popularProducts.slice(0, 6)}
                        margin={{ top: 10, right: 16, left: 4, bottom: 16 }}
                      >
                        <CartesianGrid stroke="#F0F0F0" vertical={false} />
                        <XAxis
                          dataKey="shortName"
                          interval={0}
                          tick={{ fontSize: 11, fill: '#4A4A4A' }}
                          axisLine={{ stroke: '#E5E5E5' }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#707070' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(val: number) => `৳${val}`}
                        />
                        <Tooltip
                          formatter={(
                            value: unknown,
                            _name: unknown,
                            props: { payload?: { unitsSold?: number; name?: string } }
                          ) => [
                            `${formatTaka(Number(value) || 0)} (${props?.payload?.unitsSold ?? 0} sold)`,
                            props?.payload?.name ?? 'Product Revenue',
                          ]}
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #E3E3E3',
                            fontSize: '12px',
                          }}
                        />
                        <Bar
                          dataKey="revenue"
                          fill="#0095D9"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={48}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </motion.section>
            )}

            {/* Breakdown Table */}
            <motion.section
              {...cardMotion(5)}
              className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden"
            >
              <div className="px-4 py-3.5 border-b border-[#EAEAEA] flex items-center justify-between">
                <h3 className="text-[13.5px] font-semibold text-[#1A1A1A]">
                  Top products breakdown (৳)
                </h3>
                <span className="text-[12px] text-[#616161]">
                  Sorted by Taka sales revenue
                </span>
              </div>

              {analytics.popularProducts.length === 0 ? (
                <div className="p-8 text-center text-[13px] text-[#616161]">
                  Customer orders will populate product sales rankings here automatically.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[12px] font-medium text-[#616161]">
                        <th className="py-2.5 px-4">Rank</th>
                        <th className="py-2.5 px-4">Product</th>
                        <th className="py-2.5 px-4">Category</th>
                        <th className="py-2.5 px-4">Hub Location</th>
                        <th className="py-2.5 px-4 text-right">Units Sold</th>
                        <th className="py-2.5 px-4 text-right">Revenue (৳)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAEAEA]">
                      {analytics.popularProducts.map((item, idx) => (
                        <tr key={item.productId} className="hover:bg-[#F9F9F9] transition-colors">
                          <td className="py-2.5 px-4 font-semibold text-[#616161] tabular-nums">
                            #{idx + 1}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-[#303030]">
                            {item.name}
                          </td>
                          <td className="py-2.5 px-4 text-[#4A4A4A] text-[12px]">
                            {resolveCategoryLabel(item.category)}
                          </td>
                          <td className="py-2.5 px-4 text-[#4A4A4A] text-[12px]">
                            {item.hubName}
                          </td>
                          <td className="py-2.5 px-4 text-right font-medium text-[#303030] tabular-nums">
                            {item.unitsSold}
                          </td>
                          <td className="py-2.5 px-4 text-right font-semibold text-[#008060] tabular-nums">
                            {formatTaka(item.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.section>
          </>
        )}
      </div>
    </div>
  );
}
