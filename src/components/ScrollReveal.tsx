import type { ReactNode } from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';

export const MOTION_EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const REVEAL_VIEWPORT = {
  once: true,
  amount: 'some' as const,
};

interface ScrollRevealProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: ReactNode;
  delay?: number;
  duration?: number;
  y?: number;
  scale?: number;
  className?: string;
}

/**
 * Lightweight GPU-accelerated scroll reveal (opacity + transform + subtle scale).
 * Triggers once per section so scrolled-past content stays visible.
 */
export function ScrollReveal({
  children,
  delay = 0,
  duration = 0.52,
  y = 24,
  scale = 0.975,
  className,
  ...rest
}: ScrollRevealProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y, scale }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={REVEAL_VIEWPORT}
      transition={{ duration, delay, ease: MOTION_EASE_OUT }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface StaggerGroupProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: ReactNode;
  staggerDelay?: number;
  delayChildren?: number;
  className?: string;
}

/**
 * Coordinates staggered entrance delays (50–80ms) for grids and lists.
 */
export function StaggerGroup({
  children,
  staggerDelay = 0.065,
  delayChildren = 0.04,
  className,
  ...rest
}: StaggerGroupProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={REVEAL_VIEWPORT}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: staggerDelay,
            delayChildren,
          },
        },
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: ReactNode;
  y?: number;
  scale?: number;
  duration?: number;
  className?: string;
}

export function StaggerItem({
  children,
  y = 20,
  scale = 0.97,
  duration = 0.48,
  className,
  ...rest
}: StaggerItemProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y, scale },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: {
            duration,
            ease: MOTION_EASE_OUT,
          },
        },
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
