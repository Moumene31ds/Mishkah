'use client';

import { useEffect, useRef } from 'react';
import { audioEngine } from '@/lib/audioEngine';

export type NavDirection = 'up' | 'down' | 'left' | 'right';

export interface SpatialNavOptions {
  enabled: boolean;
  containerRef?: React.RefObject<HTMLElement | null>;
  onBack?: () => void;
  onMediaPlayPause?: () => void;
  onMediaNext?: () => void;
  onMediaPrev?: () => void;
  soundFeedback?: boolean;
}

const FOCUSABLE_SELECTOR = '[data-tv-focusable="true"]:not([disabled]):not([aria-disabled="true"])';

function isElementVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = window.getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none' && style.opacity !== '0';
}

function getFocusableElements(root: HTMLElement | Document): HTMLElement[] {
  const nodes = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return nodes.filter(isElementVisible);
}

/**
 * Finds the geometrically nearest focusable element in the given cardinal direction
 * using a weighted projection score (Apple tvOS / Android TV Leanback style).
 */
export function findNextSpatialElement(
  current: HTMLElement,
  candidates: HTMLElement[],
  direction: NavDirection
): HTMLElement | null {
  const from = current.getBoundingClientRect();
  const fromCx = from.left + from.width / 2;
  const fromCy = from.top + from.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const cand of candidates) {
    if (cand === current) continue;
    const to = cand.getBoundingClientRect();
    const toCx = to.left + to.width / 2;
    const toCy = to.top + to.height / 2;

    const dx = toCx - fromCx;
    const dy = toCy - fromCy;

    let primary = 0;
    let secondary = 0;
    let inDirection = false;

    switch (direction) {
      case 'right':
        inDirection = dx > 8 && to.left >= from.left + 4;
        primary = dx;
        secondary = Math.abs(dy);
        break;
      case 'left':
        inDirection = dx < -8 && to.right <= from.right - 4;
        primary = -dx;
        secondary = Math.abs(dy);
        break;
      case 'down':
        inDirection = dy > 8 && to.top >= from.top + 4;
        primary = dy;
        secondary = Math.abs(dx);
        break;
      case 'up':
        inDirection = dy < -8 && to.bottom <= from.bottom - 4;
        primary = -dy;
        secondary = Math.abs(dx);
        break;
    }

    if (!inDirection || primary <= 0) continue;

    // Penalize elements that are far off-axis so row/column alignment feels magnetic
    const overlapBonus =
      direction === 'left' || direction === 'right'
        ? Math.max(0, Math.min(from.bottom, to.bottom) - Math.max(from.top, to.top)) > 0
          ? 0.55
          : 1.0
        : Math.max(0, Math.min(from.right, to.right) - Math.max(from.left, to.left)) > 0
          ? 0.55
          : 1.0;

    const score = (primary + secondary * 2.6) * overlapBonus;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  return best;
}

/**
 * React hook powering 4-way Spatial D-Pad & Smart TV Remote Control navigation.
 */
export function useTVSpatialNavigation({
  enabled,
  containerRef,
  onBack,
  onMediaPlayPause,
  onMediaNext,
  onMediaPrev,
  soundFeedback = true,
}: SpatialNavOptions) {
  const callbacksRef = useRef({
    onBack,
    onMediaPlayPause,
    onMediaNext,
    onMediaPrev,
    soundFeedback,
  });
  callbacksRef.current = {
    onBack,
    onMediaPlayPause,
    onMediaNext,
    onMediaPrev,
    soundFeedback,
  };

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const getRoot = (): HTMLElement | Document => {
      if (containerRef?.current) return containerRef.current;
      // Scope TV D-Pad inside the topmost open modal/dialog so focus never escapes to the background
      const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]');
      if (dialogs.length > 0) return dialogs[dialogs.length - 1];
      return document;
    };

    const ensureInitialFocus = () => {
      const root = getRoot();
      const active = document.activeElement as HTMLElement | null;
      if (active && active.matches?.(FOCUSABLE_SELECTOR) && isElementVisible(active)) {
        return;
      }
      const preferred =
        root.querySelector<HTMLElement>('[data-tv-autofocus="true"]') ||
        getFocusableElements(root)[0];
      if (preferred) {
        preferred.focus({ preventScroll: true });
      }
    };

    const rafId = window.requestAnimationFrame(ensureInitialFocus);

    const handleKeyDown = (e: KeyboardEvent) => {
      // Allow typing normally if an input/textarea/contenteditable is focused
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || activeEl?.isContentEditable) {
        if (e.key === 'Escape') {
          activeEl?.blur();
          callbacksRef.current.onBack?.();
        }
        return;
      }

      // Media Remote Keys
      if (e.key === 'MediaPlayPause' || e.key === 'Pause' || e.key === 'Play') {
        e.preventDefault();
        callbacksRef.current.onMediaPlayPause?.();
        return;
      }
      if (e.key === 'MediaTrackNext' || e.key === 'ChannelUp') {
        e.preventDefault();
        callbacksRef.current.onMediaNext?.();
        return;
      }
      if (e.key === 'MediaTrackPrevious' || e.key === 'ChannelDown') {
        e.preventDefault();
        callbacksRef.current.onMediaPrev?.();
        return;
      }

      // Back / Escape Remote Keys
      if (
        e.key === 'Escape' ||
        e.key === 'Backspace' ||
        e.key === 'BrowserBack' ||
        e.key === 'GoBack' ||
        e.key === 'XF86Back'
      ) {
        e.preventDefault();
        if (callbacksRef.current.soundFeedback) {
          audioEngine.playSoftUiTap(false);
        }
        callbacksRef.current.onBack?.();
        return;
      }

      // 4-Way D-Pad Arrows
      let dir: NavDirection | null = null;
      if (e.key === 'ArrowUp') dir = 'up';
      else if (e.key === 'ArrowDown') dir = 'down';
      else if (e.key === 'ArrowLeft') dir = 'left';
      else if (e.key === 'ArrowRight') dir = 'right';

      if (dir) {
        e.preventDefault();
        const root = getRoot();
        const candidates = getFocusableElements(root);
        if (candidates.length === 0) return;

        const current =
          activeEl && activeEl.matches?.(FOCUSABLE_SELECTOR) && isElementVisible(activeEl)
            ? activeEl
            : null;

        if (!current) {
          const first = candidates[0];
          first.focus({ preventScroll: false });
          first.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
          return;
        }

        const next = findNextSpatialElement(current, candidates, dir);
        if (next) {
          next.focus({ preventScroll: true });
          next.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
          if (callbacksRef.current.soundFeedback) {
            audioEngine.playSoftUiTap(false);
          }
        }
        return;
      }

      // OK / Select / Enter (including Android TV / Tizen / webOS DPadCenter & keyCode 23)
      if (
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key === 'Select' ||
        e.key === 'DPadCenter' ||
        e.key === 'OK' ||
        e.keyCode === 23
      ) {
        if (activeEl && activeEl.matches?.(FOCUSABLE_SELECTOR)) {
          e.preventDefault();
          if (callbacksRef.current.soundFeedback) {
            audioEngine.playSoftUiTap(false);
          }
          activeEl.click();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled, containerRef]);
}
