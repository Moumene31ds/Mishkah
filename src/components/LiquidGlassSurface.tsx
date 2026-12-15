'use client';

import React, { useEffect, useId, useRef } from 'react';
import { useLiquidGlass } from '@/components/LiquidGlassProvider';

interface LiquidGlassSurfaceProps {
  children: React.ReactNode;
  className?: string;
  radiusPx?: number;
  layerOrder?: number;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  style?: React.CSSProperties;
}

/**
 * Registers any UI glass card, header pill, bottom dock, or sheet with the
 * Dual-Pass WebGL Optical Refraction Engine when WebGL2 is active, and seamlessly
 * renders high-craft CSS-accelerated translucent glass when Lite / Battery Saver Mode is enabled.
 */
export function LiquidGlassSurface({
  children,
  className = '',
  radiusPx = 28,
  layerOrder = 1,
  onClick,
  style,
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
  } = useLiquidGlass();
  // When WebGL context is lost, the refraction pass is gone: fall back to CSS glass so cards never turn invisible
  const useCssGlass = liteMode || webglContextLost;
  const isModalLayer = layerOrder >= 3;

  useEffect(() => {
    const el = ref.current;
    // Modal sheets (layerOrder >= 3) already apply full-screen CSS backdrop-blur-2xl;
    // skipping WebGL Pass 2B registration eliminates double GPU blur & preserves all 14 foreground panel slots!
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

  const hasCustomRadiusClass = /\brounded-/.test(className);

  const liteClasses = isModalLayer
    ? glassMode === 'tinted'
      ? 'bg-[#040711]/[0.98] border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_20px_50px_rgba(0,0,0,0.65)]'
      : 'bg-[#070b18]/[0.96] border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_20px_50px_rgba(0,0,0,0.55)]'
    : glassMode === 'tinted'
      ? 'bg-slate-950/78 backdrop-blur-xl border-white/25 shadow-[0_18px_44px_rgba(0,0,0,0.52)]'
      : 'bg-[#070c1a]/56 backdrop-blur-xl border-white/22 shadow-[0_16px_42px_rgba(0,0,0,0.40)]';

  const webglClasses = isModalLayer
    ? glassMode === 'tinted'
      ? 'bg-[#040711]/[0.98] border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_20px_50px_rgba(0,0,0,0.65)]'
      : 'bg-[#070b18]/[0.95] border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_20px_50px_rgba(0,0,0,0.52)]'
    : glassMode === 'tinted'
      ? 'bg-slate-950/64 border-white/25 shadow-[0_16px_44px_rgba(0,0,0,0.45)]'
      : 'bg-[#050914]/38 border-white/22 shadow-[0_16px_42px_rgba(0,0,0,0.36)]';

  return (
    <div
      ref={ref}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
              }
            }
          : undefined
      }
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setPanelHover(id, true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setPanelHover(id, false);
      }}
      style={{
        ...(hasCustomRadiusClass ? {} : { borderRadius: `${radiusPx}px` }),
        ...style,
      }}
      className={`${isModalLayer ? '' : useCssGlass ? 'ios-glass-surface mishkah-glass-legible' : 'mishkah-glass-legible'} relative border ${
        isModalLayer ? '' : 'transition-colors duration-200'
      } ${useCssGlass ? liteClasses : webglClasses} ${className}`}
    >
      {children}
    </div>
  );
}
