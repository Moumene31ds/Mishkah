'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  Clock,
  Moon,
  Play,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  Waves,
} from 'lucide-react';
import {
  formatClockAr,
  formatCountdown,
  getLocalizedPrayerName,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { SEEDED_ATHKAR } from '@/data/athkar';

export type TVStageId = 'home' | 'quran' | 'masjid' | 'sakinah' | 'settings';

interface TVHomeDashboardProps {
  schedule: PrayerScheduleSnapshot;
  now: Date;
  isQuranPlaying: boolean;
  activeSurahLabel: string | null;
  onNavigateStage: (stage: TVStageId) => void;
  onToggleAmbient: () => void;
  ambientRunning: boolean;
}

const AMBIENT_VERSES = [
  {
    arabic: 'اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ ۚ مَثَلُ نُورِهِ كَمِشْكَاةٍ فِيهَا مِصْبَاحٌ',
    refAr: 'سورة النور — آية ٣٥',
    refEn: 'Surah An-Nur — 24:35',
    refFr: 'Sourate An-Nour — 24:35',
  },
  {
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    refAr: 'سورة الرعد — آية ٢٨',
    refEn: 'Surah Ar-Ra’d — 13:28',
    refFr: 'Sourate Ar-Ra’d — 13:28',
  },
  {
    arabic: 'إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَّوْقُوتًا',
    refAr: 'سورة النساء — آية ١٠٣',
    refEn: 'Surah An-Nisa — 4:103',
    refFr: 'Sourate An-Nisa — 4:103',
  },
  {
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
    refAr: 'سورة البقرة — آية ١٥٢',
    refEn: 'Surah Al-Baqarah — 2:152',
    refFr: 'Sourate Al-Baqarah — 2:152',
  },
  {
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    refAr: 'سورة البقرة — آية ٢٠١',
    refEn: 'Surah Al-Baqarah — 2:201',
    refFr: 'Sourate Al-Baqarah — 2:201',
  },
] as const;

function getPrayerIcon(key: string) {
  switch (key) {
    case 'fajr':
      return Moon;
    case 'sunrise':
      return Sunrise;
    case 'dhuhr':
    case 'asr':
      return Sun;
    case 'maghrib':
      return Sunset;
    default:
      return Moon;
  }
}

export const TVHomeDashboard = React.memo(function TVHomeDashboard({
  schedule,
  now,
  isQuranPlaying,
  activeSurahLabel,
  onNavigateStage,
  onToggleAmbient,
  ambientRunning,
}: TVHomeDashboardProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [verseIdx, setVerseIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setVerseIdx((prev) => (prev + 1) % AMBIENT_VERSES.length);
    }, 32000);
    return () => window.clearInterval(timer);
  }, []);

  const currentVerse = AMBIENT_VERSES[verseIdx] ?? AMBIENT_VERSES[0];

  const liveRemainingMs = Math.max(0, schedule.nextPrayer.time.getTime() - now.getTime());
  const countdownText = formatCountdown(liveRemainingMs);
  const progressPct = Math.max(4, Math.min(100, Math.round((schedule.nextPrayer.progressRatio || 0) * 100)));

  const clockHours = now.toLocaleTimeString(isAr ? 'ar-SA-u-nu-latn' : locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: schedule.coordinates.timeZone || undefined,
  });
  const clockSeconds = String(now.getSeconds()).padStart(2, '0');

  const nextPrayerName = getLocalizedPrayerName(schedule.nextPrayer.key, locale);

  const featuredThikr = useMemo(() => {
    const pool = SEEDED_ATHKAR.slice(0, 8);
    return pool[verseIdx % Math.max(1, pool.length)];
  }, [verseIdx]);

  // SVG ring geometry
  const ringRadius = 62;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressPct / 100);

  return (
    <div className="flex flex-col gap-5 lg:gap-6 h-full justify-between">
      {/* Top Hero Grid: Giant Luminous Clock + Next Prayer Countdown Arc */}
      <div className="grid grid-cols-12 gap-5 items-stretch">
        {/* Hero Clock & Ambient Reflection */}
        <div className="col-span-12 xl:col-span-7 rounded-[32px] border border-white/15 bg-white/[0.06] backdrop-blur-2xl p-6 lg:p-8 flex flex-col justify-between shadow-[0_24px_80px_rgba(0,0,0,0.45)] relative overflow-hidden">
          <div className="pointer-events-none absolute -top-24 -end-24 w-72 h-72 rounded-full bg-amber-400/12 blur-3xl" />

          <div className="flex items-start justify-between gap-4 relative z-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 text-sm font-bold mb-3">
                <Sparkles className="w-4 h-4" />
                <span>{L('واحة مِشكاة — التلفزيون الذكي', 'Mishkah Smart TV', 'Mishkah Smart TV Sanctuary')}</span>
              </div>
              <div className="flex items-baseline gap-3 font-mono tracking-tight">
                <span className="text-[clamp(3.6rem,6.5vw,6.2rem)] font-black leading-none text-white drop-shadow-[0_6px_30px_rgba(255,255,255,0.2)]">
                  {clockHours}
                </span>
                <span className="text-2xl lg:text-3xl font-bold text-amber-300/80 tabular-nums">
                  :{clockSeconds}
                </span>
              </div>
            </div>

            <div className="text-end">
              <div className="text-lg lg:text-xl font-bold text-white/95">
                {schedule.hijriFormatted}
              </div>
              <div className="text-sm lg:text-base text-white/65 mt-1">
                {now.toLocaleDateString(isAr ? 'ar-SA' : locale, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </div>
              <div className="text-sm font-semibold text-emerald-300/90 mt-1.5">
                {schedule.coordinates.cityAr}
              </div>
            </div>
          </div>

          {/* Rotating Cinematic Ayah */}
          <div className="mt-6 pt-5 border-t border-white/10 relative z-10">
            <p className="font-quran text-[clamp(1.35rem,2.2vw,2.15rem)] leading-[1.9] text-amber-50/95">
              ﴿ {currentVerse.arabic} ﴾
            </p>
            <div className="flex items-center justify-between mt-2 text-sm text-amber-200/70">
              <span>{L(currentVerse.refAr, currentVerse.refFr, currentVerse.refEn)}</span>
              {featuredThikr && (
                <span className="truncate max-w-[55%] text-white/55">
                  {featuredThikr.arabicText.slice(0, 68)}…
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Next Prayer Glowing Countdown Card */}
        <div className="col-span-12 xl:col-span-5 rounded-[32px] border border-amber-300/25 bg-gradient-to-br from-amber-500/[0.12] via-white/[0.06] to-emerald-500/[0.10] backdrop-blur-2xl p-6 lg:p-8 flex items-center justify-between gap-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)] relative overflow-hidden">
          <div className="flex flex-col justify-between h-full gap-4">
            <div>
              <div className="text-sm lg:text-base font-bold uppercase tracking-wider text-amber-200/80 flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>{L('الصلاة القادمة', 'Prochaine prière', 'Next Prayer')}</span>
              </div>
              <div className="text-[clamp(2rem,3.4vw,3.2rem)] font-black text-white mt-1">
                {nextPrayerName}
              </div>
              <div className="text-lg lg:text-xl font-bold text-amber-200/90 mt-1">
                {formatClockAr(schedule.nextPrayer.time, schedule.coordinates.timeZone)}
              </div>
            </div>

            <div>
              <div className="text-xs lg:text-sm text-white/60 mb-1">
                {L('الوقت المتبقي للأذان', 'Temps restant', 'Remaining until Adhan')}
              </div>
              <div className="font-mono text-[clamp(1.85rem,3vw,2.85rem)] font-black text-emerald-300 tabular-nums tracking-wide">
                {countdownText}
              </div>
            </div>
          </div>

          {/* Glowing Circular Progress Ring */}
          <div className="relative w-36 h-36 lg:w-44 lg:h-44 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 144 144">
              <circle
                cx="72"
                cy="72"
                r={ringRadius}
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="10"
                fill="none"
              />
              <circle
                cx="72"
                cy="72"
                r={ringRadius}
                stroke="url(#mishkahTvRingGrad)"
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                className="transition-all duration-700"
              />
              <defs>
                <linearGradient id="mishkahTvRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl lg:text-3xl font-black text-white tabular-nums">
                {formatLocalizedNumber(progressPct, locale)}%
              </span>
              <span className="text-xs text-white/60">
                {L('انقضى', 'écoulé', 'elapsed')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Middle: 6-Prayer Horizontal Glass Dock */}
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-3.5">
        {schedule.entries.map((entry) => {
          const isNext = entry.key === schedule.nextPrayer.key;
          const Icon = getPrayerIcon(entry.key);
          return (
            <button
              key={entry.key}
              type="button"
              data-tv-focusable="true"
              onClick={() => onNavigateStage('masjid')}
              className={`mishkah-tv-focusable rounded-3xl p-4 lg:p-5 border text-start transition-all duration-200 flex flex-col justify-between gap-3 ${
                isNext
                  ? 'bg-gradient-to-b from-amber-400/25 to-emerald-400/15 border-amber-300/60 shadow-[0_0_40px_rgba(251,191,36,0.22)]'
                  : 'bg-white/[0.05] border-white/12 hover:bg-white/[0.09]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-base lg:text-lg font-bold ${
                    isNext ? 'text-amber-200' : 'text-white/80'
                  }`}
                >
                  {getLocalizedPrayerName(entry.key, locale)}
                </span>
                <Icon
                  className={`w-5 h-5 ${isNext ? 'text-amber-300' : 'text-white/50'}`}
                />
              </div>
              <div
                className={`font-mono text-2xl lg:text-3xl font-black tabular-nums ${
                  isNext ? 'text-white' : 'text-white/90'
                }`}
              >
                {formatClockAr(entry.time, schedule.coordinates.timeZone)}
              </div>
              {isNext && (
                <span className="inline-flex w-fit items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-300/20 text-amber-100 text-xs font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                  {L('القادمة', 'Suivante', 'Up Next')}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom: 4 Remote Quick-Launch Cinema Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          data-tv-focusable="true"
          data-tv-autofocus="true"
          onClick={() => onNavigateStage('quran')}
          className="mishkah-tv-focusable rounded-3xl p-5 border border-emerald-300/25 bg-gradient-to-br from-emerald-500/20 to-teal-900/20 text-start flex items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-emerald-400/20 border border-emerald-300/35 flex items-center justify-center shrink-0">
            {isQuranPlaying ? (
              <Volume2 className="w-7 h-7 text-emerald-200 animate-pulse" />
            ) : (
              <BookOpen className="w-7 h-7 text-emerald-200" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-lg lg:text-xl font-black text-white truncate">
              {L('سينما القرآن', 'Cinéma Coran', 'Quran Cinema')}
            </div>
            <div className="text-sm text-emerald-100/75 truncate mt-0.5">
              {isQuranPlaying && activeSurahLabel
                ? activeSurahLabel
                : L('تلاوة متزامنة بخط عملاق', 'Récitation plein écran', 'Full-screen synced Tilawah')}
            </div>
          </div>
        </button>

        <button
          type="button"
          data-tv-focusable="true"
          onClick={() => onNavigateStage('masjid')}
          className="mishkah-tv-focusable rounded-3xl p-5 border border-amber-300/25 bg-gradient-to-br from-amber-500/20 to-orange-950/20 text-start flex items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-300/35 flex items-center justify-center shrink-0">
            <Building2 className="w-7 h-7 text-amber-200" />
          </div>
          <div className="min-w-0">
            <div className="text-lg lg:text-xl font-black text-white truncate">
              {L('لوحة المسجد والبيت', 'Écran Mosquée', 'Masjid & Home Board')}
            </div>
            <div className="text-sm text-amber-100/75 truncate mt-0.5">
              {L('مؤقت الإقامة وشاشة الأذان', 'Compte à rebours Iqamah', 'Iqamah timer & Adhan mode')}
            </div>
          </div>
        </button>

        <button
          type="button"
          data-tv-focusable="true"
          onClick={() => onNavigateStage('sakinah')}
          className="mishkah-tv-focusable rounded-3xl p-5 border border-sky-300/25 bg-gradient-to-br from-sky-500/20 to-indigo-950/20 text-start flex items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-sky-400/20 border border-sky-300/35 flex items-center justify-center shrink-0">
            <Waves className="w-7 h-7 text-sky-200" />
          </div>
          <div className="min-w-0">
            <div className="text-lg lg:text-xl font-black text-white truncate">
              {L('واحة السكينة والأذكار', 'Sakinah & Adhkar', 'Sakinah & Adhkar')}
            </div>
            <div className="text-sm text-sky-100/75 truncate mt-0.5">
              {L('أصوات هادئة وأذكار بالريموت', 'Ambiance & Dhikr TV', 'Soundscapes & Remote Dhikr')}
            </div>
          </div>
        </button>

        <button
          type="button"
          data-tv-focusable="true"
          onClick={onToggleAmbient}
          className={`mishkah-tv-focusable rounded-3xl p-5 border text-start flex items-center gap-4 ${
            ambientRunning
              ? 'border-violet-300/50 bg-violet-500/25'
              : 'border-white/15 bg-white/[0.06]'
          }`}
        >
          <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
            <Play className="w-7 h-7 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-lg lg:text-xl font-black text-white truncate">
              {ambientRunning
                ? L('إيقاف صوت السكينة', 'Arrêter Ambiance', 'Stop Ambient')
                : L('تشغيل صوت السكينة', 'Lancer Ambiance', 'Play Ambient')}
            </div>
            <div className="text-sm text-white/65 truncate mt-0.5">
              {L('خلفية صوتية هادئة للمنزل', 'Fond sonore apaisant', 'Peaceful living room audio')}
            </div>
          </div>
        </button>
      </div>
    </div>
  );
});
