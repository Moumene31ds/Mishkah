'use client';

import React from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { BellRing, MoonStar } from 'lucide-react';
import type { SamsungEdgeColorMode, SamsungEdgeStyle } from '@/lib/notifications';
import { useIsLightMode } from '@/lib/motionSystem';

export interface EdgeLightingEventPayload {
  id: string;
  title: string;
  subtitle?: string;
  accentHex?: string;
}

interface SamsungEdgeLightingOverlayProps {
  activeEvent: EdgeLightingEventPayload | null;
  styleMode: SamsungEdgeStyle;
  colorMode: SamsungEdgeColorMode;
  circadianAccentHex: string;
  showBriefPill?: boolean;
}

function resolvePrimaryColor(colorMode: SamsungEdgeColorMode, accentHex: string): string {
  if (colorMode === 'gold') return '#fbbf24';
  if (colorMode === 'emerald') return '#34d399';
  if (colorMode === 'cyan') return '#38bdf8';
  return /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#fbbf24';
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(251, 191, 36, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function resolveEdgeGradient(colorMode: SamsungEdgeColorMode, styleMode: SamsungEdgeStyle, accentHex: string): string {
  const primary = resolvePrimaryColor(colorMode, accentHex);

  switch (styleMode) {
    case 'prism':
      return 'linear-gradient(125deg, #38bdf8, #a78bfa, #f472b6, #fbbf24, #34d399, #38bdf8)';
    case 'crescent':
      return `linear-gradient(180deg, ${primary} 0%, #fde68a 35%, rgba(255,255,255,0.85) 50%, ${primary} 100%)`;
    case 'fireflies':
      return `radial-gradient(circle at 12% 18%, #fde68a 0%, transparent 25%), radial-gradient(circle at 88% 22%, #34d399 0%, transparent 28%), radial-gradient(circle at 18% 85%, #38bdf8 0%, transparent 26%), linear-gradient(135deg, ${primary}, #34d399, ${primary})`;
    case 'spotlight':
      return `radial-gradient(ellipse at 50% 0%, #ffffff 0%, ${primary} 40%, transparent 78%)`;
    case 'eclipse':
    default:
      return `linear-gradient(135deg, ${primary} 0%, #fde68a 32%, #34d399 68%, ${primary} 100%)`;
  }
}

export const SamsungEdgeLightingOverlay = React.memo(function SamsungEdgeLightingOverlay({
  activeEvent,
  styleMode,
  colorMode,
  circadianAccentHex,
  showBriefPill = true,
}: SamsungEdgeLightingOverlayProps) {
  const isLight = useIsLightMode();
  const resolvedHex = resolvePrimaryColor(
    colorMode,
    activeEvent?.accentHex || circadianAccentHex
  );
  const edgeGradient = resolveEdgeGradient(
    colorMode,
    styleMode,
    resolvedHex
  );

  return (
    <AnimatePresence>
      {activeEvent && (
        <m.div
          key={activeEvent.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          aria-hidden="true"
          className="fixed inset-0 z-[85] pointer-events-none overflow-hidden"
        >
          {/* Outer Curved Samsung Edge Lighting+ Glowing Border Ring */}
          <div
            className="mishkah-edge-lighting-ring absolute inset-0 rounded-[28px] sm:rounded-[36px] p-[3px] sm:p-[4px]"
            style={{
              backgroundImage: edgeGradient,
              mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMask:
                'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
              boxShadow: `inset 0 0 28px ${hexToRgba(resolvedHex, 0.67)}`,
            }}
          />

          {/* Soft Perimeter Diffusion Aura */}
          <div
            className="absolute inset-0 rounded-[28px] sm:rounded-[36px]"
            style={{
              boxShadow: `inset 0 0 42px ${hexToRgba(resolvedHex, 0.28)}`,
            }}
          />

          {/* Firefly / Particle Accents when 'fireflies' style is selected */}
          {styleMode === 'fireflies' && (
            <>
              <span className="absolute top-6 start-6 w-2.5 h-2.5 rounded-full bg-amber-200 animate-ping shadow-[0_0_16px_#fde68a]" />
              <span className="absolute top-12 end-8 w-2 h-2 rounded-full bg-emerald-300 animate-pulse shadow-[0_0_14px_#34d399]" />
              <span className="absolute bottom-14 start-10 w-2 h-2 rounded-full bg-sky-300 animate-ping shadow-[0_0_14px_#38bdf8]" />
            </>
          )}

          {/* Samsung One UI Brief Edge Pop-Up Pill */}
          {showBriefPill && (
            <m.div
              initial={{ opacity: 0, y: -22, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="fixed mobile-top-fixed inset-x-0 flex justify-center px-4"
            >
              <div
                className={`mishkah-liquid-pill inline-flex items-center gap-2.5 px-4 py-2 rounded-full border max-w-[92vw] ${
                  isLight
                    ? 'bg-white/92 border-slate-900/14 shadow-[0_14px_38px_rgba(15,23,42,0.16)]'
                    : 'bg-black/85 border-white/30 shadow-[0_14px_40px_rgba(0,0,0,0.75)]'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                    isLight
                      ? 'bg-amber-100 border-amber-400/50 text-amber-700'
                      : 'bg-amber-400/20 border-amber-300/50 text-amber-200'
                  }`}
                >
                  {styleMode === 'crescent' ? (
                    <MoonStar className="w-3.5 h-3.5 animate-pulse" />
                  ) : (
                    <BellRing className="w-3.5 h-3.5 animate-bounce" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className={`text-xs font-extrabold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    {activeEvent.title}
                  </div>
                  {activeEvent.subtitle && (
                    <div className={`text-[10px] truncate ${isLight ? 'text-amber-800' : 'text-amber-100/80'}`}>
                      {activeEvent.subtitle}
                    </div>
                  )}
                </div>
              </div>
            </m.div>
          )}
        </m.div>
      )}
    </AnimatePresence>
  );
});
