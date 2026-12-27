import { FormEvent, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  Warehouse,
} from 'lucide-react';
import { createHubId, deleteHubFromContent, upsertHubInContent } from '../data/cmsData';
import {
  type InventoryTransferRecord,
  computePendingOutboundUnitsByProduct,
  getHubUnitsForProduct,
  getTotalUnitsForProduct,
  resolveDefaultPrimaryHubId,
  resolveProductSku,
  updateSingleHubStockForProduct,
  updateTotalStockForProduct,
} from '../data/inventoryWorkflowLogic';
import {
  DEFAULT_HUBS,
  type HubLocation,
  type ShopProduct,
  summarizeProductsByHub,
} from '../data/shopData';
import { SELVO_EASE } from './CmsMotionPrimitives';

type InventoryTabId = 'main' | 'hubs';
type StockHealthFilter = 'all' | 'low' | 'out';

interface CmsHubsPanelProps {
  hubs?: HubLocation[];
  products: ShopProduct[];
  categories?: { id: string; label: string }[];
  transfers?: InventoryTransferRecord[];
  onChangeHubsAndProducts: (nextHubs: HubLocation[], nextProducts: ShopProduct[]) => void;
  onAssignProductHub: (productId: string, nextHubId: string | undefined) => void;
  onEditProduct?: (productId: string) => void;
}

export function CmsHubsPanel({
  hubs,
  products,
  categories = [],
  transfers = [],
  onChangeHubsAndProducts,
  onAssignProductHub,
  onEditProduct,
}: CmsHubsPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const activeHubs = useMemo(
    () => (Array.isArray(hubs) && hubs.length > 0 ? hubs : DEFAULT_HUBS),
    [hubs]
  );

  const resolveCategoryLabel = (categoryId: string) => {
    const matched = categories.find((c) => c.id === categoryId)?.label;
    if (matched) return matched;
    if (categoryId === 'outdoor') return 'Indoor Games';
    if (categoryId === 'indoor') return 'Outdoor Games';
    if (categoryId === 'jersey') return 'Clothing';
    return categoryId;
  };

  const [activeTab, setActiveTab] = useState<InventoryTabId>('main');
  const [stockFilter, setStockFilter] = useState<StockHealthFilter>('all');
  const [mainSearchQuery, setMainSearchQuery] = useState('');

  const [selectedHubFilter, setSelectedHubFilter] = useState<string>('all');
  const [hubSearchQuery, setHubSearchQuery] = useState('');
  const [showAddHubForm, setShowAddHubForm] = useState(false);
  const [newHubName, setNewHubName] = useState('');
  const [newHubCity, setNewHubCity] = useState('');
  const [newHubAddress, setNewHubAddress] = useState('');

  const pendingReservedMap = useMemo(
    () => computePendingOutboundUnitsByProduct(transfers),
    [transfers]
  );

  const hubSummaries = useMemo(
    () => summarizeProductsByHub(products, activeHubs),
    [products, activeHubs]
  );

  const inventoryStats = useMemo(() => {
    let totalOnHand = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    for (const product of products) {
      const onHand = getTotalUnitsForProduct(product, activeHubs);
      totalOnHand += onHand;
      if (onHand <= 0) {
        outOfStockCount += 1;
      } else if (onHand <= 3) {
        lowStockCount += 1;
      }
    }
    return { totalOnHand, lowStockCount, outOfStockCount };
  }, [products, activeHubs]);

  const filteredMainRows = useMemo(() => {
    const q = mainSearchQuery.trim().toLowerCase();
    return products
      .map((product) => {
        const sku = resolveProductSku(product);
        const onHand = getTotalUnitsForProduct(product, activeHubs);
        const committed = pendingReservedMap[product.id] ?? 0;
        const available = Math.max(0, onHand - committed);
        const status: 'out' | 'low' | 'in' =
          onHand <= 0 ? 'out' : onHand <= 3 ? 'low' : 'in';
        return { product, sku, onHand, committed, available, status };
      })
      .filter((row) => {
        if (stockFilter === 'low' && row.status !== 'low') return false;
        if (stockFilter === 'out' && row.status !== 'out') return false;
        if (!q) return true;
        return (
          row.product.name.toLowerCase().includes(q) ||
          row.sku.toLowerCase().includes(q) ||
          row.product.category.toLowerCase().includes(q) ||
          resolveCategoryLabel(row.product.category).toLowerCase().includes(q) ||
          row.product.edition.toLowerCase().includes(q)
        );
      });
  }, [products, activeHubs, pendingReservedMap, stockFilter, mainSearchQuery, categories]);

  const filteredHubProducts = useMemo(() => {
    const q = hubSearchQuery.trim().toLowerCase();
    const knownIds = new Set(activeHubs.map((h) => h.id));

    return products.filter((product) => {
      if (selectedHubFilter === 'unassigned') {
        const hasKnownHubUnits = activeHubs.some(
          (h) => getHubUnitsForProduct(product, h.id, activeHubs) > 0
        );
        const hasKnownPrimary = Boolean(product.hubId && knownIds.has(product.hubId));
        if (hasKnownHubUnits || hasKnownPrimary) return false;
      } else if (selectedHubFilter !== 'all') {
        const unitsInHub = getHubUnitsForProduct(product, selectedHubFilter, activeHubs);
        if (unitsInHub <= 0 && product.hubId !== selectedHubFilter) return false;
      }

      if (!q) return true;
      const sku = resolveProductSku(product);
      const matchingHub = activeHubs.some(
        (h) =>
          (getHubUnitsForProduct(product, h.id, activeHubs) > 0 || product.hubId === h.id) &&
          (h.name.toLowerCase().includes(q) || h.city.toLowerCase().includes(q))
      );
      return (
        product.name.toLowerCase().includes(q) ||
        sku.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        resolveCategoryLabel(product.category).toLowerCase().includes(q) ||
        matchingHub
      );
    });
  }, [products, activeHubs, selectedHubFilter, hubSearchQuery, categories]);

  const handleUpdateMainStock = (productId: string, nextUnits: number) => {
    const nextProducts = products.map((product) =>
      product.id === productId
        ? updateTotalStockForProduct(product, nextUnits, activeHubs)
        : product
    );
    onChangeHubsAndProducts(activeHubs, nextProducts);
  };

  const handleUpdateProductSku = (productId: string, nextSku: string) => {
    const nextProducts = products.map((product) =>
      product.id === productId
        ? { ...product, sku: nextSku.trim() || undefined }
        : product
    );
    onChangeHubsAndProducts(activeHubs, nextProducts);
  };

  const handleUpdateSingleHubUnits = (
    productId: string,
    hubId: string,
    nextUnits: number
  ) => {
    const nextProducts = products.map((product) =>
      product.id === productId
        ? updateSingleHubStockForProduct(product, hubId, nextUnits, activeHubs)
        : product
    );
    onChangeHubsAndProducts(activeHubs, nextProducts);
  };

  const handleAddHub = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = newHubName.trim();
    if (!cleanName) return;
    const newHub: HubLocation = {
      id: createHubId(cleanName, activeHubs),
      name: cleanName,
      city: newHubCity.trim() || 'Dhaka',
      address: newHubAddress.trim() || undefined,
    };
    const nextHubs = upsertHubInContent(activeHubs, newHub);
    onChangeHubsAndProducts(nextHubs, products);
    setNewHubName('');
    setNewHubCity('');
    setNewHubAddress('');
    setShowAddHubForm(false);
  };

  const handleDeleteHub = (hubId: string) => {
    const result = deleteHubFromContent(activeHubs, products, hubId);
    onChangeHubsAndProducts(result.hubs, result.products);
    if (selectedHubFilter === hubId) {
      setSelectedHubFilter('all');
    }
  };

  return (
    <div className="space-y-4" data-testid="cms-hubs-panel">
      {/* Header + Summary Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A] flex items-center gap-2">
            <Warehouse className="w-[18px] h-[18px] text-[#303030]" />
            <span>Inventory and Hubs</span>
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#616161]">
            Manage storewide SKU stock quantities and hub-by-hub inventory distribution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-[10px] bg-white border border-[#E3E3E3] px-3 py-1.5 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[10.5px] text-[#616161]">Total On Hand</p>
            <p
              data-testid="inventory-total-units-stat"
              className="text-[14.5px] font-semibold text-[#1A1A1A] tabular-nums"
            >
              {inventoryStats.totalOnHand} units
            </p>
          </div>
          <div className="rounded-[10px] bg-white border border-[#E3E3E3] px-3 py-1.5 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[10.5px] text-[#616161]">Low / Out</p>
            <p className="text-[14.5px] font-semibold text-[#8E1F1F] tabular-nums">
              {inventoryStats.lowStockCount} / {inventoryStats.outOfStockCount}
            </p>
          </div>
          <div className="rounded-[10px] bg-[#E3F5EE] border border-[#B7E1D2] px-3 py-1.5 text-center">
            <p className="text-[10.5px] text-[#008060]">Active Hubs</p>
            <p className="text-[14.5px] font-semibold text-[#008060] tabular-nums">
              {activeHubs.length}
            </p>
          </div>
        </div>
      </div>

      {/* 2-Tab Bar: Main Inventory | Hubs Breakdown */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Inventory and Hubs views"
          className="inline-flex items-center rounded-[10px] bg-white border border-[#E3E3E3] p-1 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'main'}
            data-testid="inventory-tab-main"
            onClick={() => setActiveTab('main')}
            className={`px-3.5 py-1.5 rounded-[7px] text-[12.5px] font-medium transition-colors cursor-pointer ${
              activeTab === 'main'
                ? 'bg-[#1A1A1A] text-white'
                : 'text-[#616161] hover:text-[#1A1A1A]'
            }`}
          >
            Main Inventory
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'hubs'}
            data-testid="inventory-tab-hubs"
            onClick={() => setActiveTab('hubs')}
            className={`px-3.5 py-1.5 rounded-[7px] text-[12.5px] font-medium transition-colors cursor-pointer ${
              activeTab === 'hubs'
                ? 'bg-[#1A1A1A] text-white'
                : 'text-[#616161] hover:text-[#1A1A1A]'
            }`}
          >
            Hubs Breakdown
          </button>
        </div>

        {activeTab === 'hubs' && (
          <button
            type="button"
            data-testid="toggle-add-hub-btn"
            onClick={() => setShowAddHubForm((v) => !v)}
            className="h-8 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddHubForm ? 'Close Add Hub' : 'Add Hub'}</span>
          </button>
        )}
      </div>

      {/* TAB 1: MAIN INVENTORY */}
      {activeTab === 'main' ? (
        <div
          data-testid="inventory-main-panel"
          className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-[#EAEAEA] flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-[8px] bg-[#F5F5F5] p-0.5">
              {(
                [
                  { id: 'all', label: `All (${products.length})` },
                  { id: 'low', label: `Low Stock (${inventoryStats.lowStockCount})` },
                  { id: 'out', label: `Out of Stock (${inventoryStats.outOfStockCount})` },
                ] as const
              ).map((tab) => {
                const selected = stockFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`main-inventory-filter-${tab.id}`}
                    onClick={() => setStockFilter(tab.id)}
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

            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="main-inventory-search"
                aria-label="Search main inventory by product name or SKU"
                value={mainSearchQuery}
                onChange={(e) => setMainSearchQuery(e.target.value)}
                placeholder="Search products or SKU..."
                className="w-full h-8 pl-8 pr-3 rounded-[8px] border border-[#E3E3E3] bg-[#FAFAFA] focus:bg-white text-[12.5px] text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]/25 focus:border-[#005BD3]"
              />
            </div>
          </div>

          {filteredMainRows.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <Package className="w-7 h-7 text-[#8A8A8A] mx-auto mb-2" />
              <p className="text-[14px] font-semibold text-[#1A1A1A]">
                No inventory items match your filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setStockFilter('all');
                  setMainSearchQuery('');
                }}
                className="mt-2.5 h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[12px] font-medium text-[#303030] cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div>
              <div className="hidden md:grid md:grid-cols-[minmax(220px,2fr)_140px_105px_120px_80px_140px] items-center gap-3 bg-[#F7F7F7] border-b border-[#EAEAEA] px-4 py-2.5 text-[12px] font-medium text-[#616161]">
                <span>Product</span>
                <span>SKU</span>
                <span>Status</span>
                <span>Available</span>
                <span>On hand</span>
                <span>Quick adjust</span>
              </div>
              <div className="divide-y divide-[#F0F0F0] text-[13px] text-[#303030]">
                {filteredMainRows.map(({ product, sku, onHand, committed, available, status }) => (
                  <div
                    key={product.id}
                    data-testid={`main-inventory-row-${product.id}`}
                    className="px-3.5 sm:px-4 py-3 grid grid-cols-1 md:grid-cols-[minmax(220px,2fr)_140px_105px_120px_80px_140px] items-start md:items-center gap-2.5 md:gap-3 hover:bg-[#FAFAFA] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={product.image}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-[6px] border border-[#E3E3E3] bg-[#F7F7F7] object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        {onEditProduct ? (
                          <button
                            type="button"
                            onClick={() => onEditProduct(product.id)}
                            className="font-medium text-[#1A1A1A] hover:text-[#005BD3] hover:underline text-left cursor-pointer"
                          >
                            {product.name}
                          </button>
                        ) : (
                          <p className="font-medium text-[#1A1A1A]">{product.name}</p>
                        )}
                        <p className="text-[11.5px] text-[#616161]">
                          ৳{product.price} · {product.variants.join(', ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:block gap-2">
                      <span className="md:hidden text-[11px] font-medium text-[#616161]">SKU</span>
                      <input
                        type="text"
                        aria-label={`SKU for ${product.name}`}
                        data-testid={`main-inventory-sku-${product.id}`}
                        value={product.sku ?? sku}
                        onChange={(e) => handleUpdateProductSku(product.id, e.target.value)}
                        className="w-36 md:w-full h-7 px-2 rounded-[6px] border border-[#E3E3E3] bg-[#FAFAFA] focus:bg-white text-[11.5px] font-mono text-[#303030] focus:outline-none focus:ring-2 focus:ring-[#005BD3]/25"
                      />
                    </div>

                    <div className="flex items-center justify-between md:block gap-2 whitespace-nowrap">
                      <span className="md:hidden text-[11px] font-medium text-[#616161]">
                        Status
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-[6px] text-[11.5px] font-medium ${
                          status === 'in'
                            ? 'bg-[#D1F7C4] text-[#0B5D27]'
                            : status === 'low'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#FDE2E1] text-[#8E1F1F]'
                        }`}
                      >
                        {status === 'in'
                          ? 'In Stock'
                          : status === 'low'
                          ? 'Low Stock'
                          : 'Out of Stock'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between md:block gap-2 tabular-nums">
                      <span className="md:hidden text-[11px] font-medium text-[#616161]">
                        Available
                      </span>
                      <div>
                        <span className="font-semibold text-[#1A1A1A]">{available}</span>
                        {committed > 0 && (
                          <span className="ml-1.5 text-[11px] text-[#616161]">
                            ({committed} in transfer)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:block gap-2 font-semibold text-[#1A1A1A] tabular-nums">
                      <span className="md:hidden text-[11px] font-medium text-[#616161]">
                        On hand
                      </span>
                      <span data-testid={`main-inventory-onhand-${product.id}`}>{onHand}</span>
                    </div>

                    <div className="flex items-center justify-between md:justify-start gap-2">
                      <span className="md:hidden text-[11px] font-medium text-[#616161]">
                        Adjust stock
                      </span>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Decrease stock for ${product.name}`}
                          onClick={() => handleUpdateMainStock(product.id, Math.max(0, onHand - 1))}
                          className="w-7 h-7 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] flex items-center justify-center text-[#303030] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          aria-label={`On hand stock for ${product.name}`}
                          data-testid={`main-inventory-qty-input-${product.id}`}
                          value={onHand}
                          onChange={(e) =>
                            handleUpdateMainStock(product.id, Number(e.target.value))
                          }
                          className="w-16 h-7 px-2 rounded-[6px] border border-[#D4D4D4] bg-white text-center text-[12.5px] font-medium text-[#1A1A1A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005BD3]/25"
                        />
                        <button
                          type="button"
                          aria-label={`Increase stock for ${product.name}`}
                          onClick={() => handleUpdateMainStock(product.id, onHand + 1)}
                          className="w-7 h-7 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] flex items-center justify-center text-[#303030] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* TAB 2: HUBS BREAKDOWN */
        <div data-testid="inventory-hubs-breakdown" className="space-y-4">
          {showAddHubForm && (
            <form
              onSubmit={handleAddHub}
              className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-[#1A1A1A]">
                  Add Storage / Fulfillment Hub
                </h3>
                <span className="text-[11.5px] text-[#616161]">
                  Assign stock units below or receive POs into this hub
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  data-testid="cms-new-hub-name"
                  placeholder="Hub Name (e.g. Merul Badda Hub)"
                  value={newHubName}
                  onChange={(e) => setNewHubName(e.target.value)}
                  required
                  className="h-9 rounded-[8px] border border-[#D4D4D4] bg-white px-3 text-[13px] text-[#303030] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
                <input
                  type="text"
                  data-testid="cms-new-hub-city"
                  placeholder="City (e.g. Dhaka)"
                  value={newHubCity}
                  onChange={(e) => setNewHubCity(e.target.value)}
                  className="h-9 rounded-[8px] border border-[#D4D4D4] bg-white px-3 text-[13px] text-[#303030] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
                <input
                  type="text"
                  data-testid="cms-new-hub-address"
                  placeholder="Dispatch Area / Note (optional)"
                  value={newHubAddress}
                  onChange={(e) => setNewHubAddress(e.target.value)}
                  className="h-9 rounded-[8px] border border-[#D4D4D4] bg-white px-3 text-[13px] text-[#303030] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
                <button
                  type="submit"
                  data-testid="cms-add-hub-btn"
                  className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Hub</span>
                </button>
              </div>
            </form>
          )}

          {/* Hub Filter Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {hubSummaries.map((summary, idx) => {
              const isSelected = selectedHubFilter === summary.hubId;
              return (
                <motion.div
                  key={summary.hubId}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.3, delay: idx * 0.035, ease: SELVO_EASE }
                  }
                  data-testid={`cms-hub-card-${summary.hubId}`}
                  className={`rounded-[12px] border p-4 transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${
                    isSelected
                      ? 'border-[#008060] bg-[#E3F5EE]'
                      : 'border-[#E3E3E3] bg-white hover:bg-[#FAFAFA]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedHubFilter(isSelected ? 'all' : summary.hubId)
                      }
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#6B7280]">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{summary.city}</span>
                      </div>
                      <p className="mt-1 text-[14.5px] font-semibold text-[#111827] truncate">
                        {summary.hubName}
                      </p>
                      {summary.address && (
                        <p className="text-[11.5px] text-[#6B7280] truncate">
                          {summary.address}
                        </p>
                      )}
                    </button>

                    {!summary.isUnassigned && (
                      <button
                        type="button"
                        aria-label={`Remove ${summary.hubName}`}
                        onClick={() => handleDeleteHub(summary.hubId)}
                        className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedHubFilter(isSelected ? 'all' : summary.hubId)
                    }
                    className="mt-3 pt-2.5 border-t border-[#EAECEF] w-full flex items-center justify-between text-[12px] cursor-pointer"
                  >
                    <span className="text-[#4B5563] font-medium tabular-nums">
                      {summary.productCount} product{summary.productCount === 1 ? '' : 's'}
                    </span>
                    <span className="text-[#111827] font-semibold tabular-nums">
                      {summary.totalUnits} units
                      {summary.outOfStockCount > 0 ? ` · ${summary.outOfStockCount} out` : ''}
                    </span>
                  </button>
                </motion.div>
              );
            })}
          </div>

          {/* Search & Hub Filter Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-[420px]">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="cms-hub-search"
                placeholder="Filter by product, SKU, category, or hub..."
                value={hubSearchQuery}
                onChange={(e) => setHubSearchQuery(e.target.value)}
                className="w-full h-9 pl-9 pr-3.5 rounded-[10px] bg-white border border-[#E3E3E3] text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111827]/15"
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="cms-hub-filter-select"
                className="text-[12px] font-medium text-[#4B5563]"
              >
                Hub View:
              </label>
              <select
                id="cms-hub-filter-select"
                data-testid="cms-hub-filter-select"
                value={selectedHubFilter}
                onChange={(e) => setSelectedHubFilter(e.target.value)}
                className="h-9 px-3 rounded-[10px] border border-[#E3E3E3] bg-white text-[12.5px] font-medium text-[#111827] cursor-pointer"
              >
                <option value="all">All Hubs ({products.length})</option>
                {activeHubs.map((hub) => {
                  const count =
                    hubSummaries.find((s) => s.hubId === hub.id)?.productCount ?? 0;
                  return (
                    <option key={hub.id} value={hub.id}>
                      {hub.name} ({count})
                    </option>
                  );
                })}
                <option value="unassigned">
                  Unassigned Hub (
                  {hubSummaries.find((s) => s.hubId === 'unassigned')?.productCount ?? 0})
                </option>
              </select>
            </div>
          </div>

          {/* Hub Breakdown Table */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
            {filteredHubProducts.length === 0 ? (
              <div className="py-12 text-center">
                <Package className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2" />
                <p className="text-[14.5px] font-medium text-[#111827]">
                  No products stored in this hub view
                </p>
                <p className="mt-1 text-[12.5px] text-[#6B7280]">
                  Switch to &ldquo;All Hubs&rdquo;, receive a Purchase Order, or transfer stock here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px] min-w-[780px]">
                  <thead>
                    <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                      <th className="py-2.5 px-4 font-medium">Product</th>
                      <th className="py-2.5 px-3 font-medium">SKU</th>
                      <th className="py-2.5 px-3 font-medium">Hub Distribution</th>
                      <th className="py-2.5 px-3 font-medium">
                        {selectedHubFilter !== 'all' && selectedHubFilter !== 'unassigned'
                          ? `${activeHubs.find((h) => h.id === selectedHubFilter)?.name ?? 'Hub'} Units`
                          : 'Total Units'}
                      </th>
                      <th className="py-2.5 px-4 font-medium">Primary Hub</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0F0]">
                    {filteredHubProducts.map((product) => {
                      const sku = resolveProductSku(product);
                      const primaryHubId = resolveDefaultPrimaryHubId(product, activeHubs);
                      const activeHubForEdit =
                        selectedHubFilter !== 'all' && selectedHubFilter !== 'unassigned'
                          ? selectedHubFilter
                          : primaryHubId;
                      const activeHubUnits = getHubUnitsForProduct(
                        product,
                        activeHubForEdit,
                        activeHubs
                      );
                      const totalUnits = getTotalUnitsForProduct(product, activeHubs);

                      const distributionList = activeHubs
                        .map((h) => ({
                          hub: h,
                          units: getHubUnitsForProduct(product, h.id, activeHubs),
                        }))
                        .filter((entry) => entry.units > 0 || product.hubId === entry.hub.id);

                      return (
                        <tr
                          key={product.id}
                          data-testid={`cms-hub-product-row-${product.id}`}
                          className="hover:bg-[#FAFAFA] transition-colors"
                        >
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={product.image}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-[6px] object-cover border border-[#E3E3E3] shrink-0 bg-[#F7F7F7]"
                              />
                              <div className="min-w-0">
                                {onEditProduct ? (
                                  <button
                                    type="button"
                                    onClick={() => onEditProduct(product.id)}
                                    className="font-medium text-[#1A1A1A] hover:text-[#005BD3] hover:underline text-left cursor-pointer"
                                  >
                                    {product.name}
                                  </button>
                                ) : (
                                  <p className="font-medium text-[#1A1A1A]">{product.name}</p>
                                )}
                                <p className="text-[11.5px] text-[#616161]">
                                  {resolveCategoryLabel(product.category)} · ৳{product.price}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-2.5 px-3 font-mono text-[11.5px] text-[#4A4A4A]">
                            {sku}
                          </td>

                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap gap-1.5">
                              {distributionList.length === 0 ? (
                                <span className="text-[12px] text-[#8A8A8A]">Unassigned</span>
                              ) : (
                                distributionList.map(({ hub, units }) => (
                                  <span
                                    key={hub.id}
                                    data-testid={`hub-pill-${product.id}-${hub.id}`}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[11.5px] font-medium ${
                                      units > 0
                                        ? 'bg-[#F3F4F6] text-[#1A1A1A] border border-[#E5E7EB]'
                                        : 'bg-[#FDE2E1] text-[#8E1F1F]'
                                    }`}
                                  >
                                    <span>{hub.name}:</span>
                                    <strong className="tabular-nums">{units}</strong>
                                  </span>
                                ))
                              )}
                            </div>
                          </td>

                          <td className="py-2.5 px-3">
                            <div className="inline-flex items-center gap-2">
                              <input
                                type="number"
                                min={0}
                                step={1}
                                aria-label={`Hub stock units for ${product.name}`}
                                data-testid={`hub-units-input-${product.id}`}
                                value={activeHubUnits}
                                onChange={(e) =>
                                  handleUpdateSingleHubUnits(
                                    product.id,
                                    activeHubForEdit,
                                    Number(e.target.value)
                                  )
                                }
                                className="w-16 h-7 px-2 rounded-[6px] border border-[#D4D4D4] bg-white text-center text-[12.5px] font-medium text-[#1A1A1A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005BD3]/25"
                              />
                              <span className="text-[11.5px] text-[#616161] tabular-nums">
                                / {totalUnits} total
                              </span>
                            </div>
                          </td>

                          <td className="py-2.5 px-4">
                            <select
                              aria-label={`Assign primary hub for ${product.name}`}
                              data-testid={`cms-hub-row-select-${product.id}`}
                              value={
                                product.hubId && activeHubs.some((h) => h.id === product.hubId)
                                  ? product.hubId
                                  : ''
                              }
                              onChange={(e) =>
                                onAssignProductHub(
                                  product.id,
                                  e.target.value ? e.target.value : undefined
                                )
                              }
                              className="h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] font-medium text-[#1A1A1A] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#005BD3]/25"
                            >
                              <option value="">Unassigned Hub</option>
                              {activeHubs.map((hub) => (
                                <option key={hub.id} value={hub.id}>
                                  {hub.name} ({hub.city})
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
