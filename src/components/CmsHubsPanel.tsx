import { FormEvent, useMemo, useState } from 'react';
import {
  MapPin,
  Package,
  Plus,
  Search,
  Trash2,
  Warehouse,
} from 'lucide-react';
import { createHubId, deleteHubFromContent, upsertHubInContent } from '../data/cmsData';
import {
  DEFAULT_HUBS,
  type HubLocation,
  type ShopProduct,
  isProductInStock,
  resolveProductHub,
  resolveProductStock,
  summarizeProductsByHub,
} from '../data/shopData';

interface CmsHubsPanelProps {
  hubs?: HubLocation[];
  products: ShopProduct[];
  onChangeHubsAndProducts: (nextHubs: HubLocation[], nextProducts: ShopProduct[]) => void;
  onAssignProductHub: (productId: string, nextHubId: string | undefined) => void;
  onEditProduct?: (productId: string) => void;
}

export function CmsHubsPanel({
  hubs,
  products,
  onChangeHubsAndProducts,
  onAssignProductHub,
  onEditProduct,
}: CmsHubsPanelProps) {
  const activeHubs = useMemo(
    () => (Array.isArray(hubs) && hubs.length > 0 ? hubs : DEFAULT_HUBS),
    [hubs]
  );

  const [selectedHubFilter, setSelectedHubFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [newHubName, setNewHubName] = useState('');
  const [newHubCity, setNewHubCity] = useState('');
  const [newHubAddress, setNewHubAddress] = useState('');

  const hubSummaries = useMemo(
    () => summarizeProductsByHub(products, activeHubs),
    [products, activeHubs]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const knownIds = new Set(activeHubs.map((h) => h.id));

    return products.filter((product) => {
      if (selectedHubFilter === 'unassigned') {
        if (product.hubId && knownIds.has(product.hubId)) return false;
      } else if (selectedHubFilter !== 'all') {
        if (product.hubId !== selectedHubFilter) return false;
      }

      if (!q) return true;
      const hub = resolveProductHub(product, activeHubs);
      return (
        product.name.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        (hub?.name.toLowerCase().includes(q) ?? false) ||
        (hub?.city.toLowerCase().includes(q) ?? false)
      );
    });
  }, [products, activeHubs, selectedHubFilter, searchQuery]);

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
  };

  const handleDeleteHub = (hubId: string) => {
    const result = deleteHubFromContent(activeHubs, products, hubId);
    onChangeHubsAndProducts(result.hubs, result.products);
    if (selectedHubFilter === hubId) {
      setSelectedHubFilter('all');
    }
  };

  const assignedCount = products.filter(
    (p) => p.hubId && activeHubs.some((h) => h.id === p.hubId)
  ).length;

  return (
    <div className="space-y-6 pt-2" data-testid="cms-hubs-panel">
      {/* Header Banner */}
      <div className="rounded-2xl border border-black/[0.08] bg-[#FAFAFB] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-[560px]">
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#01233E]">
            <Warehouse className="w-4 h-4" />
            <span>Admin Inventory Control</span>
          </div>
          <h2 className="mt-1 text-[18px] font-semibold tracking-[-0.02em] text-[#111111]">
            Hub Locations &amp; Product Monitor
          </h2>
          <p className="mt-1 text-[13px] text-[#4B5563]">
            Monitor exactly which hub holds each product and track available stock units across fulfillment centers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl bg-white border border-black/[0.07] px-3.5 py-2 text-center">
            <p className="text-[11px] text-[#6B7280]">Active Hubs</p>
            <p className="text-[17px] font-semibold text-[#111111] tabular-nums">
              {activeHubs.length}
            </p>
          </div>
          <div className="rounded-xl bg-white border border-black/[0.07] px-3.5 py-2 text-center">
            <p className="text-[11px] text-[#6B7280]">Assigned Gear</p>
            <p className="text-[17px] font-semibold text-[#16A34A] tabular-nums">
              {assignedCount}/{products.length}
            </p>
          </div>
        </div>
      </div>

      {/* Add Hub Form */}
      <form
        onSubmit={handleAddHub}
        className="rounded-2xl border border-black/[0.08] bg-white p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-[#111111]">
            Add Storage / Fulfillment Hub
          </h3>
          <span className="text-[11.5px] text-[#6B7280]">
            Assign products below to monitor per-hub inventory
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            data-testid="cms-new-hub-name"
            placeholder="Hub Name (e.g. Mirpur Hub)"
            value={newHubName}
            onChange={(e) => setNewHubName(e.target.value)}
            required
            className="h-9 rounded-lg border border-black/[0.1] bg-[#FAFAFB] px-3 text-[13px] text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-black/15"
          />
          <input
            type="text"
            data-testid="cms-new-hub-city"
            placeholder="City (e.g. Dhaka)"
            value={newHubCity}
            onChange={(e) => setNewHubCity(e.target.value)}
            className="h-9 rounded-lg border border-black/[0.1] bg-[#FAFAFB] px-3 text-[13px] text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-black/15"
          />
          <input
            type="text"
            data-testid="cms-new-hub-address"
            placeholder="Dispatch Area / Note (optional)"
            value={newHubAddress}
            onChange={(e) => setNewHubAddress(e.target.value)}
            className="h-9 rounded-lg border border-black/[0.1] bg-[#FAFAFB] px-3 text-[13px] text-[#111111] focus:bg-white focus:outline-none focus:ring-2 focus:ring-black/15"
          />
          <button
            type="submit"
            data-testid="cms-add-hub-btn"
            className="h-9 px-4 rounded-lg bg-[#FFFE54] hover:bg-[#FFFF7A] border border-black/15 text-[#0A0A0A] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Hub</span>
          </button>
        </div>
      </form>

      {/* Hub Summary Filter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {hubSummaries.map((summary) => {
          const isSelected = selectedHubFilter === summary.hubId;
          return (
            <div
              key={summary.hubId}
              data-testid={`cms-hub-card-${summary.hubId}`}
              className={`rounded-2xl border p-4 transition-all ${
                isSelected
                  ? 'border-[#111111] bg-[#FFFE54]/15 ring-2 ring-[#FFFE54]'
                  : 'border-black/[0.08] bg-white hover:border-black/20'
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
                  <p className="mt-1 text-[14.5px] font-semibold text-[#111111] truncate">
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
                className="mt-3 pt-2.5 border-t border-black/[0.06] w-full flex items-center justify-between text-[12px] cursor-pointer"
              >
                <span className="text-[#374151] font-medium tabular-nums">
                  {summary.productCount} product{summary.productCount === 1 ? '' : 's'}
                </span>
                <span className="text-[#111111] font-semibold tabular-nums">
                  {summary.totalUnits} units
                  {summary.outOfStockCount > 0 ? ` · ${summary.outOfStockCount} out` : ''}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Product Search & Hub Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-[420px]">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            data-testid="cms-hub-search"
            placeholder="Filter products by name, category, or hub..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-white border border-black/[0.1] text-[13px] text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-black/15"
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
            className="h-9 px-3 rounded-lg border border-black/[0.1] bg-white text-[12.5px] font-medium text-[#111111] cursor-pointer"
          >
            <option value="all">All Hubs ({products.length})</option>
            {activeHubs.map((hub) => (
              <option key={hub.id} value={hub.id}>
                {hub.name} ({products.filter((p) => p.hubId === hub.id).length})
              </option>
            ))}
            <option value="unassigned">
              Unassigned Hub ({products.filter((p) => !p.hubId).length})
            </option>
          </select>
        </div>
      </div>

      {/* Product-by-Hub Table */}
      <div className="rounded-2xl border border-black/[0.08] bg-white overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="py-14 text-center">
            <Package className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2" />
            <p className="text-[14.5px] font-medium text-[#111111]">
              No products in this hub view
            </p>
            <p className="mt-1 text-[12.5px] text-[#6B7280]">
              Switch to &ldquo;All Hubs&rdquo; to assign products into this hub.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#FAFAFB] border-b border-black/[0.07] text-[11.5px] font-medium text-[#6B7280]">
                  <th className="py-2.5 px-4">Product</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Price</th>
                  <th className="py-2.5 px-4">Stock Status</th>
                  <th className="py-2.5 px-4">Assigned Hub</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {filteredProducts.map((product) => {
                  const inStock = isProductInStock(product);
                  const units = resolveProductStock(product) ?? 10;
                  const currentHubValue =
                    product.hubId && activeHubs.some((h) => h.id === product.hubId)
                      ? product.hubId
                      : '';

                  return (
                    <tr
                      key={product.id}
                      data-testid={`cms-hub-product-row-${product.id}`}
                      className="hover:bg-[#FAFAFB]"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={product.image}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-lg object-cover border border-black/[0.07] shrink-0 bg-[#F4F6F8]"
                          />
                          <div className="min-w-0">
                            {onEditProduct ? (
                              <button
                                type="button"
                                onClick={() => onEditProduct(product.id)}
                                className="font-medium text-[#111111] hover:underline text-left cursor-pointer"
                              >
                                {product.name}
                              </button>
                            ) : (
                              <p className="font-medium text-[#111111]">{product.name}</p>
                            )}
                            <p className="text-[11.5px] text-[#6B7280]">{product.edition}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#4B5563] uppercase text-[11.5px]">
                        {product.category}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#111111] tabular-nums">
                        ৳{product.price}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[12px] font-semibold tabular-nums ${
                            inStock ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              inStock ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                          />
                          {inStock ? `In Stock (${units})` : 'Stock Out (0)'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Assign hub for ${product.name}`}
                          data-testid={`cms-hub-row-select-${product.id}`}
                          value={currentHubValue}
                          onChange={(e) =>
                            onAssignProductHub(
                              product.id,
                              e.target.value ? e.target.value : undefined
                            )
                          }
                          className="h-8 px-2.5 rounded-lg border border-black/[0.12] bg-white text-[12.5px] font-medium text-[#111111] cursor-pointer focus:outline-none focus:ring-2 focus:ring-black/15"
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
  );
}
