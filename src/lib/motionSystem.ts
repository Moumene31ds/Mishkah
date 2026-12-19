'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Transition, Variants } from 'framer-motion';

/**
 * Mishkah Advanced Motion Physics System
 * GPU-composited springs, luxury editorial easings, staggered choreography,
 * interactive pointer spotlight tracking, and View Transitions API theme morphing.
 */

export const MISHKAH_EASE = {
  /** Luxurious Silk deceleration (Apple/Linear flagship curve) */
  silk: [0.22, 1, 0.36, 1] as const,
  /** Expressive editorial snap */
  snap: [0.16, 1, 0.3, 1] as const,
  /** Smooth symmetric morph */
  morph: [0.4, 0, 0.2, 1] as const,
  /** Swift dismiss curve */
  exit: [0.32, 0, 0.67, 0] as const,
};

export const MISHKAH_SPRINGS: Record<string, Transition> = {
  /** Ultra-responsive tactile tap & pill indicator */
  tactile: { type: 'spring', stiffness: 460, damping: 32, mass: 0.7 },
  /** Fluid floating sheet & modal arrival */
  sheet: { type: 'spring', stiffness: 320, damping: 30, mass: 0.85 },
  /** Smooth playful crystal orb bounce */
  orb: { type: 'spring', stiffness: 260, damping: 20, mass: 0.9 },
  /** Calm luxury panel glide */
  glide: { type: 'spring', stiffness: 220, damping: 28, mass: 1.0 },
  /** Dock active lens morph */
  dockLens: { type: 'spring', stiffness: 420, damping: 34, mass: 0.65 },
  /** Admin Bento Card hover lift */
  cardLift: { type: 'spring', stiffness: 380, damping: 26, mass: 0.6 },
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const staggerFast: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.03,
      delayChildren: 0.01,
    },
  },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.42,
      ease: MISHKAH_EASE.silk,
    },
  },
};

export const bentoItem: Variants = {
  hidden: { opacity: 0, y: 16, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.48,
      ease: MISHKAH_EASE.snap,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.98,
    transition: {
      duration: 0.18,
      ease: MISHKAH_EASE.exit,
    },
  },
};

export const tabStageVariants: Variants = {
  initial: { opacity: 0, y: 12, scale: 0.992 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.3,
      ease: MISHKAH_EASE.silk,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.992,
    transition: {
      duration: 0.16,
      ease: MISHKAH_EASE.exit,
    },
  },
};

export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.24, ease: MISHKAH_EASE.morph } },
  exit: { opacity: 0, transition: { duration: 0.18, ease: MISHKAH_EASE.exit } },
};

export const modalPanelVariants: Variants = {
  hidden: { opacity: 0, scale: 0.955, y: 18 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: MISHKAH_SPRINGS.sheet,
  },
  exit: {
    opacity: 0,
    scale: 0.965,
    y: 12,
    transition: { duration: 0.18, ease: MISHKAH_EASE.exit },
  },
};

/**
 * Tracks pointer coordinates relative to an element and exposes CSS variables
 * `--mx` / `--my` so `.mishkah-spotlight` cards render a zero-re-render radial glow.
 */
export function usePointerSpotlight<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);

  const onPointerMove = useCallback((e: React.PointerEvent<T>) => {
    const el = ref.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--mx', `${x.toFixed(1)}px`);
    el.style.setProperty('--my', `${y.toFixed(1)}px`);
    el.style.setProperty('--spot-op', '1');
  }, []);

  const onPointerLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--spot-op', '0');
  }, []);

  return { ref, onPointerMove, onPointerLeave };
}

/**
 * Smoothly animates a numeric KPI value on mount or change (60fps rAF eased counter).
 */
export function useAnimatedNumber(target: number, durationMs = 720): number {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const [display, setDisplay] = useState(safeTarget);
  const currentRef = useRef(safeTarget);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setDisplay(safeTarget);
      return;
    }
    const reduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      currentRef.current = safeTarget;
      setDisplay(safeTarget);
      return;
    }

    const from = currentRef.current;
    const delta = safeTarget - from;
    if (Math.abs(delta) < 0.001) {
      setDisplay(safeTarget);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      // Ease-out quint
      const eased = 1 - Math.pow(1 - t, 5);
      const val = from + delta * eased;
      currentRef.current = val;
      setDisplay(val);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = safeTarget;
        setDisplay(safeTarget);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [safeTarget, durationMs]);

  return display;
}

/**
 * Triggers a smooth Light/Dark theme transition using the View Transitions API
 * when supported, falling back cleanly to instant toggle otherwise.
 */
export function runThemeTransition(applyTheme: () => void, origin?: { x: number; y: number }): void {
  if (typeof document === 'undefined') {
    applyTheme();
    return;
  }

  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void>; ready: Promise<void> };
  };

  if (!doc.startViewTransition || reduced) {
    applyTheme();
    return;
  }

  if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y)) {
    document.documentElement.style.setProperty('--vt-x', `${origin.x}px`);
    document.documentElement.style.setProperty('--vt-y', `${origin.y}px`);
  } else {
    document.documentElement.style.setProperty('--vt-x', `${window.innerWidth * 0.5}px`);
    document.documentElement.style.setProperty('--vt-y', '0px');
  }

  try {
    doc.startViewTransition(() => {
      applyTheme();
    });
  } catch {
    applyTheme();
  }
}

/**
 * Reactive hook returning whether the document is currently in Light Mode.
 * Automatically tracks changes via MutationObserver with zero prop drilling.
 */
export function useIsLightMode(): boolean {
  const [isLight, setIsLight] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const read = () =>
      document.documentElement.getAttribute('data-theme') === 'light' ||
      document.documentElement.classList.contains('mishkah-light');
    setIsLight(read());

    const observer = new MutationObserver(() => {
      setIsLight(read());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
    return () => observer.disconnect();
  }, []);

  return isLight;
}
