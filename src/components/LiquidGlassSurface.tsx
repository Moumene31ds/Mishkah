'use client';

import React, { memo, useCallback, useEffect, useId, useMemo, useRef } from 'react';
import { useLiquidGlassSurface } from '@/components/LiquidGlassProvider';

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
 * Dual-Pass WebGL2 Optical Refraction Engine when WebGL2 is active, and seamlessly
 * renders semantic Dark/Light CSS-accelerated translucent glass when Lite Mode is enabled.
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

  const handlePointerLeave = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'mouse') setPanelHover(id, false);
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
      ? 'mishkah-surface-modal-tinted'
      : 'mishkah-surface-modal'
    : useCssGlass
      ? glassMode === 'tinted'
        ? 'mishkah-surface-card-tinted backdrop-blur-xl'
        : 'mishkah-surface-card backdrop-blur-xl'
      : glassMode === 'tinted'
        ? 'mishkah-surface-webgl-tinted'
        : 'mishkah-surface-webgl';

  return (
    <div
      ref={ref}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={ariaLabel}
      onClick={onClick}
      onKeyDown={onClick ? handleKeyDown : undefined}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={mergedStyle}
      className={`${isModalLayer ? '' : useCssGlass ? 'ios-glass-surface mishkah-glass-legible' : 'mishkah-glass-legible'} relative border ${
        isModalLayer ? '' : 'transition-colors duration-200'
      } ${onClick ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80' : ''} ${surfaceClass} ${className}`}
    >
      {children}
    </div>
  );
});
