'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  Home,
  LogOut,
  Settings2,
  Tv,
  Volume2,
  Waves,
} from 'lucide-react';
import type { PrayerScheduleSnapshot } from '@/lib/prayerEngine';
import {
  setNativeKeepScreenOn,
  type ScreenIntelligenceResult,
  type ScreenModePreference,
} from '@/lib/screenIntelligenceEngine';
import { useTVSpatialNavigation } from '@/lib/tvSpatialNav';
import { audioEngine } from '@/lib/audioEngine';
import { acquireScreenWakeLock, releaseScreenWakeLock } from '@/lib/nativeBridge';
import { getSetting, setSetting } from '@/lib/offlineStore';
import { useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';
import { TVHomeDashboard, type TVStageId } from '@/components/tv/TVHomeDashboard';
import { TVQuranCinema } from '@/components/tv/TVQuranCinema';
import { TVMasjidBoard } from '@/components/tv/TVMasjidBoard';
import { TVSakinahTheater } from '@/components/tv/TVSakinahTheater';
import { TVSettingsPanel, type TVRuntimeSettings } from '@/components/tv/TVSettingsPanel';

interface MishkahTVShellProps {
  schedule: PrayerScheduleSnapshot;
  intelligence: ScreenIntelligenceResult;
  onChangeScreenPreference: (next: ScreenModePreference) => void;
  onTriggerTestAdhan: () => void;
}

const TV_SETTINGS_STORAGE_KEY = 'mishkahTvRuntimeSettings';

const DEFAULT_TV_SETTINGS: TVRuntimeSettings = {
  oledPixelShift: true,
  trueBlackOled: false,
  overscanSafeMargin: true,
  iqamahMinutes: 15,
  soundFeedback: true,
};

const RAIL_ITEMS: ReadonlyArray<{
  id: TVStageId;
  ar: string;
  fr: string;
  en: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', ar: 'الواحة الرئيسية', fr: 'Accueil', en: 'Sanctuary Home', Icon: Home },
  { id: 'quran', ar: 'سينما القرآن', fr: 'Cinéma Coran', en: 'Quran Cinema', Icon: BookOpen },
  { id: 'masjid', ar: 'لوحة المسجد', fr: 'Écran Mosquée', en: 'Masjid Board', Icon: Building2 },
  { id: 'sakinah', ar: 'السكينة والأذكار', fr: 'Sakinah & Dhikr', en: 'Sakinah & Adhkar', Icon: Waves },
  { id: 'settings', ar: 'إعدادات التلفزيون', fr: 'Réglages TV', en: 'TV Settings', Icon: Settings2 },
];

function getPhaseBackdropGradient(phase: string, trueBlack: boolean): string {
  if (trueBlack) return 'bg-[#000000]';
  switch (phase) {
    case 'fajr':
      return 'bg-[radial-gradient(ellipse_at_top_right,#1e2959_0%,#0a0f24_52%,#040712_100%)]';
    case 'dhuhr':
      return 'bg-[radial-gradient(ellipse_at_top_right,#0f3557_0%,#08192c_52%,#040914_100%)]';
    case 'asr':
      return 'bg-[radial-gradient(ellipse_at_top_right,#432a12_0%,#161423_55%,#05070e_100%)]';
    case 'maghrib':
      return 'bg-[radial-gradient(ellipse_at_top_right,#4c1d2e_0%,#1a1026_52%,#05070f_100%)]';
    default:
      return 'bg-[radial-gradient(ellipse_at_top_right,#0c2836_0%,#071122_52%,#03060e_100%)]';
  }
}

export const MishkahTVShell = React.memo(function MishkahTVShell({
  schedule,
  intelligence,
  onChangeScreenPreference,
  onTriggerTestAdhan,
}: MishkahTVShellProps) {
  const { locale, dir } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const shellRef = useRef<HTMLDivElement | null>(null);
  const [activeStage, setActiveStage] = useState<TVStageId>('home');
  const [now, setNow] = useState<Date>(() => new Date());
  const [audioState, setAudioState] = useState(() => audioEngine.getState());
  const [tvSettings, setTvSettings] = useState<TVRuntimeSettings>(DEFAULT_TV_SETTINGS);
  const [pixelShift, setPixelShift] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Load persisted TV settings
  useEffect(() => {
    let active = true;
    void getSetting<Partial<TVRuntimeSettings>>(TV_SETTINGS_STORAGE_KEY, {}).then((saved) => {
      if (active && saved && typeof saved === 'object') {
        setTvSettings((prev) => ({ ...prev, ...saved }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleUpdateTvSettings = useCallback((patch: Partial<TVRuntimeSettings>) => {
    setTvSettings((prev) => {
      const next = { ...prev, ...patch };
      void setSetting(TV_SETTINGS_STORAGE_KEY, next);
      return next;
    });
  }, []);

  // Live 1-second clock & audio subscription
  useEffect(() => {
    const tick = window.setInterval(() => setNow(new Date()), 1000);
    const unsub = audioEngine.subscribe(() => setAudioState(audioEngine.getState()));
    return () => {
      window.clearInterval(tick);
      unsub();
    };
  }, []);

  // Keep TV Screen Awake (Web WakeLock + Android FLAG_KEEP_SCREEN_ON)
  useEffect(() => {
    void acquireScreenWakeLock();
    setNativeKeepScreenOn(true);
    return () => {
      void releaseScreenWakeLock();
      setNativeKeepScreenOn(false);
    };
  }, []);

  // OLED Burn-In Pixel Shift Engine (imperceptible ±3px drift every 3 minutes)
  useEffect(() => {
    if (!tvSettings.oledPixelShift) {
      setPixelShift({ x: 0, y: 0 });
      return;
    }
    const offsets = [
      { x: 0, y: 0 },
      { x: 3, y: 2 },
      { x: 2, y: -3 },
      { x: -3, y: -2 },
      { x: -2, y: 3 },
    ];
    let step = 0;
    const id = window.setInterval(() => {
      step = (step + 1) % offsets.length;
      setPixelShift(offsets[step]);
    }, 180_000);
    return () => window.clearInterval(id);
  }, [tvSettings.oledPixelShift]);

  // 4-Way Spatial D-Pad Remote Control Navigation
  useTVSpatialNavigation({
    enabled: true,
    containerRef: shellRef,
    soundFeedback: tvSettings.soundFeedback,
    onBack: () => {
      if (activeStage !== 'home') {
        setActiveStage('home');
      } else {
        const railBtn = shellRef.current?.querySelector<HTMLElement>('[data-tv-rail-item="home"]');
        railBtn?.focus();
      }
    },
    onMediaPlayPause: () => {
      if (audioState.isQuranPlaying) {
        audioEngine.stopQuranAyah(true);
      } else {
        audioEngine.toggleSpatialSoundscape();
      }
    },
  });

  const safePaddingStyle = tvSettings.overscanSafeMargin
    ? { padding: 'clamp(18px, 3.2vh, 38px) clamp(22px, 3.4vw, 48px)' }
    : { padding: '16px 20px' };

  return (
    <div
      ref={shellRef}
      dir={dir}
      data-tv-shell="true"
      className={`fixed inset-0 z-40 overflow-hidden select-none transition-colors duration-1000 ${
        isLight && !tvSettings.trueBlackOled
          ? 'mishkah-surface-adaptive text-slate-900 bg-[radial-gradient(ellipse_at_top_right,#ecfdf5_0%,#f1f5f9_52%,#e2e8f0_100%)]'
          : `text-white ${getPhaseBackdropGradient(schedule.phase, tvSettings.trueBlackOled)}`
      }`}
    >
      {/* Subtle Ambient Celestial Glows (disabled in True Black OLED mode) */}
      {!tvSettings.trueBlackOled && (
        <>
          <div className="pointer-events-none absolute -top-40 start-1/4 w-[38rem] h-[38rem] rounded-full bg-amber-400/[0.08] blur-[120px]" />
          <div className="pointer-events-none absolute -bottom-44 end-1/4 w-[42rem] h-[42rem] rounded-full bg-emerald-400/[0.09] blur-[130px]" />
        </>
      )}

      {/* Overscan Safe-Area + OLED Pixel Shift Stage */}
      <div
        style={{
          ...safePaddingStyle,
          transform: `translate3d(${pixelShift.x}px, ${pixelShift.y}px, 0)`,
          transition: 'transform 1.2s ease-in-out',
        }}
        className="relative z-10 w-full h-full flex gap-5 lg:gap-6"
      >
        {/* Apple tvOS-style Floating Liquid Glass Navigation Rail */}
        <aside
          className={`mishkah-liquid-card mishkah-liquid-spec w-[84px] xl:w-[232px] shrink-0 rounded-[32px] border p-3.5 flex flex-col justify-between ${
            isLight && !tvSettings.trueBlackOled
              ? 'border-slate-900/12 bg-white/80 shadow-[0_24px_60px_rgba(15,23,42,0.10)]'
              : 'border-white/15 bg-white/[0.06] shadow-[0_24px_80px_rgba(0,0,0,0.45)]'
          }`}
        >
          <div className="flex flex-col gap-2">
            {/* Brand Emblem */}
            <div className="flex items-center gap-3 px-2.5 py-3 mb-2 border-b border-white/10">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300/30 to-emerald-400/25 border border-amber-300/45 flex items-center justify-center shrink-0">
                <Tv className="w-6 h-6 text-amber-200" />
              </div>
              <div className="hidden xl:block min-w-0">
                <div className="text-lg font-black text-white leading-tight truncate">
                  {L('مِشكاة TV', 'Mishkah TV', 'Mishkah TV')}
                </div>
                <div className="text-[11px] font-bold text-emerald-300/85 truncate">
                  {L('إصدار الشاشات الذكية', 'Édition Smart TV', 'Smart TV Edition')}
                </div>
              </div>
            </div>

            {RAIL_ITEMS.map(({ id, ar, fr, en, Icon }) => {
              const isActive = activeStage === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-tv-focusable="true"
                  data-tv-rail-item={id}
                  onClick={() => setActiveStage(id)}
                  className={`mishkah-tv-focusable w-full rounded-2xl px-3.5 py-3.5 border flex items-center gap-3.5 transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-400/25 to-emerald-400/15 border-amber-300/60 text-white shadow-[0_0_30px_rgba(251,191,36,0.2)]'
                      : 'bg-transparent border-transparent text-white/70 hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon
                    className={`w-6 h-6 shrink-0 ${
                      isActive ? 'text-amber-200' : 'text-white/65'
                    }`}
                  />
                  <span className="hidden xl:inline text-base font-bold truncate">
                    {L(ar, fr, en)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom Rail: Active Audio Pill + Exit TV Mode */}
          <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
            {(audioState.isQuranPlaying || audioState.isAmbientRunning) && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-300/35 px-3 py-2.5 flex items-center gap-2.5 text-emerald-200">
                <Volume2 className="w-5 h-5 shrink-0 animate-pulse" />
                <span className="hidden xl:inline text-xs font-bold truncate">
                  {audioState.isQuranPlaying
                    ? audioState.activeSurahLabel || L('تلاوة نشطة', 'Coran actif', 'Quran Playing')
                    : L('صوت السكينة', 'Ambiance active', 'Ambient On')}
                </span>
              </div>
            )}

            <button
              type="button"
              data-tv-focusable="true"
              onClick={() =>
                onChangeScreenPreference(
                  intelligence.detectedProfile === 'tv' ? 'desktop-wide' : 'auto'
                )
              }
              className="mishkah-tv-focusable w-full rounded-2xl px-3.5 py-3 border border-white/12 bg-white/[0.04] text-white/75 flex items-center gap-3.5"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              <span className="hidden xl:inline text-sm font-bold truncate">
                {L('الخروج من وضع TV', 'Quitter mode TV', 'Exit TV Mode')}
              </span>
            </button>
          </div>
        </aside>

        {/* Main Content Stage */}
        <main className="flex-1 min-w-0 h-full flex flex-col gap-3">
          <div className="flex-1 min-h-0">
            {activeStage === 'home' && (
              <TVHomeDashboard
                schedule={schedule}
                now={now}
                isQuranPlaying={audioState.isQuranPlaying}
                activeSurahLabel={audioState.activeSurahLabel}
                onNavigateStage={setActiveStage}
                onToggleAmbient={() => audioEngine.toggleSpatialSoundscape()}
                ambientRunning={audioState.isAmbientRunning}
              />
            )}

            {activeStage === 'quran' && <TVQuranCinema />}

            {activeStage === 'masjid' && (
              <TVMasjidBoard
                schedule={schedule}
                now={now}
                iqamahMinutes={tvSettings.iqamahMinutes}
                isAdhanPlaying={audioState.isAdhanPlaying}
                onTriggerTestAdhan={onTriggerTestAdhan}
                onStopAdhan={() => audioEngine.stopAdhan()}
              />
            )}

            {activeStage === 'sakinah' && <TVSakinahTheater />}

            {activeStage === 'settings' && (
              <TVSettingsPanel
                intelligence={intelligence}
                onChangePreference={onChangeScreenPreference}
                tvSettings={tvSettings}
                onUpdateTvSettings={handleUpdateTvSettings}
              />
            )}
          </div>

          {/* Subtle Remote Control Legend Footer */}
          <div className="flex items-center justify-between px-4 py-1.5 text-xs text-white/45">
            <div className="flex items-center gap-4">
              <span>◀ ▲ ▼ ▶ {L('للتنقل بالريموت', 'Navigation D-Pad', 'D-Pad Navigate')}</span>
              <span>OK / Enter {L('للاختيار', 'Valider', 'Select')}</span>
              <span>Back / Esc {L('للرجوع', 'Retour', 'Back')}</span>
            </div>
            <div className="font-mono">
              {L(
                `الذكاء التكيفي: ${intelligence.profileLabelAr} (${intelligence.confidence}%)`,
                `IA Écran: ${intelligence.profileLabelFr} (${intelligence.confidence}%)`,
                `Screen AI: ${intelligence.profileLabelEn} (${intelligence.confidence}%)`
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
});
