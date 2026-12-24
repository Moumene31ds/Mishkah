'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  MoonStar,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { RAMADAN_ITIKAF_TIMELINE } from '@/data/ramadanData';
import {
  computeRamadanNightThirds,
  type RamadanEditionState,
} from '@/lib/ramadanEngine';
import { formatClockAr, type PrayerScheduleSnapshot } from '@/lib/prayerEngine';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';

interface RamadanItikafAndNightPanelProps {
  schedule: PrayerScheduleSnapshot;
  ramadanState: RamadanEditionState;
  onUpdateRamadanState: (updater: (prev: RamadanEditionState) => RamadanEditionState) => void;
}

const TIMER_PRESETS = [15, 30, 45, 60] as const;

export const RamadanItikafAndNightPanel = React.memo(function RamadanItikafAndNightPanel({
  schedule,
  ramadanState,
  onUpdateRamadanState,
}: RamadanItikafAndNightPanelProps) {
  const { locale } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [presetMinutes, setPresetMinutes] = useState<number>(30);
  const [remainingSec, setRemainingSec] = useState<number>(30 * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [sessionCompleteMsg, setSessionCompleteMsg] = useState<boolean>(false);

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

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          setSessionCompleteMsg(true);
          try {
            audioEngine.playSoftUiTap(true);
          } catch {
            // ignore
          }
          onUpdateRamadanState((s) => ({
            ...s,
            itikafFocusMinutesTotal: (s.itikafFocusMinutesTotal || 0) + presetMinutes,
          }));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetMinutes, onUpdateRamadanState]);

  const completedBlocks = useMemo(
    () => new Set(ramadanState.itikafCompletedBlocks || []),
    [ramadanState.itikafCompletedBlocks]
  );

  const toggleBlock = (id: string) => {
    audioEngine.playSoftUiTap(true);
    onUpdateRamadanState((prev) => {
      const list = prev.itikafCompletedBlocks || [];
      const next = list.includes(id) ? list.filter((b) => b !== id) : [...list, id];
      return { ...prev, itikafCompletedBlocks: next };
    });
  };

  const resetBlocks = () => {
    audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => ({ ...prev, itikafCompletedBlocks: [] }));
  };

  const totalSec = presetMinutes * 60;
  const ringProgress = totalSec > 0 ? Math.max(0, Math.min(1, 1 - remainingSec / totalSec)) : 0;
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formattedTimer = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const tz = schedule.coordinates.timeZone;
  const cardCls = isLight
    ? 'bg-white/90 border-slate-900/10 shadow-sm text-slate-900'
    : 'bg-white/[0.045] border-white/12 text-white';
  const mutedCls = isLight ? 'text-slate-600' : 'text-white/70';
  const accentText = isLight ? 'text-amber-700' : 'text-amber-300';

  return (
    <div className="space-y-4">
      {/* Live Night Thirds Radar */}
      <div
        className={`rounded-3xl p-4 sm:p-5 border relative overflow-hidden ${
          nightThirds.isLastThirdNow
            ? isLight
              ? 'bg-gradient-to-br from-violet-100 via-amber-50 to-white border-violet-500/45 text-slate-900'
              : 'bg-gradient-to-br from-violet-950/75 via-slate-950/90 to-amber-950/45 border-violet-400/50 text-white'
            : cardCls
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-violet-400/20 border border-violet-300/40 flex items-center justify-center">
              <MoonStar className={`w-5 h-5 ${isLight ? 'text-violet-700' : 'text-violet-300'}`} />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-black">
                {L('رادار الليل الشرعي والثلث الأخير', 'Radar de la Nuit & Dernier Tiers', 'Islamic Night Thirds Radar')}
              </h3>
              <p className={`text-xs ${mutedCls}`}>
                {nightThirds.isLastThirdNow
                  ? L('🌌 أنت الآن في الثلث الأخير المبارك — وقت الإجابة والمناجاة!', '🌌 Vous êtes dans le dernier tiers béni !', '🌌 You are in the blessed Last Third of the night!')
                  : L(
                      `طول الليل الشرعي: ${Math.floor(nightThirds.nightDurationMinutes / 60)}س ${nightThirds.nightDurationMinutes % 60}د`,
                      `Durée de la nuit : ${Math.floor(nightThirds.nightDurationMinutes / 60)}h ${nightThirds.nightDurationMinutes % 60}m`,
                      `Night length: ${Math.floor(nightThirds.nightDurationMinutes / 60)}h ${nightThirds.nightDurationMinutes % 60}m`
                    )}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-black px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-400 border border-amber-300/35">
            {formatLocalizedNumber(nightThirds.nightProgressPct, locale)}%
          </span>
        </div>

        {/* Visual Night Bar */}
        <div className="h-3 w-full rounded-full bg-slate-500/20 overflow-hidden mb-3 relative">
          <div
            className="absolute inset-y-0 start-0 rounded-full bg-gradient-to-r from-indigo-400 via-violet-400 to-amber-300 transition-all duration-500"
            style={{ width: `${nightThirds.nightProgressPct}%` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-y-0 w-0.5 bg-amber-300"
            style={{ insetInlineStart: '66.6%' }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { label: L('نهاية الثلث الأول', 'Fin 1er tiers', 'First Third Ends'), ms: nightThirds.firstThirdEndMs, highlight: false },
            { label: L('منتصف الليل الشرعي', 'Milieu de nuit', 'Midnight'), ms: nightThirds.midnightMs, highlight: false },
            { label: L('بداية الثلث الأخير ★', 'Dernier tiers ★', 'Last Third ★'), ms: nightThirds.lastThirdStartMs, highlight: true },
            { label: L('الفجر (نهاية الليل)', 'Fajr', 'Fajr'), ms: schedule.prayers.fajr.getTime(), highlight: false },
          ].map((item, idx) => (
            <div
              key={idx}
              className={`rounded-2xl p-2.5 border text-center ${
                item.highlight
                  ? isLight
                    ? 'bg-amber-100/80 border-amber-500/45 text-amber-950'
                    : 'bg-amber-400/18 border-amber-300/50 text-amber-100'
                  : isLight
                    ? 'bg-slate-900/[0.03] border-slate-900/10'
                    : 'bg-white/[0.04] border-white/10'
              }`}
            >
              <p className={`text-[10px] font-bold ${item.highlight ? '' : mutedCls}`}>{item.label}</p>
              <p className="font-mono text-sm font-black tabular-nums mt-0.5">
                {formatClockAr(new Date(item.ms), tz, false)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Built-in Khushu & Qiyam Focus Timer */}
      <div className={`rounded-3xl p-4 sm:p-5 border ${cardCls}`}>
        <div className="flex flex-col sm:flex-row items-center gap-5">
          {/* SVG Ring Timer */}
          <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke={isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.12)'}
                strokeWidth="8"
              />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 52}
                strokeDashoffset={2 * Math.PI * 52 * (1 - ringProgress)}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <Clock className={`w-4 h-4 mb-1 ${accentText}`} />
              <span className="font-mono text-2xl font-black tabular-nums">{formattedTimer}</span>
            </div>
          </div>

          <div className="flex-1 text-center sm:text-start space-y-3">
            <div>
              <h4 className="text-sm sm:text-base font-black flex items-center justify-center sm:justify-start gap-2">
                <span>{L('مؤقت الخشوع والاعتكاف', 'Minuteur de Recueillement', 'Khushu’ & I’tikaf Timer')}</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/18 text-emerald-500">
                  {formatLocalizedNumber(ramadanState.itikafFocusMinutesTotal || 0, locale)}{' '}
                  {L('دقيقة مسجّلة', 'min total', 'min logged')}
                </span>
              </h4>
              <p className={`text-xs mt-0.5 ${mutedCls}`}>
                {sessionCompleteMsg
                  ? L('تقبّل الله طاعتك! تمت إضافة الدقائق تلقائياً لسجلك.', 'Qu’Allah accepte ! Minutes ajoutées.', 'May Allah accept! Minutes added to your log.')
                  : L('اختر مدة الخلوة القرآنية أو القيام دون تشتيت.', 'Choisissez la durée de votre session spirituelle.', 'Pick a distraction-free duration for Quran or Qiyam.')}
              </p>
            </div>

            <div className="flex flex-wrap justify-center sm:justify-start gap-2">
              {TIMER_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={running}
                  onClick={() => {
                    setPresetMinutes(m);
                    setRemainingSec(m * 60);
                    setSessionCompleteMsg(false);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-black border transition ${
                    presetMinutes === m
                      ? 'bg-amber-400 text-slate-950 border-amber-400'
                      : isLight
                        ? 'bg-slate-900/5 border-slate-900/10 text-slate-700'
                        : 'bg-white/[0.06] border-white/12 text-white/80'
                  } disabled:opacity-50`}
                >
                  {m} {L('د', 'm', 'm')}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap justify-center sm:justify-start gap-2">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSoftUiTap(true);
                  setSessionCompleteMsg(false);
                  if (remainingSec === 0) setRemainingSec(presetMinutes * 60);
                  setRunning((r) => !r);
                }}
                className="px-5 py-2 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 shadow-lg hover:brightness-105 transition"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {running ? L('إيقاف مؤقت', 'Pause', 'Pause') : L('ابدأ الجلسة', 'Démarrer', 'Start Session')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setRemainingSec(presetMinutes * 60);
                  setSessionCompleteMsg(false);
                }}
                className={`px-4 py-2 rounded-2xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
                  isLight ? 'bg-slate-900/5 border-slate-900/12 text-slate-700' : 'bg-white/10 border-white/15 text-white'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {L('إعادة', 'Réinitialiser', 'Reset')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 8-Station I'tikaf Night Schedule */}
      <div className={`rounded-3xl p-4 sm:p-5 border space-y-3 ${cardCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className={`w-4 h-4 ${accentText}`} />
            <h4 className="text-sm font-black">
              {L(
                `برنامج ليلة الاعتكاف والقيام (${completedBlocks.size}/8)`,
                `Programme d’I’tikaf (${completedBlocks.size}/8)`,
                `I’tikaf Night Schedule (${completedBlocks.size}/8)`
              )}
            </h4>
          </div>
          {completedBlocks.size > 0 && (
            <button
              type="button"
              onClick={resetBlocks}
              className={`text-[11px] font-bold px-3 py-1 rounded-full border transition ${
                isLight ? 'bg-slate-900/5 border-slate-900/12 text-slate-700' : 'bg-white/10 border-white/15 text-white/80'
              }`}
            >
              {L('ليلة جديدة', 'Nouvelle nuit', 'Reset Night')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {RAMADAN_ITIKAF_TIMELINE.map((block) => {
            const done = completedBlocks.has(block.id);
            return (
              <button
                key={block.id}
                type="button"
                onClick={() => toggleBlock(block.id)}
                className={`rounded-2xl p-3 border text-start flex items-start gap-2.5 transition ${
                  done
                    ? isLight
                      ? 'bg-emerald-50 border-emerald-500/45 text-emerald-950'
                      : 'bg-emerald-500/15 border-emerald-400/45 text-emerald-50'
                    : isLight
                      ? 'bg-slate-900/[0.02] border-slate-900/10 hover:bg-amber-50/60'
                      : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.08]'
                }`}
              >
                <span className="text-xl shrink-0">{block.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold truncate">
                      {L(block.titleAr, block.titleFr, block.titleEn)}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                        done
                          ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                          : isLight
                            ? 'border-slate-300'
                            : 'border-white/25'
                      }`}
                    >
                      {done && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                  </div>
                  <p className={`text-[10px] font-bold mt-0.5 ${accentText}`}>
                    {L(block.timeHintAr, block.timeHintFr, block.timeHintEn)} • {block.durationMin}{' '}
                    {L('دقيقة', 'min', 'min')}
                  </p>
                  <p className={`text-[11px] leading-relaxed mt-0.5 ${mutedCls}`}>
                    {L(block.descAr, block.descFr, block.descEn)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});
