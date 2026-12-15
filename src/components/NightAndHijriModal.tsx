'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  Moon,
  MoonStar,
  Sparkles,
  Star,
  Sun,
  X,
} from 'lucide-react';
import { toGregorian } from 'hijri-converter';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  computeJumuahWindows,
  computePrayerSnapshot,
  computeSolarWindows,
  formatClockAr,
  formatCountdown,
  formatLocalizedHijriDate,
  getCalendarPartsInTimeZone,
  getLocalizedHijriMonth,
  getLocalizedMoonPhaseName,
  getLocalizedPrayerName,
  HIJRI_MONTHS_AR,
  safeToHijri,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import type { AppLocale } from '@/data/translations';
import { useI18n } from '@/lib/i18n';

interface NightAndHijriModalProps {
  open: boolean;
  onClose: () => void;
  schedule: PrayerScheduleSnapshot;
  hijriOffsetDays?: number;
}

interface SacredMilestone {
  id: string;
  titleAr: string;
  subtitleAr: string;
  hijriDateAr: string;
  gregDateAr: string;
  daysLeft: number;
  highlight?: boolean;
}

function buildUpcomingSacredMilestones(
  now: Date,
  hijri: { year: number; month: number; day: number },
  locale: AppLocale,
  intlLocale: string,
  timeZone?: string,
  hijriOffsetDays = 0
): SacredMilestone[] {
  const cal = getCalendarPartsInTimeZone(now, timeZone);
  const todayMidnight = new Date(cal.year, cal.month - 1, cal.day).getTime();

  const resolveNext = (
    id: string,
    titleMap: { ar: string; fr: string; en: string },
    subtitleMap: { ar: string; fr: string; en: string },
    targetMonth: number,
    targetDay: number,
    highlight = false
  ): SacredMilestone => {
    let targetYear = hijri.year;
    if (
      targetMonth < hijri.month ||
      (targetMonth === hijri.month && targetDay < hijri.day)
    ) {
      targetYear += 1;
    }

    const g = toGregorian(targetYear, targetMonth, targetDay);
    const gDate = new Date(g.gy, g.gm - 1, g.gd - hijriOffsetDays);
    const diffDays = Math.max(
      0,
      Math.round((gDate.getTime() - todayMidnight) / 86400000)
    );
    const arMonth = HIJRI_MONTHS_AR[targetMonth - 1] || '';

    const fallbackKey: 'ar' | 'fr' | 'en' =
      locale === 'ar' || locale === 'ur' ? 'ar' : locale === 'fr' ? 'fr' : 'en';

    return {
      id,
      titleAr: titleMap[fallbackKey],
      subtitleAr: subtitleMap[fallbackKey],
      hijriDateAr: formatLocalizedHijriDate(
        { year: targetYear, month: targetMonth, day: targetDay, monthNameAr: arMonth },
        locale
      ),
      gregDateAr: new Intl.DateTimeFormat(intlLocale, {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
      }).format(gDate),
      daysLeft: diffDays,
      highlight,
    };
  };

  // Next White Days (13th of current or next Hijri month)
  const whiteMonth = hijri.day <= 15 ? hijri.month : (hijri.month % 12) + 1;
  const whiteYear =
    hijri.day <= 15 ? hijri.year : hijri.month === 12 ? hijri.year + 1 : hijri.year;
  const whiteDay = hijri.day >= 13 && hijri.day <= 15 ? hijri.day : 13;
  const whiteGreg = toGregorian(whiteYear, whiteMonth, whiteDay);
  const whiteDate = new Date(whiteGreg.gy, whiteGreg.gm - 1, whiteGreg.gd - hijriOffsetDays);
  const whiteDaysLeft = Math.max(
    0,
    Math.round((whiteDate.getTime() - todayMidnight) / 86400000)
  );
  const whiteMonthLoc = getLocalizedHijriMonth(whiteMonth, locale, HIJRI_MONTHS_AR[whiteMonth - 1]);
  const whiteMilestone: SacredMilestone = {
    id: 'white-days',
    titleAr: locale === 'fr' ? 'Les Jours Blancs' : locale === 'en' ? 'The White Days' : 'الأيام البيض',
    subtitleAr:
      locale === 'fr'
        ? 'Jeûne des 13, 14 et 15 du mois comme un jeûne perpétuel'
        : locale === 'en'
          ? 'Fasting 13th–15th equals the reward of a full month’s fast'
          : 'صيام ١٣ - ١٤ - ١٥ كصيام الدهر كله',
    hijriDateAr: `13–15 ${whiteMonthLoc}`,
    gregDateAr: new Intl.DateTimeFormat(intlLocale, {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
    }).format(whiteDate),
    daysLeft: whiteDaysLeft,
    highlight: hijri.day >= 13 && hijri.day <= 15,
  };

  const list = [
    whiteMilestone,
    resolveNext(
      'ramadan',
      { ar: 'شهر رمضان المبارك', fr: 'Mois béni de Ramadan', en: 'Blessed Ramadan' },
      { ar: 'موسم الصيام والقرآن وتفتيح أبواب الجنان', fr: 'Mois du jeûne, du Coran et des portes du Paradis', en: 'Season of fasting, Quran, and mercy' },
      9,
      1,
      hijri.month === 9
    ),
    resolveNext(
      'qadr',
      { ar: 'العشر الأواخر وليلة القدر', fr: 'Dix dernières nuits & Al-Qadr', en: 'Last Ten Nights & Laylat al-Qadr' },
      { ar: 'التماس ليلة خير من ألف شهر في الأوتار', fr: 'Chercher la nuit meilleure que mille mois', en: 'Seeking the night better than a thousand months' },
      9,
      21,
      hijri.month === 9 && hijri.day >= 21
    ),
    resolveNext(
      'fitr',
      { ar: 'عيد الفطر السعيد', fr: 'Aïd el-Fitr Béni', en: 'Blessed Eid al-Fitr' },
      { ar: 'فرحة الصائمين وزكاة الفطر وصلة الأرحام', fr: 'Joie de la rupture, Zakat el-Fitr et fraternité', en: 'Joy, Zakat al-Fitr, and kinship ties' },
      10,
      1
    ),
    resolveNext(
      'arafah',
      { ar: 'يوم عرفة الأكبر', fr: 'Jour de ‘Arafah', en: 'Day of Arafah' },
      { ar: 'صيامه يكفّر سنتين والدعاء فيه مستجاب', fr: 'Son jeûne expie deux années et l’invocation y est exaucée', en: 'Fasting expiates two years; pinnacle of Dua' },
      12,
      9,
      hijri.month === 12 && hijri.day === 9
    ),
    resolveNext(
      'adha',
      { ar: 'عيد الأضحى المبارك', fr: 'Aïd el-Adhâ Béni', en: 'Blessed Eid al-Adha' },
      { ar: 'يوم النحر الأكبر وأيام التشريق والتكبير', fr: 'Jour du Sacrifice, Tachrîq et Takbîr', en: 'Days of Sacrifice, Tashriq, and Takbir' },
      12,
      10
    ),
    resolveNext(
      'ashura',
      { ar: 'يوم عاشوراء', fr: 'Jour de ‘Âchourâ', en: 'Day of Ashura' },
      { ar: 'نجّى الله فيه موسى وصيامه يكفر سنة ماضية', fr: 'Délivrance de Moussa ; son jeûne expie l’an passé', en: 'Fasting expiates the previous year’s minor sins' },
      1,
      10
    ),
  ];

  return list.sort((a, b) => a.daysLeft - b.daysLeft);
}

export const NightAndHijriModal = React.memo(function NightAndHijriModal({
  open,
  onClose,
  schedule,
  hijriOffsetDays = 0,
}: NightAndHijriModalProps) {
  const { locale, t, intlLocale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [exploreIsoDate, setExploreIsoDate] = useState<string>(() => {
    const cal = getCalendarPartsInTimeZone(new Date(schedule.timestamp), schedule.coordinates.timeZone);
    return `${cal.year}-${String(cal.month).padStart(2, '0')}-${String(cal.day).padStart(2, '0')}`;
  });
  const [hijriYearStr, setHijriYearStr] = useState<string>(() => String(schedule.hijri.year));
  const [hijriInMonth, setHijriInMonth] = useState<number>(schedule.hijri.month);
  const [hijriDayStr, setHijriDayStr] = useState<string>(() => String(schedule.hijri.day));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const nightTelemetry = useMemo(() => {
    const maghribMs = schedule.sunnah.nightStart.getTime();
    const fajrMs = schedule.sunnah.nightEnd.getTime();
    const totalNightMs = Math.max(1, fajrMs - maghribMs);
    const firstThirdEnd = new Date(maghribMs + totalNightMs / 3);
    const midMs = schedule.sunnah.middleOfTheNight.getTime();
    const lastThirdMs = schedule.sunnah.lastThirdOfTheNight.getTime();
    const nowMs = schedule.timestamp;
    const isNightNow = nowMs >= maghribMs && nowMs <= fajrMs;
    const progressPct = isNightNow
      ? Math.max(0, Math.min(100, ((nowMs - maghribMs) / totalNightMs) * 100))
      : 0;

    let currentSegmentAr = t.nightModal.awaitingSunset;
    if (isNightNow) {
      if (nowMs < firstThirdEnd.getTime()) {
        currentSegmentAr = t.nightModal.firstThirdDesc;
      } else if (nowMs < lastThirdMs) {
        currentSegmentAr = t.nightModal.middleThirdDesc;
      } else {
        currentSegmentAr = t.nightModal.lastThirdDesc;
      }
    }

    const msToLastThird = nowMs < lastThirdMs ? lastThirdMs - nowMs : 0;

    return {
      nightStart: schedule.sunnah.nightStart,
      firstThirdEnd,
      middleOfNight: new Date(midMs),
      lastThird: new Date(lastThirdMs),
      fajrNext: new Date(fajrMs),
      totalHoursLabel: `${(totalNightMs / 3600000).toFixed(1)} ${t.nightModal.hoursUnit}`,
      isNightNow,
      inLastThird: isNightNow && nowMs >= lastThirdMs,
      progressPct,
      currentSegmentAr,
      msToLastThird,
    };
  }, [schedule, t.nightModal]);

  const solarWindows = useMemo(
    () => computeSolarWindows(new Date(schedule.timestamp), schedule.prayers),
    [schedule.timestamp, schedule.prayers]
  );

  const jumuahInfo = useMemo(
    () => computeJumuahWindows(new Date(schedule.timestamp), schedule.prayers, schedule.coordinates.timeZone),
    [schedule.timestamp, schedule.prayers, schedule.coordinates.timeZone]
  );

  const hijriDayKey = `${schedule.hijri.year}-${schedule.hijri.month}-${schedule.hijri.day}`;
  const milestones = useMemo(
    () =>
      buildUpcomingSacredMilestones(
        new Date(schedule.timestamp),
        schedule.hijri,
        locale,
        intlLocale,
        schedule.coordinates.timeZone,
        hijriOffsetDays
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hijriDayKey, locale, intlLocale, schedule.coordinates.timeZone, hijriOffsetDays]
  );

  const exploredDayInfo = useMemo(() => {
    if (!open || !exploreIsoDate) return null;
    const parts = exploreIsoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
    const [y, m, d] = parts;
    if (y < 1940 || y > 2075) return null;
    try {
      const targetDate = new Date(y, m - 1, d, 12, 0, 0);
      const hShifted = new Date(y, m - 1, d + hijriOffsetDays, 12, 0, 0);
      const h = safeToHijri(
        hShifted.getFullYear(),
        hShifted.getMonth() + 1,
        hShifted.getDate()
      );
      const snap = computePrayerSnapshot({
        now: targetDate,
        latitude: schedule.coordinates.latitude,
        longitude: schedule.coordinates.longitude,
        cityAr: schedule.coordinates.cityAr,
        timeZone: schedule.coordinates.timeZone,
        method: schedule.method,
        madhab: schedule.madhab,
        highLatitudeRule: schedule.highLatitudeRule,
        adjustments: schedule.adjustments,
        hijriOffsetDays,
      });
      return {
        hijriLabel: formatLocalizedHijriDate(
          {
            year: h.hy,
            month: h.hm,
            day: h.hd,
            monthNameAr: HIJRI_MONTHS_AR[h.hm - 1] || '',
          },
          locale
        ),
        weekdayLabel: new Intl.DateTimeFormat(intlLocale, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(targetDate),
        entries: snap.entries,
      };
    } catch {
      return null;
    }
  }, [
    open,
    exploreIsoDate,
    schedule.coordinates,
    schedule.method,
    schedule.madhab,
    schedule.highLatitudeRule,
    schedule.adjustments,
    hijriOffsetDays,
    locale,
    intlLocale,
  ]);

  const convertedGregFromHijri = useMemo(() => {
    if (!open) return null;
    const parsedY = Number.parseInt(hijriYearStr, 10);
    const parsedD = Number.parseInt(hijriDayStr, 10);
    if (!Number.isFinite(parsedY) || parsedY < 1356 || parsedY > 1500) return null;
    if (!Number.isFinite(parsedD) || parsedD < 1 || parsedD > 30) return null;
    try {
      const safeY = Math.max(1356, Math.min(1500, parsedY));
      const safeM = Math.max(1, Math.min(12, hijriInMonth));
      const safeD = Math.max(1, Math.min(30, parsedD));
      const g = toGregorian(safeY, safeM, safeD);
      if (!Number.isFinite(g.gy) || g.gy < 1937 || g.gy > 2077) return null;
      const dt = new Date(g.gy, g.gm - 1, g.gd - hijriOffsetDays, 12, 0, 0);
      const isoY = dt.getFullYear();
      const isoM = String(dt.getMonth() + 1).padStart(2, '0');
      const isoD = String(dt.getDate()).padStart(2, '0');
      return {
        formatted: new Intl.DateTimeFormat(intlLocale, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(dt),
        iso: `${isoY}-${isoM}-${isoD}`,
      };
    } catch {
      return null;
    }
  }, [open, hijriYearStr, hijriInMonth, hijriDayStr, hijriOffsetDays, intlLocale]);

  const lunarMaskId = useId();
  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const visibilityLabel =
    schedule.moon.visibilityStatus === 'naked_eye'
      ? locale === 'fr'
        ? 'Visible à l’œil nu ✓'
        : locale === 'en'
          ? 'Naked-Eye Visible ✓'
          : 'رؤية بالعين المجردة ✓'
      : schedule.moon.visibilityStatus === 'optical_aid'
        ? locale === 'fr'
          ? 'Visible au télescope'
          : locale === 'en'
            ? 'Optical Aid / Telescope'
            : 'رؤية بالتلسكوب'
        : locale === 'fr'
          ? 'Non visible actuellement'
          : locale === 'en'
            ? 'Below Visibility Threshold'
            : 'تحت حد الرؤية حالياً';

  // Render SVG illuminated crescent / gibbous / full moon preview using astronomical illuminationPct
  const illumFraction = Math.max(0, Math.min(1, schedule.moon.illuminationPct / 100));
  const moonRadius = 38;
  const terminatorRx = moonRadius * Math.abs(1 - 2 * illumFraction);
  const litHalfArcPath = schedule.moon.isWaxing
    ? 'M 50 12 A 38 38 0 0 1 50 88 Z'
    : 'M 50 12 A 38 38 0 0 0 50 88 Z';

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={t.nightModal.title}
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-40 items-end sm:items-center justify-center sm:p-4 mishkah-modal-backdrop`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-3xl mobile-sheet-frame flex flex-col mishkah-sheet-enter">
        <LiquidGlassSurface
          radiusPx={28}
          layerOrder={3}
          className="flex flex-col max-h-full min-h-0 overflow-hidden rounded-t-[28px] rounded-b-none sm:rounded-[32px]"
        >
          {/* Mobile Bottom-Sheet Drag Pill */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between gap-2.5 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-indigo-400/20 border border-indigo-300/35 flex items-center justify-center text-amber-200 shrink-0">
                <MoonStar className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-extrabold text-white leading-snug">
                  {t.nightModal.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                  {t.nightModal.subtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.nightModal.closeAria}
              className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 transition touch-manipulation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-4 sm:px-6 py-4 overflow-y-auto mobile-sheet-scroll min-h-0 space-y-5 mobile-sheet-bottom-pad">
            {/* Section 1: Astronomical Lunar Observatory */}
            <section className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-slate-900/75 via-indigo-950/50 to-slate-900/75 border border-white/15 flex flex-col sm:flex-row items-center gap-5">
              {/* Illuminated Moon Disc */}
              <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                <div
                  className="absolute inset-0 rounded-full blur-2xl opacity-45"
                  style={{ backgroundColor: schedule.palette.accentHex }}
                />
                <svg viewBox="0 0 100 100" className="w-24 h-24 relative drop-shadow-[0_0_16px_rgba(230,185,128,0.45)]">
                  <defs>
                    <mask id={lunarMaskId}>
                      <rect width="100" height="100" fill="black" />
                      {illumFraction >= 0.985 ? (
                        <circle cx="50" cy="50" r="38" fill="white" />
                      ) : illumFraction > 0.015 ? (
                        <>
                          <path d={litHalfArcPath} fill="white" />
                          {terminatorRx > 0.2 && (
                            <ellipse
                              cx="50"
                              cy="50"
                              rx={terminatorRx}
                              ry="38"
                              fill={illumFraction > 0.5 ? 'white' : 'black'}
                            />
                          )}
                        </>
                      ) : null}
                    </mask>
                  </defs>
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="rgba(255,255,255,0.08)"
                    stroke="rgba(255,255,255,0.18)"
                    strokeWidth="1"
                  />
                  <g
                    transform={`rotate(${schedule.moon.crescentTiltDeg} 50 50)`}
                    mask={`url(#${lunarMaskId})`}
                  >
                    <circle cx="50" cy="50" r="38" fill="#fde68a" />
                  </g>
                </svg>
              </div>

              <div className="flex-1 w-full space-y-2.5 text-center sm:text-start">
                <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/35 text-xs font-bold text-amber-100">
                    <Moon className="w-3.5 h-3.5" />
                    <span>{getLocalizedMoonPhaseName(schedule.moon.lunarAgeDays, locale, schedule.moon.phaseNameAr)}</span>
                  </span>
                  <span className="text-xs font-bold text-emerald-200">
                    {formatLocalizedHijriDate(schedule.hijri, locale)}
                  </span>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-sky-100">
                    {visibilityLabel} · {schedule.moon.elongationDeg}°
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-white/55">{t.nightModal.illuminationLabel}</div>
                    <div className="font-mono font-bold text-amber-200 mt-0.5" dir="ltr">
                      {schedule.moon.illuminationPct}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-white/55">{t.nightModal.ageLabel}</div>
                    <div className="font-mono font-bold text-white mt-0.5" dir="ltr">
                      {schedule.moon.lunarAgeDays} {t.nightModal.daysUnit}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-white/55">{t.nightModal.altitudeLabel}</div>
                    <div className="font-mono font-bold text-emerald-200 mt-0.5" dir="ltr">
                      {schedule.moon.altitudeDeg}°
                    </div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-white/55">{t.nightModal.azimuthLabel}</div>
                    <div className="font-mono font-bold text-sky-200 mt-0.5" dir="ltr">
                      {schedule.moon.azimuthDeg}°
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 1B: Solar Windows (Salat al-Duha & Zawal Prohibition) */}
            <section className="p-4 rounded-3xl bg-white/5 border border-white/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sun className="w-4 h-4 text-amber-300" />
                  <h3 className="text-sm font-bold text-white">{t.nightModal.solarMoonArcTitle}</h3>
                </div>
                <span className="text-[11px] font-mono text-amber-200" dir="ltr">
                  {Math.round(solarWindows.daylightProgressPct)}%
                </span>
              </div>

              <div className="h-2 rounded-full bg-slate-950/70 border border-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full ${isAr ? 'bg-gradient-to-l' : 'bg-gradient-to-r'} from-amber-200 via-amber-400 to-rose-400 transition-all duration-700`}
                  style={{ width: `${solarWindows.daylightProgressPct}%` }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                    solarWindows.isDuhaActive
                      ? 'bg-emerald-500/15 border-emerald-300/40'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div>
                    <div className="text-[10px] text-white/60">{t.nightModal.duhaLabel}</div>
                    <div className="font-mono font-bold text-emerald-200 mt-0.5" dir="ltr">
                      {formatClockAr(solarWindows.duhaStart, schedule.coordinates.timeZone)} →{' '}
                      {formatClockAr(solarWindows.duhaEnd, schedule.coordinates.timeZone)}
                    </div>
                  </div>
                  {solarWindows.isDuhaActive && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-400/25 text-emerald-100 text-[10px] font-bold">
                      ●
                    </span>
                  )}
                </div>

                <div
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                    solarWindows.isZawalProhibited
                      ? 'bg-rose-500/20 border-rose-300/45'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div>
                    <div className="text-[10px] text-white/60 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-rose-300" />
                      <span>{t.nightModal.zawalLabel}</span>
                    </div>
                    <div className="font-mono font-bold text-rose-200 mt-0.5" dir="ltr">
                      {formatClockAr(solarWindows.zawalStart, schedule.coordinates.timeZone)} →{' '}
                      {formatClockAr(solarWindows.zawalEnd, schedule.coordinates.timeZone)}
                    </div>
                  </div>
                </div>
              </div>

              {jumuahInfo.isFriday && (
                <div
                  className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                    jumuahInfo.isInHourOfResponse
                      ? 'bg-amber-400/25 border-amber-300/50 text-amber-50'
                      : 'bg-amber-400/10 border-amber-300/25 text-amber-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>
                      {locale === 'fr'
                        ? 'Heure d’exaucement du vendredi (avant Maghrib)'
                        : locale === 'en'
                          ? 'Friday Hour of Answered Dua (before Maghrib)'
                          : 'ساعة الاستجابة المباركة يوم الجمعة (آخر ساعة قبل الغروب)'}
                    </span>
                  </div>
                  <span dir="ltr" className="font-mono font-bold text-amber-200">
                    {formatClockAr(jumuahInfo.hourOfResponseStart, schedule.coordinates.timeZone)} →{' '}
                    {formatClockAr(jumuahInfo.hourOfResponseEnd, schedule.coordinates.timeZone)}
                  </span>
                </div>
              )}
            </section>

            {/* Section 2: Interactive Nocturnal Vigil Timeline */}
            <section className="p-4 sm:p-5 rounded-3xl bg-white/5 border border-white/15 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 text-emerald-300" />
                  <h3 className="text-sm font-bold text-white">
                    {t.nightModal.nightVigilTitle} ({nightTelemetry.totalHoursLabel})
                  </h3>
                </div>
                {nightTelemetry.inLastThird ? (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/25 border border-emerald-300/45 text-[11px] font-bold text-emerald-100 animate-pulse">
                    {t.nightModal.nowIsLastThird}
                  </span>
                ) : nightTelemetry.isNightNow && nightTelemetry.msToLastThird > 0 ? (
                  <span className="text-[11px] text-amber-200 font-semibold">
                    {t.nightModal.remainingToLastThird}{' '}
                    <span className="font-mono" dir="ltr">
                      {formatCountdown(nightTelemetry.msToLastThird)}
                    </span>
                  </span>
                ) : null}
              </div>

              <p className="text-xs text-white/75">{nightTelemetry.currentSegmentAr}</p>

              {/* Progress Track across Night */}
              <div className="relative h-3 rounded-full bg-slate-950/70 border border-white/10 overflow-hidden">
                <div className="absolute inset-y-0 end-0 w-1/3 bg-emerald-400/20 border-s border-emerald-300/40" />
                <div
                  className={`h-full rounded-full ${isAr ? 'bg-gradient-to-l' : 'bg-gradient-to-r'} from-amber-300 via-indigo-400 to-emerald-400 transition-all duration-700`}
                  style={{ width: `${nightTelemetry.progressPct}%` }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="text-[10px] text-white/55">{t.nightModal.maghribStart}</div>
                  <div className="font-mono font-bold text-white mt-0.5" dir="ltr">
                    {formatClockAr(nightTelemetry.nightStart, schedule.coordinates.timeZone)}
                  </div>
                </div>
                <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="text-[10px] text-white/55">{t.nightModal.midnight}</div>
                  <div className="font-mono font-bold text-indigo-200 mt-0.5" dir="ltr">
                    {formatClockAr(nightTelemetry.middleOfNight, schedule.coordinates.timeZone)}
                  </div>
                </div>
                <div className="p-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-300/35">
                  <div className="text-[10px] text-emerald-200">{t.nightModal.lastThird}</div>
                  <div className="font-mono font-bold text-emerald-100 mt-0.5" dir="ltr">
                    {formatClockAr(nightTelemetry.lastThird, schedule.coordinates.timeZone)}
                  </div>
                </div>
                <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="text-[10px] text-white/55">{t.nightModal.fajrEnd}</div>
                  <div className="font-mono font-bold text-amber-200 mt-0.5" dir="ltr">
                    {formatClockAr(nightTelemetry.fajrNext, schedule.coordinates.timeZone)}
                  </div>
                </div>
              </div>
            </section>

            {/* Section 3: Sacred Hijri Seasons Countdown */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-300" />
                  <h3 className="text-sm font-bold text-white">
                    {t.nightModal.milestonesTitle}
                  </h3>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {milestones.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                      item.highlight
                        ? 'bg-amber-400/15 border-amber-300/40'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5">
                        {item.highlight && (
                          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        )}
                        <div className="text-xs font-extrabold text-white truncate">
                          {item.titleAr}
                        </div>
                      </div>
                      <p className="text-[11px] text-white/65 truncate">{item.subtitleAr}</p>
                      <div className="text-[10px] text-amber-200/85">
                        {item.hijriDateAr} • {item.gregDateAr}
                      </div>
                    </div>

                    <div className="shrink-0 text-center px-3 py-1.5 rounded-xl bg-slate-950/60 border border-white/15 min-w-[66px]">
                      {item.daysLeft === 0 ? (
                        <span className="text-xs font-extrabold text-emerald-300">
                          {t.nightModal.todayBadge}
                        </span>
                      ) : (
                        <>
                          <div className="font-mono text-base font-extrabold text-white leading-none">
                            {item.daysLeft}
                          </div>
                          <div className="text-[9px] text-white/60 mt-0.5">{t.nightModal.daysLeftSuffix}</div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Section 4: Astronomical Hijri <-> Gregorian Converter & Any-Date Prayer Explorer */}
            <section className="p-4 sm:p-5 rounded-3xl bg-white/5 border border-white/15 space-y-4">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-sky-300 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {L(
                      'محوّل التاريخ الهجري ⇄ الميلادي ومستكشف مواقيت أي يوم',
                      'Convertisseur Hijri ⇄ Grégorien & Horaires par date',
                      'Hijri ⇄ Gregorian Converter & Any-Date Prayer Explorer'
                    )}
                  </h3>
                  <p className="text-[11px] text-white/60">
                    {L(
                      'اختر أي تاريخ مستقبلي أو سابق لعرض مقابله الهجري ومواقيت صلاته الفلكية بدقة.',
                      'Choisissez une date pour afficher sa date Hijri et ses horaires de prière.',
                      'Pick any past or future date to compute its Hijri date and exact prayer times.'
                    )}
                  </p>
                </div>
              </div>

              {/* Gregorian -> Hijri + Prayer Schedule */}
              <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-amber-200">
                    {L('اختر تاريخاً ميلادياً:', 'Date grégorienne :', 'Gregorian Date:')}
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    value={exploreIsoDate}
                    onChange={(e) => setExploreIsoDate(e.target.value)}
                    className="rounded-xl bg-slate-900/90 border border-white/20 px-3 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-amber-300"
                  />
                </div>

                {exploredDayInfo && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                      <span className="text-white/80">{exploredDayInfo.weekdayLabel}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-emerald-100 font-bold">
                        {exploredDayInfo.hijriLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center">
                      {exploredDayInfo.entries.map((ent) => (
                        <div
                          key={ent.key}
                          className="p-2 rounded-xl bg-white/5 border border-white/10"
                        >
                          <div className="text-[10px] text-white/60">
                            {getLocalizedPrayerName(ent.key, locale)}
                          </div>
                          <div className="font-mono text-xs font-bold text-white mt-0.5" dir="ltr">
                            {ent.formattedTime}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Reverse Hijri -> Gregorian Converter */}
              <div className="p-3.5 rounded-2xl bg-black/25 border border-white/10 space-y-2.5">
                <div className="text-xs font-semibold text-sky-200">
                  {L('تحويل من الهجري إلى الميلادي:', 'Hijri → Grégorien :', 'Hijri → Gregorian:')}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={hijriDayStr}
                    onChange={(e) => setHijriDayStr(e.target.value.replace(/[^\d]/g, '').slice(0, 2))}
                    aria-label={L('اليوم الهجري', 'Jour Hégirien', 'Hijri Day')}
                    placeholder="1-30"
                    className="rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-1.5 text-xs font-mono text-white text-center"
                  />
                  <select
                    value={hijriInMonth}
                    onChange={(e) => setHijriInMonth(Number(e.target.value))}
                    aria-label={L('الشهر الهجري', 'Mois Hégirien', 'Hijri Month')}
                    className="rounded-xl bg-slate-900/90 border border-white/20 px-2 py-1.5 text-xs text-white"
                  >
                    {HIJRI_MONTHS_AR.map((mAr, i) => (
                      <option key={i + 1} value={i + 1} className="bg-slate-900">
                        {i + 1} - {getLocalizedHijriMonth(i + 1, locale, mAr)}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={hijriYearStr}
                    onChange={(e) => setHijriYearStr(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                    aria-label={L('السنة الهجرية', 'Année Hégirienne', 'Hijri Year')}
                    placeholder="1448"
                    className="rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-1.5 text-xs font-mono text-white text-center"
                  />
                </div>
                {convertedGregFromHijri && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <span className="font-bold text-amber-100">{convertedGregFromHijri.formatted}</span>
                    <button
                      type="button"
                      onClick={() => setExploreIsoDate(convertedGregFromHijri.iso)}
                      className="px-2.5 py-1 rounded-full bg-sky-400/20 hover:bg-sky-400/30 border border-sky-300/35 text-[10px] font-bold text-sky-100 transition touch-manipulation"
                    >
                      {L('عرض مواقيت هذا اليوم', 'Voir les horaires', 'Show Prayer Times')}
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
