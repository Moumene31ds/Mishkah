'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BellOff,
  BellRing,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Gauge,
  Moon,
  MoonStar,
  PictureInPicture2,
  SkipBack,
  SkipForward,
  Smartphone,
  Sparkles,
  Square,
  Waves,
  X,
} from 'lucide-react';
import { audioEngine, type QuranSleepTimerMode } from '@/lib/audioEngine';
import { triggerNativeHapticTap, triggerNativeMilestoneHaptic } from '@/lib/nativeBridge';
import { useLiveSecond } from '@/lib/liveClock';
import { formatCountdown } from '@/lib/prayerEngine';
import {
  formatLocalizedHijriDate,
  formatClockAr,
  getLocalizedPrayerName,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import {
  isIOSFloatingIslandActive,
  subscribeIOSFloatingIsland,
  supportsIOSFloatingPiP,
  toggleIOSFloatingLiveIslandPiP,
  triggerIOSSafariHaptic,
  updateIOSFloatingIslandTelemetry,
} from '@/lib/iosSafariEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';
import type { FivePrayerKey } from '@/lib/offlineStore';

interface IOSDynamicIslandBarProps {
  schedule: PrayerScheduleSnapshot;
  mounted: boolean;
  isAudioPlaying: boolean;
  isAdhanPlaying: boolean;
  isQuranPlaying: boolean;
  activeQuranVerseKey: string | null;
  ambientPlaying: boolean;
  tasbihCount?: number;
  mosqueQuietActive?: boolean;
  isCurrentPrayerLogged?: boolean;
  nativeLiveUpdateActive?: boolean;
  onIncrementTasbih?: () => void;
  onQuickLogPrayer?: (prayerKey: FivePrayerKey) => void;
  onToggleMosqueQuiet?: () => void;
  onOpenQibla: () => void;
  onOpenQuran: () => void;
  onOpenIOSStudio: () => void;
  onOpenMuezzin: () => void;
  onOpenStandBy?: () => void;
  liveAlert?: {
    title: string;
    body: string;
    prayerKey?: FivePrayerKey;
  } | null;
  onSnoozeLiveAlert?: () => void;
  onDismissLiveAlert?: () => void;
}

export const IOSDynamicIslandBar = React.memo(function IOSDynamicIslandBar({
  schedule,
  mounted,
  isAudioPlaying,
  isAdhanPlaying,
  isQuranPlaying,
  activeQuranVerseKey,
  ambientPlaying,
  tasbihCount = 0,
  mosqueQuietActive = false,
  isCurrentPrayerLogged = false,
  nativeLiveUpdateActive = false,
  onIncrementTasbih,
  onQuickLogPrayer,
  onToggleMosqueQuiet,
  onOpenQibla,
  onOpenQuran,
  onOpenIOSStudio,
  onOpenMuezzin,
  onOpenStandBy,
  liveAlert = null,
  onSnoozeLiveAlert,
  onDismissLiveAlert,
}: IOSDynamicIslandBarProps) {
  const { locale } = useI18n();
  const isLight = useIsLightMode();
  const [expanded, setExpanded] = useState(false);
  const [liveAudio, setLiveAudio] = useState(() => audioEngine.getState());
  const [pipActive, setPipActive] = useState(() => isIOSFloatingIslandActive());
  const [canPip, setCanPip] = useState(false);
  const swipeStartYRef = useRef<number | null>(null);

  useEffect(() => {
    setCanPip(supportsIOSFloatingPiP());
    const unsubAudio = audioEngine.subscribe(() => setLiveAudio(audioEngine.getState()));
    const unsubPip = subscribeIOSFloatingIsland(() => setPipActive(isIOSFloatingIslandActive()));
    return () => {
      unsubAudio();
      unsubPip();
    };
  }, []);

  const liveNowMs = useLiveSecond();
  const L = (ar: string, fr: string, en: string) =>
    locale === 'ar' || locale === 'ur' ? ar : locale === 'fr' ? fr : en;

  const validPrayerKey = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(
    schedule.nextPrayer.key
  )
    ? (schedule.nextPrayer.key as 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha')
    : 'dhuhr';

  // Log the CURRENT prayer whose time has already entered (not the upcoming nextPrayer!)
  const trackablePrayerKey: FivePrayerKey =
    schedule.phase === 'fajr' ||
    schedule.phase === 'dhuhr' ||
    schedule.phase === 'asr' ||
    schedule.phase === 'maghrib' ||
    schedule.phase === 'isha'
      ? schedule.phase
      : 'isha';

  const fastingActive = schedule.ramadanFasting.active;
  const fastingShortLabel = schedule.ramadanFasting.isFastingWindow
    ? L('الإفطار', 'Iftar', 'Iftar')
    : L('السحور', 'Souhour', 'Suhoor');

  const activeTargetTime =
    fastingActive && Number.isFinite(schedule.ramadanFasting.remainingMs)
      ? new Date(schedule.timestamp + Math.max(0, schedule.ramadanFasting.remainingMs))
      : schedule.nextPrayer.time;

  const nextPrayerLabel = getLocalizedPrayerName(validPrayerKey, locale);
  const nextPrayerClock = mounted
    ? formatClockAr(activeTargetTime, schedule.coordinates.timeZone)
    : '--:--';

  const progressRatio = isQuranPlaying
    ? Math.max(0.04, Math.min(1, liveAudio.quranProgress || 0))
    : Math.max(0.04, Math.min(1, schedule.nextPrayer.progressRatio || 0));
  const progressPct = Math.round(progressRatio * 100);

  // Keep Floating PiP Dynamic Island telemetry synced whenever schedule / tasbih / audio updates
  useEffect(() => {
    if (!mounted) return;
    const hijriStr = formatLocalizedHijriDate(schedule.hijri, locale);
    const audioSubline = isAdhanPlaying
      ? L('الأذان يصدح الآن', 'Adhan en direct', 'Adhan Live')
      : isQuranPlaying
        ? `${liveAudio.activeSurahLabel || L('تلاوة القرآن', 'Coran', 'Quran')} (${activeQuranVerseKey || ''})`
        : mosqueQuietActive
          ? L('وضع سكون المسجد مفعّل 🔕', 'Silence Mosquée actif 🔕', 'Mosque Quiet Active 🔕')
          : undefined;

    updateIOSFloatingIslandTelemetry({
      city: schedule.coordinates.cityAr,
      hijri: hijriStr,
      headingLabel: fastingActive
        ? fastingShortLabel
        : L('الصلاة القادمة', 'Prochaine prière', 'Next Prayer'),
      prayerName: fastingActive ? fastingShortLabel : nextPrayerLabel,
      prayerClock: nextPrayerClock,
      targetEpochMs: activeTargetTime.getTime(),
      progressRatio,
      tasbihCount,
      statusSubline: audioSubline,
    });
  }, [
    mounted,
    schedule.coordinates.cityAr,
    schedule.coordinates.timeZone,
    schedule.hijri,
    schedule.nextPrayer.time,
    activeTargetTime,
    fastingActive,
    fastingShortLabel,
    nextPrayerLabel,
    nextPrayerClock,
    progressRatio,
    tasbihCount,
    isAdhanPlaying,
    isQuranPlaying,
    liveAudio.activeSurahLabel,
    activeQuranVerseKey,
    mosqueQuietActive,
    locale,
  ]);

  const fireTaptic = (heavy = false) => {
    if (!triggerIOSSafariHaptic(heavy ? 'heavy' : 'light')) {
      void triggerNativeHapticTap(heavy);
    }
  };

  const toggleExpanded = () => {
    fireTaptic(false);
    setExpanded((v) => !v);
  };

  const handleInlineTasbih = () => {
    if (!onIncrementTasbih) return;
    const next = tasbihCount + 1;
    const isMilestone = next > 0 && next % 33 === 0;
    if (isMilestone) {
      if (!triggerIOSSafariHaptic('milestone')) {
        void triggerNativeMilestoneHaptic();
      }
    } else {
      fireTaptic(false);
    }
    audioEngine.playCrystalDroplet(tasbihCount, false, 33);
    onIncrementTasbih();
  };

  const handleToggleFloatingPiP = async () => {
    fireTaptic(true);
    const hijriStr = formatLocalizedHijriDate(schedule.hijri, locale);
    await toggleIOSFloatingLiveIslandPiP({
      city: schedule.coordinates.cityAr,
      hijri: hijriStr,
      headingLabel: fastingActive
        ? fastingShortLabel
        : L('الصلاة القادمة', 'Prochaine prière', 'Next Prayer'),
      prayerName: fastingActive ? fastingShortLabel : nextPrayerLabel,
      prayerClock: nextPrayerClock,
      targetEpochMs: activeTargetTime.getTime(),
      progressRatio,
      tasbihCount,
    });
  };

  // Circular SVG Ring constants (r = 8 -> C ≈ 50.265)
  const ringCircumference = 50.265;
  const ringOffset = ringCircumference * (1 - progressRatio);
  const liveBridgeBadgeActive = pipActive || nativeLiveUpdateActive;

  return (
    <div className="w-full flex justify-center px-2 select-none">
      <div
        onTouchStart={(e) => {
          swipeStartYRef.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          if (!expanded || swipeStartYRef.current === null) return;
          const endY = e.changedTouches[0]?.clientY ?? swipeStartYRef.current;
          if (swipeStartYRef.current - endY > 28) {
            fireTaptic(false);
            setExpanded(false);
          }
          swipeStartYRef.current = null;
        }}
        className={`ios-dynamic-island mishkah-surface-adaptive relative w-full transition-[transform,opacity,border-color,background-color,box-shadow] duration-250 ease-out border overflow-hidden ${
          isLight
            ? 'bg-white/88 text-slate-900 shadow-[0_14px_34px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,1)]'
            : 'bg-black text-white shadow-[0_14px_40px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.22)]'
        } ${
          expanded
            ? isLight
              ? 'max-w-[432px] rounded-[32px] border-emerald-500/35'
              : 'max-w-[432px] rounded-[32px] border-amber-300/35'
            : isLight
              ? 'max-w-[392px] rounded-[999px] border-slate-300/60'
              : 'max-w-[392px] rounded-[999px] border-white/[0.18]'
        }`}
      >
        {/* Compact Dynamic Island Hardware-Matched Capsule */}
        <button
          type="button"
          onClick={toggleExpanded}
          aria-expanded={expanded}
          className="w-full px-3.5 py-2 min-h-[44px] flex items-center justify-between gap-2 text-start active:scale-[0.99] transition-transform touch-manipulation"
        >
          {/* Leading Slot: Crescent / Live Indicator + Active Context */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="relative flex items-center justify-center w-5 h-5 rounded-full bg-amber-400/15 border border-amber-300/35 shrink-0">
              <MoonStar
                className={`w-3 h-3 ${
                  isAdhanPlaying
                    ? 'text-amber-300 animate-bounce'
                    : isAudioPlaying
                      ? 'text-emerald-300'
                      : 'text-amber-200'
                }`}
              />
              {(liveBridgeBadgeActive || isAudioPlaying) && (
                <span className="absolute -top-0.5 -end-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-black" />
              )}
            </span>

            <span className="text-[11px] font-extrabold text-white truncate">
              {liveAlert
                ? liveAlert.title
                : isAdhanPlaying
                  ? L('الأذان يصدح الآن', 'Adhan en direct', 'Adhan Live')
                  : isQuranPlaying
                    ? `${liveAudio.activeSurahLabel || L('تلاوة', 'Coran', 'Quran')} · ${activeQuranVerseKey || ''}`
                    : fastingActive
                      ? `${fastingShortLabel} · ${nextPrayerClock}`
                      : `${nextPrayerLabel} · ${nextPrayerClock}`}
            </span>

            {mosqueQuietActive && !isAdhanPlaying && (
              <span
                className="px-1.5 py-0.5 rounded-full bg-amber-500/25 border border-amber-300/40 text-[9px] font-bold text-amber-200 shrink-0"
                title={L('سكون المسجد مفعّل', 'Silence Mosquée', 'Mosque Quiet')}
              >
                🔕
              </span>
            )}
          </div>

          {/* Trailing Slot: Waveform OR Circular Ring + Tabular Countdown */}
          <div className="flex items-center gap-2 shrink-0">
            {liveAudio.sleepTimerMode !== 'off' && (
              <span className="px-1.5 py-0.5 rounded-full bg-violet-500/25 border border-violet-300/40 text-[9px] font-mono text-violet-100">
                {liveAudio.sleepTimerMode === 'end-of-surah'
                  ? '🌙'
                  : `${Math.ceil((liveAudio.sleepTimerRemainingSec ?? 60) / 60)}m`}
              </span>
            )}

            {isAudioPlaying ? (
              <span
                aria-hidden="true"
                className="inline-flex items-end gap-[2px] h-3.5 px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/40"
              >
                <span className="w-[2px] h-2 bg-emerald-300 rounded-full animate-pulse" />
                <span className="w-[2px] h-3 bg-amber-300 rounded-full animate-pulse [animation-delay:75ms]" />
                <span className="w-[2px] h-1.5 bg-emerald-300 rounded-full animate-pulse [animation-delay:150ms]" />
                <span className="w-[2px] h-2.5 bg-amber-200 rounded-full animate-pulse [animation-delay:100ms]" />
              </span>
            ) : (
              <div className="inline-flex items-center gap-1.5" dir="ltr">
                <span className="font-mono text-[11px] font-extrabold text-emerald-300 tabular-nums tracking-tight">
                  -{mounted
                    ? (() => {
                        const target = activeTargetTime;
                        return target instanceof Date && Number.isFinite(target.getTime())
                          ? formatCountdown(Math.max(0, target.getTime() - liveNowMs))
                          : fastingActive
                            ? schedule.ramadanFasting.formattedCountdown
                            : schedule.nextPrayer.formattedCountdown;
                      })()
                    : '--:--:--'}
                </span>
                <svg className="w-4.5 h-4.5 -rotate-90 shrink-0" viewBox="0 0 20 20" aria-hidden="true">
                  <circle
                    cx="10"
                    cy="10"
                    r="8"
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="2.2"
                  />
                  <circle
                    cx="10"
                    cy="10"
                    r="8"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
              </div>
            )}

            <ChevronDown
              className={`w-3.5 h-3.5 text-white/55 transition-transform duration-200 ${
                expanded ? 'rotate-180 text-amber-200' : ''
              }`}
            />
          </div>
        </button>

        {/* Hairline Specular Progress Bar */}
        <div className="h-[1.5px] w-full bg-white/[0.08]">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 via-amber-300 to-amber-200 transition-all duration-200"
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>

        {/* Live Dynamic Island Morph Banner (iOS Alert Pill) */}
        {liveAlert && (
          <div className="px-3.5 py-2.5 bg-gradient-to-r from-amber-500/18 via-emerald-500/12 to-transparent border-t border-amber-300/30 space-y-2 mishkah-sheet-enter">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <BellRing className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5 animate-bounce" />
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold text-amber-100 leading-snug">
                    {liveAlert.title}
                  </div>
                  <p className="text-[10px] text-white/80 leading-snug mt-0.5">
                    {liveAlert.body}
                  </p>
                </div>
              </div>
              {onDismissLiveAlert && (
                <button
                  type="button"
                  onClick={() => {
                    fireTaptic(false);
                    onDismissLiveAlert();
                  }}
                  aria-label={L('إغلاق', 'Fermer', 'Dismiss')}
                  className="min-w-[36px] min-h-[36px] p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/75 shrink-0 flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {liveAlert.prayerKey && onQuickLogPrayer && (
                <button
                  type="button"
                  onClick={() => {
                    fireTaptic(true);
                    onQuickLogPrayer(liveAlert.prayerKey!);
                    onDismissLiveAlert?.();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/30 border border-emerald-300/50 text-[10.5px] font-bold text-emerald-50"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{L('صليتُ ✓', 'Priée ✓', 'Prayed ✓')}</span>
                </button>
              )}
              {onSnoozeLiveAlert && (
                <button
                  type="button"
                  onClick={() => {
                    fireTaptic(false);
                    onSnoozeLiveAlert();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/45 text-[10.5px] font-bold text-amber-100"
                >
                  <Clock className="w-3 h-3" />
                  <span>{L('غفوة ٥د', 'Rappel 5m', 'Snooze 5m')}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Expanded iOS 18 / iOS 26 Live Activity Pro Console */}
        {expanded && (
          <div className="px-3.5 py-3 border-t border-white/10 space-y-2.5 mishkah-sheet-enter">
            {/* 1. Live Adhan Immediate Controls */}
            {isAdhanPlaying && (
              <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 rounded-2xl bg-amber-500/15 border border-amber-300/40 text-xs">
                <span className="font-extrabold text-amber-100">
                  {L('حان وقت الصلاة الآن', 'Heure de la prière', 'Prayer Time Entered')}
                </span>
                <div className="flex items-center gap-1.5">
                  {onQuickLogPrayer && (
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic(true);
                        audioEngine.stopAdhan();
                        onQuickLogPrayer(trackablePrayerKey);
                      }}
                      className="px-2.5 py-1 rounded-full bg-emerald-500/30 border border-emerald-300/50 text-[11px] font-bold text-emerald-50"
                    >
                      {L('صليتُ ✓', 'Priée ✓', 'Prayed ✓')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      fireTaptic(false);
                      audioEngine.stopAdhan();
                    }}
                    className="px-2.5 py-1 rounded-full bg-rose-500/30 border border-rose-300/50 text-[11px] font-bold text-rose-100"
                  >
                    {L('إيقاف', 'Stop', 'Stop')}
                  </button>
                </div>
              </div>
            )}

            {/* 2. Live Quran Recitation Apple-Music Style Transport + Speed + Sleep Timer */}
            {isQuranPlaying && (
              <div className="p-2.5 rounded-2xl bg-emerald-500/12 border border-emerald-300/35 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-emerald-100 truncate">
                    {liveAudio.activeSurahLabel || L('تلاوة القرآن', 'Récitation', 'Recitation')} ·{' '}
                    {activeQuranVerseKey}
                  </span>
                  <div className="flex items-center gap-1 shrink-0" dir="ltr">
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic(false);
                        const cur = liveAudio.quranPlaybackRate || 1;
                        const next = cur === 1 ? 1.25 : cur === 1.25 ? 0.75 : 1;
                        audioEngine.setQuranPlaybackRate(next);
                      }}
                      className="min-h-[32px] px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-mono text-amber-200 inline-flex items-center gap-0.5"
                    >
                      <Gauge className="w-2.5 h-2.5" />
                      <span>{liveAudio.quranPlaybackRate || 1}×</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic(false);
                        const cur = liveAudio.sleepTimerMode;
                        const next: QuranSleepTimerMode =
                          cur === 'off'
                            ? 15
                            : cur === 15
                              ? 30
                              : cur === 30
                                ? 'end-of-surah'
                                : 'off';
                        audioEngine.setSleepTimer(next);
                      }}
                      className="min-h-[32px] px-2.5 py-1 rounded-full bg-violet-500/25 border border-violet-300/35 text-[10px] text-violet-100"
                    >
                      🌙{' '}
                      {liveAudio.sleepTimerMode === 'off'
                        ? L('نوم', 'Veille', 'Sleep')
                        : liveAudio.sleepTimerMode === 'end-of-surah'
                          ? L('ختم', 'Fin', 'End')
                          : `${liveAudio.sleepTimerMode}m`}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2" dir="ltr">
                  <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-300 to-amber-300 transition-all duration-150"
                      style={{ width: `${Math.max(4, progressPct)}%` }}
                    />
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic(false);
                        audioEngine.skipPrevQuranAyah();
                      }}
                      aria-label={L('الآية السابقة', 'Précédent', 'Previous Ayah')}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic(false);
                        audioEngine.stopQuranAyah();
                      }}
                      aria-label={L('إيقاف', 'Stop', 'Stop')}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-rose-500/30 hover:bg-rose-500/45 text-rose-100"
                    >
                      <Square className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        fireTaptic(false);
                        audioEngine.skipNextQuranAyah();
                      }}
                      aria-label={L('الآية التالية', 'Suivant', 'Next Ayah')}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Interactive Inline Taptic Tasbih + Quick Prayer Check-in + Live PiP Island */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              {onIncrementTasbih && (
                <button
                  type="button"
                  onClick={handleInlineTasbih}
                  className="flex-1 min-w-[138px] py-2 px-3 rounded-2xl bg-gradient-to-r from-amber-400/15 to-emerald-500/15 hover:from-amber-400/25 hover:to-emerald-500/25 active:scale-95 border border-amber-300/35 flex items-center justify-between gap-2 text-xs transition touch-manipulation"
                >
                  <span className="inline-flex items-center gap-1 font-bold text-amber-100">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>{L('سبّح +١', 'Tasbih +1', 'Tasbih +1')}</span>
                  </span>
                  <span dir="ltr" className="font-mono text-xs font-extrabold text-emerald-200 tabular-nums">
                    {formatLocalizedNumber(tasbihCount, locale)}
                  </span>
                </button>
              )}

              {onQuickLogPrayer && (
                <button
                  type="button"
                  onClick={() => {
                    fireTaptic(true);
                    onQuickLogPrayer(trackablePrayerKey);
                  }}
                  className={`py-2 px-2.5 rounded-2xl border text-[11px] font-bold inline-flex items-center gap-1 active:scale-95 transition touch-manipulation ${
                    isCurrentPrayerLogged
                      ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                      : 'bg-white/8 hover:bg-white/15 border-white/15 text-white/90'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>
                    {isCurrentPrayerLogged
                      ? L('مسجّلة ✓', 'Notée ✓', 'Logged ✓')
                      : `${L('صليتُ', 'Priée', 'Prayed')} ${getLocalizedPrayerName(trackablePrayerKey, locale)}`}
                  </span>
                </button>
              )}

              {canPip && (
                <button
                  type="button"
                  onClick={() => void handleToggleFloatingPiP()}
                  title={L(
                    'بث عدّاد الصلاة العائم فوق جميع تطبيقات الآيفون (Picture-in-Picture / Dynamic Island)',
                    'Compteur flottant en direct sur iOS (PiP / Dynamic Island)',
                    'Float live prayer countdown over any iPhone app (PiP / Dynamic Island)'
                  )}
                  className={`py-2 px-2.5 rounded-2xl border text-[11px] font-bold inline-flex items-center gap-1 active:scale-95 transition touch-manipulation ${
                    pipActive
                      ? 'bg-emerald-500/30 border-emerald-300/55 text-emerald-50 shadow-[0_0_16px_rgba(52,211,153,0.28)]'
                      : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-300/35 text-sky-100'
                  }`}
                >
                  <PictureInPicture2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{pipActive ? L('عائم حي ●', 'Flottant ●', 'Live PiP ●') : L('بث عائم', 'PiP Live', 'Float PiP')}</span>
                </button>
              )}
            </div>

            {/* 4. Hijri / Moon Telemetry + Muezzin Link */}
            <div className="flex items-center justify-between text-[11px] text-white/70 px-0.5">
              <span className="inline-flex items-center gap-1.5 truncate">
                <Moon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">
                  {mounted ? formatLocalizedHijriDate(schedule.hijri, locale) : ''} ·{' '}
                  <strong className="text-amber-100 font-mono" dir="ltr">
                    {formatLocalizedNumber(schedule.moon.illuminationPct, locale)}%
                  </strong>
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setExpanded(false);
                  onOpenMuezzin();
                }}
                className="text-amber-200 hover:text-amber-100 font-bold shrink-0 ms-2"
              >
                {L('المؤذن ←', 'Muezzin →', 'Adhan →')}
              </button>
            </div>

            {/* 5. Adaptive Hardware Quick Actions Strip (4 or 5 columns) */}
            <div className={`grid ${onOpenStandBy ? 'grid-cols-5' : 'grid-cols-4'} gap-1.5`}>
              <button
                type="button"
                onClick={() => {
                  setExpanded(false);
                  onOpenQibla();
                }}
                className="py-2 px-1 rounded-2xl bg-white/[0.07] hover:bg-white/15 border border-white/15 flex flex-col items-center gap-1 text-[10px] font-bold text-white/90 active:scale-95 transition touch-manipulation"
              >
                <Compass className="w-3.5 h-3.5 text-emerald-300" />
                <span>{L('القبلة', 'Qibla', 'Qibla')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExpanded(false);
                  onOpenQuran();
                }}
                className="py-2 px-1 rounded-2xl bg-white/[0.07] hover:bg-white/15 border border-white/15 flex flex-col items-center gap-1 text-[10px] font-bold text-white/90 active:scale-95 transition touch-manipulation"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                <span>{L('المصحف', 'Coran', 'Mushaf')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  fireTaptic(false);
                  if (onToggleMosqueQuiet) {
                    onToggleMosqueQuiet();
                  } else if (isAudioPlaying) {
                    audioEngine.stopAllAudio();
                  } else {
                    audioEngine.toggleSpatialSoundscape();
                  }
                }}
                className={`py-2 px-1 rounded-2xl border flex flex-col items-center gap-1 text-[10px] font-bold active:scale-95 transition touch-manipulation ${
                  mosqueQuietActive
                    ? 'bg-amber-500/25 border-amber-300/45 text-amber-100'
                    : isAudioPlaying || ambientPlaying
                      ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                      : 'bg-white/[0.07] hover:bg-white/15 border-white/15 text-white/90'
                }`}
              >
                {onToggleMosqueQuiet ? (
                  <BellOff className="w-3.5 h-3.5 text-amber-200" />
                ) : (
                  <Waves className="w-3.5 h-3.5 text-sky-300" />
                )}
                <span className="truncate max-w-full">
                  {onToggleMosqueQuiet
                    ? mosqueQuietActive
                      ? L('صامت ●', 'Muet ●', 'Quiet ●')
                      : L('المسجد', 'Mosquée', 'Mosque')
                    : L('نسيم', 'Ambiance', 'Ambient')}
                </span>
              </button>

              {onOpenStandBy && (
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(false);
                    onOpenStandBy();
                  }}
                  className="py-2 px-1 rounded-2xl bg-[#ff453a]/15 hover:bg-[#ff453a]/25 border border-[#ff453a]/40 flex flex-col items-center gap-1 text-[10px] font-bold text-[#ff8a80] active:scale-95 transition touch-manipulation"
                >
                  <MoonStar className="w-3.5 h-3.5 text-[#ff6961]" />
                  <span>StandBy</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setExpanded(false);
                  onOpenIOSStudio();
                }}
                className="py-2 px-1 rounded-2xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 flex flex-col items-center gap-1 text-[10px] font-bold text-amber-100 active:scale-95 transition touch-manipulation"
              >
                <Smartphone className="w-3.5 h-3.5 text-amber-200" />
                <span>iOS Pro</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
