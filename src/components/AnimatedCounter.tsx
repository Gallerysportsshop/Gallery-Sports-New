import { useEffect, useRef, useState } from 'react';
import { useInView } from 'motion/react';

interface AnimatedCounterProps {
  target: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}

export function AnimatedCounter({
  target,
  decimals = 0,
  suffix = '',
  className = '',
}: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.25 });
  const [displayValue, setDisplayValue] = useState(target);

  useEffect(() => {
    setDisplayValue(target);
  }, [target]);

  useEffect(() => {
    if (!isInView || target <= 0) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setDisplayValue(target);
      return;
    }

    let frameId = 0;
    const duration = 900;
    const startTime = performance.now();
    // Start from a non-zero floor so the visible statistic never flashes 0
    const minNonZero = decimals > 0 ? Math.min(target, 0.1) : Math.min(target, 1);
    const startValue = Math.max(minNonZero, target * 0.72);
    setDisplayValue(startValue);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startValue + (target - startValue) * eased;
      setDisplayValue(Math.max(minNonZero, Math.min(target, next)));
      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplayValue(target);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [isInView, target, decimals]);

  const safeValue = target > 0 ? Math.max(decimals > 0 ? 0.1 : 1, displayValue) : displayValue;
  const formatted =
    decimals > 0
      ? safeValue.toFixed(decimals)
      : Math.round(safeValue).toLocaleString('en-US');

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatted}
      {suffix}
    </span>
  );
}
