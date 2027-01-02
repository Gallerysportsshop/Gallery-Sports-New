import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Check,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  PackageCheck,
  Plus,
  Printer,
  Send,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { formatOrderDateShort } from '../data/analyticsData';
import {
  ORDER_STATUS_STEPS,
  type CustomerOrderRecord,
  type OrderStatus,
  formatOrderStageLabel,
  getOrderStatusIndex,
  isPathaoExceptionStatus,
  isRedxExceptionStatus,
  normalizeOrderId,
} from '../data/customerPortalData';
import {
  ORDER_DELIVERY_METHODS,
  buildOrderActivityTimeline,
  deriveShippingLabelsFromOrders,
  formatBdt,
  isInsideDhakaDistrict,
  isNoEmailPlaceholder,
  resolveOrderChannel,
  resolveOrderDeliveryMethod,
  resolveOrderFulfillmentStatus,
  resolveOrderItemImage,
  resolveOrderPaymentStatus,
} from '../data/ordersWorkflowLogic';
import {
  formatLoyaltyEarnStatusLabel,
  formatPointsLabel,
} from '../data/loyaltyLogic';
import type { ShopProduct } from '../data/shopData';
import { SELVO_EASE } from './CmsMotionPrimitives';
import { OrderInvoiceModal, ShippingLabelModal } from './CmsPrintableDocuments';

function OrderItemThumbnail({
  item,
  products,
}: {
  item: CustomerOrderRecord['items'][number];
  products?: readonly ShopProduct[];
}) {
  const src = resolveOrderItemImage(item, products);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={item.name}
        data-testid={`order-item-image-fallback-${item.productId}`}
        className="w-11 h-11 rounded-[8px] border border-[#E3E3E3] bg-[#F7F7F7] flex items-center justify-center text-[#8A8A8A] shrink-0"
      >
        <Package className="w-4 h-4" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={item.name}
      data-testid={`order-item-image-${item.productId}`}
      onError={() => setFailedSrc(src)}
      className="w-11 h-11 rounded-[8px] object-cover border border-[#E3E3E3] bg-[#F7F7F7] shrink-0"
    />
  );
}

interface CmsOrderDetailSplitViewProps {
  order: CustomerOrderRecord;
  products?: readonly ShopProduct[];
  adminToken?: string;
  autoSendWhatsApp: boolean;
  isSaving: boolean;
  isDispatchingPathao: boolean;
  isDispatchingRedx?: boolean;
  readOnly?: boolean;
  feedback?: { kind: 'success' | 'error'; message: string };
  onBack: () => void;
  onUpdateStatus: (
    orderId: string,
    status: OrderStatus,
    estimatedDelivery: string,
    forceSendWhatsApp?: boolean
  ) => Promise<void>;
  onPatchDetails: (
    orderId: string,
    patch: Record<string, unknown>
  ) => Promise<void>;
  onSendToPathao: (orderId: string) => Promise<void>;
  onSendToRedx?: (orderId: string) => Promise<void>;
  onDeleteOrder?: (orderId: string) => Promise<void>;
}

export function CmsOrderDetailSplitView({
  order,
  products,
  adminToken,
  autoSendWhatsApp,
  isSaving,
  isDispatchingPathao,
  isDispatchingRedx = false,
  readOnly = false,
  feedback,
  onBack,
  onUpdateStatus,
  onPatchDetails,
  onSendToPathao,
  onSendToRedx,
  onDeleteOrder,
}: CmsOrderDetailSplitViewProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const orderId = normalizeOrderId(order.orderId);

  const [statusDraft, setStatusDraft] = useState<OrderStatus>(order.status);
  const [etaDraft, setEtaDraft] = useState(order.estimatedDelivery ?? '');
  const [reviewInviteState, setReviewInviteState] = useState<{
    loading: boolean;
    copied: boolean;
    shareUrl?: string;
    whatsappShareUrl?: string;
    error?: string;
  }>({ loading: false, copied: false });

  const handleCopyReviewLink = async () => {
    if (!adminToken) return;
    setReviewInviteState({ loading: true, copied: false });
    try {
      const res = await fetch(
        `/api/admin/reviews/invite-link/${encodeURIComponent(orderId)}`,
        {
          headers: { Authorization: `Bearer ${adminToken}` },
        }
      );
      const payload = (await res.json().catch(() => ({}))) as {
        shareUrl?: string;
        whatsappShareUrl?: string;
        error?: string;
      };
      if (!res.ok || !payload.shareUrl) {
        setReviewInviteState({
          loading: false,
          copied: false,
          error: payload.error || 'Could not generate review link.',
        });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload.shareUrl).catch(() => {});
      }
      setReviewInviteState({
        loading: false,
        copied: true,
        shareUrl: payload.shareUrl,
        whatsappShareUrl: payload.whatsappShareUrl,
      });
    } catch {
      setReviewInviteState({
        loading: false,
        copied: false,
        error: 'Network error while generating review link.',
      });
    }
  };
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesDraft, setNotesDraft] = useState(order.notes ?? '');
  const [editingAddress, setEditingAddress] = useState(false);
  const [addressDraft, setAddressDraft] = useState(order.address);
  const [areaDraft, setAreaDraft] = useState(order.area ?? '');
  const [zoneDraft, setZoneDraft] = useState(order.zone ?? '');
  const [cityDraft, setCityDraft] = useState(order.city);
  const [phoneDraft, setPhoneDraft] = useState(order.phone ?? '');
  const [tagInput, setTagInput] = useState('');
  const [showLabelModal, setShowLabelModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const paymentStatus = resolveOrderPaymentStatus(order);
  const fulfillmentStatus = resolveOrderFulfillmentStatus(order);
  const channel = resolveOrderChannel(order);
  const deliveryMethod = resolveOrderDeliveryMethod(order);
  const timeline = buildOrderActivityTimeline(order);
  const tags = order.tags ?? [];
  const stageStep = getOrderStatusIndex(order.status) + 1;

  const derivedLabel = deriveShippingLabelsFromOrders([
    order.labelInfo || order.pathao?.consignmentId || order.redx?.trackingId
      ? order
      : {
          ...order,
          labelInfo: {
            labelId: `#LBL-${orderId.replace(/[^0-9]/g, '').slice(-4) || '4090'}`,
            carrier: order.deliveryMethod === 'RedX Express' ? 'RedX Standard' : 'Pathao Parcel',
            trackingNumber:
              order.deliveryMethod === 'RedX Express'
                ? `RDX-${orderId}`
                : `PTH-${orderId}`,
            status: 'Ready to print',
            cost: isInsideDhakaDistrict(order.city) ? 80 : 150,
            createdAt: order.placedAt,
          },
        },
  ])[0];

  const handleAddTag = async () => {
    const clean = tagInput.trim();
    if (!clean) return;
    if (!tags.includes(clean)) {
      await onPatchDetails(orderId, {
        tags: [...tags, clean],
        activityNote: `Added tag "${clean}"`,
      });
    }
    setTagInput('');
  };

  const handleRemoveTag = async (tag: string) => {
    await onPatchDetails(orderId, {
      tags: tags.filter((t) => t !== tag),
      activityNote: `Removed tag "${tag}"`,
    });
  };

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: SELVO_EASE }}
      data-testid={`cms-order-detail-${orderId}`}
      className="max-w-[1120px] mx-auto space-y-4"
    >
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="order-detail-back-btn"
            onClick={onBack}
            className="w-8 h-8 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] flex items-center justify-center text-[#303030] cursor-pointer"
            aria-label="Back to All Orders"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A] tabular-nums">
                #{orderId}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                  paymentStatus === 'Paid'
                    ? 'bg-[#D1F7C4] text-[#008060]'
                    : paymentStatus === 'Refunded'
                    ? 'bg-[#FDE2E1] text-[#8E1F1F]'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {paymentStatus}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                  fulfillmentStatus === 'Fulfilled'
                    ? 'bg-[#D1F7C4] text-[#008060]'
                    : fulfillmentStatus === 'Partial'
                    ? 'bg-[#EEF4FF] text-[#005BD3]'
                    : fulfillmentStatus === 'Restocked'
                    ? 'bg-[#F3F4F6] text-[#4B5563]'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {fulfillmentStatus}
              </span>
            </div>
            <p className="text-[12px] text-[#616161] mt-0.5">
              {formatOrderDateShort(order.placedAt, true)} from {channel} · Step {stageStep}/5 (
              {formatOrderStageLabel(order.status)})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {paymentStatus !== 'Paid' && (
            <button
              type="button"
              data-testid="order-detail-mark-paid-btn"
              disabled={isSaving}
              onClick={() =>
                void onPatchDetails(orderId, {
                  paymentStatus: 'Paid',
                  activityNote: 'Payment marked as Paid by admin.',
                })
              }
              className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#1A1A1A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5 text-[#008060]" />
              <span>Mark as Paid</span>
            </button>
          )}
          <button
            type="button"
            data-testid="order-detail-print-label-btn"
            onClick={() => setShowLabelModal(true)}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Label</span>
          </button>
          <button
            type="button"
            data-testid="order-detail-print-invoice-btn"
            onClick={() => setShowInvoiceModal(true)}
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12.5px] font-medium text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Invoice</span>
          </button>
          {!order.pathao?.consignmentId && !readOnly && (
            <button
              type="button"
              data-testid={`cms-order-send-pathao-${orderId}`}
              disabled={isDispatchingPathao || isDispatchingRedx || isSaving}
              onClick={() => void onSendToPathao(orderId)}
              className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {isDispatchingPathao ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Truck className="w-3.5 h-3.5" />
              )}
              <span>{isDispatchingPathao ? 'Booking Pathao...' : 'Book Pathao Courier'}</span>
            </button>
          )}
          {!order.redx?.trackingId && onSendToRedx && !readOnly && (
            <button
              type="button"
              data-testid={`cms-order-send-redx-${orderId}`}
              disabled={isDispatchingRedx || isDispatchingPathao || isSaving}
              onClick={() => void onSendToRedx(orderId)}
              className="h-8 px-3.5 rounded-[8px] border border-[#1A1A1A] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {isDispatchingRedx ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Truck className="w-3.5 h-3.5 text-[#008060]" />
              )}
              <span>{isDispatchingRedx ? 'Booking RedX...' : 'Book RedX Courier'}</span>
            </button>
          )}
          <button
            type="button"
            data-testid="order-detail-archive-btn"
            disabled={isSaving || readOnly}
            onClick={() =>
              void onPatchDetails(orderId, {
                archived: !order.archived,
                activityNote: order.archived ? 'Order unarchived' : 'Order archived',
              })
            }
            className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] disabled:opacity-50 text-[12.5px] font-medium text-[#616161] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>{order.archived ? 'Unarchive' : 'Archive'}</span>
          </button>
          {onDeleteOrder && !readOnly && (
            confirmingDelete ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="order-detail-confirm-delete-btn"
                  disabled={isSaving}
                  onClick={() => void onDeleteOrder(orderId)}
                  className="h-8 px-3 rounded-[8px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>Confirm delete</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12px] font-medium text-[#616161] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="order-detail-delete-btn"
                disabled={isSaving}
                onClick={() => setConfirmingDelete(true)}
                className="h-8 px-3 rounded-[8px] border border-red-200 bg-white hover:bg-red-50 text-[12.5px] font-medium text-red-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          data-testid={`cms-order-feedback-${orderId}`}
          className={`rounded-[10px] px-3.5 py-2.5 text-[12.5px] font-medium flex items-center gap-2 ${
            feedback.kind === 'success'
              ? 'bg-[#D1F7C4]/50 text-[#008060] border border-[#A7F3D0]'
              : 'bg-[#FDE2E1] text-[#8E1F1F] border border-red-200'
          }`}
        >
          {feedback.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 70 / 30 Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 70% (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Fulfillment & Items Card */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EAEAEA] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-[#008060]" />
                <h2 className="text-[14px] font-semibold text-[#1A1A1A]">
                  {fulfillmentStatus} ({order.items.reduce((s, i) => s + i.quantity, 0)} items)
                </h2>
              </div>
              <span className="text-[12px] text-[#616161]">{deliveryMethod}</span>
            </div>

            <div className="divide-y divide-[#EFEFEF]">
              {order.items.map((item) => (
                <div
                  key={`${orderId}-${item.key}`}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <OrderItemThumbnail item={item} products={products} />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#1A1A1A] truncate">
                        {item.name}
                      </p>
                      <p className="text-[11.5px] text-[#616161]">
                        Variant: {item.variant} · {formatBdt(item.price)} × {item.quantity}
                      </p>
                      {item.bundleItems && item.bundleItems.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-[11px] text-[#616161]">
                          {item.bundleItems.map((comp, idx) => (
                            <li key={`${comp.productId}-${idx}`}>
                              • {comp.quantity * item.quantity}× {comp.name} ({comp.variant})
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                  <p className="text-[13px] font-semibold text-[#1A1A1A] tabular-nums shrink-0">
                    {formatBdt(item.price * item.quantity)}
                  </p>
                </div>
              ))}
            </div>

            {/* Stage & Pathao Controls */}
            <div className="p-4 bg-[#FAFAFA] border-t border-[#EAEAEA] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={`detail-status-${orderId}`}
                    className="block text-[11.5px] font-medium text-[#4A4A4A] mb-1"
                  >
                    Delivery Stage (Customer Portal Status)
                  </label>
                  <select
                    id={`detail-status-${orderId}`}
                    data-testid={`cms-order-status-select-${orderId}`}
                    value={statusDraft}
                    onChange={(e) => setStatusDraft(e.target.value as OrderStatus)}
                    className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] cursor-pointer"
                  >
                    {ORDER_STATUS_STEPS.map((stage) => (
                      <option key={stage} value={stage}>
                        {formatOrderStageLabel(stage)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor={`detail-eta-${orderId}`}
                    className="block text-[11.5px] font-medium text-[#4A4A4A] mb-1"
                  >
                    Estimated Delivery Label
                  </label>
                  <input
                    id={`detail-eta-${orderId}`}
                    type="text"
                    data-testid={`cms-order-eta-${orderId}`}
                    value={etaDraft}
                    onChange={(e) => setEtaDraft(e.target.value)}
                    placeholder="e.g. Dec 15 Tuesday"
                    className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {order.status === 'Order Placed' && (
                  <button
                    type="button"
                    data-testid={`cms-order-confirm-${orderId}`}
                    disabled={isSaving || isDispatchingPathao}
                    onClick={() =>
                      void onUpdateStatus(orderId, 'Order Processing', etaDraft, true)
                    }
                    className="h-8 px-3.5 rounded-[8px] bg-[#008060] hover:bg-[#006E52] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Confirm &amp; Send WhatsApp</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid={`cms-order-save-${orderId}`}
                  disabled={isSaving || isDispatchingPathao || isDispatchingRedx}
                  onClick={() =>
                    void onUpdateStatus(orderId, statusDraft, etaDraft, autoSendWhatsApp)
                  }
                  className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>Save Fulfillment Stage</span>
                </button>
              </div>
            </div>
          </div>

          {/* Pathao Consignment Card */}
          {order.pathao?.consignmentId && (
            <div
              data-testid={`cms-order-pathao-card-${orderId}`}
              className={`rounded-[12px] border p-4 space-y-2.5 ${
                isPathaoExceptionStatus(order.pathao.courierStatus)
                  ? 'bg-[#FDE2E1]/40 border-red-200'
                  : 'bg-white border-[#E3E3E3]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1A1A1A]">
                  <Truck className="w-4 h-4 text-[#008060]" />
                  <span>Pathao Consignment:</span>
                  <code className="font-mono text-[12px] bg-[#F7F7F7] px-2 py-0.5 rounded border border-[#E3E3E3]">
                    {order.pathao.consignmentId}
                  </code>
                  <span className="px-2 py-0.5 rounded-full bg-[#EEF4FF] text-[#005BD3] text-[11px] font-medium">
                    {order.pathao.courierStatusLabel}
                  </span>
                </div>
                <span className="text-[12px] text-[#616161] tabular-nums">
                  {order.paymentMethod === 'cod'
                    ? `COD ${formatBdt(order.total)}`
                    : 'Prepaid (COD ৳0)'}
                  {typeof order.pathao.deliveryFee === 'number'
                    ? ` · Fee ${formatBdt(order.pathao.deliveryFee)}`
                    : ''}
                </span>
              </div>
              {(order.pathao.recipientCity ||
                order.pathao.recipientZone ||
                order.pathao.recipientArea) && (
                <p className="text-[12px] text-[#616161]">
                  {[
                    order.pathao.recipientCity,
                    order.pathao.recipientZone,
                    order.pathao.recipientArea,
                  ]
                    .filter(Boolean)
                    .join(' → ')}
                </p>
              )}
            </div>
          )}

          {/* RedX Consignment Card */}
          {order.redx?.trackingId && (
            <div
              data-testid={`cms-order-redx-card-${orderId}`}
              className={`rounded-[12px] border p-4 space-y-2.5 ${
                isRedxExceptionStatus(order.redx.courierStatus)
                  ? 'bg-[#FDE2E1]/40 border-red-200'
                  : 'bg-white border-[#E3E3E3]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1A1A1A]">
                  <Truck className="w-4 h-4 text-[#008060]" />
                  <span>RedX Tracking ID:</span>
                  <code className="font-mono text-[12px] bg-[#F7F7F7] px-2 py-0.5 rounded border border-[#E3E3E3]">
                    {order.redx.trackingId}
                  </code>
                  <span className="px-2 py-0.5 rounded-full bg-[#E3F5EE] text-[#008060] text-[11px] font-medium">
                    {order.redx.courierStatusLabel}
                  </span>
                </div>
                <span className="text-[12px] text-[#616161] tabular-nums">
                  {order.redx.deliveryArea ? `${order.redx.deliveryArea} · ` : ''}
                  {order.paymentMethod === 'cod'
                    ? `COD ${formatBdt(order.total)}`
                    : 'Prepaid (COD ৳0)'}
                  {typeof order.redx.deliveryFee === 'number'
                    ? ` · Fee ${formatBdt(order.redx.deliveryFee)}`
                    : ''}
                </span>
              </div>
            </div>
          )}

          {/* Payment Summary Card */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[#1A1A1A]">Payment</h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                  paymentStatus === 'Paid'
                    ? 'bg-[#D1F7C4] text-[#008060]'
                    : paymentStatus === 'Refunded'
                    ? 'bg-[#FDE2E1] text-[#8E1F1F]'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                {paymentStatus}
              </span>
            </div>

            <div className="space-y-1.5 text-[13px]">
              <div className="flex justify-between text-[#4A4A4A]">
                <span>Subtotal ({order.items.reduce((s, i) => s + i.quantity, 0)} items)</span>
                <span className="tabular-nums">{formatBdt(order.subtotal)}</span>
              </div>
              {((order.couponDiscount ?? order.discountAmount ?? 0) > 0) && (
                <div className="flex justify-between text-[#008060]">
                  <span>
                    Discount{' '}
                    {order.couponCode
                      ? `(Code: ${order.couponCode})`
                      : order.discountLabel
                      ? `(${order.discountLabel})`
                      : ''}
                  </span>
                  <span className="tabular-nums">
                    -{formatBdt(order.couponDiscount ?? order.discountAmount ?? 0)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#4A4A4A]">
                <span>
                  Shipping ({deliveryMethod}
                  {order.shippingSource === 'pathao-api'
                    ? ' · Pathao API'
                    : order.shippingSource === 'fallback'
                    ? ' · Fallback rate'
                    : ''}
                  {typeof order.shippingWeightKg === 'number' && order.shippingWeightKg > 0
                    ? ` · ${order.shippingWeightKg} kg`
                    : ''}
                  )
                </span>
                <span className="tabular-nums">{formatBdt(order.shipping)}</span>
              </div>
              {(order.loyaltyPointsRedeemed ?? 0) > 0 && (
                <div className="flex justify-between text-[#008060]">
                  <span>
                    Points redeemed (-{order.loyaltyPointsRedeemed}{' '}
                    {order.loyaltyPointsRedeemed === 1 ? 'point' : 'points'})
                  </span>
                  <span className="tabular-nums">
                    -{formatBdt(order.loyaltyDiscount ?? order.loyaltyPointsRedeemed ?? 0)}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-[#EFEFEF] flex justify-between font-semibold text-[#1A1A1A] text-[14px]">
                <span>Total</span>
                <span className="tabular-nums">{formatBdt(order.total)}</span>
              </div>
              <div
                data-testid="admin-order-loyalty-summary"
                className="pt-2 border-t border-[#EFEFEF] space-y-0.5 text-[12px] text-[#4A4A4A]"
              >
                <p>
                  Points earned from this order:{' '}
                  <span className="font-semibold text-[#1A1A1A] tabular-nums">
                    +{Math.max(0, Math.floor(order.loyaltyPointsEarned ?? 0))}{' '}
                    {(order.loyaltyPointsEarned ?? 0) === 1 ? 'point' : 'points'}
                  </span>{' '}
                  <span className="text-[#616161]">
                    ({formatLoyaltyEarnStatusLabel(order.loyaltyEarnStatus)})
                  </span>
                </p>
                {(order.loyaltyPointsRedeemed ?? 0) > 0 && (
                  <p>
                    Points redeemed:{' '}
                    <span className="font-semibold text-[#008060] tabular-nums">
                      -{order.loyaltyPointsRedeemed}{' '}
                      {order.loyaltyPointsRedeemed === 1 ? 'point' : 'points'}
                    </span>{' '}
                    <span className="text-[#616161]">
                      ({formatBdt(order.loyaltyDiscount ?? order.loyaltyPointsRedeemed ?? 0)} discount)
                    </span>
                  </p>
                )}
                {typeof order.loyaltyBalanceAfterOrder === 'number' && (
                  <p>
                    Total loyalty balance:{' '}
                    <span className="font-semibold text-[#1A1A1A] tabular-nums">
                      {formatPointsLabel(order.loyaltyBalanceAfterOrder)}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEFEF]">
              <span className="text-[12px] text-[#616161]">
                Method: {order.paymentMethod === 'cod' ? 'Cash on Delivery (COD)' : 'Online Card / Prepaid'}
              </span>
              <div className="flex items-center gap-2">
                {paymentStatus !== 'Refunded' && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      void onPatchDetails(orderId, {
                        paymentStatus: 'Refunded',
                        fulfillmentStatus: 'Restocked',
                        activityNote: 'Order marked as Refunded & Restocked.',
                      })
                    }
                    className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[12px] font-medium text-[#8E1F1F] cursor-pointer"
                  >
                    Mark Refunded
                  </button>
                )}
                {paymentStatus !== 'Paid' && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      void onPatchDetails(orderId, {
                        paymentStatus: 'Paid',
                        activityNote: 'Payment verified & marked Paid.',
                      })
                    }
                    className="h-8 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12px] font-medium cursor-pointer"
                  >
                    Mark as Paid
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Activity Timeline Card */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
            <h2 className="text-[14px] font-semibold text-[#1A1A1A]">Activity Timeline</h2>
            <div className="space-y-2.5">
              {timeline.map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-start justify-between gap-3 text-[12.5px] pb-2.5 border-b border-[#F3F3F3] last:border-b-0 last:pb-0"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        evt.tone === 'danger'
                          ? 'bg-[#DC2626]'
                          : evt.tone === 'success'
                          ? 'bg-[#008060]'
                          : 'bg-[#6B7280]'
                      }`}
                    />
                    <div>
                      <p className="text-[#1A1A1A] font-medium">{evt.message}</p>
                      <p className="text-[11.5px] text-[#616161]">{evt.actor}</p>
                    </div>
                  </div>
                  <span className="text-[11.5px] text-[#616161] shrink-0 tabular-nums">
                    {formatOrderDateShort(evt.timestamp, true)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 30% (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Notes Card */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[13.5px] font-semibold text-[#1A1A1A]">Notes</h3>
              <button
                type="button"
                onClick={() => setEditingNotes((v) => !v)}
                className="text-[12px] font-medium text-[#005BD3] hover:underline cursor-pointer"
              >
                {editingNotes ? 'Cancel' : 'Edit'}
              </button>
            </div>
            {editingNotes ? (
              <div className="space-y-2">
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Add courier or customer note..."
                  className="w-full rounded-[8px] border border-[#D4D4D4] p-2.5 text-[12.5px] text-[#1A1A1A]"
                />
                <button
                  type="button"
                  onClick={() => {
                    void onPatchDetails(orderId, {
                      notes: notesDraft,
                      activityNote: 'Updated order notes.',
                    });
                    setEditingNotes(false);
                  }}
                  className="h-8 px-3 rounded-[8px] bg-[#1A1A1A] text-white text-[12px] font-medium cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            ) : (
              <p className="text-[12.5px] text-[#4A4A4A] rounded-[8px] bg-[#F7F7F7] px-3 py-2">
                {order.notes?.trim() || 'No internal notes added yet.'}
              </p>
            )}
          </div>

          {/* Customer Card */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-2.5">
            <h3 className="text-[13.5px] font-semibold text-[#1A1A1A]">Customer</h3>
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-[8px] bg-[#EEF4FF] text-[#005BD3] text-[12px] font-semibold flex items-center justify-center shrink-0">
                {order.customerName
                  .split(/\s+/)
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#1A1A1A] truncate">
                  {order.customerName}
                </p>
                <p className="text-[11.5px] text-[#616161] truncate">
                  {isNoEmailPlaceholder(order.email)
                    ? 'Null (no email)'
                    : order.email.trim() || 'No email provided'}
                </p>
              </div>
            </div>
            {order.phone && (
              <p className="text-[12px] text-[#303030] tabular-nums">{order.phone}</p>
            )}
            {order.whatsappNotification?.whatsappUrl && (
              <a
                href={order.whatsappNotification.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#008060] hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Message on WhatsApp</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {order.status === 'Delivered' && adminToken && (
              <div className="pt-2 border-t border-[#EFEFEF] space-y-1.5">
                <button
                  type="button"
                  data-testid="cms-copy-review-link-btn"
                  disabled={reviewInviteState.loading}
                  onClick={() => void handleCopyReviewLink()}
                  className="w-full h-8 px-3 rounded-[7px] border border-[#D4D4D4] bg-[#FAFAFA] hover:bg-[#F1F1F1] text-[12px] font-medium text-[#1A1A1A] cursor-pointer disabled:opacity-60"
                >
                  {reviewInviteState.loading
                    ? 'Generating link...'
                    : reviewInviteState.copied
                    ? 'Review link copied!'
                    : 'Copy verified review link'}
                </button>
                {reviewInviteState.whatsappShareUrl && (
                  <a
                    href={reviewInviteState.whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#008060] hover:underline"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>Share link via WhatsApp</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {reviewInviteState.error && (
                  <p className="text-[11.5px] text-red-600">{reviewInviteState.error}</p>
                )}
              </div>
            )}
          </div>

          {/* Editable Shipping Address Card */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[13.5px] font-semibold text-[#1A1A1A] inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#616161]" />
                <span>Shipping address</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingAddress((v) => !v)}
                className="text-[12px] font-medium text-[#005BD3] hover:underline cursor-pointer"
              >
                {editingAddress ? 'Cancel' : 'Edit'}
              </button>
            </div>
            {editingAddress ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={addressDraft}
                  onChange={(e) => setAddressDraft(e.target.value)}
                  placeholder="Street address"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
                />
                <input
                  type="text"
                  value={cityDraft}
                  onChange={(e) => setCityDraft(e.target.value)}
                  placeholder="City"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
                />
                <input
                  type="text"
                  value={zoneDraft}
                  onChange={(e) => setZoneDraft(e.target.value)}
                  placeholder="Zone"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
                />
                <input
                  type="text"
                  value={areaDraft}
                  onChange={(e) => setAreaDraft(e.target.value)}
                  placeholder="Area / Thana"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
                />
                <input
                  type="text"
                  value={phoneDraft}
                  onChange={(e) => setPhoneDraft(e.target.value)}
                  placeholder="Phone"
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    void onPatchDetails(orderId, {
                      address: addressDraft,
                      city: cityDraft,
                      zone: zoneDraft,
                      area: areaDraft,
                      phone: phoneDraft,
                      activityNote: `Updated shipping address to ${[
                        addressDraft,
                        areaDraft,
                        zoneDraft,
                        cityDraft,
                      ]
                        .filter((part) => part.trim())
                        .join(', ')}.`,
                    });
                    setEditingAddress(false);
                  }}
                  className="h-8 px-3 rounded-[8px] bg-[#1A1A1A] text-white text-[12px] font-medium cursor-pointer"
                >
                  Save Address
                </button>
              </div>
            ) : (
              <div className="text-[12.5px] text-[#4A4A4A] space-y-0.5">
                <p>{order.address}</p>
                {order.area && <p>Area: {order.area}</p>}
                {order.zone && <p>Zone: {order.zone}</p>}
                <p>City: {order.city}, Bangladesh</p>
              </div>
            )}
          </div>

          {/* Delivery Method Card */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-2">
            <h3 className="text-[13.5px] font-semibold text-[#1A1A1A]">Delivery &amp; Channel</h3>
            <select
              aria-label="Order delivery method"
              value={deliveryMethod}
              onChange={(e) =>
                void onPatchDetails(orderId, {
                  deliveryMethod: e.target.value,
                  activityNote: `Changed delivery method to ${e.target.value}.`,
                })
              }
              className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] cursor-pointer"
            >
              {ORDER_DELIVERY_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <p className="text-[11.5px] text-[#616161]">Source channel: {channel}</p>
          </div>

          {/* Tags Card */}
          <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-2.5">
            <h3 className="text-[13.5px] font-semibold text-[#1A1A1A] inline-flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#616161]" />
              <span>Tags</span>
            </h3>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddTag();
                  }
                }}
                placeholder="Add order tags..."
                className="flex-1 h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] text-[12.5px]"
              />
              <button
                type="button"
                aria-label="Add order tag"
                onClick={() => void handleAddTag()}
                className="h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] hover:bg-[#F5F5F5] text-[#303030] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#F1F1F1] text-[11.5px] font-medium text-[#303030]"
                  >
                    {tag}
                    <button
                      type="button"
                      aria-label={`Remove tag ${tag}`}
                      onClick={() => void handleRemoveTag(tag)}
                      className="text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showLabelModal && derivedLabel && (
        <ShippingLabelModal
          label={derivedLabel}
          onClose={() => setShowLabelModal(false)}
          onPrinted={() => {
            void onPatchDetails(orderId, {
              labelInfo: {
                labelId: derivedLabel.labelId,
                carrier: derivedLabel.service,
                trackingNumber: derivedLabel.trackingNumber,
                status: derivedLabel.status === 'Ready to print' ? 'In transit' : derivedLabel.status,
                cost: derivedLabel.cost,
                createdAt: derivedLabel.createdAt,
                printedAt: new Date().toISOString(),
              },
              activityNote: `Printed shipping label ${derivedLabel.labelId}.`,
            });
          }}
        />
      )}
      {showInvoiceModal && (
        <OrderInvoiceModal
          order={order}
          onClose={() => setShowInvoiceModal(false)}
        />
      )}
    </motion.div>
  );
}
