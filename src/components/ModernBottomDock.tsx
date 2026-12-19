'use client';

import React, { useCallback } from 'react';
import { m } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import {
  BookOpen,
  Compass,
  HeartHandshake,
  MoonStar,
  Users,
} from 'lucide-react';
import { audioEngine } from '@/lib/audioEngine';
import { MISHKAH_SPRINGS } from '@/lib/motionSystem';

export type DockTabId = 'home' | 'quran' | 'qibla' | 'majlis' | 'worship';

export interface ModernDockLabels {
  navAria: string;
  home: string;
  quran: string;
  qibla: string;
  majlis: string;
  companion: string;
}

interface ModernBottomDockProps {
  activeTab: DockTabId;
  dir: 'rtl' | 'ltr';
  labels: ModernDockLabels;
  isQuranPlaying: boolean;
  onSelectHome: () => void;
  onSelectQuran: () => void;
  onSelectQibla: () => void;
  onSelectMajlis: () => void;
  onSelectWorship: () => void;
  onPreloadQuran: () => unknown;
  onPreloadQibla: () => unknown;
  onPreloadMajlis: () => unknown;
  onPreloadWorship: () => unknown;
}

interface TabMeta {
  id: DockTabId;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const DOCK_TABS: readonly TabMeta[] = [
  { id: 'home', Icon: MoonStar },
  { id: 'quran', Icon: BookOpen },
  { id: 'qibla', Icon: Compass },
  { id: 'majlis', Icon: Users },
  { id: 'worship', Icon: HeartHandshake },
];

export const ModernBottomDock = React.memo(function ModernBottomDock({
  activeTab,
  dir,
  labels,
  isQuranPlaying,
  onSelectHome,
  onSelectQuran,
  onSelectQibla,
  onSelectMajlis,
  onSelectWorship,
  onPreloadQuran,
  onPreloadQibla,
  onPreloadMajlis,
  onPreloadWorship,
}: ModernBottomDockProps) {
  const getLabel = (id: DockTabId): string => {
    switch (id) {
      case 'home':
        return labels.home;
      case 'quran':
        return labels.quran;
      case 'qibla':
        return labels.qibla;
      case 'majlis':
        return labels.majlis;
      case 'worship':
        return labels.companion;
    }
  };

  const handleSelect = useCallback(
    (id: DockTabId) => {
      audioEngine.playSoftUiTap(false);
      // Hybrid Haptics: native Capacitor vibration on Android APK, silent visual spring on iOS Web
      try {
        if (Capacitor.isNativePlatform()) {
          void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
        }
      } catch {
        // iOS Web / non-Capacitor browsers rely smoothly on spring press physics
      }

      switch (id) {
        case 'home':
          onSelectHome();
          break;
        case 'quran':
          onSelectQuran();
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
      }
    },
    [onSelectHome, onSelectQuran, onSelectQibla, onSelectMajlis, onSelectWorship]
  );

  const handlePreload = useCallback(
    (id: DockTabId) => {
      switch (id) {
        case 'quran':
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
        default:
          break;
      }
    },
    [onPreloadQuran, onPreloadQibla, onPreloadMajlis, onPreloadWorship]
  );

  return (
    <nav
      dir={dir}
      aria-label={labels.navAria}
      className="mishkah-liquid-dock"
    >
      {DOCK_TABS.map(({ id, Icon }) => {
        const isActive = activeTab === id;
        const showLiveBadge = id === 'quran' && isQuranPlaying;

        return (
          <button
            key={id}
            type="button"
            data-active={isActive ? 'true' : 'false'}
            aria-current={isActive ? 'page' : undefined}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') handlePreload(id);
            }}
            onTouchStart={() => handlePreload(id)}
            onClick={() => handleSelect(id)}
            className="mishkah-dock-tab !bg-transparent !shadow-none"
          >
            {isActive && (
              <m.span
                layoutId="mishkah-dock-active-lens"
                aria-hidden="true"
                transition={MISHKAH_SPRINGS.dockLens}
                className="pointer-events-none absolute inset-x-0.5 inset-y-1 rounded-full"
                style={{
                  background: 'var(--lg-active-lens)',
                  boxShadow:
                    'inset 0 0.75px 0 var(--lg-active-lens-ring), 0 4px 14px rgba(0, 0, 0, 0.14)',
                }}
              />
            )}
            <m.span
              animate={{
                scale: isActive ? 1.12 : 1,
                y: isActive ? -1.5 : 0,
              }}
              transition={MISHKAH_SPRINGS.tactile}
              className="relative z-10 inline-flex items-center justify-center"
            >
              <Icon
                strokeWidth={isActive ? 2.2 : 1.85}
                className="mishkah-dock-tab-icon"
              />
              {showLiveBadge && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -end-1.5 flex h-2 w-2"
                >
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-300" />
                </span>
              )}
            </m.span>
            <span className="relative z-10 mishkah-dock-tab-label">{getLabel(id)}</span>
            {isActive && (
              <m.span
                layoutId="mishkah-dock-active-dot"
                aria-hidden="true"
                transition={MISHKAH_SPRINGS.dockLens}
                className="pointer-events-none absolute bottom-1 w-1 h-1 rounded-full bg-current opacity-85"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
});
