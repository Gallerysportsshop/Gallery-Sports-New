import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Calendar, Download, Plus, Search, Tag, Upload } from 'lucide-react';
import { formatTaka } from '../data/analyticsData';
import {
  ProductTableStatusFilter,
  computeProductTableMetrics,
  filterProductsForTable,
} from '../data/cmsDashboardLogic';
import {
  HubLocation,
  ShopCategoryMeta,
  ShopProduct,
  isProductInStock,
} from '../data/shopData';
import { SELVO_EASE } from './CmsMotionPrimitives';

export interface ShopifyProductsTableProps {
  products: ShopProduct[];
  categories: ShopCategoryMeta[];
  hubs: HubLocation[];
  brandName: string;
  onSelectProduct: (productId: string) => void;
  onAddProduct: () => void;
  onOpenCategories: () => void;
  onExportJson: () => void;
  onImportJson: () => void;
}

export function ShopifyProductsTable({
  products,
  categories,
  hubs,
  brandName,
  onSelectProduct,
  onAddProduct,
  onOpenCategories,
  onExportJson,
  onImportJson,
}: ShopifyProductsTableProps) {
  const prefersReducedMotion = useReducedMotion();
  const [statusFilter, setStatusFilter] = useState<ProductTableStatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [tableQuery, setTableQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const categoryLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      map.set(cat.id, cat.label);
    }
    return map;
  }, [categories]);

  const hubNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const hub of hubs) {
      map.set(hub.id, hub.name);
    }
    return map;
  }, [hubs]);

  const metrics = useMemo(() => computeProductTableMetrics(products), [products]);

  const visibleProducts = useMemo(
    () =>
      filterProductsForTable(products, {
        status: statusFilter,
        category: categoryFilter,
        query: tableQuery,
      }),
    [products, statusFilter, categoryFilter, tableQuery]
  );

  const visibleIdSet = useMemo(
    () => new Set(visibleProducts.map((p) => p.id)),
    [visibleProducts]
  );

  const activeSelectedCount = useMemo(
    () => selectedIds.filter((id) => visibleIdSet.has(id)).length,
    [selectedIds, visibleIdSet]
  );

  const allVisibleSelected =
    visibleProducts.length > 0 && activeSelectedCount === visibleProducts.length;

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIdSet.has(id)));
    } else {
      setSelectedIds((prev) => {
        const merged = new Set(prev);
        visibleProducts.forEach((p) => merged.add(p.id));
        return Array.from(merged);
      });
    }
  };

  const toggleRowSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const safeVendor = brandName.trim() || 'Gallery Sports';

  return (
    <motion.div
      data-testid="shopify-products-table-view"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, ease: SELVO_EASE }}
      className="space-y-4"
    >
      {/* Top Shopify Products Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Tag className="w-[18px] h-[18px] text-[#303030]" />
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            Products
          </h1>
          <span className="px-2 py-0.5 rounded-md bg-white border border-[#E3E3E3] text-[11.5px] font-medium text-[#616161] tabular-nums">
            {products.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="manage-categories-chip"
            onClick={onOpenCategories}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] cursor-pointer transition-colors"
          >
            <span>Categories ({categories.length})</span>
          </button>

          <button
            type="button"
            onClick={onImportJson}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#616161]" />
            <span>Import</span>
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#616161]" />
            <span>Export</span>
          </button>

          <button
            type="button"
            data-testid="add-product-btn"
            onClick={onAddProduct}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add product</span>
          </button>
        </div>
      </div>

      {/* Top 30-day Shopify Summary Bar */}
      <div className="rounded-[12px] border border-[#E3E3E3] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col md:flex-row md:items-center gap-3 md:gap-0">
        <div className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#303030] pb-2.5 border-b border-[#EAEAEA] md:pb-0 md:border-b-0 md:pr-5 md:border-r md:border-[#EAEAEA] shrink-0">
          <Calendar className="w-3.5 h-3.5 text-[#616161]" />
          <span>30 days</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-0 flex-1 w-full">
          <div className="md:px-6 md:border-r md:border-[#EAEAEA]">
            <p className="text-[12px] font-medium text-[#616161]">Catalog stock value</p>
            <p className="mt-0.5 text-[14px] font-semibold text-[#1A1A1A] tabular-nums">
              {formatTaka(metrics.estimatedStockValueTaka)}
              <span className="ml-2 text-[11.5px] font-normal text-[#616161]">
                ({metrics.totalInventoryUnits} units)
              </span>
            </p>
          </div>

          <div className="md:px-6 md:border-r md:border-[#EAEAEA]">
            <p className="text-[12px] font-medium text-[#616161]">In-stock products</p>
            <p className="mt-0.5 text-[14px] font-semibold text-[#1A1A1A] tabular-nums">
              {metrics.inStockCount} / {metrics.totalProducts}
              <span className="ml-2 text-[11.5px] font-normal text-[#616161]">
                ({metrics.outOfStockCount} stock out)
              </span>
            </p>
          </div>

          <div className="md:px-6">
            <p className="text-[12px] font-medium text-[#616161]">Featured products</p>
            <p className="mt-0.5 text-[14px] font-semibold text-[#1A1A1A] tabular-nums">
              {metrics.featuredCount} active
              <span className="ml-2 text-[11.5px] font-normal text-[#616161]">
                Landing slider
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Main White Shopify Products Table Card */}
      <div className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
        {/* Filter & Inline Search Bar */}
        <div className="px-3 py-2.5 border-b border-[#EAEAEA] flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-[8px] bg-[#F5F5F5] p-0.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'out-of-stock', label: 'Stock Out' },
                { id: 'featured', label: 'Featured' },
              ] as const
            ).map((tab) => {
              const selected = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`products-status-tab-${tab.id}`}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#616161] hover:text-[#1A1A1A]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="products-table-search-input"
              aria-label="Search and filter products"
              value={tableQuery}
              onChange={(e) => setTableQuery(e.target.value)}
              placeholder="Search and filter"
              className="w-full h-8 pl-8 pr-3 rounded-[8px] border border-[#E3E3E3] bg-[#FAFAFA] focus:bg-white text-[12.5px] text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]/25 focus:border-[#005BD3]"
            />
          </div>

          <select
            aria-label="Filter products by category"
            data-testid="products-table-category-filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-8 px-2.5 rounded-[8px] border border-[#E3E3E3] bg-white text-[12px] font-medium text-[#303030] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#005BD3]/25"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>

          {activeSelectedCount > 0 && (
            <div className="flex items-center gap-2 pl-2 border-l border-[#EAEAEA] text-[12px] text-[#303030]">
              <span className="font-medium tabular-nums">
                {activeSelectedCount} selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[#005BD3] hover:underline font-medium cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Product Rows Table */}
        {visibleProducts.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <p className="text-[14px] font-semibold text-[#1A1A1A]">
              No products match your filters
            </p>
            <p className="mt-1 text-[12.5px] text-[#616161]">
              Try clearing your search or switching back to All products.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setCategoryFilter('all');
                setTableQuery('');
              }}
              className="mt-3 inline-flex items-center h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12px] font-medium text-[#303030] cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                  <th scope="col" className="w-10 pl-3.5 pr-1 py-2.5">
                    <input
                      type="checkbox"
                      aria-label="Select all visible products"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      className="w-4 h-4 rounded border-[#BDBDBD] accent-[#1A1A1A] cursor-pointer align-middle"
                    />
                  </th>
                  <th scope="col" className="w-12 py-2.5">
                    <span className="sr-only">Thumbnail</span>
                  </th>
                  <th scope="col" className="min-w-[230px] py-2.5 pr-4 font-medium">
                    Product
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium">
                    Inventory
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium">
                    Category
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium">
                    Price
                  </th>
                  <th scope="col" className="py-2.5 px-3 font-medium">
                    Hub
                  </th>
                  <th scope="col" className="py-2.5 pl-3 pr-4 font-medium">
                    Vendor
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0] text-[13px] text-[#303030]">
                {visibleProducts.map((product) => {
                  const inStock = isProductInStock(product);
                  const isChecked = selectedIds.includes(product.id);
                  const variantCount = product.variants.length;
                  const categoryLabel =
                    categoryLabelMap.get(product.category) ?? product.category;
                  const hubLabel = product.hubId
                    ? hubNameMap.get(product.hubId) ?? product.hubId
                    : hubs[0]?.name ?? 'Dhaka Central Hub';

                  return (
                    <tr
                      key={product.id}
                      onClick={() => onSelectProduct(product.id)}
                      className={`transition-colors cursor-pointer ${
                        isChecked ? 'bg-[#F5F8FF]' : 'hover:bg-[#FAFAFA]'
                      }`}
                    >
                      <td
                        className="pl-3.5 pr-1 py-2.5 align-middle"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${product.name}`}
                          checked={isChecked}
                          onChange={() => toggleRowSelection(product.id)}
                          className="w-4 h-4 rounded border-[#BDBDBD] accent-[#1A1A1A] cursor-pointer align-middle"
                        />
                      </td>

                      <td className="py-2.5 pr-2 align-middle">
                        <div className="w-9 h-9 rounded-[6px] border border-[#E3E3E3] bg-[#F7F7F7] overflow-hidden flex items-center justify-center shrink-0">
                          {product.image ? (
                            <img
                              src={product.image}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className={`w-full h-full ${
                                product.imageFit === 'contain'
                                  ? 'object-contain p-0.5'
                                  : 'object-cover'
                              }`}
                            />
                          ) : (
                            <Tag className="w-4 h-4 text-[#8A8A8A]" />
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 pr-4 align-middle">
                        <button
                          type="button"
                          data-testid={`cms-card-product:${product.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectProduct(product.id);
                          }}
                          className="text-left font-medium text-[#1A1A1A] hover:text-[#005BD3] hover:underline cursor-pointer"
                        >
                          {product.name}
                        </button>
                        {product.featured && (
                          <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded bg-[#EEF4FF] text-[#005BD3] text-[10.5px] font-medium">
                            Featured
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 align-middle whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-[6px] text-[12px] font-medium ${
                            inStock
                              ? 'bg-[#D1F7C4] text-[#0B5D27]'
                              : 'bg-[#FDE2E1] text-[#8E1F1F]'
                          }`}
                        >
                          {inStock ? 'Active' : 'Out of stock'}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 align-middle">
                        <div className="space-y-0.5">
                          {!inStock ? (
                            <span className="block text-[#8E1F1F] font-medium tabular-nums whitespace-nowrap">
                              0 in stock · Out of stock
                            </span>
                          ) : typeof product.stock === 'number' ? (
                            <span className="block tabular-nums whitespace-nowrap">
                              <span className="text-[#303030] font-medium">
                                {product.stock} in stock
                              </span>
                            </span>
                          ) : (
                            <span className="block text-[#616161] whitespace-nowrap">
                              In stock
                            </span>
                          )}
                          {Array.isArray(product.variants) &&
                            product.variants.filter((v) => v.trim().length > 0).length > 0 && (
                              <span
                                data-testid={`product-sizes-${product.id}`}
                                className="block text-[11.5px] text-[#616161] leading-[1.35]"
                              >
                                Sizes:{' '}
                                {product.variants
                                  .map((v) => v.trim())
                                  .filter((v) => v.length > 0)
                                  .join(', ')}
                              </span>
                            )}
                          {variantCount === 0 && (
                            <span className="block text-[11.5px] text-[#8A8A8A]">
                              No size variants
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 align-middle whitespace-nowrap text-[#4A4A4A]">
                        {categoryLabel}
                      </td>

                      <td className="py-2.5 px-3 align-middle whitespace-nowrap font-medium text-[#1A1A1A] tabular-nums">
                        {formatTaka(product.price)}
                      </td>

                      <td className="py-2.5 px-3 align-middle whitespace-nowrap text-[#616161]">
                        {hubLabel}
                      </td>

                      <td className="py-2.5 pl-3 pr-4 align-middle whitespace-nowrap text-[#616161]">
                        {safeVendor}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}
