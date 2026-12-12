import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const SELVO_EASE = [0.22, 1, 0.36, 1] as const;

interface CmsMetricCounterProps {
  value: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  className?: string;
}

export function CmsMetricCounter({
  value,
  prefix = '',
  suffix = '',
  durationMs = 620,
  className = '',
}: CmsMetricCounterProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [displayValue, setDisplayValue] = useState<number>(value);

  useEffect(() => {
    const safeTarget = Number.isFinite(value) ? value : 0;
    if (prefersReducedMotion || typeof window === 'undefined') {
      setDisplayValue(safeTarget);
      return;
    }

    let rafId = 0;
    const startVal = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // Cubic-out curve approximating cubic-bezier(0.22, 1, 0.36, 1)
      const eased = 1 - Math.pow(1 - progress, 3.2);
      setDisplayValue(startVal + (safeTarget - startVal) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(safeTarget);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs, prefersReducedMotion]);

  const rounded = Math.round(displayValue).toLocaleString('en-US');

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {rounded}
      {suffix}
    </span>
  );
}

export type ProgressTone = 'mint' | 'dark' | 'amber' | 'blue' | 'red';

const BAR_TONE_CLASS: Record<ProgressTone, string> = {
  mint: 'bg-[#10B981]',
  dark: 'bg-[#111827]',
  amber: 'bg-[#F59E0B]',
  blue: 'bg-[#2563EB]',
  red: 'bg-[#EF4444]',
};

interface CmsAnimatedProgressBarProps {
  percent: number;
  tone?: ProgressTone;
  trackClassName?: string;
  heightClass?: string;
  delay?: number;
}

export function CmsAnimatedProgressBar({
  percent,
  tone = 'mint',
  trackClassName = 'bg-[#EAECEF]',
  heightClass = 'h-[5px]',
  delay = 0.08,
}: CmsAnimatedProgressBarProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const targetScale = clamped / 100;

  return (
    <div className={`w-full ${heightClass} rounded-full overflow-hidden ${trackClassName}`}>
      <motion.div
        className={`h-full w-full rounded-full origin-left ${BAR_TONE_CLASS[tone]}`}
        initial={prefersReducedMotion ? { scaleX: targetScale } : { scaleX: 0 }}
        animate={{ scaleX: targetScale }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.65, delay, ease: SELVO_EASE }
        }
      />
    </div>
  );
}
