'use client';

import React, { memo, useCallback, useEffect, useId, useMemo, useRef } from 'react';
import { useLiquidGlassSurface } from '@/components/LiquidGlassProvider';

let lastGlobalScrollMs = -1000;
let scrollListenerAttached = false;
function ensureGlobalScrollTracker() {
  if (scrollListenerAttached || typeof window === 'undefined') return;
  scrollListenerAttached = true;
  window.addEventListener(
    'scroll',
    () => {
      lastGlobalScrollMs = performance.now();
    },
    { passive: true, capture: true }
  );
}

interface LiquidGlassSurfaceProps {
  children: React.ReactNode;
  className?: string;
  radiusPx?: number;
  layerOrder?: number;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  style?: React.CSSProperties;
  'aria-label'?: string;
}

/**
 * Registers any UI glass card, header pill, bottom dock, or sheet with the
 * Dual-Pass WebGL2 Optical Refraction Engine when WebGL2 is active, and renders
 * authentic Optical Liquid Glass (chromatic bevel rim, curved top specular arc,
 * pointer-tracked sheen — ZERO heavy frosted glassmorphism) in CSS/Lite & Modal modes.
 */
export const LiquidGlassSurface = memo(function LiquidGlassSurface({
  children,
  className = '',
  radiusPx = 28,
  layerOrder = 1,
  onClick,
  style,
  'aria-label': ariaLabel,
}: LiquidGlassSurfaceProps) {
  const id = useId();
  const ref = useRef<HTMLDivElement | null>(null);
  const pointerRafRef = useRef<number | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const {
    glassMode,
    liteMode,
    webglContextLost,
    registerPanel,
    unregisterPanel,
    setPanelHover,
  } = useLiquidGlassSurface();

  const useCssGlass = liteMode || webglContextLost;
  const isModalLayer = layerOrder >= 3;

  useEffect(() => {
    const el = ref.current;
    // Modal sheets (layerOrder >= 3) render over .mishkah-modal-backdrop;
    // skipping WebGL Pass 2B registration preserves all 14 foreground panel slots.
    if (!el || useCssGlass || isModalLayer) {
      unregisterPanel(id);
      return;
    }
    let effectiveRadius = radiusPx;
    try {
      const computed = Number.parseFloat(window.getComputedStyle(el).borderTopLeftRadius);
      if (Number.isFinite(computed) && computed > 0) {
        effectiveRadius = Math.min(computed, 120);
      }
    } catch {
      // Fall back to prop radiusPx
    }
    registerPanel(id, el, effectiveRadius, layerOrder);
    return () => unregisterPanel(id);
  }, [id, useCssGlass, isModalLayer, radiusPx, layerOrder, registerPanel, unregisterPanel]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!onClick) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
      }
    },
    [onClick]
  );

  const handlePointerEnter = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse') setPanelHover(id, true);
    },
    [id, setPanelHover]
  );

  useEffect(() => {
    return () => {
      if (pointerRafRef.current !== null) {
        window.cancelAnimationFrame(pointerRafRef.current);
        pointerRafRef.current = null;
      }
      pointerPosRef.current = null;
    };
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    ensureGlobalScrollTracker();
    if (performance.now() - lastGlobalScrollMs < 140) return;
    pointerPosRef.current = { x: e.clientX, y: e.clientY };
    if (pointerRafRef.current !== null) return;
    pointerRafRef.current = window.requestAnimationFrame(() => {
      pointerRafRef.current = null;
      const pos = pointerPosRef.current;
      const el = ref.current;
      if (!pos || !el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const xPct = Math.max(0, Math.min(100, ((pos.x - rect.left) / rect.width) * 100));
      const yPct = Math.max(0, Math.min(100, ((pos.y - rect.top) / rect.height) * 100));
      el.style.setProperty('--lg-mx', `${xPct.toFixed(1)}%`);
      el.style.setProperty('--lg-my', `${yPct.toFixed(1)}%`);
    });
  }, []);

  const handlePointerLeave = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse') {
        if (pointerRafRef.current !== null) {
          window.cancelAnimationFrame(pointerRafRef.current);
          pointerRafRef.current = null;
        }
        pointerPosRef.current = null;
        setPanelHover(id, false);
        ref.current?.style.removeProperty('--lg-mx');
        ref.current?.style.removeProperty('--lg-my');
      }
    },
    [id, setPanelHover]
  );

  const hasCustomRadiusClass = /\brounded-/.test(className);
  const mergedStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (hasCustomRadiusClass && !style) return undefined;
    return {
      ...(hasCustomRadiusClass ? {} : { borderRadius: `${radiusPx}px` }),
      ...style,
    };
  }, [hasCustomRadiusClass, radiusPx, style]);

  const surfaceClass = isModalLayer
    ? glassMode === 'tinted'
      ? 'mishkah-liquid-modal-tinted mishkah-surface-modal-tinted'
      : 'mishkah-liquid-modal mishkah-surface-modal'
    : useCssGlass
      ? glassMode === 'tinted'
        ? 'mishkah-liquid-card-tinted mishkah-surface-card-tinted'
        : 'mishkah-liquid-card mishkah-surface-card'
      : glassMode === 'tinted'
        ? 'mishkah-liquid-webgl-tinted mishkah-surface-webgl-tinted'
        : 'mishkah-liquid-webgl mishkah-surface-webgl';

  return (
    <div
      ref={ref}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={ariaLabel}
      onClick={onClick}
      onKeyDown={onClick ? handleKeyDown : undefined}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={mergedStyle}
      className={`${isModalLayer ? '' : useCssGlass ? 'ios-glass-surface mishkah-glass-legible' : 'mishkah-glass-legible'} mishkah-liquid-spec relative border ${
        isModalLayer ? '' : 'transition-colors duration-200'
      } ${onClick ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80' : ''} ${surfaceClass} ${className}`}
    >
      {children}
    </div>
  );
});
