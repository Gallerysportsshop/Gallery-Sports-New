import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  PackageCheck,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { formatTaka } from '../data/analyticsData';
import {
  type PurchaseOrderLineItem,
  type PurchaseOrderRecord,
  type PurchaseOrderStatus,
  applyPurchaseOrderReceive,
  computePurchaseOrderTotal,
  nextPurchaseOrderNumber,
  resolveProductSku,
  validatePurchaseOrderInput,
} from '../data/inventoryWorkflowLogic';
import {
  DEFAULT_HUBS,
  type HubLocation,
  type ShopProduct,
} from '../data/shopData';

interface CmsPurchaseOrdersPanelProps {
  purchaseOrders: PurchaseOrderRecord[];
  products: ShopProduct[];
  hubs?: HubLocation[];
  onChangePurchaseOrdersAndProducts: (
    nextPurchaseOrders: PurchaseOrderRecord[],
    nextProducts: ShopProduct[]
  ) => void;
}

type PoStatusFilter = 'all' | PurchaseOrderStatus;

function todayDateInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysDateInputValue(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function getPoStatusBadgeClass(status: PurchaseOrderStatus): string {
  switch (status) {
    case 'Received':
      return 'bg-[#D1F7C4] text-[#0B5D27]';
    case 'Partial':
      return 'bg-[#FEF3C7] text-[#92400E]';
    case 'Ordered':
      return 'bg-[#EEF4FF] text-[#005BD3]';
    case 'Draft':
    default:
      return 'bg-[#F3F4F6] text-[#4B5563]';
  }
}

export function CmsPurchaseOrdersPanel({
  purchaseOrders,
  products,
  hubs,
  onChangePurchaseOrdersAndProducts,
}: CmsPurchaseOrdersPanelProps) {
  const activeHubs = useMemo(
    () => (Array.isArray(hubs) && hubs.length > 0 ? hubs : DEFAULT_HUBS),
    [hubs]
  );

  const hubNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const h of activeHubs) {
      map.set(h.id, h.name);
    }
    return map;
  }, [activeHubs]);

  const [viewMode, setViewMode] = useState<'list' | 'create' | 'detail'>('list');
  const [selectedPoId, setSelectedPoId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<PoStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Create PO form state
  const [vendorName, setVendorName] = useState('');
  const [vendorLocation, setVendorLocation] = useState('');
  const [destinationHubId, setDestinationHubId] = useState(
    activeHubs[0]?.id ?? 'dhaka-central'
  );
  const [purchaseDate, setPurchaseDate] = useState(todayDateInputValue);
  const [expectedArrival, setExpectedArrival] = useState(() => addDaysDateInputValue(5));
  const [poNotes, setPoNotes] = useState('');
  const [draftLines, setDraftLines] = useState<
    Array<{ productId: string; unitCost: number; orderedQty: number }>
  >(() =>
    products[0]
      ? [{ productId: products[0].id, unitCost: Math.max(1, Math.round(products[0].price * 0.65)), orderedQty: 10 }]
      : []
  );

  // Receive inventory qty overrides inside Detail view
  const [receiveInputs, setReceiveInputs] = useState<Record<string, number>>({});

  const selectedPo = useMemo(
    () => purchaseOrders.find((po) => po.id === selectedPoId) ?? null,
    [purchaseOrders, selectedPoId]
  );

  const summaryStats = useMemo(() => {
    let openCount = 0;
    let receivedCount = 0;
    let totalCostTaka = 0;
    for (const po of purchaseOrders) {
      if (po.status === 'Received') receivedCount += 1;
      else openCount += 1;
      totalCostTaka += po.totalCost;
    }
    return { openCount, receivedCount, totalCostTaka };
  }, [purchaseOrders]);

  const filteredPos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return purchaseOrders.filter((po) => {
      if (statusFilter !== 'all' && po.status !== statusFilter) return false;
      if (!q) return true;
      const hubName = hubNameMap.get(po.destinationHubId) ?? po.destinationHubId;
      return (
        po.poNumber.toLowerCase().includes(q) ||
        po.vendorName.toLowerCase().includes(q) ||
        hubName.toLowerCase().includes(q)
      );
    });
  }, [purchaseOrders, statusFilter, searchQuery, hubNameMap]);

  const openCreateForm = () => {
    setErrorMessage(null);
    setFeedbackMessage(null);
    setVendorName('');
    setVendorLocation('');
    setDestinationHubId(activeHubs[0]?.id ?? 'dhaka-central');
    setPurchaseDate(todayDateInputValue());
    setExpectedArrival(addDaysDateInputValue(5));
    setPoNotes('');
    setDraftLines(
      products[0]
        ? [
            {
              productId: products[0].id,
              unitCost: Math.max(1, Math.round(products[0].price * 0.65)),
              orderedQty: 10,
            },
          ]
        : []
    );
    setViewMode('create');
  };

  const openPoDetail = (po: PurchaseOrderRecord) => {
    setErrorMessage(null);
    setFeedbackMessage(null);
    const initialMap: Record<string, number> = {};
    for (const item of po.items) {
      initialMap[item.productId] = Math.max(0, item.orderedQty - item.receivedQty);
    }
    setReceiveInputs(initialMap);
    setSelectedPoId(po.id);
    setViewMode('detail');
  };

  const handleAddDraftLine = () => {
    if (products.length === 0) return;
    const usedIds = new Set(draftLines.map((l) => l.productId));
    const nextProd = products.find((p) => !usedIds.has(p.id)) ?? products[0];
    setDraftLines((prev) => [
      ...prev,
      {
        productId: nextProd.id,
        unitCost: Math.max(1, Math.round(nextProd.price * 0.65)),
        orderedQty: 5,
      },
    ]);
  };

  const handleCreatePurchaseOrder = (
    e: FormEvent,
    initialStatus: 'Draft' | 'Ordered' = 'Ordered'
  ) => {
    e.preventDefault();
    setErrorMessage(null);

    const validation = validatePurchaseOrderInput({
      vendorName,
      destinationHubId,
      purchaseDate,
      expectedArrival,
      items: draftLines,
    });
    if (!validation.valid) {
      setErrorMessage(validation.error ?? 'Please review the purchase order fields.');
      return;
    }

    const productById = new Map(products.map((p) => [p.id, p]));
    const mergedByProduct = new Map<string, PurchaseOrderLineItem>();

    for (const line of draftLines) {
      const prod = productById.get(line.productId);
      if (!prod) continue;
      const existing = mergedByProduct.get(prod.id);
      const cleanQty = Math.max(1, Math.floor(line.orderedQty));
      const cleanCost = Math.max(0, Math.round(line.unitCost));
      if (existing) {
        existing.orderedQty += cleanQty;
        existing.unitCost = cleanCost;
      } else {
        mergedByProduct.set(prod.id, {
          productId: prod.id,
          productName: prod.name,
          sku: resolveProductSku(prod),
          unitCost: cleanCost,
          orderedQty: cleanQty,
          receivedQty: 0,
        });
      }
    }

    const finalItems = Array.from(mergedByProduct.values());
    const poNumber = nextPurchaseOrderNumber(purchaseOrders);
    const newPo: PurchaseOrderRecord = {
      id: `po-${Date.now()}`,
      poNumber,
      vendorName: vendorName.trim(),
      vendorLocation: vendorLocation.trim() || undefined,
      destinationHubId,
      purchaseDate,
      expectedArrival,
      status: initialStatus,
      notes: poNotes.trim() || undefined,
      items: finalItems,
      totalCost: computePurchaseOrderTotal(finalItems),
      createdAt: new Date().toISOString(),
    };

    const nextOrders = [newPo, ...purchaseOrders];
    onChangePurchaseOrdersAndProducts(nextOrders, products);
    setFeedbackMessage(`Created ${poNumber} for ${newPo.vendorName}.`);
    openPoDetail(newPo);
  };

  const handleMarkPoOrdered = (poId: string) => {
    const nextOrders = purchaseOrders.map((po) =>
      po.id === poId && po.status === 'Draft'
        ? { ...po, status: 'Ordered' as const }
        : po
    );
    onChangePurchaseOrdersAndProducts(nextOrders, products);
    setFeedbackMessage('Purchase order marked as Ordered.');
  };

  const handleReceiveInventory = () => {
    if (!selectedPo) return;
    setErrorMessage(null);
    const result = applyPurchaseOrderReceive({
      purchaseOrders,
      products,
      hubs: activeHubs,
      poId: selectedPo.id,
      receivedQtyByProductId: receiveInputs,
    });
    if (!result.ok) {
      setErrorMessage(result.error ?? 'Could not receive inventory.');
      return;
    }

    onChangePurchaseOrdersAndProducts(result.purchaseOrders, result.products);
    const updatedPo = result.purchaseOrders.find((p) => p.id === selectedPo.id);
    if (updatedPo) {
      const nextInputs: Record<string, number> = {};
      for (const item of updatedPo.items) {
        nextInputs[item.productId] = Math.max(0, item.orderedQty - item.receivedQty);
      }
      setReceiveInputs(nextInputs);
    }
    const destName = hubNameMap.get(selectedPo.destinationHubId) ?? selectedPo.destinationHubId;
    setFeedbackMessage(
      `Received ${result.receivedUnitsTotal} unit(s) into ${destName}. Main Inventory & Hub stock updated.`
    );
  };

  const draftSubtotal = computePurchaseOrderTotal(draftLines);

  if (viewMode === 'create') {
    return (
      <div className="space-y-4" data-testid="po-create-view">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Back to Purchase Orders"
              className="w-8 h-8 rounded-[8px] hover:bg-[#E3E3E3] text-[#303030] flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
                Create Purchase Order
              </h1>
              <p className="text-[12.5px] text-[#616161]">
                Order stock from a vendor and receive units directly into a destination hub.
              </p>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700"
          >
            {errorMessage}
          </div>
        )}

        <form
          onSubmit={(e) => handleCreatePurchaseOrder(e, 'Ordered')}
          className="space-y-4"
        >
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="po-vendor-name"
                className="block text-[12px] font-medium text-[#303030] mb-1"
              >
                Vendor / Supplier Name *
              </label>
              <input
                id="po-vendor-name"
                data-testid="po-vendor-input"
                type="text"
                required
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="e.g. Dhaka Sports Wholesale Ltd."
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>

            <div>
              <label
                htmlFor="po-vendor-location"
                className="block text-[12px] font-medium text-[#303030] mb-1"
              >
                Vendor Location
              </label>
              <input
                id="po-vendor-location"
                data-testid="po-vendor-location-input"
                type="text"
                value={vendorLocation}
                onChange={(e) => setVendorLocation(e.target.value)}
                placeholder="e.g. Gulistan Sports Market, Dhaka"
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>

            <div>
              <label
                htmlFor="po-dest-hub"
                className="block text-[12px] font-medium text-[#303030] mb-1"
              >
                Destination Hub *
              </label>
              <select
                id="po-dest-hub"
                data-testid="po-destination-hub-select"
                value={destinationHubId}
                onChange={(e) => setDestinationHubId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              >
                {activeHubs.map((hub) => (
                  <option key={hub.id} value={hub.id}>
                    {hub.name} ({hub.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="po-purchase-date"
                className="block text-[12px] font-medium text-[#303030] mb-1"
              >
                Purchase Date *
              </label>
              <input
                id="po-purchase-date"
                data-testid="po-purchase-date-input"
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>

            <div>
              <label
                htmlFor="po-expected-arrival"
                className="block text-[12px] font-medium text-[#303030] mb-1"
              >
                Expected Arrival *
              </label>
              <input
                id="po-expected-arrival"
                data-testid="po-expected-arrival-input"
                type="date"
                required
                value={expectedArrival}
                onChange={(e) => setExpectedArrival(e.target.value)}
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>

            <div>
              <label
                htmlFor="po-notes"
                className="block text-[12px] font-medium text-[#303030] mb-1"
              >
                Reference / Notes
              </label>
              <input
                id="po-notes"
                type="text"
                value={poNotes}
                onChange={(e) => setPoNotes(e.target.value)}
                placeholder="Optional supplier invoice or batch note"
                className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>
          </section>

          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold text-[#1A1A1A]">
                Add Products
              </h2>
              <button
                type="button"
                data-testid="po-add-line-btn"
                onClick={handleAddDraftLine}
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#005BD3] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add product row</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                    <th className="py-2 px-3 font-medium">Product</th>
                    <th className="py-2 px-3 font-medium">Cost (৳)</th>
                    <th className="py-2 px-3 font-medium">Quantity</th>
                    <th className="py-2 px-3 font-medium">Line Total</th>
                    <th className="py-2 px-3 font-medium w-10">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0F0] text-[13px]">
                  {draftLines.map((line, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3">
                        <select
                          aria-label={`PO line product ${idx + 1}`}
                          data-testid={`po-line-product-${idx}`}
                          value={line.productId}
                          onChange={(e) => {
                            const nextProd = products.find((p) => p.id === e.target.value);
                            setDraftLines((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? {
                                      ...row,
                                      productId: e.target.value,
                                      unitCost: nextProd
                                        ? Math.max(1, Math.round(nextProd.price * 0.65))
                                        : row.unitCost,
                                    }
                                  : row
                              )
                            );
                          }}
                          className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] cursor-pointer"
                        >
                          {products.map((prod) => (
                            <option key={prod.id} value={prod.id}>
                              {prod.name} ({resolveProductSku(prod)})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          aria-label={`PO line cost ${idx + 1}`}
                          data-testid={`po-line-cost-${idx}`}
                          value={line.unitCost}
                          onChange={(e) => {
                            const val = Math.max(0, Math.round(Number(e.target.value) || 0));
                            setDraftLines((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, unitCost: val } : row))
                            );
                          }}
                          className="w-28 h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          aria-label={`PO line quantity ${idx + 1}`}
                          data-testid={`po-line-qty-${idx}`}
                          value={line.orderedQty}
                          onChange={(e) => {
                            const val = Math.max(1, Math.floor(Number(e.target.value) || 1));
                            setDraftLines((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, orderedQty: val } : row))
                            );
                          }}
                          className="w-24 h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] tabular-nums"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#1A1A1A] tabular-nums">
                        {formatTaka(line.unitCost * line.orderedQty)}
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          aria-label={`Remove line ${idx + 1}`}
                          disabled={draftLines.length <= 1}
                          onClick={() =>
                            setDraftLines((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 rounded-[6px] text-[#616161] hover:text-red-600 hover:bg-red-50 disabled:opacity-35 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-[#EAEAEA] flex flex-wrap items-center justify-between gap-3">
              <div className="text-[13px] text-[#4A4A4A]">
                Total Purchase Cost:{' '}
                <strong className="text-[16px] text-[#1A1A1A] tabular-nums">
                  {formatTaka(draftSubtotal)}
                </strong>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="po-save-draft-btn"
                  onClick={(e) => handleCreatePurchaseOrder(e, 'Draft')}
                  className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#1A1A1A] cursor-pointer"
                >
                  Save as Draft
                </button>
                <button
                  type="submit"
                  data-testid="po-submit-ordered-btn"
                  className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
                >
                  Create Purchase Order
                </button>
              </div>
            </div>
          </section>
        </form>
      </div>
    );
  }

  if (viewMode === 'detail' && selectedPo) {
    const destName = hubNameMap.get(selectedPo.destinationHubId) ?? selectedPo.destinationHubId;
    const totalOrderedUnits = selectedPo.items.reduce((sum, i) => sum + i.orderedQty, 0);
    const totalReceivedUnits = selectedPo.items.reduce((sum, i) => sum + i.receivedQty, 0);
    const hasRemaining = totalReceivedUnits < totalOrderedUnits;

    return (
      <div className="space-y-4" data-testid="po-detail-view">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Back to Purchase Orders"
              className="w-8 h-8 rounded-[8px] hover:bg-[#E3E3E3] text-[#303030] flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
                  {selectedPo.poNumber}
                </h1>
                <span
                  data-testid="po-detail-status-badge"
                  className={`px-2 py-0.5 rounded-[6px] text-[11.5px] font-medium ${getPoStatusBadgeClass(
                    selectedPo.status
                  )}`}
                >
                  {selectedPo.status}
                </span>
              </div>
              <p className="text-[12.5px] text-[#616161]">
                {selectedPo.vendorName}
                {selectedPo.vendorLocation ? ` · ${selectedPo.vendorLocation}` : ''} → {destName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedPo.status === 'Draft' && (
              <button
                type="button"
                data-testid="po-mark-ordered-btn"
                onClick={() => handleMarkPoOrdered(selectedPo.id)}
                className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#1A1A1A] cursor-pointer"
              >
                Mark as Ordered
              </button>
            )}

            {hasRemaining && (
              <button
                type="button"
                data-testid="po-receive-inventory-btn"
                onClick={handleReceiveInventory}
                className="h-9 px-4 rounded-[8px] bg-[#008060] hover:bg-[#006B50] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <PackageCheck className="w-4 h-4" />
                <span>Receive inventory</span>
              </button>
            )}
          </div>
        </div>

        {feedbackMessage && (
          <div
            role="status"
            data-testid="po-feedback-banner"
            className="rounded-[10px] border border-[#B7E1D2] bg-[#E3F5EE] px-3.5 py-2.5 text-[12.5px] font-medium text-[#008060] flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700"
          >
            {errorMessage}
          </div>
        )}

        {/* PO Metadata Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#616161]">Destination Hub</p>
            <p className="mt-1 text-[13.5px] font-semibold text-[#1A1A1A]">{destName}</p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#616161]">Purchase Date</p>
            <p className="mt-1 text-[13.5px] font-semibold text-[#1A1A1A] tabular-nums">
              {selectedPo.purchaseDate}
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#616161]">Expected Arrival</p>
            <p className="mt-1 text-[13.5px] font-semibold text-[#1A1A1A] tabular-nums">
              {selectedPo.expectedArrival}
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#616161]">Total Cost</p>
            <p className="mt-1 text-[13.5px] font-semibold text-[#1A1A1A] tabular-nums">
              {formatTaka(selectedPo.totalCost)}
            </p>
          </div>
        </div>

        {/* PO Line Items Table */}
        <div className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EAEAEA] flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold text-[#1A1A1A]">
              Ordered Products ({totalReceivedUnits} / {totalOrderedUnits} received)
            </h2>
            {selectedPo.notes && (
              <span className="text-[12px] text-[#616161]">Note: {selectedPo.notes}</span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[660px]">
              <thead>
                <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                  <th className="py-2.5 px-4 font-medium">Product</th>
                  <th className="py-2.5 px-3 font-medium">SKU</th>
                  <th className="py-2.5 px-3 font-medium">Cost</th>
                  <th className="py-2.5 px-3 font-medium">Ordered</th>
                  <th className="py-2.5 px-3 font-medium">Received</th>
                  <th className="py-2.5 px-4 font-medium">Receive Now</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0] text-[13px] text-[#303030]">
                {selectedPo.items.map((item) => {
                  const remaining = Math.max(0, item.orderedQty - item.receivedQty);
                  return (
                    <tr key={item.productId} className="hover:bg-[#FAFAFA]">
                      <td className="py-2.5 px-4 font-medium text-[#1A1A1A]">
                        {item.productName}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11.5px] text-[#4A4A4A]">
                        {item.sku}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">{formatTaka(item.unitCost)}</td>
                      <td className="py-2.5 px-3 tabular-nums">{item.orderedQty}</td>
                      <td className="py-2.5 px-3 tabular-nums font-medium">
                        {item.receivedQty} / {item.orderedQty}
                      </td>
                      <td className="py-2.5 px-4">
                        {remaining === 0 ? (
                          <span className="text-[12px] font-medium text-[#0B5D27]">
                            Completed
                          </span>
                        ) : (
                          <input
                            type="number"
                            min={0}
                            max={remaining}
                            step={1}
                            aria-label={`Receive quantity for ${item.productName}`}
                            data-testid={`po-receive-qty-${item.productId}`}
                            value={receiveInputs[item.productId] ?? remaining}
                            onChange={(e) => {
                              const next = Math.max(
                                0,
                                Math.min(remaining, Math.floor(Number(e.target.value) || 0))
                              );
                              setReceiveInputs((prev) => ({
                                ...prev,
                                [item.productId]: next,
                              }));
                            }}
                            className="w-20 h-8 px-2 rounded-[6px] border border-[#D4D4D4] bg-white text-center text-[12.5px] tabular-nums"
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="cms-purchase-orders-panel">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A] flex items-center gap-2">
            <ClipboardList className="w-[18px] h-[18px] text-[#303030]" />
            <span>Purchase Orders</span>
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#616161]">
            Restock inventory from suppliers and automatically increment hub &amp; main stock on receipt.
          </p>
        </div>

        <button
          type="button"
          data-testid="create-po-btn"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create purchase order</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[12px] border border-[#E3E3E3] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <p className="text-[12px] font-medium text-[#616161]">Open Purchase Orders</p>
          <p className="mt-0.5 text-[16px] font-semibold text-[#1A1A1A] tabular-nums">
            {summaryStats.openCount}
          </p>
        </div>
        <div className="rounded-[12px] border border-[#E3E3E3] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <p className="text-[12px] font-medium text-[#616161]">Received Orders</p>
          <p className="mt-0.5 text-[16px] font-semibold text-[#008060] tabular-nums">
            {summaryStats.receivedCount}
          </p>
        </div>
        <div className="rounded-[12px] border border-[#E3E3E3] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <p className="text-[12px] font-medium text-[#616161]">Total PO Spend</p>
          <p className="mt-0.5 text-[16px] font-semibold text-[#1A1A1A] tabular-nums">
            {formatTaka(summaryStats.totalCostTaka)}
          </p>
        </div>
      </div>

      {/* Filter + Table Card */}
      <div className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-[#EAEAEA] flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-[8px] bg-[#F5F5F5] p-0.5">
            {(['all', 'Draft', 'Ordered', 'Partial', 'Received'] as const).map((tab) => {
              const selected = statusFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                      : 'text-[#616161] hover:text-[#1A1A1A]'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab}
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search purchase orders"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PO#, vendor, or destination hub..."
              className="w-full h-8 pl-8 pr-3 rounded-[8px] border border-[#E3E3E3] bg-[#FAFAFA] focus:bg-white text-[12.5px] text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]/25"
            />
          </div>
        </div>

        {filteredPos.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <ClipboardList className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2" />
            <p className="text-[14.5px] font-semibold text-[#1A1A1A]">
              No purchase orders yet
            </p>
            <p className="mt-1 text-[12.5px] text-[#616161]">
              Create a purchase order to order stock from a vendor and receive inventory into your hubs.
            </p>
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-3 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create purchase order</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                  <th className="py-2.5 px-4 font-medium">PO Number</th>
                  <th className="py-2.5 px-3 font-medium">Vendor / Supplier</th>
                  <th className="py-2.5 px-3 font-medium">Destination Hub</th>
                  <th className="py-2.5 px-3 font-medium">Purchase Date</th>
                  <th className="py-2.5 px-3 font-medium">Expected Arrival</th>
                  <th className="py-2.5 px-3 font-medium">Received</th>
                  <th className="py-2.5 px-3 font-medium">Total Cost</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0] text-[13px] text-[#303030]">
                {filteredPos.map((po) => {
                  const orderedTotal = po.items.reduce((s, i) => s + i.orderedQty, 0);
                  const receivedTotal = po.items.reduce((s, i) => s + i.receivedQty, 0);
                  const destHubName = hubNameMap.get(po.destinationHubId) ?? po.destinationHubId;
                  return (
                    <tr
                      key={po.id}
                      data-testid={`po-row-${po.poNumber}`}
                      onClick={() => openPoDetail(po)}
                      className="hover:bg-[#FAFAFA] transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-semibold text-[#1A1A1A]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPoDetail(po);
                          }}
                          className="hover:text-[#005BD3] hover:underline cursor-pointer"
                        >
                          {po.poNumber}
                        </button>
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-medium text-[#1A1A1A]">{po.vendorName}</p>
                        {po.vendorLocation && (
                          <p className="text-[11.5px] text-[#616161]">{po.vendorLocation}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[#4A4A4A]">{destHubName}</td>
                      <td className="py-2.5 px-3 tabular-nums text-[#616161]">{po.purchaseDate}</td>
                      <td className="py-2.5 px-3 tabular-nums text-[#616161]">{po.expectedArrival}</td>
                      <td className="py-2.5 px-3 tabular-nums">
                        {receivedTotal} / {orderedTotal}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#1A1A1A] tabular-nums">
                        {formatTaka(po.totalCost)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-[6px] text-[11.5px] font-medium ${getPoStatusBadgeClass(
                            po.status
                          )}`}
                        >
                          {po.status}
                        </span>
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
