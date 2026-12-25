import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { type MotionValue, useReducedMotion } from 'motion/react';
import { formatTakaPrice } from '../data/shopData';

const BARCODE_BARS = [1.5, 1, 2, 1, 1.5, 1, 2, 1, 1.2] as const;

// Damped harmonic oscillator constants tuned for realistic hang-tag inertia
// Settling time ~2.2–2.8 seconds back to 0deg with smooth pendulum oscillations.
const SPRING_STIFFNESS = 180;
const SPRING_DAMPING = 4.0;
const SPRING_MASS = 1.0;
const MAX_ANGLE_DEG = 34;
const SETTLE_ANGLE_EPS = 0.04;
const SETTLE_VEL_EPS = 0.3;

export interface HangingPriceTagHandle {
  /** Apply an angular velocity kick (deg/s) or directional hover impulse. */
  kick: (direction?: number, strengthDegPerSec?: number) => void;
}

export interface HangingPriceTagProps {
  productId: string;
  price: number;
  originalPrice?: number;
  cardIndex?: number;
  isCardVisible?: boolean;
  /** Optional scroll velocity MotionValue for subtle rack sway on scroll. */
  smoothVelocity?: MotionValue<number>;
  reducedMotion?: boolean;
  /** Pin ring color matching the surface behind the card edge. */
  pinRingClassName?: string;
  /** Hole fill color inside the eyelet. */
  eyeletFillClassName?: string;
  /** Visual variant: protruding above card top edge (shop/featured) or tucked inside. */
  placementClassName?: string;
}

/**
 * Physical hanging price tag powered by a lightweight damped harmonic oscillator.
 * Animates GPU-accelerated `transform: rotate(...)` directly via ref so rapid
 * card-to-card hovering leaves previous tags swinging naturally with zero re-renders.
 */
export const HangingPriceTag = forwardRef<HangingPriceTagHandle, HangingPriceTagProps>(
  function HangingPriceTag(
    {
      productId,
      price,
      originalPrice,
      cardIndex = 0,
      isCardVisible = true,
      smoothVelocity,
      reducedMotion: reducedMotionProp,
      pinRingClassName = 'ring-[#F5F4F0]',
      eyeletFillClassName = 'bg-[#F5F4F0]',
      placementClassName = 'top-0 right-4 sm:right-5',
    },
    ref
  ) {
    const prefersReducedMotion = Boolean(useReducedMotion());
    const reducedMotion = reducedMotionProp ?? prefersReducedMotion;

    const pivotRef = useRef<HTMLDivElement | null>(null);
    const angleRef = useRef(0);
    const velRef = useRef(0);
    const rafRef = useRef<number | null>(null);
    const lastTimeRef = useRef<number | null>(null);
    const entranceKickedRef = useRef(false);
    const prevScrollVelRef = useRef(0);

    const applyRotation = useCallback((deg: number) => {
      if (!pivotRef.current) return;
      pivotRef.current.style.transform = `rotate(${deg.toFixed(3)}deg)`;
    }, []);

    const stopLoop = useCallback(() => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTimeRef.current = null;
    }, []);

    const step = useCallback(
      (now: number) => {
        if (lastTimeRef.current === null) {
          lastTimeRef.current = now;
        }
        // Clamp dt to protect physics stability after background tab switches
        const dt = Math.min((now - lastTimeRef.current) / 1000, 0.04);
        lastTimeRef.current = now;

        const angle = angleRef.current;
        const vel = velRef.current;

        // Hooke's law + viscous damping: a = (-k * theta - c * omega) / m
        const accel = (-SPRING_STIFFNESS * angle - SPRING_DAMPING * vel) / SPRING_MASS;
        const nextVel = vel + accel * dt;
        const nextAngle = Math.max(
          -MAX_ANGLE_DEG,
          Math.min(MAX_ANGLE_DEG, angle + nextVel * dt)
        );

        angleRef.current = nextAngle;
        velRef.current = nextVel;
        applyRotation(nextAngle);

        if (
          Math.abs(nextAngle) < SETTLE_ANGLE_EPS &&
          Math.abs(nextVel) < SETTLE_VEL_EPS
        ) {
          angleRef.current = 0;
          velRef.current = 0;
          applyRotation(0);
          stopLoop();
          return;
        }

        rafRef.current = window.requestAnimationFrame(step);
      },
      [applyRotation, stopLoop]
    );

    const startLoop = useCallback(() => {
      if (rafRef.current !== null) return;
      lastTimeRef.current = null;
      rafRef.current = window.requestAnimationFrame(step);
    }, [step]);

    const kick = useCallback(
      (direction?: number, strengthDegPerSec?: number) => {
        if (reducedMotion) return;
        const dir =
          typeof direction === 'number' && direction !== 0
            ? Math.sign(direction)
            : Math.random() > 0.5
            ? 1
            : -1;
        // Default impulse gives ~17°–23° peak swing angle (realistic rack bump)
        const baseStrength =
          typeof strengthDegPerSec === 'number'
            ? strengthDegPerSec
            : 285 + Math.random() * 95;
        velRef.current = Math.max(-540, Math.min(540, velRef.current + dir * baseStrength));
        startLoop();
      },
      [reducedMotion, startLoop]
    );

    useImperativeHandle(ref, () => ({ kick }), [kick]);

    // Clean up rAF on unmount
    useEffect(() => {
      return () => {
        stopLoop();
      };
    }, [stopLoop]);

    // Reset immediately if user enables reduced motion
    useEffect(() => {
      if (reducedMotion) {
        stopLoop();
        angleRef.current = 0;
        velRef.current = 0;
        applyRotation(0);
      }
    }, [reducedMotion, stopLoop, applyRotation]);

    // Subtle initial sway impulse when card enters view
    useEffect(() => {
      if (reducedMotion || !isCardVisible || entranceKickedRef.current) return;
      entranceKickedRef.current = true;
      const dir = cardIndex % 2 === 0 ? 1 : -1;
      const timer = window.setTimeout(() => {
        kick(dir, 105 + (cardIndex % 3) * 28);
      }, (cardIndex % 3) * 55);
      return () => window.clearTimeout(timer);
    }, [isCardVisible, reducedMotion, cardIndex, kick]);

    // Subtle scroll-velocity rack sway impulse
    useEffect(() => {
      if (!smoothVelocity || reducedMotion) return;
      const unsubscribe = smoothVelocity.on('change', (latest) => {
        const delta = latest - prevScrollVelRef.current;
        prevScrollVelRef.current = latest;
        if (Math.abs(delta) < 18) return;
        const dirScale = cardIndex % 2 === 0 ? 1 : 0.85;
        const impulse = Math.max(-42, Math.min(42, delta * 0.045 * dirScale));
        velRef.current = Math.max(-420, Math.min(420, velRef.current + impulse));
        startLoop();
      });
      return () => unsubscribe();
    }, [smoothVelocity, reducedMotion, cardIndex, startLoop]);

    const hasDiscount = typeof originalPrice === 'number' && originalPrice > price;

    return (
      <div
        className={`pointer-events-none absolute ${placementClassName} z-20 flex flex-col items-center select-none`}
        aria-hidden="true"
      >
        {/* Fixed Tack Pin Anchor directly at the cord pivot */}
        <span
          className={`relative z-10 w-2.5 h-2.5 rounded-full bg-[#111111] ring-2 ${pinRingClassName} shadow-xs`}
        />

        {/* True Pendulum Pivot anchored at the top center pin */}
        <div
          ref={pivotRef}
          data-testid={`hanging-tag-${productId}`}
          style={{
            transformOrigin: 'top center',
            transform: 'rotate(0deg)',
          }}
          className="-mt-[3px] flex flex-col items-center will-change-transform"
        >
          {/* Dark Hanging String / Cord */}
          <div className="w-[1.5px] h-[18px] bg-[#111111]" />

          {/* Chamfered Gallery Sports Luggage Hang-Tag */}
          <div className="relative -mt-1 w-[56px] h-[66px] drop-shadow-[0_8px_14px_rgba(0,0,0,0.18)]">
            <svg
              viewBox="0 0 56 66"
              fill="none"
              className="w-full h-full overflow-visible"
            >
              <path
                d="M9 1H47L55 9V60C55 62.7614 52.7614 65 50 65H6C3.23858 65 1 62.7614 1 60V9L9 1Z"
                fill="#FFFE54"
                stroke="#E6E22E"
                strokeWidth="0.75"
              />
            </svg>

            {/* Punched Eyelet Hole + Price + Micro Barcode */}
            <div className="absolute inset-0 flex flex-col items-center justify-between pt-2 pb-2 px-1">
              <span
                className={`w-[7px] h-[7px] rounded-full border-[1.5px] border-[#111111] ${eyeletFillClassName}`}
              />

              <div className="flex flex-col items-center leading-none">
                {hasDiscount && (
                  <span className="text-[10px] font-medium text-[#0A0A0A]/75 line-through tabular-nums mb-0.5 whitespace-nowrap">
                    {formatTakaPrice(originalPrice)}
                  </span>
                )}
                <span
                  className={`${
                    formatTakaPrice(price).length >= 6
                      ? 'text-[12px]'
                      : formatTakaPrice(price).length >= 5
                      ? 'text-[13.5px]'
                      : 'text-[15.5px]'
                  } font-bold leading-none tracking-[-0.03em] text-[#0A0A0A] tabular-nums whitespace-nowrap`}
                >
                  {formatTakaPrice(price)}
                </span>
              </div>

              <div className="flex items-end justify-center gap-[1.5px] h-[7px] opacity-80">
                {BARCODE_BARS.map((widthPx, idx) => (
                  <span
                    key={idx}
                    style={{ width: `${widthPx}px` }}
                    className="h-full bg-[#0A0A0A] rounded-[0.5px]"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
