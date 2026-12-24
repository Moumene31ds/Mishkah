'use client';

import React, { useMemo, useState } from 'react';
import { MoonStar, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { RAMADAN_TASBIH_PRESETS } from '@/data/ramadanData';
import type { RamadanEditionState } from '@/lib/ramadanEngine';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';

interface RamadanCelestialTasbihPanelProps {
  ramadanState: RamadanEditionState;
  onUpdateRamadanState: (updater: (prev: RamadanEditionState) => RamadanEditionState) => void;
}

const TARGET_OPTIONS = [33, 100, 300] as const;

export const RamadanCelestialTasbihPanel = React.memo(function RamadanCelestialTasbihPanel({
  ramadanState,
  onUpdateRamadanState,
}: RamadanCelestialTasbihPanelProps) {
  const { locale } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const activePreset = useMemo(
    () =>
      RAMADAN_TASBIH_PRESETS.find((p) => p.id === ramadanState.tasbihActivePresetId) ??
      RAMADAN_TASBIH_PRESETS[0],
    [ramadanState.tasbihActivePresetId]
  );

  const [target, setTarget] = useState<33 | 100 | 300>(activePreset.defaultTarget);
  const [muted, setMuted] = useState<boolean>(false);
  const [rippleKey, setRippleKey] = useState<number>(0);

  const currentCount = ramadanState.tasbihCountsByPreset?.[activePreset.id] ?? 0;
  const totalAllPresets = useMemo(
    () =>
      Object.values(ramadanState.tasbihCountsByPreset || {}).reduce(
        (sum, n) => sum + Math.max(0, Number(n) || 0),
        0
      ),
    [ramadanState.tasbihCountsByPreset]
  );

  const cycleCount = currentCount % target;
  const arcRatio = cycleCount === 0 && currentCount > 0 ? 1 : cycleCount / target;

  const handleSelectPreset = (id: string, defaultTarget: 33 | 100 | 300) => {
    setTarget(defaultTarget);
    if (!muted) audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => ({
      ...prev,
      tasbihActivePresetId: id,
    }));
  };

  const handleTap = () => {
    setRippleKey((k) => k + 1);
    if (!muted) audioEngine.playSoftUiTap(true);
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        const nextVal = currentCount + 1;
        navigator.vibrate(nextVal % target === 0 ? [20, 40, 20] : 12);
      }
    } catch {
      // ignore
    }
    onUpdateRamadanState((prev) => {
      const counts = { ...(prev.tasbihCountsByPreset || {}) };
      counts[activePreset.id] = (counts[activePreset.id] || 0) + 1;
      return { ...prev, tasbihCountsByPreset: counts };
    });
  };

  const handleResetCurrent = () => {
    if (!muted) audioEngine.playSoftUiTap(false);
    onUpdateRamadanState((prev) => {
      const counts = { ...(prev.tasbihCountsByPreset || {}) };
      delete counts[activePreset.id];
      return { ...prev, tasbihCountsByPreset: counts };
    });
  };

  const cardCls = isLight
    ? 'bg-white/90 border-slate-900/10 shadow-sm text-slate-900'
    : 'bg-white/[0.045] border-white/12 text-white';
  const mutedCls = isLight ? 'text-slate-600' : 'text-white/70';
  const accentText = isLight ? 'text-amber-700' : 'text-amber-300';

  return (
    <div className="space-y-4">
      {/* Preset Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {RAMADAN_TASBIH_PRESETS.map((preset) => {
          const active = preset.id === activePreset.id;
          const count = ramadanState.tasbihCountsByPreset?.[preset.id] ?? 0;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id, preset.defaultTarget)}
              className={`rounded-2xl p-3 border text-start transition ${
                active
                  ? isLight
                    ? 'bg-amber-50 border-amber-500/70 ring-1 ring-amber-400/40'
                    : 'bg-amber-400/18 border-amber-300/60 shadow-lg'
                  : isLight
                    ? 'bg-white/75 border-slate-900/10 hover:bg-white'
                    : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className={`text-[10px] font-black ${accentText}`}>
                  {L(`هدف ${preset.defaultTarget}`, `Cible ${preset.defaultTarget}`, `Target ${preset.defaultTarget}`)}
                </span>
                <span className="font-mono text-xs font-black px-2 py-0.5 rounded-full bg-emerald-500/18 text-emerald-500">
                  {formatLocalizedNumber(count, locale)}
                </span>
              </div>
              <p className="font-serif text-xs sm:text-sm font-bold leading-relaxed line-clamp-2">
                {preset.arabic}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Tactile Celestial Crescent Counter */}
      <div className={`rounded-3xl p-5 sm:p-8 border flex flex-col items-center text-center gap-5 ${cardCls}`}>
        <div className="space-y-1.5 max-w-xl">
          <p className="font-serif text-xl sm:text-2xl font-bold leading-loose">
            {activePreset.arabic}
          </p>
          {!isAr && (
            <p className={`text-xs leading-relaxed ${mutedCls}`}>
              {isFr ? activePreset.fr : activePreset.en}
            </p>
          )}
        </div>

        {/* Interactive Crystal Orb */}
        <button
          type="button"
          onClick={handleTap}
          aria-label={L('انقر للتسبيح', 'Toucher pour compter', 'Tap to count Dhikr')}
          className="relative w-52 h-52 sm:w-60 sm:h-60 rounded-full flex items-center justify-center active:scale-95 transition-transform focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/50"
        >
          {/* Animated Ripple on each tap */}
          <span
            key={rippleKey}
            aria-hidden="true"
            className={rippleKey > 0 ? 'ramadan-tasbih-ripple absolute inset-2 rounded-full border-2 border-amber-300/80 pointer-events-none' : 'hidden'}
          />

          <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 180 180" aria-hidden="true">
            <circle
              cx="90"
              cy="90"
              r="80"
              fill="none"
              stroke={isLight ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.12)'}
              strokeWidth="8"
            />
            <circle
              cx="90"
              cy="90"
              r="80"
              fill="none"
              stroke="url(#crescentTasbihGrad)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 80}
              strokeDashoffset={2 * Math.PI * 80 * (1 - arcRatio)}
              className="transition-all duration-200"
            />
            <defs>
              <linearGradient id="crescentTasbihGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#34d399" />
              </linearGradient>
            </defs>
          </svg>

          <div
            className={`w-40 h-40 sm:w-44 sm:h-44 rounded-full border flex flex-col items-center justify-center shadow-2xl ${
              isLight
                ? 'bg-gradient-to-br from-amber-50 via-white to-emerald-50 border-amber-500/35'
                : 'bg-gradient-to-br from-amber-500/20 via-slate-900/90 to-emerald-500/15 border-amber-300/40'
            }`}
          >
            <MoonStar className={`w-6 h-6 mb-1 ${accentText}`} />
            <span className="font-mono text-4xl sm:text-5xl font-black tabular-nums">
              {formatLocalizedNumber(currentCount, locale)}
            </span>
            <span className={`text-[11px] font-bold mt-1 ${mutedCls}`}>
              {L(`الهدف: ${target}`, `Cible : ${target}`, `Goal: ${target}`)}
            </span>
          </div>
        </button>

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {TARGET_OPTIONS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTarget(t)}
              className={`px-3 py-1.5 rounded-full text-xs font-black border transition ${
                target === t
                  ? 'bg-amber-400 text-slate-950 border-amber-400'
                  : isLight
                    ? 'bg-slate-900/5 border-slate-900/10 text-slate-700'
                    : 'bg-white/[0.06] border-white/12 text-white/80'
              }`}
            >
              {t}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border inline-flex items-center gap-1 transition ${
              isLight ? 'bg-slate-900/5 border-slate-900/12 text-slate-700' : 'bg-white/10 border-white/15 text-white'
            }`}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            {muted ? L('مكتوم', 'Muet', 'Muted') : L('صوت', 'Son', 'Sound')}
          </button>

          <button
            type="button"
            onClick={handleResetCurrent}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border inline-flex items-center gap-1 transition ${
              isLight ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {L('تصفير الورد', 'Zéro', 'Reset')}
          </button>
        </div>

        {/* Badge Progress Footer */}
        <div
          className={`w-full max-w-md rounded-2xl p-3 border text-xs ${
            isLight ? 'bg-amber-50/70 border-amber-500/25' : 'bg-white/[0.04] border-white/10'
          }`}
        >
          <div className="flex items-center justify-between font-bold mb-1.5">
            <span>{L('إجمالي مسبحة الهلال (وسام ذاكر الهلال)', 'Total Tasbih (Badge 500)', 'Total Crescent Tasbih (Badge 500)')}</span>
            <span className={`font-mono ${accentText}`}>
              {formatLocalizedNumber(totalAllPresets, locale)} / 500
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-500/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.min(100, Math.round((totalAllPresets / 500) * 100))}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
});
