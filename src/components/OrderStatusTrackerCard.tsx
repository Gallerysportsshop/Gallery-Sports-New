import {
  CustomerOrderRecord,
  ORDER_STATUS_STEPS,
  getOrderStatusIndex,
  normalizeOrderId,
} from '../data/customerPortalData';

interface OrderStatusTrackerCardProps {
  order: CustomerOrderRecord;
}

export function OrderStatusTrackerCard({ order }: OrderStatusTrackerCardProps) {
  const activeIndex = getOrderStatusIndex(order.status);
  const progressPercent = (activeIndex / (ORDER_STATUS_STEPS.length - 1)) * 100;

  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const firstItemName = order.items[0]?.name ?? 'Sports Gear';
  const productSummary =
    order.items.length <= 1
      ? `${totalQty}x ${firstItemName}`
      : `${totalQty} items · ${firstItemName} +${order.items.length - 1} more`;

  const displayOrderId = normalizeOrderId(order.orderId);

  return (
    <section
      data-testid={`order-status-card-${displayOrderId}`}
      className="rounded-2xl bg-white border border-black/8 p-5 sm:p-7 shadow-[0_2px_12px_rgba(10,10,10,0.03)] text-[#0A0A0A]"
    >
      {/* Header Row matching reference card layout */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display text-[20px] sm:text-[22px] font-bold tracking-[-0.025em] text-[#0A0A0A]">
            Order Delivery Status
          </h3>
          <p className="mt-1.5 text-[13px] leading-[1.45] text-[#0A0A0A]/65 max-w-[320px]">
            Here you can check the status of your delivery with the estimated delivery time
          </p>
        </div>

        <div className="sm:text-right shrink-0">
          <p className="font-display text-[17px] sm:text-[18px] font-bold tracking-[-0.02em] text-[#0A0A0A] tabular-nums">
            Total: €{Number(order.total).toFixed(2)}
          </p>
          <p
            data-testid="tracker-order-id"
            className="mt-1 text-[13px] font-medium text-[#0A0A0A]/80 tabular-nums"
          >
            Order: #{displayOrderId}
          </p>
          <p className="mt-0.5 text-[12.5px] text-[#0A0A0A]/60 max-w-[240px] sm:ml-auto truncate">
            {productSummary}
          </p>
        </div>
      </div>

      {/* Desktop 5-Stage Horizontal Progress Bar */}
      <div className="hidden sm:block mt-8 pt-1 relative" data-testid="tracker-stepper-desktop">
        {/* Track connecting center of step 1 (10%) to step 5 (90%) */}
        <div
          className="absolute top-[13px] left-[10%] right-[10%] h-[3px] pointer-events-none"
          aria-hidden="true"
        >
          {progressPercent > 0 && (
            <div
              className="absolute left-0 top-0 h-[3px] bg-[#22C55E] rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          )}
          {progressPercent < 100 && (
            <div
              className="absolute top-0 border-t-[3px] border-dashed border-[#B7ECC6] transition-all duration-300"
              style={{
                left: `${progressPercent}%`,
                width: `${100 - progressPercent}%`,
              }}
            />
          )}
        </div>

        <ol className="grid grid-cols-5 gap-2 relative z-10">
          {ORDER_STATUS_STEPS.map((stage, idx) => {
            const isCompletedOrActive = idx <= activeIndex;
            const isCurrent = idx === activeIndex;
            const dateLabel =
              order.stageDates?.[stage] ||
              (stage === 'Delivered' ? order.estimatedDelivery : '') ||
              order.estimatedDelivery ||
              order.placedAt;

            return (
              <li
                key={stage}
                data-testid={`tracker-step-${idx}`}
                data-active={isCurrent ? 'true' : 'false'}
                data-completed={isCompletedOrActive ? 'true' : 'false'}
                className="flex flex-col items-center text-center"
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                    isCompletedOrActive
                      ? 'bg-[#22C55E] shadow-[0_0_0_2px_rgba(34,197,94,0.18)]'
                      : 'bg-[#C4F1D1]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-white" />
                </span>

                <span
                  className={`mt-3 text-[12.5px] leading-[1.3] font-semibold tracking-[-0.01em] ${
                    isCompletedOrActive ? 'text-[#0A0A0A]' : 'text-[#0A0A0A]/75'
                  }`}
                >
                  {stage}
                </span>

                <span className="mt-1 text-[11px] leading-[1.3] text-[#0A0A0A]/55 tabular-nums">
                  {dateLabel}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Mobile 5-Stage Vertical Stepper */}
      <ol className="sm:hidden mt-6 space-y-0" data-testid="tracker-stepper-mobile">
        {ORDER_STATUS_STEPS.map((stage, idx) => {
          const isCompletedOrActive = idx <= activeIndex;
          const isLast = idx === ORDER_STATUS_STEPS.length - 1;
          const lineCompleted = idx < activeIndex;
          const dateLabel =
            order.stageDates?.[stage] ||
            (stage === 'Delivered' ? order.estimatedDelivery : '') ||
            order.estimatedDelivery ||
            order.placedAt;

          return (
            <li key={stage} className="flex items-stretch gap-3.5">
              <div className="flex flex-col items-center">
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                    isCompletedOrActive
                      ? 'bg-[#22C55E] shadow-[0_0_0_2px_rgba(34,197,94,0.18)]'
                      : 'bg-[#C4F1D1]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-white" />
                </span>
                {!isLast && (
                  <span
                    className={`w-0.5 flex-1 min-h-[22px] my-1 ${
                      lineCompleted
                        ? 'bg-[#22C55E]'
                        : 'border-l-2 border-dashed border-[#B7ECC6]'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </div>

              <div className={isLast ? 'pb-0' : 'pb-4'}>
                <p
                  className={`text-[13px] font-semibold leading-tight ${
                    isCompletedOrActive ? 'text-[#0A0A0A]' : 'text-[#0A0A0A]/70'
                  }`}
                >
                  {stage}
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#0A0A0A]/55 tabular-nums">
                  {dateLabel}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
