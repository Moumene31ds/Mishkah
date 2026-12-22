'use client';

import React, { useCallback, useEffect, useReducer, useState } from 'react';
import {
  Flame,
  Headphones,
  MoonStar,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  Wind,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  sakinahAudioEngine,
  SOUND_CHANNELS,
  SOUNDSCAPE_PRESETS,
  type SoundChannelId,
} from '@/lib/sakinahAudioEngine';
import { KHUSHU_VERSES } from '@/data/megaV7Data';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n } from '@/lib/i18n';

export type SakinahTab = 'mixer' | 'breathing' | 'khushu';

interface SakinahSanctuaryModalProps {
  open: boolean;
  initialTab?: SakinahTab;
  onClose: () => void;
}

type BreathingPatternId = 'calm478' | 'box4444' | 'dhikr55';

const BREATHING_PATTERNS: Record<
  BreathingPatternId,
  {
    ar: string;
    fr: string;
    en: string;
    steps: Array<{
      phase: 'inhale' | 'hold' | 'exhale' | 'rest';
      sec: number;
      labelAr: string;
      labelFr: string;
      labelEn: string;
      dhikr: string;
    }>;
  }
> = {
  calm478: {
    ar: 'تنفس السكينة (4-7-8)',
    fr: 'Sérénité Sakinah (4-7-8)',
    en: 'Sakinah Calm (4-7-8)',
    steps: [
      { phase: 'inhale', sec: 4, labelAr: 'شهيق عميق', labelFr: 'Inspirez profondément', labelEn: 'Inhale deeply', dhikr: 'سُبْحَانَ اللَّهِ' },
      { phase: 'hold', sec: 7, labelAr: 'ثبات وخشوع', labelFr: 'Retenez doucement', labelEn: 'Hold gently', dhikr: 'الْحَمْدُ لِلَّهِ' },
      { phase: 'exhale', sec: 8, labelAr: 'زفير مطمئن', labelFr: 'Expirez lentement', labelEn: 'Exhale slowly', dhikr: 'لَا إِلَهَ إِلَّا اللَّهُ' },
    ],
  },
  box4444: {
    ar: 'تنفس التوازن (4-4-4-4)',
    fr: 'Respiration Carrée (4-4-4-4)',
    en: 'Balanced Box (4-4-4-4)',
    steps: [
      { phase: 'inhale', sec: 4, labelAr: 'شهيق', labelFr: 'Inspirez', labelEn: 'Inhale', dhikr: 'سُبْحَانَ اللَّهِ' },
      { phase: 'hold', sec: 4, labelAr: 'حبس لطيف', labelFr: 'Retenez', labelEn: 'Hold', dhikr: 'الْحَمْدُ لِلَّهِ' },
      { phase: 'exhale', sec: 4, labelAr: 'زفير', labelFr: 'Expirez', labelEn: 'Exhale', dhikr: 'اللَّهُ أَكْبَرُ' },
      { phase: 'rest', sec: 4, labelAr: 'سكون', labelFr: 'Repos', labelEn: 'Rest', dhikr: 'أَسْتَغْفِرُ اللَّهَ' },
    ],
  },
  dhikr55: {
    ar: 'انسياب الذكر (5-5)',
    fr: 'Flux du Dhikr (5-5)',
    en: 'Dhikr Flow (5-5)',
    steps: [
      { phase: 'inhale', sec: 5, labelAr: 'شهيق هادئ', labelFr: 'Inspiration douce', labelEn: 'Gentle Inhale', dhikr: 'لَا حَوْلَ وَلَا قُوَّةَ' },
      { phase: 'exhale', sec: 5, labelAr: 'زفير مطمئن', labelFr: 'Expiration apaisée', labelEn: 'Peaceful Exhale', dhikr: 'إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ' },
    ],
  },
};

interface BreathingState {
  patternId: BreathingPatternId;
  active: boolean;
  stepIdx: number;
  stepElapsed: number;
  cycles: number;
}

type BreathingAction =
  | { type: 'tick' }
  | { type: 'toggle' }
  | { type: 'pause' }
  | { type: 'setPattern'; patternId: BreathingPatternId }
  | { type: 'reset' };

function breathingReducer(state: BreathingState, action: BreathingAction): BreathingState {
  switch (action.type) {
    case 'toggle':
      return { ...state, active: !state.active };
    case 'pause':
      return state.active ? { ...state, active: false } : state;
    case 'setPattern':
      return { ...state, patternId: action.patternId, stepIdx: 0, stepElapsed: 0 };
    case 'reset':
      return { ...state, active: false, stepIdx: 0, stepElapsed: 0, cycles: 0 };
    case 'tick': {
      const steps = BREATHING_PATTERNS[state.patternId].steps;
      const cur = steps[state.stepIdx] || steps[0];
      if (state.stepElapsed + 1 >= cur.sec) {
        const nextIdx = (state.stepIdx + 1) % steps.length;
        return {
          ...state,
          stepIdx: nextIdx,
          stepElapsed: 0,
          cycles: nextIdx === 0 ? state.cycles + 1 : state.cycles,
        };
      }
      return { ...state, stepElapsed: state.stepElapsed + 1 };
    }
  }
}

export const SakinahSanctuaryModal = React.memo(function SakinahSanctuaryModal({
  open,
  initialTab = 'mixer',
  onClose,
}: SakinahSanctuaryModalProps) {
  const { locale, dir } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [tab, setTab] = useState<SakinahTab>(initialTab);
  const [audioState, setAudioState] = useState(() => sakinahAudioEngine.getState());

  // Breathing state (pure useReducer — React 19 StrictMode safe)
  const [breath, dispatchBreath] = useReducer(breathingReducer, {
    patternId: 'calm478' as BreathingPatternId,
    active: false,
    stepIdx: 0,
    stepElapsed: 0,
    cycles: 0,
  });

  // Khushu sanctuary state
  const [khushuMinutes, setKhushuMinutes] = useState(15);
  const [khushuRemainingSec, setKhushuRemainingSec] = useState(15 * 60);
  const [khushuRunning, setKhushuRunning] = useState(false);
  const [khushuTasbih, setKhushuTasbih] = useState(0);
  const [verseIdx, setVerseIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    } else {
      dispatchBreath({ type: 'pause' });
      setKhushuRunning(false);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    setAudioState(sakinahAudioEngine.getState());
    return sakinahAudioEngine.subscribe(() => {
      setAudioState(sakinahAudioEngine.getState());
    });
  }, [open]);

  // Breathing ticker (dispatches pure action — zero nested setState)
  useEffect(() => {
    if (!open || !breath.active) return;
    const timer = setInterval(() => {
      dispatchBreath({ type: 'tick' });
    }, 1000);
    return () => clearInterval(timer);
  }, [open, breath.active]);

  // Khushu timer ticker
  useEffect(() => {
    if (!open || !khushuRunning) return;
    const timer = setInterval(() => {
      setKhushuRemainingSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [open, khushuRunning]);

  useEffect(() => {
    if (khushuRunning && khushuRemainingSec === 0) {
      setKhushuRunning(false);
      audioEngine.playSessionChime();
    }
  }, [khushuRunning, khushuRemainingSec]);

  // Rotate verse softly every 14 seconds in khushu mode
  useEffect(() => {
    if (!open || tab !== 'khushu') return;
    const id = setInterval(() => {
      setVerseIdx((i) => (i + 1) % KHUSHU_VERSES.length);
    }, 14000);
    return () => clearInterval(id);
  }, [open, tab]);

  if (!open) return null;

  const currentPattern = BREATHING_PATTERNS[breath.patternId];
  const currentStep = currentPattern.steps[breath.stepIdx] || currentPattern.steps[0];
  const stepRemaining = Math.max(1, currentStep.sec - breath.stepElapsed);
  const orbScale =
    !breath.active
      ? 1
      : currentStep.phase === 'inhale'
        ? 1.28
        : currentStep.phase === 'hold'
          ? 1.28
          : 0.86;

  const formatMMSS = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={L('مختبر السكينة والخشوع', 'Studio Sakinah & Khushu', 'Sakinah & Khushu Sanctuary')}
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center mishkah-modal-backdrop safe-modal-inset p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <LiquidGlassSurface
        layerOrder={3}
        radiusPx={28}
        className="w-full max-w-2xl mobile-sheet-frame mishkah-sheet-enter flex flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] text-white"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400/30 to-cyan-500/30 border border-emerald-300/30 flex items-center justify-center">
              <Headphones className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">
                {L('مختبر السكينة والخشوع', 'Studio Sakinah & Khushu', 'Sakinah & Khushu Sanctuary')}
              </h2>
              <p className="text-xs text-white/60">
                {L(
                  'أصوات طبيعية بلا إنترنت • تنفس إيماني • محراب تركيز',
                  'Sons hors-ligne • Respiration • Sanctuaire',
                  'Offline Soundscapes • Breathing • Focus Sanctuary'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex gap-1.5 px-4 pt-3 pb-2 border-b border-white/10">
          {[
            { id: 'mixer' as const, icon: Volume2, ar: 'خلاط السكينة', fr: 'Mixeur', en: 'Soundscapes' },
            { id: 'breathing' as const, icon: Wind, ar: 'تنفس إيماني', fr: 'Respiration', en: 'Breathing' },
            { id: 'khushu' as const, icon: MoonStar, ar: 'محراب الخشوع', fr: 'Sanctuaire', en: 'Khushu Mode' },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  audioEngine.playSoftUiTap(false);
                  setTab(item.id);
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl text-xs sm:text-sm font-semibold transition ${
                  active
                    ? 'bg-emerald-500/25 border border-emerald-300/40 text-emerald-100 shadow-lg'
                    : 'bg-white/5 border border-transparent text-white/65 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{L(item.ar, item.fr, item.en)}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto mobile-sheet-scroll mobile-modal-scroll-pad p-4 sm:p-5 space-y-4">
          {tab === 'mixer' && (
            <>
              {/* Master Play + Sleep Timer Bar */}
              <div className="rounded-2xl bg-gradient-to-br from-emerald-500/15 via-cyan-500/10 to-transparent border border-white/15 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => sakinahAudioEngine.togglePlay()}
                    aria-label={
                      audioState.playing
                        ? L('إيقاف مؤقت', 'Pause', 'Pause')
                        : L('تشغيل', 'Lire', 'Play')
                    }
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center transition shadow-lg ${
                      audioState.playing
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    {audioState.playing ? (
                      <Pause className="w-5 h-5" />
                    ) : (
                      <Play className="w-5 h-5" />
                    )}
                  </button>
                  <div>
                    <div className="text-sm font-bold">
                      {audioState.playing
                        ? L('السكينة تعمل الآن في الخلفية', 'Ambiance active', 'Soundscape Active')
                        : L('اضغط لتشغيل أجواء السكينة', 'Lancer l’ambiance', 'Tap to Start Soundscape')}
                    </div>
                    <div className="text-xs text-white/60">
                      {audioState.sleepRemainingSec > 0
                        ? `${L('إيقاف تلقائي بعد', 'Arrêt dans', 'Sleep timer')}: ${formatMMSS(audioState.sleepRemainingSec)}`
                        : L(
                            'يعمل 100% بدون إنترنت مع التلاوة أو الذكر',
                            '100% hors-ligne',
                            '100% offline procedural audio'
                          )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <Timer className="w-4 h-4 text-emerald-300" />
                  {[15, 30, 45, 60].map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => sakinahAudioEngine.setSleepTimer(min)}
                      className="px-2.5 py-1 rounded-xl text-xs font-medium bg-white/10 hover:bg-emerald-500/30 border border-white/10 transition"
                    >
                      {min}m
                    </button>
                  ))}
                  {audioState.sleepRemainingSec > 0 && (
                    <button
                      type="button"
                      onClick={() => sakinahAudioEngine.setSleepTimer(null)}
                      className="px-2 py-1 rounded-xl text-xs bg-rose-500/20 text-rose-200 border border-rose-400/30"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Presets */}
              <div>
                <div className="text-xs font-semibold text-white/60 mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  {L('خلطات سكينة جاهزة بضغطة واحدة', 'Mixages rapides', 'One-Tap Presets')}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {SOUNDSCAPE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => sakinahAudioEngine.applyPreset(preset)}
                      className="text-start px-3.5 py-2.5 rounded-2xl bg-white/8 hover:bg-white/15 border border-white/10 transition"
                    >
                      <div className="text-xs sm:text-sm font-semibold text-white">
                        {L(preset.ar, preset.fr, preset.en)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Individual Channel Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SOUND_CHANNELS.map((ch) => {
                  const lvl = audioState.levels[ch.id as SoundChannelId] || 0;
                  const pct = Math.round(lvl * 100);
                  return (
                    <div
                      key={ch.id}
                      className={`rounded-2xl p-3.5 border transition ${
                        pct > 0
                          ? 'bg-white/12 border-emerald-300/35'
                          : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                          <span>{ch.emoji}</span>
                          <span>{L(ch.ar, ch.fr, ch.en)}</span>
                        </div>
                        <span className="text-xs font-mono text-emerald-200">{pct}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={pct}
                        aria-label={L(ch.ar, ch.fr, ch.en)}
                        onChange={(e) =>
                          sakinahAudioEngine.setChannelLevel(
                            ch.id,
                            Number(e.target.value) / 100
                          )
                        }
                        className="w-full accent-emerald-400 cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Master Volume */}
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 flex items-center gap-3">
                <Volume2 className="w-4 h-4 text-white/70 shrink-0" />
                <span className="text-xs text-white/70 shrink-0">
                  {L('الصوت العام', 'Volume général', 'Master Volume')}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(audioState.masterVolume * 100)}
                  aria-label={L('الصوت العام', 'Volume général', 'Master Volume')}
                  onChange={(e) =>
                    sakinahAudioEngine.setMasterVolume(Number(e.target.value) / 100)
                  }
                  className="flex-1 accent-amber-400 cursor-pointer"
                />
                <span className="text-xs font-mono w-9 text-end">
                  {Math.round(audioState.masterVolume * 100)}%
                </span>
              </div>
            </>
          )}

          {tab === 'breathing' && (
            <div className="flex flex-col items-center text-center py-2 space-y-5">
              {/* Pattern Selector */}
              <div className="flex flex-wrap justify-center gap-2">
                {(Object.keys(BREATHING_PATTERNS) as BreathingPatternId[]).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => dispatchBreath({ type: 'setPattern', patternId: pid })}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      breath.patternId === pid
                        ? 'bg-cyan-500/25 border-cyan-300/50 text-cyan-100'
                        : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                    }`}
                  >
                    {L(
                      BREATHING_PATTERNS[pid].ar,
                      BREATHING_PATTERNS[pid].fr,
                      BREATHING_PATTERNS[pid].en
                    )}
                  </button>
                ))}
              </div>

              {/* Glowing Breathing Orb */}
              <div className="relative w-56 h-56 flex items-center justify-center my-2">
                <div
                  className="absolute inset-4 rounded-full bg-gradient-to-br from-emerald-400/35 via-cyan-400/25 to-indigo-500/35 blur-2xl transition-transform duration-1000 ease-in-out"
                  style={{ transform: `scale(${orbScale})` }}
                />
                <div
                  className="mishkah-liquid-pill relative w-40 h-40 rounded-full border-2 border-emerald-300/50 bg-gradient-to-br from-emerald-500/20 to-cyan-600/20 flex flex-col items-center justify-center shadow-[0_0_50px_rgba(16,185,129,0.3)] transition-transform duration-1000 ease-in-out"
                  style={{ transform: `scale(${orbScale})` }}
                >
                  <div dir="ltr" className="text-2xl font-bold font-mono tabular-nums text-emerald-100">
                    {breath.active ? stepRemaining : '•'}
                  </div>
                  <div className="text-xs font-semibold text-white/90 mt-1">
                    {breath.active
                      ? L(currentStep.labelAr, currentStep.labelFr, currentStep.labelEn)
                      : L('جاهز للسكينة', 'Prêt', 'Ready')}
                  </div>
                </div>
              </div>

              {/* Synchronized Dhikr */}
              <div className="px-5 py-3 rounded-2xl bg-white/8 border border-white/15 max-w-md">
                <div className="text-xl sm:text-2xl font-bold text-amber-200 leading-relaxed">
                  {currentStep.dhikr}
                </div>
                <div className="text-xs text-white/60 mt-1">
                  {L(
                    `دورات السكينة المكتملة: ${breath.cycles}`,
                    `Cycles complétés : ${breath.cycles}`,
                    `Completed cycles: ${breath.cycles}`
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playSoftUiTap(false);
                    dispatchBreath({ type: 'toggle' });
                  }}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-bold text-sm shadow-lg hover:brightness-110 transition flex items-center gap-2"
                >
                  {breath.active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {breath.active
                    ? L('إيقاف مؤقت', 'Pause', 'Pause')
                    : L('ابدأ جلسة التنفس الإيماني', 'Commencer', 'Start Breathing Session')}
                </button>
                <button
                  type="button"
                  onClick={() => dispatchBreath({ type: 'reset' })}
                  className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 transition"
                  aria-label={L('إعادة ضبط', 'Réinitialiser', 'Reset')}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {tab === 'khushu' && (
            <div className="space-y-4 text-center py-1">
              {/* Rotating Serenity Verse */}
              <div className="rounded-3xl bg-gradient-to-br from-amber-500/15 via-emerald-500/10 to-indigo-500/15 border border-amber-300/25 p-5">
                <div className="text-lg sm:text-2xl font-bold text-amber-100 leading-loose">
                  {KHUSHU_VERSES[verseIdx].arabic}
                </div>
                <div className="text-xs text-amber-200/70 mt-1">
                  {KHUSHU_VERSES[verseIdx].ref}
                </div>
              </div>

              {/* Focus Countdown */}
              <div className="rounded-3xl bg-white/6 border border-white/12 p-5 space-y-4">
                <div className="flex justify-center gap-2">
                  {[10, 15, 25, 45].map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => {
                        setKhushuMinutes(min);
                        setKhushuRemainingSec(min * 60);
                        setKhushuRunning(false);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                        khushuMinutes === min
                          ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                          : 'bg-white/5 border-white/10 text-white/70'
                      }`}
                    >
                      {min} {L('دقيقة', 'min', 'min')}
                    </button>
                  ))}
                </div>

                <div dir="ltr" className="text-5xl font-bold font-mono tabular-nums tracking-wider text-white">
                  {formatMMSS(khushuRemainingSec)}
                </div>

                <div className="flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (!khushuRunning && khushuRemainingSec <= 0) {
                        setKhushuRemainingSec(khushuMinutes * 60);
                      }
                      setKhushuRunning((r) => !r);
                    }}
                    className="px-6 py-2.5 rounded-2xl bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg"
                  >
                    {khushuRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {khushuRunning
                      ? L('إيقاف', 'Pause', 'Pause')
                      : L('ابدأ خلوة الخشوع', 'Démarrer', 'Start Khushu Session')}
                  </button>
                  <button
                    type="button"
                    aria-label={L('إعادة ضبط', 'Réinitialiser', 'Reset')}
                    onClick={() => {
                      setKhushuRunning(false);
                      setKhushuRemainingSec(khushuMinutes * 60);
                    }}
                    className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quiet Tap Tasbih inside Sanctuary */}
              <button
                type="button"
                onClick={() => {
                  audioEngine.playSoftUiTap(false);
                  setKhushuTasbih((c) => c + 1);
                }}
                className="w-full rounded-3xl bg-gradient-to-r from-emerald-500/20 to-teal-500/20 hover:from-emerald-500/30 hover:to-teal-500/30 border border-emerald-300/30 p-4 flex items-center justify-between transition active:scale-[0.99]"
              >
                <div className="flex items-center gap-3 text-start">
                  <Flame className="w-6 h-6 text-emerald-300" />
                  <div>
                    <div className="text-sm font-bold text-white">
                      {L('مسبحة الخشوع الصامتة', 'Tasbih silencieux', 'Silent Sanctuary Tasbih')}
                    </div>
                    <div className="text-xs text-white/60">
                      {L('اضغط في أي مكان هنا للتسبيح بهدوء', 'Touchez pour compter', 'Tap anywhere here to count gently')}
                    </div>
                  </div>
                </div>
                <div className="text-3xl font-bold font-mono text-emerald-200 px-3">
                  {khushuTasbih}
                </div>
              </button>
            </div>
          )}
        </div>
      </LiquidGlassSurface>
    </div>
  );
});
