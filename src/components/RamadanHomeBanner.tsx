'use client';

import React, { useMemo } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Flame,
  MoonStar,
  PenLine,
  Sparkles,
  SunMedium,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  computeFastingJourneyPhase,
  computeKhatmahPacingPlan,
  computeRamadanAnalytics,
  computeRamadanNightThirds,
  computeRamadanStats,
  type RamadanEditionState,
  type RamadanHubTab,
} from '@/lib/ramadanEngine';
import { RAMADAN_FASTING_PHASES } from '@/data/ramadanData';
import { formatClockAr, type PrayerScheduleSnapshot } from '@/lib/prayerEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';

interface RamadanHomeBannerProps {
  schedule: PrayerScheduleSnapshot;
  ramadanState: RamadanEditionState;
  isAdminPreviewOnly: boolean;
  onOpenHub: (initialTab?: RamadanHubTab) => void;
  onQuickOpenQuran: () => void;
  onQuickHydrate?: () => void;
}

export const RamadanHomeBanner = React.memo(function RamadanHomeBanner({
  schedule,
  ramadanState,
  isAdminPreviewOnly,
  onOpenHub,
  onQuickOpenQuran,
  onQuickHydrate,
}: RamadanHomeBannerProps) {
  const { locale } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const stats = useMemo(() => computeRamadanStats(ramadanState), [ramadanState]);
  const analytics = useMemo(() => computeRamadanAnalytics(ramadanState), [ramadanState]);

  const ramadanDayNumber =
    schedule.hijri.month === 9 ? Math.max(1, Math.min(30, schedule.hijri.day)) : 1;
  const todayChecklistCount = ramadanState.dayLogs?.[ramadanDayNumber]?.completedItems?.length ?? 0;
  const todayHydrationCups = ramadanState.hydrationByDay?.[ramadanDayNumber] ?? 0;

  const pacing = useMemo(
    () => computeKhatmahPacingPlan(ramadanState.khatmah, ramadanDayNumber),
    [ramadanState.khatmah, ramadanDayNumber]
  );

  const fastingPhase = useMemo(
    () =>
      computeFastingJourneyPhase({
        isFastingWindow: schedule.ramadanFasting.isFastingWindow,
        fajrMs: schedule.prayers.fajr.getTime(),
        maghribMs: schedule.prayers.maghrib.getTime(),
        nowMs: schedule.timestamp,
      }),
    [schedule.ramadanFasting.isFastingWindow, schedule.prayers.fajr, schedule.prayers.maghrib, schedule.timestamp]
  );
  const phaseMeta =
    RAMADAN_FASTING_PHASES.find((p) => p.id === fastingPhase.phaseId) ?? RAMADAN_FASTING_PHASES[0];

  const isFastingWindow = schedule.ramadanFasting.isFastingWindow;
  const imsakDate = useMemo(
    () =>
      new Date(
        schedule.prayers.fajr.getTime() - (ramadanState.imsakOffsetMinutes || 10) * 60_000
      ),
    [schedule.prayers.fajr, ramadanState.imsakOffsetMinutes]
  );

  const nightThirds = useMemo(() => {
    const maghribMs = schedule.prayers.maghrib.getTime();
    const fajrMs = schedule.prayers.fajr.getTime();
    const nextFajrMs = fajrMs > maghribMs ? fajrMs : fajrMs + 24 * 60 * 60 * 1000;
    return computeRamadanNightThirds({
      maghribMs,
      nextFajrMs,
      nowMs: schedule.timestamp,
    });
  }, [schedule.prayers.fajr, schedule.prayers.maghrib, schedule.timestamp]);

  const fastingProgressPct = useMemo(() => {
    const start = schedule.prayers.fajr.getTime();
    const end = schedule.prayers.maghrib.getTime();
    const nowMs = schedule.timestamp;
    if (isFastingWindow && end > start) {
      return Math.max(2, Math.min(100, Math.round(((nowMs - start) / (end - start)) * 100)));
    }
    return 0;
  }, [schedule.prayers.fajr, schedule.prayers.maghrib, schedule.timestamp, isFastingWindow]);

  const accentText = isLight ? 'text-amber-800' : 'text-amber-200';
  const mutedText = isLight ? 'text-slate-600' : 'text-white/70';
  const mainText = isLight ? 'text-slate-900' : 'text-white';
  const chipBg = isLight
    ? 'bg-amber-500/12 hover:bg-amber-500/20 border-amber-600/25 text-amber-900'
    : 'bg-amber-400/10 hover:bg-amber-400/20 border-amber-300/25 text-amber-100';

  const ChevronIcon = isAr ? ChevronLeft : ChevronRight;

  return (
    <div className="w-full">
      <LiquidGlassSurface
        radiusPx={24}
        layerOrder={2}
        className="w-full p-3.5 sm:p-4 border ramadan-gold-border relative overflow-hidden"
      >
        {/* Top Shimmer Line */}
        <div
          aria-hidden="true"
          className="ramadan-shimmer-bar absolute inset-x-0 top-0 h-[2px] opacity-80"
        />

        <div className="space-y-3">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="ramadan-crescent-float inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400/25 to-yellow-300/20 border border-amber-300/45 text-[11px] font-black text-amber-100">
                <MoonStar className="w-3.5 h-3.5 text-amber-300" />
                <span className={isLight ? 'text-amber-900' : 'text-amber-100'}>
                  {L('نسخة رمضان الكبرى', 'Édition Ramadan', 'Ramadan Edition')}
                </span>
              </span>
              {schedule.hijri.month === 9 && (
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                    isLight
                      ? 'bg-white/70 border-amber-500/30 text-amber-900'
                      : 'bg-white/10 border-white/15 text-white/90'
                  }`}
                >
                  {L(
                    `اليوم ${formatLocalizedNumber(ramadanDayNumber, 'ar')} من رمضان`,
                    `Jour ${ramadanDayNumber} de Ramadan`,
                    `Ramadan Day ${ramadanDayNumber}`
                  )}
                </span>
              )}
              {isAdminPreviewOnly && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[10px] font-extrabold text-rose-100">
                  <Sparkles className="w-3 h-3" />
                  {L('معاينة المدير فقط', 'Aperçu Admin', 'Admin Preview')}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpenHub('today')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/25 hover:brightness-105 active:scale-95 transition"
            >
              <span>{L('استوديو رمضان', 'Studio Ramadan', 'Ramadan Studio')}</span>
              <ChevronIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Live Iftar / Suhoor Countdown & Key Times */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div
              className={`sm:col-span-7 rounded-2xl p-3 border ${
                isLight
                  ? 'bg-amber-50/75 border-amber-500/25'
                  : 'bg-slate-950/45 border-amber-300/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[11px] font-bold ${mutedText}`}>
                  {isFastingWindow
                    ? L('الوقت المتبقي للإفطار (المغرب)', 'Temps restant avant l’Iftar', 'Time until Iftar (Maghrib)')
                    : L('الوقت المتبقي للسحور والإمساك (الفجر)', 'Temps restant avant Fajr', 'Time until Suhoor / Fajr')}
                </span>
                <span className={`font-mono text-base sm:text-lg font-black tabular-nums ${accentText}`}>
                  {schedule.ramadanFasting.formattedCountdown}
                </span>
              </div>
              {isFastingWindow && (
                <div className="mt-2 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-400 transition-all duration-500"
                    style={{ width: `${fastingProgressPct}%` }}
                  />
                </div>
              )}
            </div>

            <div className="sm:col-span-5 grid grid-cols-3 gap-1.5">
              <div
                className={`rounded-2xl px-2 py-2 border text-center ${
                  isLight ? 'bg-white/65 border-amber-500/20' : 'bg-white/[0.05] border-white/10'
                }`}
              >
                <p className={`text-[9.5px] font-bold ${mutedText}`}>
                  {L('الإمساك', 'Imsak', 'Imsak')}
                </p>
                <p className={`font-mono text-xs sm:text-sm font-black ${mainText}`}>
                  {formatClockAr(imsakDate, schedule.coordinates.timeZone, false)}
                </p>
              </div>
              <div
                className={`rounded-2xl px-2 py-2 border text-center ${
                  isLight ? 'bg-white/65 border-amber-500/20' : 'bg-white/[0.05] border-white/10'
                }`}
              >
                <p className={`text-[9.5px] font-bold ${mutedText}`}>
                  {L('الإفطار', 'Iftar', 'Iftar')}
                </p>
                <p className={`font-mono text-xs sm:text-sm font-black ${accentText}`}>
                  {formatClockAr(schedule.prayers.maghrib, schedule.coordinates.timeZone, false)}
                </p>
              </div>
              <div
                className={`rounded-2xl px-2 py-2 border text-center ${
                  nightThirds.isLastThirdNow
                    ? isLight
                      ? 'bg-violet-100 border-violet-500/40'
                      : 'bg-violet-500/20 border-violet-300/45'
                    : isLight
                      ? 'bg-white/65 border-amber-500/20'
                      : 'bg-white/[0.05] border-white/10'
                }`}
              >
                <p className={`text-[9.5px] font-bold ${mutedText}`}>
                  {L('الثلث الأخير', 'Dernier tiers', 'Last 1/3')}
                </p>
                <p className={`font-mono text-xs sm:text-sm font-black ${isLight ? 'text-violet-800' : 'text-violet-200'}`}>
                  {formatClockAr(new Date(nightThirds.lastThirdStartMs), schedule.coordinates.timeZone, false)}
                </p>
              </div>
            </div>
          </div>

          {/* Mini Progress & Quick Jumps */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className={`flex flex-wrap items-center gap-2.5 text-[11px] font-bold ${mutedText}`}>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30">
                <span>{phaseMeta.emoji}</span>
                <span>{L(phaseMeta.titleAr, phaseMeta.titleFr, phaseMeta.titleEn)}</span>
              </span>
              <span className="inline-flex items-center gap-0.5 text-amber-400">
                <Flame className="w-3 h-3" />
                {formatLocalizedNumber(analytics.currentFastingStreak, locale)}
              </span>
              <span className="inline-flex items-center gap-0.5 text-sky-400">
                <Droplets className="w-3 h-3" />
                {formatLocalizedNumber(todayHydrationCups, locale)}/8
              </span>
              <span>
                ✅ {formatLocalizedNumber(todayChecklistCount, locale)}/9
              </span>
              <span>
                📖 {formatLocalizedNumber(stats.completedJuzCount, locale)}/30
                {pacing.pagesPerPrayerNeeded > 0 && (
                  <span className="opacity-75 ms-1">
                    ({formatLocalizedNumber(pacing.pagesPerPrayerNeeded, locale)}{L('/صلاة', '/pr', '/pr')})
                  </span>
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {onQuickHydrate && (
                <button
                  type="button"
                  onClick={onQuickHydrate}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-400 text-[11px] font-black transition active:scale-95"
                >
                  <Droplets className="w-3 h-3" />
                  {L('+1 ماء', '+1 eau', '+1 water')}
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenHub('challenges')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${chipBg}`}
              >
                <Flame className="w-3 h-3" />
                {L('تحدي اليوم', 'Défi', 'Challenge')}
              </button>
              <button
                type="button"
                onClick={() => onOpenHub('itikaf')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${chipBg}`}
              >
                <MoonStar className="w-3 h-3" />
                {L('الاعتكاف', 'I’tikaf', 'I’tikaf')}
              </button>
              <button
                type="button"
                onClick={() => onOpenHub('tasbih')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${chipBg}`}
              >
                <Sparkles className="w-3 h-3" />
                {L('مسبحة الهلال', 'Tasbih', 'Tasbih')}
              </button>
              <button
                type="button"
                onClick={() => onOpenHub('imsakiyah')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${chipBg}`}
              >
                <CalendarDays className="w-3 h-3" />
                {L('الإمساكية', 'Imsakiyah', 'Imsakiyah')}
              </button>
              <button
                type="button"
                onClick={() => onOpenHub('khatmah')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${chipBg}`}
              >
                <BookOpen className="w-3 h-3" />
                {L('الختمة', 'Khatmah', 'Khatmah')}
              </button>
              <button
                type="button"
                onClick={() => onOpenHub('analytics')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${chipBg}`}
              >
                <BarChart3 className="w-3 h-3" />
                {L('التحليلات', 'Analyses', 'Analytics')}
              </button>
              <button
                type="button"
                onClick={onQuickOpenQuran}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold transition ${chipBg}`}
              >
                <SunMedium className="w-3 h-3" />
                {L('المصحف', 'Coran', 'Mushaf')}
              </button>
            </div>
          </div>
        </div>
      </LiquidGlassSurface>
    </div>
  );
});
