import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  type InventoryTransferLineItem,
  type InventoryTransferRecord,
  type TransferStatus,
  type TransferType,
  applyInventoryTransferCompletion,
  getHubUnitsForProduct,
  nextTransferNumber,
  resolveProductSku,
  validateTransferInput,
} from '../data/inventoryWorkflowLogic';
import {
  DEFAULT_HUBS,
  type HubLocation,
  type ShopProduct,
} from '../data/shopData';

interface CmsTransfersPanelProps {
  transfers: InventoryTransferRecord[];
  products: ShopProduct[];
  hubs?: HubLocation[];
  onChangeTransfersAndProducts: (
    nextTransfers: InventoryTransferRecord[],
    nextProducts: ShopProduct[]
  ) => void;
}

type TransferFilter = 'all' | TransferStatus;

function todayDateInputValue(): string {
  return new Date().toISOString().slice(0, 10);
}

function getTransferStatusBadgeClass(status: TransferStatus): string {
  switch (status) {
    case 'Completed':
      return 'bg-[#D1F7C4] text-[#0B5D27]';
    case 'Returned':
      return 'bg-[#EDE9FE] text-[#5B21B6]';
    case 'In Transit':
      return 'bg-[#EEF4FF] text-[#005BD3]';
    case 'Pending':
    default:
      return 'bg-[#FEF3C7] text-[#92400E]';
  }
}

export function CmsTransfersPanel({
  transfers,
  products,
  hubs,
  onChangeTransfersAndProducts,
}: CmsTransfersPanelProps) {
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
  const [selectedTransferId, setSelectedTransferId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<TransferFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Create form state
  const [transferType, setTransferType] = useState<TransferType>('hub-to-hub');
  const [originHubId, setOriginHubId] = useState(activeHubs[0]?.id ?? 'dhaka-central');
  const [destinationHubId, setDestinationHubId] = useState(
    activeHubs[1]?.id ?? activeHubs[0]?.id ?? 'uttara-hub'
  );
  const [vendorName, setVendorName] = useState('');
  const [transferDate, setTransferDate] = useState(todayDateInputValue);
  const [notes, setNotes] = useState('');
  const [draftLines, setDraftLines] = useState<Array<{ productId: string; quantity: number }>>(
    () => (products[0] ? [{ productId: products[0].id, quantity: 1 }] : [])
  );

  const selectedTransfer = useMemo(
    () => transfers.find((t) => t.id === selectedTransferId) ?? null,
    [transfers, selectedTransferId]
  );

  const summaryStats = useMemo(() => {
    let activeCount = 0;
    let completedCount = 0;
    let returnedCount = 0;
    for (const tr of transfers) {
      if (tr.status === 'Completed') completedCount += 1;
      else if (tr.status === 'Returned') returnedCount += 1;
      else activeCount += 1;
    }
    return { activeCount, completedCount, returnedCount };
  }, [transfers]);

  const filteredTransfers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transfers.filter((tr) => {
      if (statusFilter !== 'all' && tr.status !== statusFilter) return false;
      if (!q) return true;
      const originLabel = hubNameMap.get(tr.originHubId) ?? tr.originHubId;
      const destLabel =
        tr.transferType === 'hub-to-hub'
          ? hubNameMap.get(tr.destinationHubId ?? '') ?? tr.destinationHubId ?? ''
          : tr.vendorName ?? '';
      return (
        tr.transferNumber.toLowerCase().includes(q) ||
        originLabel.toLowerCase().includes(q) ||
        destLabel.toLowerCase().includes(q) ||
        (tr.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [transfers, statusFilter, searchQuery, hubNameMap]);

  const openCreateForm = () => {
    setErrorMessage(null);
    setFeedbackMessage(null);
    const defaultOrigin = activeHubs[0]?.id ?? 'dhaka-central';
    const defaultDest = activeHubs.find((h) => h.id !== defaultOrigin)?.id ?? '';
    setTransferType('hub-to-hub');
    setOriginHubId(defaultOrigin);
    setDestinationHubId(defaultDest);
    setVendorName('');
    setTransferDate(todayDateInputValue());
    setNotes('');
    const firstWithStock =
      products.find((p) => getHubUnitsForProduct(p, defaultOrigin, activeHubs) > 0) ??
      products[0];
    setDraftLines(firstWithStock ? [{ productId: firstWithStock.id, quantity: 1 }] : []);
    setViewMode('create');
  };

  const openTransferDetail = (transfer: InventoryTransferRecord) => {
    setErrorMessage(null);
    setFeedbackMessage(null);
    setSelectedTransferId(transfer.id);
    setViewMode('detail');
  };

  const handleAddDraftLine = () => {
    if (products.length === 0) return;
    const used = new Set(draftLines.map((l) => l.productId));
    const candidate =
      products.find(
        (p) => !used.has(p.id) && getHubUnitsForProduct(p, originHubId, activeHubs) > 0
      ) ??
      products.find((p) => !used.has(p.id)) ??
      products[0];
    setDraftLines((prev) => [...prev, { productId: candidate.id, quantity: 1 }]);
  };

  const handleCreateTransfer = (
    e: FormEvent,
    initialStatus: 'Pending' | 'In Transit' = 'Pending'
  ) => {
    e.preventDefault();
    setErrorMessage(null);

    const validation = validateTransferInput({
      transferType,
      originHubId,
      destinationHubId: transferType === 'hub-to-hub' ? destinationHubId : undefined,
      vendorName: transferType === 'return-to-vendor' ? vendorName : undefined,
      items: draftLines,
      products,
      hubs: activeHubs,
    });
    if (!validation.valid) {
      setErrorMessage(validation.error ?? 'Please check the transfer fields.');
      return;
    }

    const productById = new Map(products.map((p) => [p.id, p]));
    const mergedByProduct = new Map<string, InventoryTransferLineItem>();

    for (const line of draftLines) {
      const prod = productById.get(line.productId);
      if (!prod) continue;
      const qty = Math.max(1, Math.floor(line.quantity));
      const existing = mergedByProduct.get(prod.id);
      if (existing) {
        existing.quantity += qty;
      } else {
        mergedByProduct.set(prod.id, {
          productId: prod.id,
          productName: prod.name,
          sku: resolveProductSku(prod),
          quantity: qty,
        });
      }
    }

    const transferNumber = nextTransferNumber(transfers);
    const newTransfer: InventoryTransferRecord = {
      id: `tr-${Date.now()}`,
      transferNumber,
      transferType,
      originHubId,
      destinationHubId: transferType === 'hub-to-hub' ? destinationHubId : undefined,
      vendorName: transferType === 'return-to-vendor' ? vendorName.trim() : undefined,
      transferDate,
      status: initialStatus,
      notes: notes.trim() || undefined,
      items: Array.from(mergedByProduct.values()),
      createdAt: new Date().toISOString(),
    };

    onChangeTransfersAndProducts([newTransfer, ...transfers], products);
    setFeedbackMessage(`Created transfer ${transferNumber}.`);
    openTransferDetail(newTransfer);
  };

  const handleMarkInTransit = (transferId: string) => {
    const nextTransfers = transfers.map((tr) =>
      tr.id === transferId && tr.status === 'Pending'
        ? { ...tr, status: 'In Transit' as const }
        : tr
    );
    onChangeTransfersAndProducts(nextTransfers, products);
    setFeedbackMessage('Transfer status updated to In Transit.');
  };

  const handleCompleteTransfer = (transferId: string) => {
    setErrorMessage(null);
    const result = applyInventoryTransferCompletion({
      transfers,
      products,
      hubs: activeHubs,
      transferId,
    });
    if (!result.ok) {
      setErrorMessage(result.error ?? 'Could not complete transfer.');
      return;
    }
    onChangeTransfersAndProducts(result.transfers, result.products);
    const updated = result.transfers.find((t) => t.id === transferId);
    if (updated?.transferType === 'return-to-vendor') {
      setFeedbackMessage(
        `Returned stock to ${updated.vendorName ?? 'Vendor'}. Origin hub and Main Inventory deducted.`
      );
    } else if (updated) {
      const originName = hubNameMap.get(updated.originHubId) ?? updated.originHubId;
      const destName = hubNameMap.get(updated.destinationHubId ?? '') ?? updated.destinationHubId;
      setFeedbackMessage(
        `Transfer completed: stock deducted from ${originName} and added to ${destName}.`
      );
    }
  };

  if (viewMode === 'create') {
    return (
      <div className="space-y-4" data-testid="transfer-create-view">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Back to Transfers"
              className="w-8 h-8 rounded-[8px] hover:bg-[#E3E3E3] text-[#303030] flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
                Create Transfer
              </h1>
              <p className="text-[12.5px] text-[#616161]">
                Move inventory between hubs or return damaged/surplus stock to a vendor.
              </p>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            data-testid="transfer-error-banner"
            className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={(e) => handleCreateTransfer(e, 'Pending')} className="space-y-4">
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
            <div>
              <span className="block text-[12px] font-medium text-[#303030] mb-1.5">
                Transfer Type
              </span>
              <div className="inline-flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="transfer-type-hub-to-hub"
                  onClick={() => setTransferType('hub-to-hub')}
                  className={`px-3.5 py-1.5 rounded-[8px] text-[12.5px] font-medium border transition-colors cursor-pointer ${
                    transferType === 'hub-to-hub'
                      ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                      : 'bg-white text-[#303030] border-[#D4D4D4] hover:bg-[#FAFAFA]'
                  }`}
                >
                  Hub → Hub Transfer
                </button>
                <button
                  type="button"
                  data-testid="transfer-type-return-to-vendor"
                  onClick={() => setTransferType('return-to-vendor')}
                  className={`px-3.5 py-1.5 rounded-[8px] text-[12.5px] font-medium border transition-colors cursor-pointer ${
                    transferType === 'return-to-vendor'
                      ? 'bg-[#1A1A1A] text-white border-[#1A1A1A]'
                      : 'bg-white text-[#303030] border-[#D4D4D4] hover:bg-[#FAFAFA]'
                  }`}
                >
                  Hub → Return to Vendor
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label
                  htmlFor="transfer-origin-hub"
                  className="block text-[12px] font-medium text-[#303030] mb-1"
                >
                  Origin Hub *
                </label>
                <select
                  id="transfer-origin-hub"
                  data-testid="transfer-origin-hub-select"
                  value={originHubId}
                  onChange={(e) => {
                    const nextOrigin = e.target.value;
                    setOriginHubId(nextOrigin);
                    if (destinationHubId === nextOrigin) {
                      const alt = activeHubs.find((h) => h.id !== nextOrigin)?.id ?? '';
                      setDestinationHubId(alt);
                    }
                  }}
                  className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] cursor-pointer"
                >
                  {activeHubs.map((hub) => (
                    <option key={hub.id} value={hub.id}>
                      {hub.name} ({hub.city})
                    </option>
                  ))}
                </select>
              </div>

              {transferType === 'hub-to-hub' ? (
                <div>
                  <label
                    htmlFor="transfer-dest-hub"
                    className="block text-[12px] font-medium text-[#303030] mb-1"
                  >
                    Destination Hub *
                  </label>
                  <select
                    id="transfer-dest-hub"
                    data-testid="transfer-destination-hub-select"
                    value={destinationHubId}
                    onChange={(e) => setDestinationHubId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] cursor-pointer"
                  >
                    <option value="">Select destination hub</option>
                    {activeHubs
                      .filter((h) => h.id !== originHubId)
                      .map((hub) => (
                        <option key={hub.id} value={hub.id}>
                          {hub.name} ({hub.city})
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="transfer-vendor-name"
                    className="block text-[12px] font-medium text-[#303030] mb-1"
                  >
                    Vendor Name *
                  </label>
                  <input
                    id="transfer-vendor-name"
                    data-testid="transfer-vendor-input"
                    type="text"
                    required
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    placeholder="e.g. Dhaka Sports Wholesale Ltd."
                    className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="transfer-date"
                  className="block text-[12px] font-medium text-[#303030] mb-1"
                >
                  Transfer Date *
                </label>
                <input
                  id="transfer-date"
                  type="date"
                  required
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A]"
                />
              </div>

              <div>
                <label
                  htmlFor="transfer-notes"
                  className="block text-[12px] font-medium text-[#303030] mb-1"
                >
                  Reason / Notes
                </label>
                <input
                  id="transfer-notes"
                  data-testid="transfer-notes-input"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Stock balancing or vendor return"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A]"
                />
              </div>
            </div>
          </section>

          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold text-[#1A1A1A]">
                Products to Transfer
              </h2>
              <button
                type="button"
                data-testid="transfer-add-line-btn"
                onClick={handleAddDraftLine}
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#005BD3] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add product row</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[580px]">
                <thead>
                  <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                    <th className="py-2 px-3 font-medium">Product</th>
                    <th className="py-2 px-3 font-medium">Available in Origin Hub</th>
                    <th className="py-2 px-3 font-medium">Transfer Qty</th>
                    <th className="py-2 px-3 font-medium w-10">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0F0] text-[13px]">
                  {draftLines.map((line, idx) => {
                    const selectedProd = products.find((p) => p.id === line.productId);
                    const availableInOrigin = selectedProd
                      ? getHubUnitsForProduct(selectedProd, originHubId, activeHubs)
                      : 0;
                    return (
                      <tr key={idx}>
                        <td className="py-2.5 px-3">
                          <select
                            aria-label={`Transfer product ${idx + 1}`}
                            data-testid={`transfer-line-product-${idx}`}
                            value={line.productId}
                            onChange={(e) =>
                              setDraftLines((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, productId: e.target.value } : row
                                )
                              )
                            }
                            className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] cursor-pointer"
                          >
                            {products.map((prod) => (
                              <option key={prod.id} value={prod.id}>
                                {prod.name} (Origin stock:{' '}
                                {getHubUnitsForProduct(prod, originHubId, activeHubs)})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">
                          <span
                            className={`font-medium ${
                              availableInOrigin > 0 ? 'text-[#0B5D27]' : 'text-[#8E1F1F]'
                            }`}
                          >
                            {availableInOrigin} unit{availableInOrigin === 1 ? '' : 's'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={1}
                            step={1}
                            aria-label={`Transfer quantity ${idx + 1}`}
                            data-testid={`transfer-line-qty-${idx}`}
                            value={line.quantity}
                            onChange={(e) => {
                              const val = Math.max(1, Math.floor(Number(e.target.value) || 1));
                              setDraftLines((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, quantity: val } : row))
                              );
                            }}
                            className="w-24 h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] tabular-nums"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            aria-label={`Remove transfer line ${idx + 1}`}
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
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-[#EAEAEA] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="transfer-create-transit-btn"
                onClick={(e) => handleCreateTransfer(e, 'In Transit')}
                className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#1A1A1A] cursor-pointer"
              >
                Create &amp; Mark In Transit
              </button>
              <button
                type="submit"
                data-testid="transfer-submit-btn"
                className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
              >
                Create Transfer
              </button>
            </div>
          </section>
        </form>
      </div>
    );
  }

  if (viewMode === 'detail' && selectedTransfer) {
    const originName =
      hubNameMap.get(selectedTransfer.originHubId) ?? selectedTransfer.originHubId;
    const destinationLabel =
      selectedTransfer.transferType === 'hub-to-hub'
        ? hubNameMap.get(selectedTransfer.destinationHubId ?? '') ??
          selectedTransfer.destinationHubId ??
          'Destination Hub'
        : `Vendor: ${selectedTransfer.vendorName ?? 'Vendor'}`;
    const isFinished =
      selectedTransfer.status === 'Completed' || selectedTransfer.status === 'Returned';

    return (
      <div className="space-y-4" data-testid="transfer-detail-view">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Back to Transfers"
              className="w-8 h-8 rounded-[8px] hover:bg-[#E3E3E3] text-[#303030] flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
                  {selectedTransfer.transferNumber}
                </h1>
                <span
                  data-testid="transfer-detail-status-badge"
                  className={`px-2 py-0.5 rounded-[6px] text-[11.5px] font-medium ${getTransferStatusBadgeClass(
                    selectedTransfer.status
                  )}`}
                >
                  {selectedTransfer.status}
                </span>
              </div>
              <p className="text-[12.5px] text-[#616161]">
                {originName} → {destinationLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedTransfer.status === 'Pending' && (
              <button
                type="button"
                data-testid="transfer-mark-transit-btn"
                onClick={() => handleMarkInTransit(selectedTransfer.id)}
                className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#1A1A1A] cursor-pointer"
              >
                Mark In Transit
              </button>
            )}

            {!isFinished && (
              <button
                type="button"
                data-testid="transfer-complete-btn"
                onClick={() => handleCompleteTransfer(selectedTransfer.id)}
                className="h-9 px-4 rounded-[8px] bg-[#008060] hover:bg-[#006B50] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {selectedTransfer.transferType === 'return-to-vendor'
                    ? 'Mark Returned to Vendor'
                    : 'Complete transfer'}
                </span>
              </button>
            )}
          </div>
        </div>

        {feedbackMessage && (
          <div
            role="status"
            data-testid="transfer-feedback-banner"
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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#616161]">Transfer Type</p>
            <p className="mt-1 text-[13.5px] font-semibold text-[#1A1A1A]">
              {selectedTransfer.transferType === 'hub-to-hub'
                ? 'Hub-to-Hub Transfer'
                : 'Return to Vendor'}
            </p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#616161]">Origin Hub</p>
            <p className="mt-1 text-[13.5px] font-semibold text-[#1A1A1A]">{originName}</p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#616161]">Destination</p>
            <p className="mt-1 text-[13.5px] font-semibold text-[#1A1A1A]">{destinationLabel}</p>
          </div>
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#616161]">Transfer Date</p>
            <p className="mt-1 text-[13.5px] font-semibold text-[#1A1A1A] tabular-nums">
              {selectedTransfer.transferDate}
            </p>
          </div>
        </div>

        <div className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EAEAEA] flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold text-[#1A1A1A]">
              Transferred Items
            </h2>
            {selectedTransfer.notes && (
              <span className="text-[12px] text-[#616161]">
                Note: {selectedTransfer.notes}
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                  <th className="py-2.5 px-4 font-medium">Product</th>
                  <th className="py-2.5 px-3 font-medium">SKU</th>
                  <th className="py-2.5 px-3 font-medium">Quantity</th>
                  <th className="py-2.5 px-4 font-medium">Origin Stock Now</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0] text-[13px] text-[#303030]">
                {selectedTransfer.items.map((item) => {
                  const prod = products.find((p) => p.id === item.productId);
                  const originNow = prod
                    ? getHubUnitsForProduct(prod, selectedTransfer.originHubId, activeHubs)
                    : 0;
                  return (
                    <tr key={item.productId} className="hover:bg-[#FAFAFA]">
                      <td className="py-2.5 px-4 font-medium text-[#1A1A1A]">
                        {item.productName}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11.5px] text-[#4A4A4A]">
                        {item.sku}
                      </td>
                      <td className="py-2.5 px-3 font-semibold tabular-nums">
                        {item.quantity} unit{item.quantity === 1 ? '' : 's'}
                      </td>
                      <td className="py-2.5 px-4 tabular-nums text-[#616161]">
                        {originNow} remaining in {originName}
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
    <div className="space-y-4" data-testid="cms-transfers-panel">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A] flex items-center gap-2">
            <ArrowLeftRight className="w-[18px] h-[18px] text-[#303030]" />
            <span>Transfer Products</span>
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#616161]">
            Move inventory between fulfillment hubs or process stock returns back to vendors.
          </p>
        </div>

        <button
          type="button"
          data-testid="create-transfer-btn"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create transfer</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[12px] border border-[#E3E3E3] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <p className="text-[12px] font-medium text-[#616161]">Pending / In Transit</p>
          <p className="mt-0.5 text-[16px] font-semibold text-[#1A1A1A] tabular-nums">
            {summaryStats.activeCount}
          </p>
        </div>
        <div className="rounded-[12px] border border-[#E3E3E3] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <p className="text-[12px] font-medium text-[#616161]">Completed Hub Transfers</p>
          <p className="mt-0.5 text-[16px] font-semibold text-[#008060] tabular-nums">
            {summaryStats.completedCount}
          </p>
        </div>
        <div className="rounded-[12px] border border-[#E3E3E3] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <p className="text-[12px] font-medium text-[#616161]">Returned to Vendor</p>
          <p className="mt-0.5 text-[16px] font-semibold text-[#5B21B6] tabular-nums">
            {summaryStats.returnedCount}
          </p>
        </div>
      </div>

      {/* List Table */}
      <div className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-[#EAEAEA] flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-[8px] bg-[#F5F5F5] p-0.5">
            {(['all', 'Pending', 'In Transit', 'Completed', 'Returned'] as const).map((tab) => {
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
              aria-label="Search inventory transfers"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Transfer ID, origin, destination, or vendor..."
              className="w-full h-8 pl-8 pr-3 rounded-[8px] border border-[#E3E3E3] bg-[#FAFAFA] focus:bg-white text-[12.5px] text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]/25"
            />
          </div>
        </div>

        {filteredTransfers.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <ArrowLeftRight className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2" />
            <p className="text-[14.5px] font-semibold text-[#1A1A1A]">
              No product transfers yet
            </p>
            <p className="mt-1 text-[12.5px] text-[#616161]">
              Create a transfer to move units between hubs or return inventory to a supplier.
            </p>
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-3 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create transfer</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#F7F7F7] border-b border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                  <th className="py-2.5 px-4 font-medium">Transfer ID</th>
                  <th className="py-2.5 px-3 font-medium">Type</th>
                  <th className="py-2.5 px-3 font-medium">Origin Hub</th>
                  <th className="py-2.5 px-3 font-medium">Destination</th>
                  <th className="py-2.5 px-3 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium">Units</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F0F0] text-[13px] text-[#303030]">
                {filteredTransfers.map((tr) => {
                  const originLabel = hubNameMap.get(tr.originHubId) ?? tr.originHubId;
                  const destLabel =
                    tr.transferType === 'hub-to-hub'
                      ? hubNameMap.get(tr.destinationHubId ?? '') ??
                        tr.destinationHubId ??
                        'Destination Hub'
                      : `Vendor: ${tr.vendorName ?? 'Vendor'}`;
                  const totalUnits = tr.items.reduce((s, i) => s + i.quantity, 0);
                  return (
                    <tr
                      key={tr.id}
                      data-testid={`transfer-row-${tr.transferNumber}`}
                      onClick={() => openTransferDetail(tr)}
                      className="hover:bg-[#FAFAFA] transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-semibold text-[#1A1A1A]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openTransferDetail(tr);
                          }}
                          className="hover:text-[#005BD3] hover:underline cursor-pointer"
                        >
                          {tr.transferNumber}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-[12.5px]">
                        {tr.transferType === 'hub-to-hub'
                          ? 'Hub-to-Hub Transfer'
                          : 'Return to Vendor'}
                      </td>
                      <td className="py-2.5 px-3 text-[#4A4A4A]">{originLabel}</td>
                      <td className="py-2.5 px-3 text-[#4A4A4A]">{destLabel}</td>
                      <td className="py-2.5 px-3 tabular-nums text-[#616161]">
                        {tr.transferDate}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums font-medium">{totalUnits}</td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-[6px] text-[11.5px] font-medium ${getTransferStatusBadgeClass(
                            tr.status
                          )}`}
                        >
                          {tr.status}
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
