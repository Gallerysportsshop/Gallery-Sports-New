import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Download,
  ExternalLink,
  FileText,
  MessageCircle,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { formatOrderDateShort } from '../data/analyticsData';
import { buildCustomerWhatsAppDirectUrl } from '../data/orderStatusCore';
import {
  type DraftListTab,
  type DraftOrderRecord,
  buildDraftsCsv,
  computeDraftKpis,
  filterDraftOrders,
  formatBdt,
} from '../data/ordersWorkflowLogic';
import { CmsMetricCounter, SELVO_EASE } from './CmsMotionPrimitives';

interface CmsDraftOrdersPanelProps {
  drafts: readonly DraftOrderRecord[];
  brandName?: string;
  onCreateDraftOrder: () => void;
  onEditDraftOrder: (draft: DraftOrderRecord) => void;
  onUpdateDraft: (nextDraft: DraftOrderRecord) => void;
  onConvertDraftToOrder: (params: {
    draft: DraftOrderRecord;
    markAsPaid: boolean;
  }) => Promise<{ ok: boolean; orderId?: string; error?: string }>;
}

export function CmsDraftOrdersPanel({
  drafts,
  brandName = 'Gallery Sports',
  onCreateDraftOrder,
  onEditDraftOrder,
  onUpdateDraft,
  onConvertDraftToOrder,
}: CmsDraftOrdersPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [activeTab, setActiveTab] = useState<DraftListTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'total-desc'>('date-desc');
  const [selectedDraftId, setSelectedDraftId] = useState<string>(
    () => drafts[0]?.id ?? ''
  );
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [actionNotice, setActionNotice] = useState<{
    message: string;
    waUrl?: string;
  } | null>(null);
  const [busyDraftId, setBusyDraftId] = useState<string | null>(null);

  const kpis = useMemo(() => computeDraftKpis(drafts), [drafts]);

  const tabCounts = useMemo(
    () => ({
      all: drafts.length,
      'open-and-invoice-sent': drafts.filter((d) => d.status !== 'Completed').length,
      open: drafts.filter((d) => d.status === 'Open').length,
      'invoice-sent': drafts.filter((d) => d.status === 'Invoice sent').length,
      completed: drafts.filter((d) => d.status === 'Completed').length,
    }),
    [drafts]
  );

  const filteredDrafts = useMemo(
    () =>
      filterDraftOrders(drafts, {
        tab: activeTab,
        query: searchQuery,
        sortBy,
      }),
    [drafts, activeTab, searchQuery, sortBy]
  );

  const selectedDraft =
    filteredDrafts.find((d) => d.id === selectedDraftId) ??
    drafts.find((d) => d.id === selectedDraftId) ??
    filteredDrafts[0] ??
    null;

  const invoiceSentRate =
    kpis.openDraftsCount > 0
      ? ((kpis.invoicesSentInOpen / kpis.openDraftsCount) * 100).toFixed(1)
      : '0.0';

  const handleExportCsv = () => {
    const csv = buildDraftsCsv(filteredDrafts);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gallery-sports-drafts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendInvoice = (draft: DraftOrderRecord) => {
    const updated: DraftOrderRecord = {
      ...draft,
      status: 'Invoice sent',
      updatedAt: new Date().toISOString(),
    };
    onUpdateDraft(updated);
    const itemLines = draft.items
      .map((i) => `• ${i.name} (${i.variant}) × ${i.quantity} — ${formatBdt(i.price * i.quantity)}`)
      .join('\n');
    const msg = [
      `Invoice ${draft.draftNumber} — ${brandName}`,
      itemLines,
      `Delivery: ${formatBdt(draft.shippingCost)}`,
      `Total Payable: ${formatBdt(draft.total)}`,
    ].join('\n');

    setActionNotice({
      message: `Draft ${draft.draftNumber} marked "Invoice sent" for ${draft.customerName}.`,
      waUrl: buildCustomerWhatsAppDirectUrl(draft.phone, msg),
    });
  };

  const handleCollectOrMarkPaid = async (
    draft: DraftOrderRecord,
    markAsPaid: boolean
  ) => {
    setBusyDraftId(draft.id);
    const res = await onConvertDraftToOrder({ draft, markAsPaid });
    setBusyDraftId(null);
    if (res.ok) {
      setActionNotice({
        message: `Converted ${draft.draftNumber} into live order #${res.orderId}.`,
      });
    } else {
      setActionNotice({
        message: res.error || 'Could not convert draft into order.',
      });
    }
  };

  const cardMotion = (index: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: 0.28,
            delay: index * 0.035,
            ease: SELVO_EASE,
          },
        };

  return (
    <div className="max-w-[1120px] mx-auto space-y-4" data-testid="cms-drafts-panel">
      {/* Header matching Draft.jpg */}
      <motion.div
        {...(prefersReducedMotion
          ? {}
          : {
              initial: { opacity: 0, y: 8 },
              animate: { opacity: 1, y: 0 },
              transition: { duration: 0.22, ease: SELVO_EASE },
            })}
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            Drafts
          </h1>
          <p className="text-[12.5px] text-[#616161]">
            Create draft orders manually for WhatsApp, phone, or custom invoice checkout
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="drafts-export-btn"
            onClick={handleExportCsv}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
          <button
            type="button"
            data-testid="drafts-create-order-btn"
            onClick={onCreateDraftOrder}
            className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create order</span>
          </button>
        </div>
      </motion.div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <motion.div
          {...cardMotion(0)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">Open drafts</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#005BD3] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
              Active
            </span>
          </div>
          <p className="text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
            <CmsMetricCounter value={kpis.openDraftsCount} />
          </p>
          <p className="text-[11.5px] text-[#616161]">
            {kpis.invoicesSentInOpen} invoices sent · {kpis.awaitingReviewCount} awaiting review
          </p>
        </motion.div>

        <motion.div
          {...cardMotion(1)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">Draft order value</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#008060]" />
              Open BDT
            </span>
          </div>
          <p className="text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
            {formatBdt(kpis.totalDraftValue)}
          </p>
          <p className="text-[11.5px] text-[#616161]">Pending payment collection</p>
        </motion.div>

        <motion.div
          {...cardMotion(2)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">Invoices sent</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#B45309]" />
              {invoiceSentRate}%
            </span>
          </div>
          <p className="text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
            <CmsMetricCounter value={kpis.invoicesSentCount} />
          </p>
          <p className="text-[11.5px] text-[#616161]">Awaiting WhatsApp / bKash payment</p>
        </motion.div>

        <motion.div
          {...cardMotion(3)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-[#4A4A4A]">Completed (30d)</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#008060] text-[11px] font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[#008060]" />
              Converted
            </span>
          </div>
          <p className="text-[22px] font-semibold text-[#1A1A1A] tabular-nums">
            <CmsMetricCounter value={kpis.completedCount} />
          </p>
          <p className="text-[11.5px] text-[#616161]">
            {formatBdt(kpis.completedValue)} converted to orders
          </p>
        </motion.div>
      </div>

      {actionNotice && (
        <div className="rounded-[10px] border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[12.5px] text-emerald-900 flex flex-wrap items-center justify-between gap-2">
          <span>{actionNotice.message}</span>
          {actionNotice.waUrl && (
            <a
              href={actionNotice.waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#008060] text-white text-[12px] font-medium"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Send on WhatsApp</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* Filter & Drafts Table Card */}
      <motion.div
        {...cardMotion(4)}
        className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#EAEAEA] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Draft filters">
            {(
              [
                { id: 'all', label: `All (${tabCounts.all})` },
                {
                  id: 'open-and-invoice-sent',
                  label: `Open and invoice sent (${tabCounts['open-and-invoice-sent']})`,
                },
                { id: 'open', label: `Open (${tabCounts.open})` },
                { id: 'invoice-sent', label: `Invoice sent (${tabCounts['invoice-sent']})` },
                { id: 'completed', label: `Completed (${tabCounts.completed})` },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#E3E3E3] text-[#1A1A1A] font-semibold'
                      : 'text-[#616161] hover:text-[#1A1A1A] hover:bg-[#F5F5F5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial sm:w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="drafts-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search #D draft or customer..."
                className="w-full h-8 pl-8 pr-2.5 rounded-[8px] border border-[#D4D4D4] bg-[#FAFAFA] text-[12px] text-[#1A1A1A] placeholder:text-[#8A8A8A] focus:outline-none focus:bg-white"
              />
            </div>

            <select
              aria-label="Sort drafts"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'date-desc' | 'date-asc' | 'total-desc')
              }
              className="h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12px] font-medium text-[#303030] cursor-pointer"
            >
              <option value="date-desc">Sort: Date</option>
              <option value="date-asc">Sort: Oldest</option>
              <option value="total-desc">Sort: Highest Total</option>
            </select>
          </div>
        </div>

        {filteredDrafts.length === 0 ? (
          <div className="py-12 text-center">
            <FileText className="w-8 h-8 text-[#8A8A8A] mx-auto mb-2" />
            <p className="text-[14px] font-medium text-[#1A1A1A]">No draft orders found</p>
            <p className="mt-1 text-[12px] text-[#616161]">
              Create a new WhatsApp or phone draft order to start collecting payment.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-[#EAEAEA] text-[11.5px] font-medium text-[#616161]">
                  <th className="w-10 py-2.5 pl-4 pr-2">
                    <input
                      type="checkbox"
                      aria-label="Select all drafts"
                      checked={
                        filteredDrafts.length > 0 &&
                        filteredDrafts.every((d) => Boolean(checkedIds[d.id]))
                      }
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const next: Record<string, boolean> = {};
                        if (checked) {
                          filteredDrafts.forEach((d) => {
                            next[d.id] = true;
                          });
                        }
                        setCheckedIds(next);
                      }}
                      className="w-3.5 h-3.5 rounded border-[#D4D4D4] accent-[#1A1A1A] cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-3 font-medium">Draft order</th>
                  <th className="py-2.5 px-3 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium">Customer</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 pl-3 pr-4 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF] text-[12.5px]">
                {filteredDrafts.map((draft) => {
                  const isSelected = selectedDraft?.id === draft.id;
                  return (
                    <tr
                      key={draft.id}
                      data-testid={`draft-row-${draft.draftNumber.replace('#', '')}`}
                      className={`transition-colors ${
                        isSelected ? 'bg-[#F5F7FA]' : 'hover:bg-[#FAFAFA]'
                      }`}
                    >
                      <td className="py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          aria-label={`Select draft ${draft.draftNumber}`}
                          checked={Boolean(checkedIds[draft.id])}
                          onChange={(e) =>
                            setCheckedIds((prev) => ({
                              ...prev,
                              [draft.id]: e.target.checked,
                            }))
                          }
                          className="w-3.5 h-3.5 rounded border-[#D4D4D4] accent-[#1A1A1A] cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => setSelectedDraftId(draft.id)}
                          className="font-semibold text-[#1A1A1A] hover:text-[#005BD3] hover:underline cursor-pointer"
                        >
                          {draft.draftNumber}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-[#616161] whitespace-nowrap">
                        {formatOrderDateShort(draft.createdAt, true)}
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => setSelectedDraftId(draft.id)}
                          className="font-medium text-[#1A1A1A] hover:underline cursor-pointer text-left"
                        >
                          {draft.customerName}
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                            draft.status === 'Completed'
                              ? 'bg-[#D1F7C4] text-[#008060]'
                              : draft.status === 'Invoice sent'
                              ? 'bg-[#EEF4FF] text-[#005BD3]'
                              : 'bg-[#ECECEC] text-[#4A4A4A]'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {draft.status}
                        </span>
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right font-semibold text-[#1A1A1A] tabular-nums">
                        {formatBdt(draft.total)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* Bottom Selected Draft Line-Item Preview Card matching Draft.jpg */}
      {selectedDraft && (
        <motion.div
          {...cardMotion(5)}
          data-testid="draft-preview-card"
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[14px] font-semibold text-[#1A1A1A]">
                Inside {selectedDraft.draftNumber} — {selectedDraft.customerName}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                  selectedDraft.status === 'Completed'
                    ? 'bg-[#D1F7C4] text-[#008060]'
                    : selectedDraft.status === 'Invoice sent'
                    ? 'bg-[#EEF4FF] text-[#005BD3]'
                    : 'bg-[#ECECEC] text-[#4A4A4A]'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {selectedDraft.status}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="draft-preview-edit-btn"
                onClick={() => onEditDraftOrder(selectedDraft)}
                className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12px] font-medium text-[#303030] inline-flex items-center gap-1 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit draft</span>
              </button>
              <button
                type="button"
                onClick={() => handleSendInvoice(selectedDraft)}
                className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12px] font-medium text-[#303030] cursor-pointer"
              >
                Send invoice
              </button>
              {selectedDraft.status !== 'Completed' && (
                <>
                  <button
                    type="button"
                    disabled={busyDraftId === selectedDraft.id}
                    onClick={() => void handleCollectOrMarkPaid(selectedDraft, true)}
                    className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12px] font-medium text-[#303030] cursor-pointer disabled:opacity-60"
                  >
                    Mark as paid
                  </button>
                  <button
                    type="button"
                    disabled={busyDraftId === selectedDraft.id}
                    data-testid="draft-preview-collect-btn"
                    onClick={() => void handleCollectOrMarkPaid(selectedDraft, true)}
                    className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Collect payment</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="space-y-2">
            {selectedDraft.items.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-[9px] border border-[#EAEAEA] bg-[#FAFAFA] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
              >
                <span className="font-medium text-[#1A1A1A]">
                  {item.name} — {item.variant} ({item.sku})
                  {idx === selectedDraft.items.length - 1 &&
                  selectedDraft.discountAmount > 0 &&
                  selectedDraft.discountLabel
                    ? ` · Discount ${selectedDraft.discountLabel}`
                    : ''}
                </span>
                <span className="text-[#4A4A4A] tabular-nums">
                  {item.quantity} × {formatBdt(item.price)}{' '}
                  <strong className="ml-2 text-[#1A1A1A]">
                    {formatBdt(item.price * item.quantity)}
                  </strong>
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}
