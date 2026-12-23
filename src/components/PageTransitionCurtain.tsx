import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';

type CurtainPhase = 'idle' | 'covering' | 'sweeping' | 'revealing';

interface TransitionOptions {
  /** Called while the full-screen curtain is fully opaque (use to swap view & scroll to top). */
  onSwap: () => void;
  /** Optional callback triggered when the curtain begins parting away. */
  onRevealStart?: () => void;
}

interface PageTransitionContextValue {
  isTransitioning: boolean;
  transitionCount: number;
  triggerTransition: (options: TransitionOptions | (() => void)) => void;
}

const PageTransitionContext = createContext<PageTransitionContextValue | null>(null);

const COVER_DURATION_MS = 160;
const SWEEP_DURATION_MS = 380;
const REVEAL_DURATION_MS = 280;
const EASE_CURVE = [0.22, 1, 0.36, 1] as const;

export function PageTransitionProvider({ children }: { children: ReactNode }) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [phase, setPhase] = useState<CurtainPhase>('idle');
  const [runId, setRunId] = useState(0);
  const [transitionCount, setTransitionCount] = useState(0);
  const timersRef = useRef<number[]>([]);
  const swappedRef = useRef(false);
  const pendingSwapRef = useRef<(() => void) | null>(null);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  const triggerTransition = useCallback(
    (input: TransitionOptions | (() => void)) => {
      const options: TransitionOptions =
        typeof input === 'function' ? { onSwap: input } : input;

      // Respect prefers-reduced-motion: perform an instant swap without blocking overlays.
      if (prefersReducedMotion) {
        options.onSwap();
        options.onRevealStart?.();
        setTransitionCount((c) => c + 1);
        return;
      }

      // If a previous transition had not swapped yet, flush it cleanly before starting fresh.
      if (!swappedRef.current && pendingSwapRef.current) {
        const previousSwap = pendingSwapRef.current;
        pendingSwapRef.current = null;
        previousSwap();
      }

      clearTimers();
      swappedRef.current = false;
      pendingSwapRef.current = options.onSwap;
      setRunId((id) => id + 1);
      setPhase('covering');

      // 1) After curtain covers the viewport, swap content & start sweeping the center line.
      const sweepTimer = window.setTimeout(() => {
        swappedRef.current = true;
        const swap = pendingSwapRef.current;
        pendingSwapRef.current = null;
        swap?.();
        setTransitionCount((c) => c + 1);
        setPhase('sweeping');
      }, COVER_DURATION_MS);

      // 2) Once the horizontal progress line hits 100%, part the curtain top & bottom.
      const revealTimer = window.setTimeout(() => {
        options.onRevealStart?.();
        setPhase('revealing');
      }, COVER_DURATION_MS + SWEEP_DURATION_MS);

      // 3) Unmount overlay once the reveal animation settles.
      const doneTimer = window.setTimeout(() => {
        setPhase('idle');
      }, COVER_DURATION_MS + SWEEP_DURATION_MS + REVEAL_DURATION_MS);

      timersRef.current = [sweepTimer, revealTimer, doneTimer];
    },
    [clearTimers, prefersReducedMotion]
  );

  const contextValue = useMemo<PageTransitionContextValue>(
    () => ({
      isTransitioning: phase !== 'idle',
      transitionCount,
      triggerTransition,
    }),
    [phase, transitionCount, triggerTransition]
  );

  return (
    <PageTransitionContext.Provider value={contextValue}>
      {children}
      {phase !== 'idle' && <CurtainOverlay key={runId} phase={phase} />}
    </PageTransitionContext.Provider>
  );
}

export function usePageTransition() {
  const ctx = useContext(PageTransitionContext);
  if (!ctx) {
    return {
      isTransitioning: false,
      transitionCount: 0,
      triggerTransition: (input: TransitionOptions | (() => void)) => {
        if (typeof input === 'function') {
          input();
        } else {
          input.onSwap();
          input.onRevealStart?.();
        }
      },
    };
  }
  return ctx;
}

function CurtainOverlay({ phase }: { phase: Exclude<CurtainPhase, 'idle'> }) {
  const isRevealing = phase === 'revealing';
  const showLineSweep = phase === 'sweeping' || phase === 'revealing';

  return (
    <div
      data-testid="page-transition-curtain"
      data-phase={phase}
      aria-hidden="true"
      className="fixed inset-0 z-[120] overflow-hidden select-none pointer-events-auto"
    >
      {/* Top Curtain Panel — frosted white glassmorphism, slides upward on reveal */}
      <motion.div
        initial={{ opacity: 0, y: '0%' }}
        animate={{
          opacity: 1,
          y: isRevealing ? '-100%' : '0%',
        }}
        transition={
          isRevealing
            ? { y: { duration: REVEAL_DURATION_MS / 1000, ease: EASE_CURVE } }
            : { opacity: { duration: COVER_DURATION_MS / 1000, ease: EASE_CURVE } }
        }
        className="absolute top-0 left-0 right-0 h-1/2 bg-white/75 backdrop-blur-xl will-change-transform"
      />

      {/* Bottom Curtain Panel — frosted white glassmorphism, slides downward on reveal */}
      <motion.div
        initial={{ opacity: 0, y: '0%' }}
        animate={{
          opacity: 1,
          y: isRevealing ? '100%' : '0%',
        }}
        transition={
          isRevealing
            ? { y: { duration: REVEAL_DURATION_MS / 1000, ease: EASE_CURVE } }
            : { opacity: { duration: COVER_DURATION_MS / 1000, ease: EASE_CURVE } }
        }
        className="absolute bottom-0 left-0 right-0 h-1/2 bg-white/75 backdrop-blur-xl will-change-transform"
      />

      {/* Centered Horizontal Progress Line Track & Left-to-Right Brand Navy Sweep (crisp on white glass) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{
          opacity: isRevealing ? 0 : 1,
        }}
        transition={{
          duration: isRevealing ? 0.1 : 0.12,
          ease: EASE_CURVE,
        }}
        className="absolute top-1/2 left-0 right-0 -translate-y-1/2 h-[2px] w-full bg-[#01233E]/12"
      >
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: showLineSweep ? 1 : 0 }}
          transition={{
            duration: SWEEP_DURATION_MS / 1000,
            ease: EASE_CURVE,
          }}
          style={{ transformOrigin: 'left center' }}
          className="h-full w-full bg-[var(--color-padel-navy)] shadow-[0_0_10px_rgba(1,35,62,0.22)] will-change-transform"
        />
      </motion.div>
    </div>
  );
}
