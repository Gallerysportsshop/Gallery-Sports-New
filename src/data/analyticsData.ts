import type { CustomerOrderRecord } from './orderStatusCore';
import type { HubLocation, ShopProduct } from './shopData';
import { resolveProductHub, resolveProductStock } from './shopData';

export interface RevenueDatePoint {
  dateLabel: string;
  revenue: number;
  orders: number;
}

export interface CategoryRevenuePoint {
  category: string;
  revenue: number;
  unitsSold: number;
}

export interface PopularProductStat {
  productId: string;
  name: string;
  shortName: string;
  category: string;
  revenue: number;
  unitsSold: number;
  hubName: string;
  stock: number | null;
}

export interface SalesAnalyticsSummary {
  totalRevenueTaka: number;
  totalOrders: number;
  totalUnitsSold: number;
  averageOrderValueTaka: number;
  revenueByDate: RevenueDatePoint[];
  revenueByCategory: CategoryRevenuePoint[];
  popularProducts: PopularProductStat[];
}

export function formatTaka(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `৳${safe.toLocaleString('en-US')}`;
}

export function formatOrderDateShort(
  rawDate: string | undefined,
  includeTime = false
): string {
  const trimmed = (rawDate ?? '').trim();
  if (!trimmed) return 'Recent';
  if (!/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(includeTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

export function computeSalesAnalytics(
  orders: CustomerOrderRecord[],
  products: ShopProduct[],
  hubs: HubLocation[]
): SalesAnalyticsSummary {
  const productById = new Map<string, ShopProduct>();
  products.forEach((p) => {
    productById.set(p.id, p);
  });

  let totalRevenueTaka = 0;
  let totalUnitsSold = 0;

  const dateMap = new Map<string, { revenue: number; orders: number }>();
  const categoryMap = new Map<string, { revenue: number; unitsSold: number }>();
  const productMap = new Map<
    string,
    {
      productId: string;
      name: string;
      category: string;
      revenue: number;
      unitsSold: number;
    }
  >();

  orders.forEach((order) => {
    const orderTotal = Math.max(0, Number(order.total) || 0);
    totalRevenueTaka += orderTotal;

    const dateKey = formatOrderDateShort(order.placedAt, false);
    const prevDate = dateMap.get(dateKey) ?? { revenue: 0, orders: 0 };
    dateMap.set(dateKey, {
      revenue: prevDate.revenue + orderTotal,
      orders: prevDate.orders + 1,
    });

    (order.items ?? []).forEach((item) => {
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const unitPrice = Math.max(0, Number(item.price) || 0);
      const lineRevenue = qty * unitPrice;
      totalUnitsSold += qty;

      const catKey = (item.category || 'general').toUpperCase();
      const prevCat = categoryMap.get(catKey) ?? { revenue: 0, unitsSold: 0 };
      categoryMap.set(catKey, {
        revenue: prevCat.revenue + lineRevenue,
        unitsSold: prevCat.unitsSold + qty,
      });

      const prevProd = productMap.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        category: catKey,
        revenue: 0,
        unitsSold: 0,
      };
      productMap.set(item.productId, {
        ...prevProd,
        revenue: prevProd.revenue + lineRevenue,
        unitsSold: prevProd.unitsSold + qty,
      });
    });
  });

  const revenueByDate: RevenueDatePoint[] = Array.from(dateMap.entries()).map(
    ([dateLabel, stat]) => ({
      dateLabel,
      revenue: Math.round(stat.revenue),
      orders: stat.orders,
    })
  );

  const revenueByCategory: CategoryRevenuePoint[] = Array.from(categoryMap.entries())
    .map(([category, stat]) => ({
      category,
      revenue: Math.round(stat.revenue),
      unitsSold: stat.unitsSold,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const popularProducts: PopularProductStat[] = Array.from(productMap.values())
    .sort((a, b) => {
      if (b.revenue !== a.revenue) return b.revenue - a.revenue;
      return b.unitsSold - a.unitsSold;
    })
    .map((entry) => {
      const catalogProduct = productById.get(entry.productId);
      const hub = catalogProduct ? resolveProductHub(catalogProduct, hubs) : null;
      const shortName =
        entry.name.length > 15 ? `${entry.name.slice(0, 13).trim()}..` : entry.name;
      return {
        productId: entry.productId,
        name: entry.name,
        shortName,
        category: entry.category,
        revenue: Math.round(entry.revenue),
        unitsSold: entry.unitsSold,
        hubName: hub ? hub.name : 'Unassigned Hub',
        stock: catalogProduct ? resolveProductStock(catalogProduct) : null,
      };
    });

  const totalOrders = orders.length;
  const averageOrderValueTaka =
    totalOrders > 0 ? Math.round(totalRevenueTaka / totalOrders) : 0;

  return {
    totalRevenueTaka: Math.round(totalRevenueTaka),
    totalOrders,
    totalUnitsSold,
    averageOrderValueTaka,
    revenueByDate,
    revenueByCategory,
    popularProducts,
  };
}
