'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  BookOpen,
  Compass,
  Moon,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Sun,
  Waves,
  X,
} from 'lucide-react';
import { audioEngine } from '@/lib/audioEngine';
import {
  acquireScreenWakeLock,
  releaseScreenWakeLock,
  triggerNativeHapticTap,
  triggerNativeMilestoneHaptic,
} from '@/lib/nativeBridge';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import {
  formatClockAr,
  formatCountdown,
  formatLocalizedHijriDate,
  getLocalizedPrayerName,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';

export type StandByColorTheme = 'red' | 'amber' | 'emerald' | 'daylight';

interface IOSStandByOverlayProps {
  open: boolean;
  onClose: () => void;
  schedule: PrayerScheduleSnapshot;
  hijriOffsetDays?: number;
  tasbihCount: number;
  onIncrementTasbih: () => void;
  onResetTasbih: () => void;
  onOpenQuran: () => void;
  onOpenQibla: () => void;
}

export const IOSStandByOverlay = React.memo(function IOSStandByOverlay({
  open,
  onClose,
  schedule,
  hijriOffsetDays = 0,
  tasbihCount,
  onIncrementTasbih,
  onResetTasbih,
  onOpenQuran,
  onOpenQibla,
}: IOSStandByOverlayProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [theme, setTheme] = useState<StandByColorTheme>('red');
  const [now, setNow] = useState<Date>(() => new Date());
  const [audioState, setAudioState] = useState(() => audioEngine.getState());

  useEffect(() => {
    if (!open) return;
    void acquireScreenWakeLock();
    const tick = window.setInterval(() => setNow(new Date()), 1000);
    const unsub = audioEngine.subscribe(() => setAudioState(audioEngine.getState()));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(tick);
      unsub();
      window.removeEventListener('keydown', onKey);
      void releaseScreenWakeLock();
    };
  }, [open, onClose]);

  const palette =
    theme === 'red'
      ? {
          primary: 'text-[#ff453a]',
          secondary: 'text-[#ff6961]/80',
          muted: 'text-[#ff453a]/50',
          border: 'border-[#ff453a]/30',
          cardBg: 'bg-[#140303]/90',
          pillActive: 'bg-[#ff453a]/25 border-[#ff453a]/60 text-[#ff6961]',
          barGrad: 'from-[#ff453a] to-[#ff9f0a]',
          glow: 'shadow-[0_0_60px_rgba(255,69,58,0.16)]',
        }
      : theme === 'daylight'
        ? {
            primary: 'text-slate-900',
            secondary: 'text-emerald-800',
            muted: 'text-slate-600',
            border: 'border-slate-900/12',
            cardBg: 'bg-white/90',
            pillActive: 'bg-emerald-600 border-emerald-700 text-white',
            barGrad: 'from-emerald-500 to-amber-500',
            glow: 'shadow-[0_18px_50px_rgba(15,23,42,0.12)]',
          }
      : theme === 'amber'
        ? {
            primary: 'text-amber-200',
            secondary: 'text-amber-100/85',
            muted: 'text-amber-200/50',
            border: 'border-amber-300/30',
            cardBg: 'bg-[#0b0904]/90',
            pillActive: 'bg-amber-400/25 border-amber-300/60 text-amber-100',
            barGrad: 'from-amber-300 to-emerald-300',
            glow: 'shadow-[0_0_60px_rgba(251,191,36,0.15)]',
          }
        : {
            primary: 'text-emerald-300',
            secondary: 'text-emerald-100/85',
            muted: 'text-emerald-300/50',
            border: 'border-emerald-300/30',
            cardBg: 'bg-[#030d09]/90',
            pillActive: 'bg-emerald-400/25 border-emerald-300/60 text-emerald-100',
            barGrad: 'from-emerald-300 to-teal-200',
            glow: 'shadow-[0_0_60px_rgba(52,211,153,0.15)]',
          };

  const validPrayerKey = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(
    schedule.nextPrayer.key
  )
    ? (schedule.nextPrayer.key as 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha')
    : 'dhuhr';

  const nextPrayerLabel = getLocalizedPrayerName(validPrayerKey, locale);
  const clockHm = formatClockAr(now, schedule.coordinates.timeZone);
  const hijriStr = formatLocalizedHijriDate(schedule.hijri, locale);
  const liveCountdownText =
    schedule.nextPrayer.time instanceof Date && Number.isFinite(schedule.nextPrayer.time.getTime())
      ? formatCountdown(Math.max(0, schedule.nextPrayer.time.getTime() - now.getTime()))
      : schedule.nextPrayer.formattedCountdown;

  const progressPct = Math.max(
    4,
    Math.min(100, Math.round((schedule.nextPrayer.progressRatio || 0) * 100))
  );

  const prayerKeys: Array<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'> = [
    'fajr',
    'dhuhr',
    'asr',
    'maghrib',
    'isha',
  ];

  return (
    <AnimatePresence>
      {open && (
      <m.div
        key="ios-standby-overlay"
        role="dialog"
        aria-modal="true"
        aria-label={L('وضع الاستعداد الليلي iOS StandBy', 'Mode StandBy iOS', 'iOS StandBy Nightstand Mode')}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
        className={`fixed inset-0 z-[70] flex flex-col justify-between p-4 sm:p-7 select-none overflow-y-auto transition-colors duration-300 ${
          theme === 'daylight'
            ? 'bg-gradient-to-br from-[#f8fafc] via-[#ecfdf5] to-[#fffbeb] text-slate-900'
            : 'bg-black text-white'
        }`}
        style={{
          paddingTop: 'max(16px, env(safe-area-inset-top))',
          paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
          paddingLeft: 'max(16px, env(safe-area-inset-left))',
          paddingRight: 'max(16px, env(safe-area-inset-right))',
        }}
      >
        {/* Top Bar: Theme Switcher (Night Red / Gold / Emerald) + Hijri + Close */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${palette.secondary}`}>
              <Moon className="w-4 h-4" />
              <span>iOS StandBy · {schedule.coordinates.cityAr}</span>
            </span>
            <span className={`hidden sm:inline text-xs ${palette.muted}`}>| {hijriStr}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'red', label: L('طيف ليلي أحمر', 'Nuit Rouge', 'Night Red') },
                { id: 'amber', label: L('ذهبي', 'Or', 'Amber') },
                { id: 'emerald', label: L('زمردي', 'Émeraude', 'Emerald') },
                { id: 'daylight', label: L('نهاري لؤلؤي', 'Jour Perle', 'Daylight') },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  void triggerNativeHapticTap(false);
                  setTheme(item.id);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition touch-manipulation ${
                  theme === item.id
                    ? palette.pillActive
                    : theme === 'daylight'
                      ? 'bg-slate-900/6 border-slate-900/12 text-slate-700 hover:bg-slate-900/12'
                      : 'bg-white/5 border-white/10 text-white/45 hover:text-white/80'
                }`}
              >
                {item.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                void triggerNativeHapticTap(false);
                onClose();
              }}
              aria-label={L('إغلاق وضع الاستعداد', 'Quitter StandBy', 'Exit StandBy')}
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition touch-manipulation ms-1 ${
                theme === 'daylight'
                  ? 'bg-slate-900/6 hover:bg-slate-900/12 border-slate-900/14 text-slate-700 hover:text-slate-950'
                  : 'bg-white/8 hover:bg-white/15 border-white/15 text-white/70 hover:text-white'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Landscape Dual-Column Apple StandBy Stage */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 items-center my-auto py-3">
          {/* Left Widget: Giant OLED Clock + Next Prayer Countdown */}
          <div
            className={`md:col-span-7 p-5 sm:p-7 rounded-[32px] border ${palette.border} ${palette.cardBg} ${palette.glow} space-y-4`}
          >
            <div className="flex items-baseline justify-between gap-3 flex-wrap">
              <div
                dir="ltr"
                className={`font-mono text-5xl sm:text-7xl lg:text-8xl font-black tracking-tight tabular-nums leading-none ${palette.primary}`}
              >
                {clockHm}
              </div>
              <div className="text-end">
                <div className={`text-xs sm:text-sm font-bold ${palette.secondary}`}>{hijriStr}</div>
                <div className={`text-[11px] ${palette.muted}`}>
                  {L('إضاءة القمر', 'Lune', 'Moon')}{' '}
                  {formatLocalizedNumber(schedule.moon.illuminationPct, locale)}%
                </div>
              </div>
            </div>

            <div className={`pt-3 border-t ${palette.border} flex items-end justify-between gap-3 flex-wrap`}>
              <div>
                <span className={`text-xs uppercase tracking-wider font-bold ${palette.muted}`}>
                  {L('الصلاة القادمة', 'Prochaine prière', 'Next Prayer')}
                </span>
                <div className={`text-2xl sm:text-3xl font-extrabold ${palette.secondary} mt-0.5`}>
                  {nextPrayerLabel} ·{' '}
                  <span dir="ltr" className="font-mono">
                    {formatClockAr(schedule.nextPrayer.time, schedule.coordinates.timeZone)}
                  </span>
                </div>
              </div>

              <div
                dir="ltr"
                className={`font-mono text-3xl sm:text-4xl font-black tabular-nums ${palette.primary}`}
              >
                -{liveCountdownText}
              </div>
            </div>

            {/* StandBy Progress Track */}
                <div
                  className={`h-2 w-full rounded-full overflow-hidden ${
                    theme === 'daylight' ? 'bg-slate-900/10' : 'bg-white/8'
                  }`}
                >
              <div
                className={`h-full bg-gradient-to-r ${palette.barGrad} transition-all duration-700`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* 5-Prayer Compact Strip */}
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              {prayerKeys.map((pk) => {
                const isNext = schedule.nextPrayer.key === pk;
                const pDate = schedule.prayers[pk];
                return (
                  <div
                    key={pk}
                    className={`p-2 rounded-2xl border text-center ${
                      isNext
                        ? palette.pillActive
                        : theme === 'daylight'
                          ? 'bg-slate-900/5 border-slate-900/10 text-slate-600'
                          : 'bg-white/[0.02] border-white/10 text-white/50'
                    }`}
                  >
                    <div className="text-[10px] font-bold truncate">
                      {getLocalizedPrayerName(pk, locale)}
                    </div>
                    <div dir="ltr" className="font-mono text-[11px] font-bold mt-0.5 tabular-nums">
                      {pDate ? formatClockAr(pDate, schedule.coordinates.timeZone) : '--:--'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Widget: Nightstand Tactile Tasbih + Bedside Audio / Surah Al-Mulk Quick Actions */}
          <div className="md:col-span-5 space-y-3.5">
            <div
              className={`p-5 rounded-[32px] border ${palette.border} ${palette.cardBg} space-y-3`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-extrabold ${palette.secondary} inline-flex items-center gap-1.5`}>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{L('مسبحة السحر والهدوء', 'Tasbih de chevet', 'Bedside Tasbih')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void triggerNativeHapticTap(false);
                    onResetTasbih();
                  }}
                  aria-label={L('تصفير المسبحة', 'Réinitialiser', 'Reset Tasbih')}
                  className={`p-1.5 rounded-full transition ${
                    theme === 'daylight'
                      ? 'bg-slate-900/6 hover:bg-slate-900/12 text-slate-600 hover:text-slate-900'
                      : 'bg-white/5 hover:bg-white/15 text-white/55 hover:text-white'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const nextVal = tasbihCount + 1;
                  if (nextVal % 33 === 0) {
                    void triggerNativeMilestoneHaptic();
                  } else {
                    void triggerNativeHapticTap(false);
                    audioEngine.playCrystalDroplet(tasbihCount, true, 33);
                  }
                  onIncrementTasbih();
                }}
                className={`w-full py-5 rounded-3xl border active:scale-[0.98] transition flex flex-col items-center justify-center gap-1 touch-manipulation ${
                  palette.border
                } ${theme === 'daylight' ? 'bg-slate-900/[0.035]' : 'bg-white/[0.03]'}`}
              >
                <span
                  dir="ltr"
                  className={`font-mono text-4xl sm:text-5xl font-black tabular-nums ${palette.primary}`}
                >
                  {formatLocalizedNumber(tasbihCount, locale)}
                </span>
                <span className={`text-[11px] font-semibold ${palette.muted}`}>
                  {L('المس للتسبيح بنبضة Taptic · دورة ٣٣', 'Touchez pour compter · cycle 33', 'Tap Anywhere · 33 Cycle')}
                </span>
              </button>
            </div>

            {/* Quick Bedside Controls */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  void triggerNativeHapticTap(false);
                  if (audioState.isQuranPlaying || audioState.isAdhanPlaying || audioState.isAmbientRunning) {
                    audioEngine.stopAllAudio();
                  } else {
                    audioEngine.toggleSpatialSoundscape(true);
                  }
                }}
                className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1 text-[11px] font-bold active:scale-95 transition touch-manipulation ${
                  audioState.isQuranPlaying || audioState.isAdhanPlaying || audioState.isAmbientRunning
                    ? palette.pillActive
                    : `${palette.cardBg} ${palette.border} ${palette.secondary}`
                }`}
              >
                {audioState.isQuranPlaying || audioState.isAdhanPlaying || audioState.isAmbientRunning ? (
                  <Square className="w-4 h-4" />
                ) : (
                  <Waves className="w-4 h-4" />
                )}
                <span>
                  {audioState.isQuranPlaying
                    ? `${L('إيقاف', 'Stop', 'Stop')} (${audioState.activeQuranVerseKey || ''})`
                    : audioState.isAmbientRunning
                      ? L('إيقاف النسيم', 'Stop', 'Stop Breeze')
                      : L('نسيم الحرم', 'Ambiance', 'Night Breeze')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQuran();
                }}
                className={`p-3 rounded-2xl border ${palette.cardBg} ${palette.border} ${palette.secondary} flex flex-col items-center justify-center gap-1 text-[11px] font-bold active:scale-95 transition touch-manipulation`}
              >
                <BookOpen className="w-4 h-4" />
                <span>{L('ورد الليل', 'Coran', 'Mushaf')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQibla();
                }}
                className={`p-3 rounded-2xl border ${palette.cardBg} ${palette.border} ${palette.secondary} flex flex-col items-center justify-center gap-1 text-[11px] font-bold active:scale-95 transition touch-manipulation`}
              >
                <Compass className="w-4 h-4" />
                <span>{L('القبلة', 'Qibla', 'Qibla')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Subtle OLED Burn-in Safe Hint */}
        <div className={`text-center text-[11px] ${palette.muted} flex items-center justify-center gap-2`}>
          <Sun className="w-3 h-3" />
          <span>
            {L(
              'وضع الشاشة الدائمة نشط (WakeLock) · مصمم لقاعدة الشحن MagSafe بجانب السرير مع حماية العين ليلاً',
              'Écran maintenu éveillé (WakeLock) · Optimisé pour le support MagSafe de chevet',
              'Screen WakeLock Active · Designed for bedside MagSafe charging & dark-room eye comfort'
            )}
          </span>
        </div>
      </m.div>
      )}
    </AnimatePresence>
  );
});
