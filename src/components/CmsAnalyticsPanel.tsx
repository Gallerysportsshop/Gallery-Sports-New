import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Loader2,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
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
import type { CustomerOrderRecord } from '../data/customerPortalData';
import { extractSafeErrorMessage } from '../data/githubSync';
import { DEFAULT_HUBS, type HubLocation, type ShopProduct } from '../data/shopData';

interface CmsAnalyticsPanelProps {
  adminToken?: string;
  products: ShopProduct[];
  hubs?: HubLocation[];
}

export function CmsAnalyticsPanel({
  adminToken,
  products,
  hubs,
}: CmsAnalyticsPanelProps) {
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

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

  const analytics = useMemo(
    () => computeSalesAnalytics(orders, products, activeHubs),
    [orders, products, activeHubs]
  );

  return (
    <div className="space-y-6 pt-2" data-testid="cms-analytics-panel">
      {/* Header Banner */}
      <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFB] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-[560px]">
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#01233E]">
            <BarChart3 className="w-4 h-4" />
            <span>Sales &amp; Product Performance (BDT / ৳)</span>
          </div>
          <h2 className="mt-1 text-[18px] font-semibold tracking-[-0.02em] text-[#111111]">
            Revenue &amp; Popular Products Analytics
          </h2>
          <p className="mt-1 text-[13px] text-[#4B5563]">
            Live revenue totals in Taka (৳), category performance, and top-selling products calculated directly from customer orders.
          </p>
        </div>

        <button
          type="button"
          data-testid="cms-analytics-refresh-btn"
          onClick={() => void fetchOrders()}
          disabled={loading}
          className="h-9 px-3.5 rounded-lg border border-black/[0.1] bg-white hover:bg-[#F3F4F6] text-[12.5px] font-medium text-[#111111] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-black/[0.08] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#6B7280]">
              Total Sales Revenue
            </span>
            <span className="w-8 h-8 rounded-lg bg-[#FFFE54] text-[#0A0A0A] flex items-center justify-center font-bold text-[14px]">
              ৳
            </span>
          </div>
          <p
            data-testid="analytics-total-revenue"
            className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-[#111111] tabular-nums"
          >
            {formatTaka(analytics.totalRevenueTaka)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#6B7280]">
            Across {analytics.totalOrders} customer order{analytics.totalOrders === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-black/[0.08] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#6B7280]">Total Orders</span>
            <span className="w-8 h-8 rounded-lg bg-[#F3F4F6] text-[#111111] flex items-center justify-center">
              <Package className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-[#111111] tabular-nums">
            {analytics.totalOrders}
          </p>
          <p className="mt-1 text-[11.5px] text-[#6B7280]">Live synced store orders</p>
        </div>

        <div className="rounded-2xl border border-black/[0.08] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#6B7280]">Units Sold</span>
            <span className="w-8 h-8 rounded-lg bg-[#F3F4F6] text-[#111111] flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-[#111111] tabular-nums">
            {analytics.totalUnitsSold}
          </p>
          <p className="mt-1 text-[11.5px] text-[#6B7280]">Total gear quantity ordered</p>
        </div>

        <div className="rounded-2xl border border-black/[0.08] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#6B7280]">
              Average Order Value
            </span>
            <span className="w-8 h-8 rounded-lg bg-[#01233E]/10 text-[#01233E] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-[#111111] tabular-nums">
            {formatTaka(analytics.averageOrderValueTaka)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#6B7280]">Per confirmed checkout</p>
        </div>
      </div>

      {loading && orders.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-black/[0.08] bg-white">
          <Loader2 className="w-6 h-6 animate-spin text-[#6B7280] mx-auto" />
          <p className="mt-2.5 text-[13.5px] text-[#6B7280]">Loading Taka sales charts...</p>
        </div>
      ) : (
        <>
          {/* Charts Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Total Sales Revenue Chart */}
            <div className="rounded-2xl border border-black/[0.08] bg-white p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-[15px] font-semibold text-[#111111]">
                    Total Sales Revenue (৳)
                  </h3>
                  <p className="text-[12px] text-[#6B7280]">
                    Order revenue grouped by order date
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#FFFE54] text-[#0A0A0A] text-[12px] font-semibold tabular-nums">
                  {formatTaka(analytics.totalRevenueTaka)}
                </span>
              </div>

              <div className="w-full h-[280px]">
                {analytics.revenueByDate.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-[13px] text-[#6B7280]">
                    No order revenue data recorded yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={260} minWidth={0} minHeight={240}>
                    <AreaChart
                      data={analytics.revenueByDate}
                      margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
                    >
                      <defs>
                        <linearGradient id="takaRevenueGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#01233E" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#01233E" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                      <XAxis
                        dataKey="dateLabel"
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={{ stroke: '#E5E7EB' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val: number) => `৳${val}`}
                      />
                      <Tooltip
                        formatter={(value: unknown) => [
                          formatTaka(Number(value) || 0),
                          'Sales Revenue',
                        ]}
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid rgba(0,0,0,0.08)',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#01233E"
                        strokeWidth={2.5}
                        fill="url(#takaRevenueGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Popular Products Bar Chart */}
            <div className="rounded-2xl border border-black/[0.08] bg-white p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-[15px] font-semibold text-[#111111]">
                    Popular Products in Taka (৳)
                  </h3>
                  <p className="text-[12px] text-[#6B7280]">
                    Top-selling items ranked by Taka revenue
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#F3F4F6] text-[#111111] text-[12px] font-medium tabular-nums">
                  Top {Math.min(6, analytics.popularProducts.length)} items
                </span>
              </div>

              <div className="w-full h-[280px]">
                {analytics.popularProducts.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-[13px] text-[#6B7280]">
                    No popular products data yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={260} minWidth={0} minHeight={240}>
                    <BarChart
                      data={analytics.popularProducts.slice(0, 6)}
                      margin={{ top: 10, right: 16, left: 4, bottom: 16 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                      <XAxis
                        dataKey="shortName"
                        interval={0}
                        tick={{ fontSize: 10.5, fill: '#4B5563' }}
                        axisLine={{ stroke: '#E5E7EB' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val: number) => `৳${val}`}
                      />
                      <Tooltip
                        formatter={(value: unknown, _name: unknown, props: { payload?: { unitsSold?: number; name?: string } }) => [
                          `${formatTaka(Number(value) || 0)} (${props?.payload?.unitsSold ?? 0} sold)`,
                          props?.payload?.name ?? 'Product Revenue',
                        ]}
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid rgba(0,0,0,0.08)',
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="revenue"
                        fill="#01233E"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={54}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Popular Products Breakdown Table */}
          <div className="rounded-2xl border border-black/[0.08] bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-black/[0.07] flex items-center justify-between">
              <h3 className="text-[14.5px] font-semibold text-[#111111]">
                Popular Products Breakdown (৳)
              </h3>
              <span className="text-[12px] text-[#6B7280]">
                Sorted by Taka sales revenue
              </span>
            </div>

            {analytics.popularProducts.length === 0 ? (
              <div className="p-8 text-center text-[13px] text-[#6B7280]">
                Place or seed customer orders to populate popular product rankings.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#FAFAFB] border-b border-black/[0.07] text-[11.5px] font-medium text-[#6B7280]">
                      <th className="py-2.5 px-4">Rank</th>
                      <th className="py-2.5 px-4">Product</th>
                      <th className="py-2.5 px-4">Category</th>
                      <th className="py-2.5 px-4">Hub Location</th>
                      <th className="py-2.5 px-4 text-right">Units Sold</th>
                      <th className="py-2.5 px-4 text-right">Revenue (৳)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {analytics.popularProducts.map((item, idx) => (
                      <tr key={item.productId} className="hover:bg-[#FAFAFB]">
                        <td className="py-3 px-4 font-semibold text-[#6B7280] tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#111111]">
                          {item.name}
                        </td>
                        <td className="py-3 px-4 text-[#4B5563] text-[12px]">
                          {item.category}
                        </td>
                        <td className="py-3 px-4 text-[#4B5563] text-[12px]">
                          {item.hubName}
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-[#111111] tabular-nums">
                          {item.unitsSold}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#01233E] tabular-nums">
                          {formatTaka(item.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
