import {
  type ShopCategoryId,
  type ShopCategoryMeta,
  type ShopProduct,
  type SortOption,
  expandSearchTerms,
  formatTakaPrice,
  isProductInStock,
} from './shopData';

export interface CatalogPriceBounds {
  min: number;
  max: number;
}

export interface ShopFilterState {
  categories: ShopCategoryId[];
  inStockOnly: boolean;
  sizes: string[];
  priceMin: number;
  priceMax: number;
  sortBy: SortOption;
  searchQuery: string;
}

export interface CollectionFilterOption {
  id: ShopCategoryId | 'all';
  label: string;
  count: number;
}

export interface SizeFilterOption {
  size: string;
  count: number;
}

export type ActiveFilterChip =
  | { key: string; label: string; kind: 'category'; value: ShopCategoryId }
  | { key: string; label: string; kind: 'inStock' }
  | { key: string; label: string; kind: 'size'; value: string }
  | { key: string; label: string; kind: 'price' }
  | { key: string; label: string; kind: 'search' };

export const SIDEBAR_COLLECTION_ORDER: readonly ShopCategoryId[] = [
  'clothing',
  'outdoor',
  'outdoor-games',
];

export const SIDEBAR_SIZE_OPTIONS: readonly string[] = ['L', 'XL', 'XXL'];

/**
 * Returns every positive numeric price attached to a product (base price + variant prices).
 */
export function getProductPriceValues(product: Pick<ShopProduct, 'price' | 'variantPrices'>): number[] {
  const values: number[] = [];
  if (typeof product.price === 'number' && Number.isFinite(product.price) && product.price >= 0) {
    values.push(product.price);
  }
  if (product.variantPrices) {
    for (const val of Object.values(product.variantPrices)) {
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        values.push(val);
      }
    }
  }
  return values.length > 0 ? values : [0];
}

/**
 * Computes real lowest and highest product prices across the full catalog (including variant prices).
 */
export function getCatalogPriceBounds(
  products: readonly Pick<ShopProduct, 'price' | 'variantPrices'>[]
): CatalogPriceBounds {
  let min = Infinity;
  let max = -Infinity;
  for (const product of products) {
    for (const price of getProductPriceValues(product)) {
      if (price < min) min = price;
      if (price > max) max = price;
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { min: 0, max: 0 };
  }
  return {
    min: Math.floor(min),
    max: Math.ceil(max),
  };
}

/**
 * Returns collection options in exact Shopify sidebar order:
 * All Products, Clothing, Indoor Games, Outdoor Games.
 */
export function getOrderedCollectionOptions(
  categories: readonly ShopCategoryMeta[],
  products: readonly ShopProduct[]
): CollectionFilterOption[] {
  const byId = new Map<ShopCategoryId, ShopCategoryMeta>();
  for (const cat of categories) {
    byId.set(cat.id, cat);
  }

  const orderedIds: ShopCategoryId[] = [];
  for (const id of SIDEBAR_COLLECTION_ORDER) {
    if (byId.has(id)) orderedIds.push(id);
  }
  for (const cat of categories) {
    if (!orderedIds.includes(cat.id)) orderedIds.push(cat.id);
  }

  return [
    {
      id: 'all',
      label: 'All Products',
      count: products.length,
    },
    ...orderedIds.map((id) => ({
      id,
      label: byId.get(id)?.label ?? id,
      count: products.filter((p) => p.category === id).length,
    })),
  ];
}

export function getSizeOptionCounts(products: readonly ShopProduct[]): SizeFilterOption[] {
  return SIDEBAR_SIZE_OPTIONS.map((size) => {
    const normalized = size.toLowerCase();
    const count = products.filter((p) =>
      p.variants.some((v) => v.trim().toLowerCase() === normalized)
    ).length;
    return { size, count };
  });
}

export function clampPriceRange(
  nextMin: number,
  nextMax: number,
  bounds: CatalogPriceBounds
): { min: number; max: number } {
  const safeMinBound = bounds.min;
  const safeMaxBound = Math.max(bounds.min, bounds.max);
  const clampedMin = Math.min(safeMaxBound, Math.max(safeMinBound, Math.round(nextMin)));
  const clampedMax = Math.min(safeMaxBound, Math.max(safeMinBound, Math.round(nextMax)));
  if (clampedMin > clampedMax) {
    return { min: clampedMax, max: clampedMin };
  }
  return { min: clampedMin, max: clampedMax };
}

export function isPriceFilterActive(
  state: Pick<ShopFilterState, 'priceMin' | 'priceMax'>,
  bounds: CatalogPriceBounds
): boolean {
  return state.priceMin > bounds.min || state.priceMax < bounds.max;
}

export function productMatchesPriceBounds(
  product: Pick<ShopProduct, 'price' | 'variantPrices'>,
  minPrice: number,
  maxPrice: number
): boolean {
  const values = getProductPriceValues(product);
  return values.some((price) => price >= minPrice && price <= maxPrice);
}

/**
 * Applies Collection, Availability, Size, Price Range, silent Bangla/Banglish Search synonyms,
 * and global Price Sort across ALL products in a single list.
 */
export function applyShopFilters(
  products: readonly ShopProduct[],
  state: ShopFilterState,
  bounds: CatalogPriceBounds
): ShopProduct[] {
  const expandedTerms = expandSearchTerms(state.searchQuery);
  const hasCategoryFilter = state.categories.length > 0;
  const hasSizeFilter = state.sizes.length > 0;
  const normalizedSizes = state.sizes.map((s) => s.trim().toLowerCase());
  const hasPriceFilter = isPriceFilterActive(state, bounds);

  const filtered = products.filter((product) => {
    if (hasCategoryFilter && !state.categories.includes(product.category)) {
      return false;
    }

    if (state.inStockOnly && !isProductInStock(product)) {
      return false;
    }

    if (hasSizeFilter) {
      const productMatchesSize = product.variants.some((v) =>
        normalizedSizes.includes(v.trim().toLowerCase())
      );
      if (!productMatchesSize) return false;
    }

    if (hasPriceFilter && !productMatchesPriceBounds(product, state.priceMin, state.priceMax)) {
      return false;
    }

    if (expandedTerms.length > 0) {
      const searchable = `${product.name} ${product.edition} ${product.description} ${product.category}`.toLowerCase();
      if (!expandedTerms.some((term) => searchable.includes(term))) {
        return false;
      }
    }

    return true;
  });

  if (state.sortBy === 'price-asc') {
    return [...filtered].sort((a, b) => a.price - b.price);
  }
  if (state.sortBy === 'price-desc') {
    return [...filtered].sort((a, b) => b.price - a.price);
  }
  return filtered;
}

export function buildActiveFilterChips(
  state: ShopFilterState,
  bounds: CatalogPriceBounds,
  categories: readonly ShopCategoryMeta[]
): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  for (const catId of state.categories) {
    const label = categories.find((c) => c.id === catId)?.label ?? catId;
    chips.push({
      key: `cat-${catId}`,
      label,
      kind: 'category',
      value: catId,
    });
  }

  if (state.inStockOnly) {
    chips.push({
      key: 'in-stock',
      label: 'In stock only',
      kind: 'inStock',
    });
  }

  for (const size of state.sizes) {
    chips.push({
      key: `size-${size}`,
      label: `Size: ${size}`,
      kind: 'size',
      value: size,
    });
  }

  if (isPriceFilterActive(state, bounds)) {
    chips.push({
      key: 'price-range',
      label: `${formatTakaPrice(state.priceMin)} – ${formatTakaPrice(state.priceMax)}`,
      kind: 'price',
    });
  }

  const trimmedQuery = state.searchQuery.trim();
  if (trimmedQuery) {
    chips.push({
      key: 'search-query',
      label: `Search: ${trimmedQuery}`,
      kind: 'search',
    });
  }

  return chips;
}

export function countActiveFilters(
  state: ShopFilterState,
  bounds: CatalogPriceBounds
): number {
  let count = state.categories.length + state.sizes.length;
  if (state.inStockOnly) count += 1;
  if (isPriceFilterActive(state, bounds)) count += 1;
  if (state.searchQuery.trim()) count += 1;
  return count;
}
