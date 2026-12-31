import { useEffect, useRef, useState } from 'react';
import { Truck } from 'lucide-react';
import {
  type CustomerOrderRecord,
  isPathaoExceptionStatus,
  isRedxExceptionStatus,
  normalizeOrderId,
} from '../data/customerPortalData';
import {
  DELIVERY_MOTION_STAGES,
  getTimelineItemState,
  resolveDeliveryMotionStage,
} from '../data/deliveryMotionStages';
import {
  type GearInMotionController,
  mountGearInMotion,
} from '../lib/gearInMotionEngine';
import '../styles/gearInMotionTracker.css';

interface OrderStatusTrackerCardProps {
  order: CustomerOrderRecord;
}

function sanitizeCustomerCourierNote(note: string): string {
  return note
    .replace(/\b(Pathao|RedX)\s+Courier\b/gi, 'delivery partner')
    .replace(/\b(Pathao|RedX)\b/gi, 'order');
}

export function OrderStatusTrackerCard({ order }: OrderStatusTrackerCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<GearInMotionController | null>(null);
  const [paused, setPaused] = useState(false);
  const [statusExpanded, setStatusExpanded] = useState(false);

  const stage = resolveDeliveryMotionStage(order);
  const displayOrderId = normalizeOrderId(order.orderId);
  const estimatedDelivery = order.estimatedDelivery?.trim() || '';
  const estimatedDeliveryLine = estimatedDelivery
    ? `Estimated delivery: ${estimatedDelivery}`
    : 'Delivery estimate unavailable';

  // Mount exact Gear in Motion WebGL / Canvas 2D engine once per card instance
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const controller = mountGearInMotion(canvas, {
      initialStatus: stage.statusKey,
      onPausedChange: (nextPaused) => setPaused(nextPaused),
    });
    controllerRef.current = controller;
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
    // Mount once per card instance; stage updates are pushed in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push real order stage updates without resetting animation clock if unchanged
  useEffect(() => {
    controllerRef.current?.setOrderStatus(stage.statusKey);
  }, [stage.statusKey]);

  const handleTogglePause = () => {
    const controller = controllerRef.current;
    if (controller) {
      controller.togglePaused();
    } else {
      setPaused((prev) => !prev);
    }
  };

  return (
    <div className="gs-gim-root">
      <article
        className="delivery"
        aria-label="Gallery Sports order tracking"
        data-testid={`order-status-card-${displayOrderId}`}
        data-stage-key={stage.statusKey}
        data-stage-step={stage.stepNumber}
      >
        <div className="inner">
          <div className="visual">
            <canvas
              ref={canvasRef}
              data-testid="tracker-scene-canvas"
              aria-label="Animated three-dimensional order fulfillment illustration"
            />
            <button
              className="motion"
              type="button"
              data-testid="tracker-pause-toggle"
              aria-label={paused ? 'Play animation' : 'Pause animation'}
              title={paused ? 'Play animation' : 'Pause animation'}
              aria-pressed={paused}
              onClick={handleTogglePause}
            >
              {paused ? (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="m10 8 6 4-6 4z" />
                </svg>
              ) : (
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M10 8.5v7m4-7v7" />
                </svg>
              )}
            </button>
          </div>

          <div className="copy">
            <h2 data-testid="tracker-heading">Track your delivery</h2>
            <p data-testid="tracker-status-sentence">{stage.description}</p>
          </div>

          <div className="footer">
            <button
              type="button"
              className="view-status"
              data-testid="tracker-view-status-btn"
              aria-expanded={statusExpanded}
              aria-controls={`statusPanel-${displayOrderId}`}
              onClick={() => setStatusExpanded((prev) => !prev)}
            >
              {statusExpanded ? 'Hide status ' : 'View status '}
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <div className="summary" aria-live="polite">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.55"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 7h12l2 4v8H4v-8l2-4Zm-2 4h16M9 7l-1 4m7-4 1 4m-6 4h4" />
              </svg>
              <span data-testid="tracker-footer-summary">{stage.footerSummary}</span>
            </div>
          </div>

          <section
            id={`statusPanel-${displayOrderId}`}
            className="panel"
            data-testid="tracker-expanded-panel"
            hidden={!statusExpanded}
          >
            <div className="panel-head">
              <div>
                <strong data-testid="tracker-order-id">Order #{displayOrderId}</strong>
                <small data-testid="tracker-estimated-delivery">{estimatedDeliveryLine}</small>
              </div>
            </div>

            <div className="steps" data-testid="tracker-timeline">
              {DELIVERY_MOTION_STAGES.map((step, i) => {
                const state = getTimelineItemState(i, stage.index);
                const isActive = i === stage.index;
                const isDone = i < stage.index;
                return (
                  <button
                    key={step.statusKey}
                    type="button"
                    disabled
                    data-stage={i}
                    data-testid={`tracker-timeline-step-${step.stepNumber}`}
                    data-state={state}
                    aria-current={isActive ? 'step' : undefined}
                    className={`step${isActive ? ' active' : isDone ? ' done' : ''}`}
                  >
                    <span className="step-dot">{isDone ? '✓' : isActive ? '●' : ''}</span>
                    <span>{step.title}</span>
                    <span className="step-state">{state}</span>
                  </button>
                );
              })}
            </div>

            {order.pathao?.consignmentId && (
              <div
                data-testid={`tracker-pathao-status-${displayOrderId}`}
                className={`courier-block${
                  isPathaoExceptionStatus(order.pathao.courierStatus) ? ' is-exception' : ''
                }`}
              >
                <div className="courier-row">
                  <span className="courier-title">
                    <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Order tracking</span>
                  </span>
                  <span
                    data-testid="tracker-pathao-courier-badge"
                    className="courier-badge"
                  >
                    {order.pathao.courierStatusLabel}
                  </span>
                </div>
                <div className="courier-row">
                  <span>
                    Consignment:{' '}
                    <strong
                      data-testid="tracker-pathao-consignment"
                      className="courier-mono"
                    >
                      {order.pathao.consignmentId}
                    </strong>
                  </span>
                  <span>{order.pathao.courierStatus}</span>
                </div>
                {order.pathao.events.length > 0 && (
                  <ul className="courier-events">
                    {order.pathao.events.slice(0, 4).map((evt, idx) => (
                      <li key={`${evt.status}-${evt.timestamp}-${idx}`}>
                        <span>
                          <strong>{evt.status}</strong>
                          {evt.note ? ` — ${sanitizeCustomerCourierNote(evt.note)}` : ''}
                        </span>
                        <span>
                          {new Date(evt.timestamp).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {order.redx?.trackingId && (
              <div
                data-testid={`tracker-redx-status-${displayOrderId}`}
                className={`courier-block${
                  isRedxExceptionStatus(order.redx.courierStatus) ? ' is-exception' : ''
                }`}
              >
                <div className="courier-row">
                  <span className="courier-title">
                    <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Order tracking</span>
                  </span>
                  <span
                    data-testid="tracker-redx-courier-badge"
                    className="courier-badge"
                  >
                    {order.redx.courierStatusLabel}
                  </span>
                </div>
                <div className="courier-row">
                  <span>
                    Tracking:{' '}
                    <strong
                      data-testid="tracker-redx-tracking"
                      className="courier-mono"
                    >
                      {order.redx.trackingId}
                    </strong>
                  </span>
                  <span>
                    {order.redx.deliveryArea ? `${order.redx.deliveryArea} · ` : ''}
                    {order.redx.courierStatus}
                  </span>
                </div>
                {order.redx.events.length > 0 && (
                  <ul className="courier-events">
                    {order.redx.events.slice(0, 4).map((evt, idx) => (
                      <li key={`${evt.status}-${evt.timestamp}-${idx}`}>
                        <span>
                          <strong>{evt.status}</strong>
                          {evt.note ? ` — ${sanitizeCustomerCourierNote(evt.note)}` : ''}
                        </span>
                        <span>
                          {new Date(evt.timestamp).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      </article>
    </div>
  );
}
