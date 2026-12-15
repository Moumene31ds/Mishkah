'use client';

import React, { useCallback } from 'react';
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
            className="mishkah-dock-tab"
          >
            <span className="relative inline-flex items-center justify-center">
              <Icon
                strokeWidth={1.9}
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
            </span>
            <span className="mishkah-dock-tab-label">{getLabel(id)}</span>
          </button>
        );
      })}
    </nav>
  );
});
