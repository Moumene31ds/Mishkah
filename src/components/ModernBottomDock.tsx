'use client';

import React, { useCallback } from 'react';
import {
  BookOpen,
  Compass,
  HeartHandshake,
  Mic,
  MoonStar,
  Users,
  Volume2,
} from 'lucide-react';
import { audioEngine } from '@/lib/audioEngine';
import { triggerNativeHapticTap } from '@/lib/nativeBridge';

export type DockTabId =
  | 'home'
  | 'quran'
  | 'tajweed'
  | 'qibla'
  | 'majlis'
  | 'worship'
  | 'muezzin';

export interface ModernDockLabels {
  navAria: string;
  home: string;
  quran: string;
  reciter: string;
  qibla: string;
  majlis: string;
  companion: string;
  muezzin: string;
}

interface ModernBottomDockProps {
  activeTab: DockTabId;
  dir: 'rtl' | 'ltr';
  labels: ModernDockLabels;
  isQuranPlaying: boolean;
  isAdhanPlaying: boolean;
  onSelectHome: () => void;
  onSelectQuran: () => void;
  onSelectTajweed: () => void;
  onSelectQibla: () => void;
  onSelectMajlis: () => void;
  onSelectWorship: () => void;
  onSelectMuezzin: () => void;
  onPreloadQuran: () => unknown;
  onPreloadQibla: () => unknown;
  onPreloadMajlis: () => unknown;
  onPreloadWorship: () => unknown;
  onPreloadMuezzin: () => unknown;
}

const TAB_INDEX: Record<DockTabId, number> = {
  home: 0,
  quran: 1,
  tajweed: 2,
  qibla: 3,
  majlis: 4,
  worship: 5,
  muezzin: 6,
};

interface TabMeta {
  id: DockTabId;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  accentText: string;
  accentGlow: string;
  pillTint: string;
  dotColor: string;
}

const DOCK_TABS: readonly TabMeta[] = [
  {
    id: 'home',
    Icon: MoonStar,
    accentText: 'text-amber-200',
    accentGlow: 'drop-shadow-[0_0_8px_rgba(251,191,36,0.65)]',
    pillTint: 'from-amber-300/24 via-white/14 to-amber-400/10 border-amber-200/35',
    dotColor: 'bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.9)]',
  },
  {
    id: 'quran',
    Icon: BookOpen,
    accentText: 'text-emerald-200',
    accentGlow: 'drop-shadow-[0_0_8px_rgba(52,211,153,0.65)]',
    pillTint: 'from-emerald-300/24 via-white/14 to-emerald-400/10 border-emerald-200/35',
    dotColor: 'bg-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.9)]',
  },
  {
    id: 'tajweed',
    Icon: Mic,
    accentText: 'text-sky-200',
    accentGlow: 'drop-shadow-[0_0_8px_rgba(56,189,248,0.65)]',
    pillTint: 'from-sky-300/24 via-white/14 to-sky-400/10 border-sky-200/35',
    dotColor: 'bg-sky-300 shadow-[0_0_8px_rgba(56,189,248,0.9)]',
  },
  {
    id: 'qibla',
    Icon: Compass,
    accentText: 'text-indigo-200',
    accentGlow: 'drop-shadow-[0_0_8px_rgba(129,140,248,0.65)]',
    pillTint: 'from-indigo-300/26 via-white/14 to-indigo-400/10 border-indigo-200/35',
    dotColor: 'bg-indigo-300 shadow-[0_0_8px_rgba(129,140,248,0.9)]',
  },
  {
    id: 'majlis',
    Icon: Users,
    accentText: 'text-violet-200',
    accentGlow: 'drop-shadow-[0_0_8px_rgba(167,139,250,0.65)]',
    pillTint: 'from-violet-300/24 via-white/14 to-violet-400/10 border-violet-200/35',
    dotColor: 'bg-violet-300 shadow-[0_0_8px_rgba(167,139,250,0.9)]',
  },
  {
    id: 'worship',
    Icon: HeartHandshake,
    accentText: 'text-teal-200',
    accentGlow: 'drop-shadow-[0_0_8px_rgba(45,212,191,0.65)]',
    pillTint: 'from-teal-300/24 via-white/14 to-teal-400/10 border-teal-200/35',
    dotColor: 'bg-teal-300 shadow-[0_0_8px_rgba(45,212,191,0.9)]',
  },
  {
    id: 'muezzin',
    Icon: Volume2,
    accentText: 'text-amber-200',
    accentGlow: 'drop-shadow-[0_0_8px_rgba(251,191,36,0.65)]',
    pillTint: 'from-amber-300/24 via-white/14 to-orange-400/10 border-amber-200/35',
    dotColor: 'bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.9)]',
  },
];

export const ModernBottomDock = React.memo(function ModernBottomDock({
  activeTab,
  dir,
  labels,
  isQuranPlaying,
  isAdhanPlaying,
  onSelectHome,
  onSelectQuran,
  onSelectTajweed,
  onSelectQibla,
  onSelectMajlis,
  onSelectWorship,
  onSelectMuezzin,
  onPreloadQuran,
  onPreloadQibla,
  onPreloadMajlis,
  onPreloadWorship,
  onPreloadMuezzin,
}: ModernBottomDockProps) {
  const activeIdx = TAB_INDEX[activeTab] ?? 0;
  const activeMeta = DOCK_TABS[activeIdx];
  // Pure compositor-thread translation: negative in RTL (first column is on right), positive in LTR
  const translatePct = (dir === 'rtl' ? -activeIdx : activeIdx) * 100;

  const getLabel = (id: DockTabId): string => {
    switch (id) {
      case 'home':
        return labels.home;
      case 'quran':
        return labels.quran;
      case 'tajweed':
        return labels.reciter;
      case 'qibla':
        return labels.qibla;
      case 'majlis':
        return labels.majlis;
      case 'worship':
        return labels.companion;
      case 'muezzin':
        return labels.muezzin;
    }
  };

  const handleSelect = useCallback(
    (id: DockTabId) => {
      audioEngine.playSoftUiTap(false);
      void triggerNativeHapticTap(false);
      switch (id) {
        case 'home':
          onSelectHome();
          break;
        case 'quran':
          onSelectQuran();
          break;
        case 'tajweed':
          onSelectTajweed();
          break;
        case 'qibla':
          onSelectQibla();
          break;
        case 'majlis':
          onSelectMajlis();
          break;
        case 'worship':
          onSelectWorship();
          break;
        case 'muezzin':
          onSelectMuezzin();
          break;
      }
    },
    [
      onSelectHome,
      onSelectQuran,
      onSelectTajweed,
      onSelectQibla,
      onSelectMajlis,
      onSelectWorship,
      onSelectMuezzin,
    ]
  );

  const handlePreload = useCallback(
    (id: DockTabId) => {
      switch (id) {
        case 'quran':
        case 'tajweed':
          onPreloadQuran();
          break;
        case 'qibla':
          onPreloadQibla();
          break;
        case 'majlis':
          onPreloadMajlis();
          break;
        case 'worship':
          onPreloadWorship();
          break;
        case 'muezzin':
          onPreloadMuezzin();
          break;
        default:
          break;
      }
    },
    [onPreloadQuran, onPreloadQibla, onPreloadMajlis, onPreloadWorship, onPreloadMuezzin]
  );

  return (
    <nav
      aria-label={labels.navAria}
      className="ios-dock-nav fixed bottom-0 inset-x-0 z-[60] w-full flex justify-center px-2 sm:px-4 pt-1 pb-[max(0.55rem,var(--safe-bottom))] pointer-events-none"
    >
      {/* Subtle atmospheric bottom fade so the floating dock cleanly separates from scrolling lists */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 inset-x-0 h-20 bg-gradient-to-t from-[#03060f]/75 via-[#03060f]/25 to-transparent -z-10"
      />

      {/* Sculpted VisionOS / iOS 26 Floating Liquid Capsule */}
      <div className="mishkah-modern-dock pointer-events-auto relative w-full max-w-[540px] rounded-[26px] p-1 sm:p-1.5">
        {/* Top optical specular rim highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent"
        />

        {/* Inner 7-column track with GPU-composited sliding liquid pill */}
        <div className="relative grid grid-cols-7 items-center">
          {/* Hardware-Accelerated Sliding Liquid Glass Active Indicator (0ms JS layout cost) */}
          <div
            aria-hidden="true"
            className="mishkah-dock-slider pointer-events-none absolute inset-y-0 start-0 w-[calc(100%/7)] p-[1px]"
            style={{
              transform: `translate3d(${translatePct}%, 0, 0)`,
            }}
          >
            <div
              className={`relative w-full h-full rounded-[20px] bg-gradient-to-b border shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_4px_16px_rgba(0,0,0,0.28)] transition-colors duration-200 ${activeMeta.pillTint}`}
            >
              {/* Crisp glowing micro-bar indicator at bottom edge of active pill */}
              <span
                className={`absolute bottom-[3px] left-1/2 -translate-x-1/2 h-[2.5px] w-4 sm:w-5 rounded-full transition-colors duration-200 ${activeMeta.dotColor}`}
              />
            </div>
          </div>

          {DOCK_TABS.map(({ id, Icon, accentText, accentGlow }) => {
            const isActive = activeTab === id;
            const showLiveBadge =
              (id === 'quran' && isQuranPlaying) || (id === 'muezzin' && isAdhanPlaying);

            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onPointerEnter={() => handlePreload(id)}
                onTouchStart={() => handlePreload(id)}
                onClick={() => handleSelect(id)}
                className={`relative z-10 flex flex-col items-center justify-center gap-[3px] py-1.5 sm:py-2 px-0.5 rounded-[20px] min-h-[50px] sm:min-h-[52px] select-none touch-manipulation active:scale-[0.90] transition-transform duration-150 ${
                  isActive
                    ? 'text-white'
                    : 'text-white/65 hover:text-white/95'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon
                    strokeWidth={isActive ? 2.25 : 1.85}
                    className={`w-[18px] h-[18px] sm:w-[19px] sm:h-[19px] transition-transform duration-200 ${
                      isActive
                        ? `-translate-y-[1px] scale-[1.12] ${accentText} ${accentGlow}`
                        : 'scale-100'
                    }`}
                  />
                  {showLiveBadge && (
                    <span
                      aria-hidden="true"
                      className={`absolute -top-0.5 -end-1.5 flex h-2 w-2`}
                    >
                      <span
                        className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                          id === 'quran' ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      />
                      <span
                        className={`relative inline-flex rounded-full h-2 w-2 ${
                          id === 'quran' ? 'bg-emerald-300' : 'bg-amber-300'
                        }`}
                      />
                    </span>
                  )}
                </span>

                <span
                  className={`text-[9.5px] sm:text-[10.5px] leading-none tracking-tight truncate max-w-full px-0.5 transition-opacity duration-150 ${
                    isActive
                      ? 'font-extrabold text-white opacity-100'
                      : 'font-semibold text-white/75 opacity-85'
                  }`}
                >
                  {getLabel(id)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
});
