'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BellRing, CheckCircle2, PhoneOff, Sparkles, Volume2 } from 'lucide-react';
import {
  formatClockAr,
  formatCountdown,
  getLocalizedPrayerName,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import { useI18n } from '@/lib/i18n';

interface TVMasjidBoardProps {
  schedule: PrayerScheduleSnapshot;
  now: Date;
  iqamahMinutes: number;
  isAdhanPlaying: boolean;
  onTriggerTestAdhan: () => void;
  onStopAdhan: () => void;
}

const MASJID_TICKER_ITEMS = [
  '«مَن تَطَهَّرَ في بَيتِهِ، ثُمَّ مَشَى إلى بَيتٍ مِن بُيوتِ اللهِ لِيَقضِيَ فَريضَةً مِن فَرائِضِ اللهِ، كانَتْ خَطوَتاهُ إحداهُما تَحُطُّ خَطيئَةً، والأُخرَى تَرفَعُ دَرَجَةً»',
  '«أَقْرَبُ مَا يَكُونُ الْعَبْدُ مِنْ رَبِّهِ وَهُوَ سَاجِدٌ، فَأَكْثِرُوا الدُّعَاءَ»',
  '«الدُّعَاءُ لَا يُرَدُّ بَيْنَ الْأَذَانِ وَالْإِقَامَةِ» — استثمر هذه الدقائق المباركة بالذكر والدعاء',
  'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ — لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
];

export const TVMasjidBoard = React.memo(function TVMasjidBoard({
  schedule,
  now,
  iqamahMinutes,
  isAdhanPlaying,
  onTriggerTestAdhan,
  onStopAdhan,
}: TVMasjidBoardProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [tickerIdx, setTickerIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % MASJID_TICKER_ITEMS.length);
    }, 18000);
    return () => window.clearInterval(id);
  }, []);

  // Determine if we are currently in an Iqamah window (just after a fard prayer)
  const iqamahState = useMemo(() => {
    const nowMs = now.getTime();
    const fardEntries = schedule.entries.filter((e) => e.key !== 'sunrise');
    for (const entry of fardEntries) {
      const diffMs = nowMs - entry.time.getTime();
      const iqamahWindowMs = iqamahMinutes * 60_000;
      if (diffMs >= 0 && diffMs < iqamahWindowMs) {
        return {
          active: true,
          prayerKey: entry.key,
          remainingMs: iqamahWindowMs - diffMs,
        };
      }
    }
    return { active: false, prayerKey: null, remainingMs: 0 };
  }, [schedule.entries, now, iqamahMinutes]);

  const liveNextMs = Math.max(0, schedule.nextPrayer.time.getTime() - now.getTime());

  const clockStr = now.toLocaleTimeString(isAr ? 'ar-SA-u-nu-latn' : locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: schedule.coordinates.timeZone || undefined,
  });

  return (
    <div className="flex flex-col justify-between h-full gap-5 relative">
      {/* Full-Screen Cinematic Adhan Takeover Banner when Adhan is Playing */}
      {isAdhanPlaying && (
        <div className="rounded-[32px] border-2 border-amber-300/70 bg-gradient-to-r from-amber-500/30 via-emerald-500/25 to-amber-500/30 backdrop-blur-2xl p-6 flex items-center justify-between gap-6 shadow-[0_0_80px_rgba(251,191,36,0.3)] animate-pulse">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-400/30 border border-amber-200/60 flex items-center justify-center">
              <Volume2 className="w-9 h-9 text-amber-100" />
            </div>
            <div>
              <div className="text-3xl font-black text-white">
                {L('اللهُ أَكْبَرُ — حانَ الآنَ موعِدُ الأَذَان', 'Adhan en cours', 'Allahu Akbar — Time for Adhan')}
              </div>
              <div className="text-lg text-amber-100/90 mt-1">
                {L('اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ', 'Invocation après l’Adhan', 'O Allah, Lord of this perfect call and established prayer...')}
              </div>
            </div>
          </div>
          <button
            type="button"
            data-tv-focusable="true"
            onClick={onStopAdhan}
            className="mishkah-tv-focusable px-6 py-3.5 rounded-2xl bg-rose-500/80 text-white font-black text-lg border border-rose-200/40 shrink-0"
          >
            {L('إيقاف الأذان', 'Arrêter Adhan', 'Stop Adhan')}
          </button>
        </div>
      )}

      {/* Architectural Masjid Header */}
      <div className="rounded-[36px] border border-amber-200/20 bg-white/[0.06] backdrop-blur-2xl px-8 py-7 flex flex-wrap items-center justify-between gap-6 shadow-[0_28px_90px_rgba(0,0,0,0.35)]">
        <div>
          <div className="text-amber-300 font-bold text-lg tracking-wide flex items-center gap-2">
            <Sparkles className="w-5 h-5" />
            <span>{schedule.coordinates.cityAr}</span>
            <span className="text-white/35">•</span>
            <span>{schedule.hijriFormatted}</span>
          </div>
          <div className="font-mono text-[clamp(3.8rem,7vw,6.8rem)] font-black text-white leading-none mt-2 tracking-tight tabular-nums">
            {clockStr}
          </div>
        </div>

        {/* Dynamic Centerpiece: Either Iqamah Countdown or Next Adhan Countdown */}
        {iqamahState.active && iqamahState.prayerKey ? (
          <div className="rounded-3xl border-2 border-emerald-400/60 bg-emerald-500/20 px-8 py-5 text-center min-w-[320px]">
            <div className="text-emerald-200 font-bold text-lg flex items-center justify-center gap-2">
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {L(
                  `الإقامة لصلاة ${getLocalizedPrayerName(iqamahState.prayerKey, locale)}`,
                  `Iqamah — ${getLocalizedPrayerName(iqamahState.prayerKey, locale)}`,
                  `Iqamah for ${getLocalizedPrayerName(iqamahState.prayerKey, locale)}`
                )}
              </span>
            </div>
            <div className="font-mono text-[clamp(2.8rem,4.8vw,4.5rem)] font-black text-white tabular-nums mt-1">
              {formatCountdown(iqamahState.remainingMs)}
            </div>
            <div className="inline-flex items-center gap-2 mt-2 px-3.5 py-1 rounded-full bg-black/40 text-amber-200 text-sm font-bold">
              <PhoneOff className="w-4 h-4" />
              <span>{L('يُرجى وضع الهاتف على الصامت وتسوية الصفوف', 'Veuillez mettre votre téléphone en silencieux', 'Please silence phones & straighten rows')}</span>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-amber-300/35 bg-amber-400/10 px-8 py-5 text-center min-w-[320px]">
            <div className="text-amber-200 font-bold text-lg">
              {L('المتبقي لأذان', 'Avant', 'Until')}{' '}
              <span className="text-white font-black">
                {getLocalizedPrayerName(schedule.nextPrayer.key, locale)}
              </span>
            </div>
            <div className="font-mono text-[clamp(2.8rem,4.8vw,4.5rem)] font-black text-amber-100 tabular-nums mt-1">
              {formatCountdown(liveNextMs)}
            </div>
            <div className="text-sm text-white/65 mt-1">
              {L(`الإقامة بعد الأذان بـ ${iqamahMinutes} دقيقة`, `Iqamah : +${iqamahMinutes} min`, `Iqamah: +${iqamahMinutes} min after Adhan`)}
            </div>
          </div>
        )}
      </div>

      {/* Giant High-Contrast 6-Prayer Architectural Row */}
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-4">
        {schedule.entries.map((entry) => {
          const isNext = entry.key === schedule.nextPrayer.key;
          const isIqamahNow = iqamahState.active && iqamahState.prayerKey === entry.key;
          return (
            <div
              key={entry.key}
              className={`rounded-3xl p-5 lg:p-6 border flex flex-col items-center justify-center text-center gap-2 transition-all ${
                isIqamahNow
                  ? 'bg-emerald-500/25 border-emerald-300/70 shadow-[0_0_45px_rgba(52,211,153,0.3)]'
                  : isNext
                    ? 'bg-amber-400/20 border-amber-300/65 shadow-[0_0_45px_rgba(251,191,36,0.22)]'
                    : 'bg-white/[0.05] border-white/12'
              }`}
            >
              <div
                className={`text-xl lg:text-2xl font-black ${
                  isIqamahNow ? 'text-emerald-200' : isNext ? 'text-amber-200' : 'text-white/80'
                }`}
              >
                {getLocalizedPrayerName(entry.key, locale)}
              </div>
              <div className="font-mono text-3xl lg:text-4xl font-black text-white tabular-nums">
                {formatClockAr(entry.time, schedule.coordinates.timeZone)}
              </div>
              {entry.key !== 'sunrise' && (
                <div className="text-xs lg:text-sm text-white/55">
                  {L(`الإقامة +${iqamahMinutes} د`, `Iqamah +${iqamahMinutes}m`, `Iqamah +${iqamahMinutes}m`)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Ticker + Test Adhan Button */}
      <div className="rounded-3xl border border-white/12 bg-white/[0.05] backdrop-blur-xl px-6 py-4 flex items-center justify-between gap-4">
        <p className="font-quran text-xl lg:text-2xl text-amber-50/90 leading-relaxed flex-1">
          {MASJID_TICKER_ITEMS[tickerIdx]}
        </p>
        <button
          type="button"
          data-tv-focusable="true"
          data-tv-autofocus="true"
          onClick={isAdhanPlaying ? onStopAdhan : onTriggerTestAdhan}
          className="mishkah-tv-focusable px-5 py-3 rounded-2xl bg-amber-400/20 border border-amber-300/40 text-amber-100 font-bold text-base inline-flex items-center gap-2 shrink-0"
        >
          <BellRing className="w-5 h-5" />
          <span>
            {isAdhanPlaying
              ? L('إيقاف الأذان', 'Arrêter', 'Stop Adhan')
              : L('تجربة الأذان', 'Tester Adhan', 'Preview Adhan')}
          </span>
        </button>
      </div>
    </div>
  );
});
