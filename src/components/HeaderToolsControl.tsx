'use client';

import React, { memo, useEffect, useRef, useState } from 'react';
import {
  BatteryCharging,
  ChevronDown,
  Columns2,
  Contrast,
  Download,
  Eye,
  ImagePlus,
  Maximize2,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Tv,
  Zap,
} from 'lucide-react';

export interface HeaderToolsControlProps {
  activeSheetKey: string | null;
  themeMode: 'dark' | 'light';
  onToggleThemeMode: () => void;
  glassMode: 'clear' | 'tinted';
  onToggleGlassMode: () => void;
  liteMode: boolean;
  onToggleLiteMode: () => void;
  gpuTitle: string;
  foldablePosture: 'standard' | 'dual-book' | 'flex-tabletop' | 'cover-compact';
  foldablePreference: string;
  onCycleFoldableMode: () => void;
  screenProfileLabel?: string;
  isTvMode?: boolean;
  onToggleTvMode?: () => void;
  highContrastGlass: boolean;
  onToggleHighContrast: () => void;
  securityActive: boolean;
  pinEnabled: boolean;
  hasLiveUpdateBadge: boolean;
  isNativeCapacitor: boolean;
  mounted: boolean;
  backdropLabel: string;
  focusLabel: string;
  onOpenBackdrop: () => void;
  onOpenNight: () => void;
  onToggleFocusMode: () => void;
  onOpenSecurity: () => void;
  onOpenUpdates: () => void;
  onPreloadUpdates: () => void;
  onOpenIosStudio: () => void;
  onReplayWelcome?: () => void;
  L: (ar: string, fr: string, en: string) => string;
}

/**
 * Isolated zero-lag Quick Tools button + floating compositor-only popover.
 * Keeping `open` state local prevents re-rendering the 5,900-line MishkahExperience tree
 * and avoids in-flow `height: auto` layout reflow / WebGL panel thrashing on every frame.
 */
export const HeaderToolsControl = memo(function HeaderToolsControl({
  activeSheetKey,
  themeMode,
  onToggleThemeMode,
  glassMode,
  onToggleGlassMode,
  liteMode,
  onToggleLiteMode,
  gpuTitle,
  foldablePosture,
  foldablePreference,
  onCycleFoldableMode,
  screenProfileLabel,
  isTvMode = false,
  onToggleTvMode,
  highContrastGlass,
  onToggleHighContrast,
  securityActive,
  pinEnabled,
  hasLiveUpdateBadge,
  isNativeCapacitor,
  mounted,
  backdropLabel,
  focusLabel,
  onOpenBackdrop,
  onOpenNight,
  onToggleFocusMode,
  onOpenSecurity,
  onOpenUpdates,
  onPreloadUpdates,
  onOpenIosStudio,
  onReplayWelcome,
  L,
}: HeaderToolsControlProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  // Auto-close popover whenever a modal/sheet opens
  useEffect(() => {
    if (activeSheetKey) {
      setOpen(false);
    }
  }, [activeSheetKey]);

  // Close on outside tap or Escape key (listeners attached only while open)
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const isHighlighted =
    open || foldablePosture !== 'standard' || highContrastGlass || glassMode === 'tinted';

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={L(
          'أدوات العرض والأمان والإعدادات السريعة',
          'Outils rapides & Affichage',
          'Display, Foldable & Security Tools'
        )}
        className={`relative inline-flex items-center justify-center gap-1 px-2 sm:px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-bold border active:scale-95 transition-colors duration-150 touch-manipulation ${
          isHighlighted
            ? 'bg-sky-500/25 border-sky-300/50 text-sky-50'
            : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-sky-200 shrink-0" />
        <span className="truncate">{L('أدوات', 'Outils', 'Tools')}</span>
        <ChevronDown
          className={`w-3 h-3 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
        {hasLiveUpdateBadge && !open ? (
          <span className="w-2 h-2 rounded-full bg-amber-400 ring-2 ring-slate-950/70 animate-pulse absolute top-1 end-1.5" />
        ) : pinEnabled && !open ? (
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 absolute top-1 end-1.5" />
        ) : null}
      </button>

      {open && (
        <div
          ref={panelRef}
          role="menu"
          aria-label={L('أدوات العرض والإعدادات السريعة', 'Outils rapides', 'Quick Tools')}
          className={`mishkah-popover-enter mishkah-liquid-spec absolute inset-x-0 top-[calc(100%+8px)] z-50 rounded-[22px] border p-2.5 sm:p-3 ${
            glassMode === 'tinted' ? 'mishkah-liquid-modal-tinted mishkah-surface-modal-tinted' : 'mishkah-liquid-modal mishkah-surface-modal'
          }`}
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenBackdrop();
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/35 text-[11px] font-bold text-white transition-colors touch-manipulation"
            >
              <ImagePlus className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">{backdropLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenNight();
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/8 hover:bg-white/18 border border-white/15 text-[11px] font-bold text-white transition-colors touch-manipulation"
            >
              <Moon className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              <span className="truncate">{L('الفلك', 'Nuit', 'Night')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onToggleFocusMode();
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/8 hover:bg-white/18 border border-white/15 text-[11px] font-bold text-white transition-colors touch-manipulation"
            >
              <Maximize2 className="w-3.5 h-3.5 text-indigo-200 shrink-0" />
              <span className="truncate">{focusLabel}</span>
            </button>

            <button
              type="button"
              onClick={onToggleThemeMode}
              aria-pressed={themeMode === 'light'}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors touch-manipulation ${
                themeMode === 'light'
                  ? 'bg-amber-400/25 border-amber-300/50 text-amber-50'
                  : 'bg-white/8 hover:bg-white/18 border-white/15 text-white'
              }`}
            >
              {themeMode === 'light' ? (
                <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-sky-200 shrink-0" />
              )}
              <span className="truncate">
                {themeMode === 'light'
                  ? L('الوضع الفاتح', 'Clair', 'Light')
                  : L('الوضع الداكن', 'Sombre', 'Dark')}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleGlassMode}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors touch-manipulation ${
                glassMode === 'tinted'
                  ? 'bg-amber-400/25 border-amber-300/45 text-amber-50'
                  : 'bg-white/8 hover:bg-white/18 border-white/15 text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {glassMode === 'clear'
                  ? L('زجاج شفاف', 'Clair', 'Clear Glass')
                  : L('زجاج معتم', 'Teinté', 'Tinted')}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleLiteMode}
              title={gpuTitle}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors touch-manipulation ${
                liteMode
                  ? 'bg-amber-500/25 border-amber-300/45 text-amber-100'
                  : 'bg-white/8 hover:bg-white/18 border-white/15 text-white'
              }`}
            >
              {liteMode ? (
                <BatteryCharging className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Zap className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              )}
              <span className="truncate">
                {liteMode ? L('وضع موفر', 'Éco', 'Lite') : L('WebGL فائق', 'WebGL', 'WebGL')}
              </span>
            </button>

            {onToggleTvMode && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onToggleTvMode();
                }}
                title={screenProfileLabel || L('نسخة التلفزيون الذكي', 'Mode Smart TV', 'Smart TV Edition')}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors touch-manipulation ${
                  isTvMode
                    ? 'bg-emerald-400/25 border-emerald-300/55 text-emerald-50'
                    : 'bg-white/8 hover:bg-white/18 border-white/15 text-white'
                }`}
              >
                <Tv className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">
                  {isTvMode
                    ? L('وضع التلفزيون ✓', 'Smart TV ✓', 'Smart TV ✓')
                    : L('نسخة التلفزيون', 'Smart TV', 'Smart TV')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onCycleFoldableMode}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors touch-manipulation ${
                foldablePosture !== 'standard' || foldablePreference !== 'auto'
                  ? 'bg-sky-400/25 border-sky-300/45 text-sky-100'
                  : 'bg-white/8 hover:bg-white/18 border-white/15 text-white'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {foldablePosture === 'dual-book'
                  ? L('طي: كتاب', 'Livre', 'Fold: Book')
                  : foldablePosture === 'flex-tabletop'
                    ? 'Flex 90°'
                    : foldablePosture === 'cover-compact'
                      ? L('شاشة الغلاف', 'Cover', 'Cover')
                      : L('القابل للطي', 'Pliable', 'Foldable')}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleHighContrast}
              aria-pressed={highContrastGlass}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors touch-manipulation ${
                highContrastGlass
                  ? 'bg-amber-400/25 border-amber-300/45 text-amber-100'
                  : 'bg-white/8 hover:bg-white/18 border-white/15 text-white'
              }`}
            >
              <Contrast className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{L('تباين عالٍ', 'Contraste', 'Contrast')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSecurity();
              }}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors touch-manipulation ${
                securityActive
                  ? 'bg-emerald-500/25 border-emerald-300/45 text-emerald-50'
                  : 'bg-white/8 hover:bg-white/18 border-white/15 text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="truncate">{L('خزنة الأمان', 'Sécurité', 'Vault')}</span>
            </button>

            {mounted && isNativeCapacitor && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenUpdates();
                }}
                onPointerEnter={onPreloadUpdates}
                className={`relative flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition-colors touch-manipulation ${
                  hasLiveUpdateBadge
                    ? 'bg-amber-500/25 border-amber-300/50 text-amber-50'
                    : 'bg-white/8 hover:bg-white/18 border-white/15 text-white'
                }`}
              >
                <Download className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">{L('التحديثات', 'Mises à jour', 'Updates')}</span>
                {hasLiveUpdateBadge && (
                  <span className="w-2 h-2 rounded-full bg-amber-300 animate-pulse absolute top-1.5 end-1.5" />
                )}
              </button>
            )}

            {mounted && !isNativeCapacitor && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenIosStudio();
                }}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/8 hover:bg-white/18 border border-white/15 text-[11px] font-bold text-amber-100 transition-colors touch-manipulation"
              >
                <Smartphone className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">iOS Studio</span>
              </button>
            )}

            {onReplayWelcome && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onReplayWelcome();
                }}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/35 text-[11px] font-bold text-amber-100 transition-colors touch-manipulation"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">{L('جولة الترحيب', 'Bienvenue', 'Welcome Tour')}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
});
