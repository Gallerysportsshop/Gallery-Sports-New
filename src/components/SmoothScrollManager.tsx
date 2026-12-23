import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import Lenis from 'lenis';
import { useReducedMotion } from 'motion/react';

interface SmoothScrollContextValue {
  scrollTo: (target: number | string | HTMLElement, options?: { immediate?: boolean }) => void;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue | null>(null);

interface SmoothScrollProviderProps {
  /** Completely disable Lenis (e.g. inside the Admin Portal dashboard). */
  disabled?: boolean;
  /** Temporarily pause inertia scrolling while a modal or drawer is open. */
  paused?: boolean;
  children: ReactNode;
}

/**
 * Global Lenis inertia scrolling manager synced with requestAnimationFrame.
 * Automatically disables inside Admin Portal, pauses for modals/drawers,
 * and respects prefers-reduced-motion.
 */
export function SmoothScrollProvider({
  disabled = false,
  paused = false,
  children,
}: SmoothScrollProviderProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (disabled || prefersReducedMotion) {
      if (lenisRef.current) {
        lenisRef.current.destroy();
        lenisRef.current = null;
      }
      return;
    }

    const lenis = new Lenis({
      lerp: 0.08,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.1,
      autoResize: true,
      prevent: (node) => {
        if (!(node instanceof Element)) return false;
        return Boolean(
          node.closest(
            '[data-lenis-prevent], [role="dialog"], [aria-modal="true"], textarea, select'
          )
        );
      },
    });

    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [disabled, prefersReducedMotion]);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (paused) {
      lenis.stop();
    } else {
      lenis.start();
    }
  }, [paused, disabled, prefersReducedMotion]);

  const scrollTo = useCallback(
    (target: number | string | HTMLElement, options?: { immediate?: boolean }) => {
      const immediate = Boolean(options?.immediate);
      const lenis = lenisRef.current;

      if (lenis) {
        lenis.scrollTo(target, {
          immediate,
          duration: immediate ? 0 : 1.1,
        });
        return;
      }

      if (typeof target === 'number') {
        window.scrollTo({ top: target, behavior: immediate ? 'auto' : 'smooth' });
        return;
      }
      const el =
        typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
      if (el) {
        el.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth' });
      }
    },
    []
  );

  const value = useMemo<SmoothScrollContextValue>(() => ({ scrollTo }), [scrollTo]);

  return (
    <SmoothScrollContext.Provider value={value}>{children}</SmoothScrollContext.Provider>
  );
}

export function useSmoothScroll() {
  const ctx = useContext(SmoothScrollContext);
  if (!ctx) {
    return {
      scrollTo: (target: number | string | HTMLElement, options?: { immediate?: boolean }) => {
        const immediate = Boolean(options?.immediate);
        if (typeof target === 'number') {
          window.scrollTo({ top: target, behavior: immediate ? 'auto' : 'smooth' });
          return;
        }
        const el =
          typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
        if (el) {
          el.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth' });
        }
      },
    };
  }
  return ctx;
}
