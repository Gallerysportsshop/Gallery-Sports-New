import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Printer, X } from 'lucide-react';
import type { CustomerOrderRecord } from '../data/orderStatusCore';
import { normalizeOrderId } from '../data/orderStatusCore';
import {
  type ShippingLabelRow,
  type ShippingLabelSettings,
  DEFAULT_SHIPPING_SETTINGS,
  createDeterministicBarcodeBars,
  createDeterministicQrMatrix,
  formatBdt,
  resolveOrderPaymentStatus,
} from '../data/ordersWorkflowLogic';
import { SELVO_EASE } from './CmsMotionPrimitives';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerIframePrint(htmlDocument: string) {
  if (typeof document === 'undefined') return;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    if (typeof window !== 'undefined') window.print();
    return;
  }

  doc.open();
  doc.write(htmlDocument);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      if (typeof window !== 'undefined') window.print();
    } finally {
      setTimeout(() => iframe.remove(), 1500);
    }
  }, 120);
}

interface BarcodeSvgProps {
  code: string;
  height?: number;
}

export function DeterministicBarcodeSvg({ code, height = 44 }: BarcodeSvgProps) {
  const bars = useMemo(() => createDeterministicBarcodeBars(code), [code]);
  const width = bars.length * 2;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-[260px] h-11"
      role="img"
      aria-label={`Barcode ${code}`}
    >
      {bars.map((dark, idx) =>
        dark ? (
          <rect key={idx} x={idx * 2} y={0} width={1.6} height={height} fill="#111827" />
        ) : null
      )}
    </svg>
  );
}

export function DeterministicQrSvg({ code }: { code: string }) {
  const matrix = useMemo(() => createDeterministicQrMatrix(code, 15), [code]);
  return (
    <svg
      viewBox="0 0 15 15"
      className="w-16 h-16 shrink-0 border border-[#E3E3E3] bg-white p-1 rounded-[6px]"
      role="img"
      aria-label={`QR code ${code}`}
    >
      {matrix.map((row, rIdx) =>
        row.map((filled, cIdx) =>
          filled ? (
            <rect key={`${rIdx}-${cIdx}`} x={cIdx} y={rIdx} width={1} height={1} fill="#111827" />
          ) : null
        )
      )}
    </svg>
  );
}

interface ShippingLabelModalProps {
  label: ShippingLabelRow;
  settings?: ShippingLabelSettings;
  onClose: () => void;
  onPrinted?: (label: ShippingLabelRow) => void;
}

export function ShippingLabelModal({
  label,
  settings = DEFAULT_SHIPPING_SETTINGS,
  onClose,
  onPrinted,
}: ShippingLabelModalProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [format, setFormat] = useState<'4x6' | 'A4'>(settings.labelFormat);

  const handlePrint = () => {
    const bars = createDeterministicBarcodeBars(label.trackingNumber);
    const barRects = bars
      .map((dark, i) =>
        dark ? `<rect x="${i * 2}" y="0" width="1.6" height="44" fill="#111" />` : ''
      )
      .join('');
    const qrMatrix = createDeterministicQrMatrix(label.trackingNumber, 15);
    const qrRects = qrMatrix
      .map((row, r) =>
        row
          .map((filled, c) =>
            filled ? `<rect x="${c}" y="${r}" width="1" height="1" fill="#111" />` : ''
          )
          .join('')
      )
      .join('');

    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Shipping Label ${escapeHtml(label.labelId)} - #${escapeHtml(label.orderId)}</title>
<style>
  @page { size: ${format === '4x6' ? '4in 6in' : 'A4'}; margin: 10mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111; margin: 0; padding: 12px; }
  .sheet { border: 2px solid #111; padding: 14px; max-width: ${format === '4x6' ? '360px' : '540px'}; margin: 0 auto; }
  .row { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .hr { border-top: 1.5px solid #111; margin: 10px 0; }
  .cod { border: 2px solid #111; padding: 6px 10px; font-weight: 700; font-size: 16px; text-align: right; }
  .muted { color: #555; font-size: 11px; }
</style>
</head>
<body>
  <div class="sheet">
    <div class="row">
      <div>
        <div style="font-weight:800;font-size:15px;">${escapeHtml(settings.senderName)}</div>
        <div class="muted">${escapeHtml(settings.senderAddress)}</div>
        <div class="muted">Tel: ${escapeHtml(settings.senderPhone)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;font-size:13px;">${escapeHtml(label.service)}</div>
        <div class="muted">${escapeHtml(label.labelId)}</div>
      </div>
    </div>
    <div class="hr"></div>
    <div class="row">
      <div>
        <div class="muted" style="text-transform:uppercase;letter-spacing:.06em;">Deliver To</div>
        <div style="font-weight:700;font-size:15px;margin-top:2px;">${escapeHtml(label.customerName)}</div>
        <div style="font-size:13px;margin-top:2px;">${escapeHtml(label.phone)}</div>
        <div style="font-size:12.5px;margin-top:3px;">${escapeHtml(label.address)}, ${escapeHtml(label.city)}</div>
      </div>
      <div class="cod">
        ${label.isPaid ? 'PREPAID' : `COD ${escapeHtml(formatBdt(label.codAmount))}`}
      </div>
    </div>
    <div class="hr"></div>
    <div class="row">
      <div style="flex:1;">
        <svg viewBox="0 0 ${bars.length * 2} 44" style="width:100%;height:44px;">${barRects}</svg>
        <div style="font-family:monospace;font-size:12px;font-weight:700;margin-top:4px;">${escapeHtml(label.trackingNumber)}</div>
        <div class="muted">Order #${escapeHtml(label.orderId)} · ${escapeHtml(label.itemsSummary)}</div>
      </div>
      <svg viewBox="0 0 15 15" style="width:64px;height:64px;border:1px solid #ccc;padding:3px;">${qrRects}</svg>
    </div>
  </div>
</body>
</html>`;

    triggerIframePrint(html);
    onPrinted?.(label);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Shipping label ${label.labelId}`}
      data-testid="shipping-label-print-modal"
      className="cms-modal-backdrop fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.2, ease: SELVO_EASE }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] rounded-[14px] border border-[#E3E3E3] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.22)] overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#EAEAEA] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
              Shipping Label {label.labelId} · Order #{label.orderId}
            </h2>
            <p className="text-[12px] text-[#616161]">
              {label.service} · Tracking {label.trackingNumber}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-[8px] border border-[#D4D4D4] p-0.5 bg-[#F7F7F7]">
              {(['4x6', 'A4'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`px-2.5 py-1 rounded-[6px] text-[11.5px] font-medium cursor-pointer ${
                    format === fmt ? 'bg-[#1A1A1A] text-white' : 'text-[#4A4A4A]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Close shipping label modal"
              onClick={onClose}
              className="w-8 h-8 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center text-[#616161] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 bg-[#F7F7F7]">
          <div
            className={`mx-auto rounded-[10px] border-2 border-[#1A1A1A] bg-white p-4 space-y-3 ${
              format === '4x6' ? 'max-w-[380px]' : 'max-w-full'
            }`}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1A1A1A]/20">
              <div>
                <p className="text-[14px] font-bold text-[#1A1A1A]">{settings.senderName}</p>
                <p className="text-[11px] text-[#616161]">{settings.senderAddress}</p>
                <p className="text-[11px] text-[#616161]">{settings.senderPhone}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="inline-block px-2 py-0.5 rounded bg-[#1A1A1A] text-white text-[11px] font-semibold">
                  {label.service}
                </span>
                <p className="mt-1 text-[11px] font-mono text-[#616161]">{label.labelId}</p>
              </div>
            </div>

            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1A1A1A]/20">
              <div className="min-w-0">
                <p className="text-[10.5px] uppercase tracking-[0.06em] font-semibold text-[#616161]">
                  Deliver To
                </p>
                <p className="text-[14px] font-bold text-[#1A1A1A]">{label.customerName}</p>
                <p className="text-[12px] text-[#303030] tabular-nums">{label.phone}</p>
                <p className="text-[12px] text-[#4A4A4A] mt-0.5">
                  {label.address}, {label.city}
                </p>
              </div>

              <div className="shrink-0 rounded-[8px] border-2 border-[#1A1A1A] px-3 py-1.5 text-right">
                <p className="text-[10px] uppercase tracking-[0.06em] text-[#616161] font-semibold">
                  {label.isPaid ? 'Payment' : 'Collect COD'}
                </p>
                <p className="text-[15px] font-bold text-[#1A1A1A] tabular-nums">
                  {label.isPaid ? 'PREPAID' : formatBdt(label.codAmount)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <DeterministicBarcodeSvg code={label.trackingNumber} />
                <p className="text-[12px] font-mono font-bold text-[#1A1A1A] tracking-wide">
                  {label.trackingNumber}
                </p>
                <p className="text-[11px] text-[#616161] truncate">
                  Order #{label.orderId} · {label.itemsSummary}
                </p>
              </div>
              <DeterministicQrSvg code={label.trackingNumber} />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#EAEAEA] bg-white flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[13px] font-medium text-[#303030] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            data-testid="confirm-print-shipping-label-btn"
            onClick={handlePrint}
            className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Label ({format})</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}

interface PackingSlipsModalProps {
  orders: readonly CustomerOrderRecord[];
  senderName?: string;
  onClose: () => void;
}

export function PackingSlipsModal({
  orders,
  senderName = 'Gallery Sports® Bangladesh',
  onClose,
}: PackingSlipsModalProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const handlePrintSlips = () => {
    const slipsHtml = orders
      .map((order) => {
        const oid = normalizeOrderId(order.orderId);
        const rows = order.items
          .map((i) => {
            const subItems =
              i.bundleItems && i.bundleItems.length > 0
                ? `<div style="font-size:11px;color:#666;margin-top:2px;">${i.bundleItems
                    .map((c) => `• ${c.quantity * i.quantity}× ${escapeHtml(c.name)} (${escapeHtml(c.variant)})`)
                    .join('<br/>')}</div>`
                : '';
            return `<tr><td>${escapeHtml(i.name)} (${escapeHtml(i.variant)})${subItems}</td><td style="text-align:right;">${i.quantity}</td><td style="text-align:right;">${escapeHtml(formatBdt(i.price * i.quantity))}</td></tr>`;
          })
          .join('');
        const promoVal = order.couponDiscount ?? order.discountAmount ?? 0;
        const promoLine =
          promoVal > 0
            ? `<div style="text-align:right;margin-top:4px;font-size:12px;color:#008060;">Discount ${
                order.couponCode ? `(Code: ${escapeHtml(order.couponCode)})` : ''
              }: -${escapeHtml(formatBdt(promoVal))}</div>`
            : '';
        return `<div class="slip">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div><strong>${escapeHtml(senderName)}</strong><div style="font-size:12px;color:#555;">Packing Slip · Order #${escapeHtml(oid)}</div></div>
            <div style="font-size:12px;color:#555;">${escapeHtml(order.placedAt)}</div>
          </div>
          <p style="font-size:12.5px;margin:10px 0;"><strong>Ship To:</strong> ${escapeHtml(order.customerName)} (${escapeHtml(order.phone || 'N/A')}) — ${escapeHtml(order.address)}, ${escapeHtml(order.city)}</p>
          <table style="width:100%;border-collapse:collapse;font-size:12px;">
            <thead><tr style="border-bottom:1px solid #ddd;"><th style="text-align:left;padding:4px 0;">Item</th><th style="text-align:right;padding:4px 0;">Qty</th><th style="text-align:right;padding:4px 0;">Total</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          ${promoLine}
          <div style="text-align:right;margin-top:8px;font-weight:700;">Total: ${escapeHtml(formatBdt(order.total))} (${resolveOrderPaymentStatus(order)})</div>
        </div>`;
      })
      .join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Packing Slips</title><style>body{font-family:sans-serif;padding:16px;} .slip{border:1px solid #ccc;padding:14px;margin-bottom:16px;page-break-inside:avoid;}</style></head><body>${slipsHtml}</body></html>`;
    triggerIframePrint(html);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Packing slips preview"
      data-testid="packing-slips-modal"
      className="cms-modal-backdrop fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: SELVO_EASE }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[660px] max-h-[88vh] flex flex-col rounded-[14px] border border-[#E3E3E3] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.22)] overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#EAEAEA] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
              Packing Slips ({orders.length} order{orders.length === 1 ? '' : 's'})
            </h2>
            <p className="text-[12px] text-[#616161]">
              Ready for warehouse dispatch boxes across Merul Badda &amp; Dhaka hubs.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close packing slips modal"
            onClick={onClose}
            className="w-8 h-8 rounded-[8px] hover:bg-[#F5F5F5] flex items-center justify-center text-[#616161] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto bg-[#F7F7F7] space-y-3">
          {orders.map((order) => {
            const oid = normalizeOrderId(order.orderId);
            return (
              <div
                key={oid}
                className="rounded-[10px] border border-[#E3E3E3] bg-white p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#EFEFEF] pb-2">
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#1A1A1A]">
                      {senderName} · Packing Slip #{oid}
                    </p>
                    <p className="text-[12px] text-[#616161]">
                      Ship to: {order.customerName} ({order.phone || 'N/A'}) · {order.address},{' '}
                      {order.city}
                    </p>
                  </div>
                  <span className="text-[11.5px] text-[#616161]">{order.placedAt}</span>
                </div>
                <div className="space-y-1">
                  {order.items.map((item) => (
                    <div key={`${oid}-${item.key}`} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[12.5px] text-[#303030]">
                        <span>
                          {item.quantity} × {item.name} ({item.variant})
                        </span>
                        <span className="font-medium tabular-nums">
                          {formatBdt(item.price * item.quantity)}
                        </span>
                      </div>
                      {item.bundleItems && item.bundleItems.length > 0 && (
                        <p className="text-[11px] text-[#616161] pl-3">
                          {item.bundleItems
                            .map((c) => `${c.quantity * item.quantity}× ${c.name} (${c.variant})`)
                            .join(', ')}
                        </p>
                      )}
                    </div>
                  ))}
                  {(order.couponDiscount ?? order.discountAmount ?? 0) > 0 && (
                    <div className="flex items-center justify-between text-[12px] text-[#008060] font-medium">
                      <span>
                        Promo Discount {order.couponCode ? `(Code: ${order.couponCode})` : ''}
                      </span>
                      <span className="tabular-nums">
                        -{formatBdt(order.couponDiscount ?? order.discountAmount ?? 0)}
                      </span>
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-[#EFEFEF] flex items-center justify-between text-[12.5px]">
                  <span className="text-[#616161]">
                    Payment: {resolveOrderPaymentStatus(order)}
                  </span>
                  <span className="font-semibold text-[#1A1A1A] tabular-nums">
                    Total: {formatBdt(order.total)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-t border-[#EAEAEA] bg-white flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] font-medium text-[#303030] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePrintSlips}
            className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print All Packing Slips</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
