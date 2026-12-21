'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, RotateCcw, Sparkles, Volume1, Volume2, VolumeX } from 'lucide-react';
import { useLiquidGlass } from '@/components/LiquidGlassProvider';
import { audioEngine, type TasbihSoundMode } from '@/lib/audioEngine';
import { setSetting } from '@/lib/offlineStore';
import {
  formatClockAr,
  formatCountdown,
  formatLocalizedHijriDate,
  getLocalizedPhaseLabel,
  getLocalizedPrayerName,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';
import { useLiveSecond } from '@/lib/liveClock';
import { useIsLightMode } from '@/lib/motionSystem';

const TASBIH_PHRASES = [
  { id: 'subhan', label: 'سبحان الله', target: 33 },
  { id: 'hamd', label: 'الحمد لله', target: 33 },
  { id: 'akbar', label: 'الله أكبر', target: 34 },
  { id: 'istighfar', label: 'أستغفر الله العظيم', target: 100 },
  { id: 'afw', label: 'اللهم إنك عفو تحب العفو فاعف عنا', target: 33 },
];

function resolvePostSalahChainStage(stepInHundred: number, locale: string) {
  if (stepInHundred < 33) {
    return {
      stageIdx: 1,
      arabic: 'سُبْحَانَ اللَّهِ',
      translation: locale === 'fr' ? 'Gloire à Allah (Étape 1/4)' : 'Glory be to Allah (1/4)',
      stageCurrent: stepInHundred,
      stageTarget: 33,
    };
  }
  if (stepInHundred < 66) {
    return {
      stageIdx: 2,
      arabic: 'الْحَمْدُ لِلَّهِ',
      translation: locale === 'fr' ? 'Louange à Allah (Étape 2/4)' : 'All Praise to Allah (2/4)',
      stageCurrent: stepInHundred - 33,
      stageTarget: 33,
    };
  }
  if (stepInHundred < 99) {
    return {
      stageIdx: 3,
      arabic: 'اللَّهُ أَكْبَرُ',
      translation: locale === 'fr' ? 'Allah est le Plus Grand (Étape 3/4)' : 'Allah is Greatest (3/4)',
      stageCurrent: stepInHundred - 66,
      stageTarget: 33,
    };
  }
  return {
    stageIdx: 4,
    arabic: 'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ (ختم ١٠٠)',
    translation: locale === 'fr' ? 'Sceau des 100 — Unicité absolue (4/4)' : 'Seal of 100 — Tawhid (4/4)',
    stageCurrent: 0,
    stageTarget: 1,
  };
}

interface FluidHorizonLensProps {
  schedule: PrayerScheduleSnapshot;
  mounted?: boolean;
  tasbihCount: number;
  dailyTasbihTotal?: number;
  customPhrases?: Array<{ id: string; label: string; target: number }>;
  externalPhraseSelection?: { label: string; seq: number } | null;
  onIncrementTasbih: () => void;
  onResetTasbih: () => void;
  onTasbihProgressChange?: (progress: number, active: boolean) => void;
  compactCover?: boolean;
}

export const FluidHorizonLens = React.memo(function FluidHorizonLens({
  schedule,
  mounted = true,
  tasbihCount,
  dailyTasbihTotal = 0,
  customPhrases = [],
  externalPhraseSelection = null,
  onIncrementTasbih,
  onResetTasbih,
  onTasbihProgressChange,
  compactCover = false,
}: FluidHorizonLensProps) {
  const lensRef = useRef<HTMLDivElement | null>(null);
  const {
    liteMode,
    webglContextLost,
    glassMode,
    registerLensElement,
    lensHoverRef,
    triggerShockwave,
    triggerCrescentMerge,
  } = useLiquidGlass();
  const useCssGlass = liteMode || webglContextLost;
  const { locale, t } = useI18n();
  const isLight = useIsLightMode();

  const [phraseIdx, setPhraseIdx] = useState(0);
  const [chain100Mode, setChain100Mode] = useState(false);
  const [chainStep, setChainStep] = useState(0);
  const [cssRipples, setCssRipples] = useState<number[]>([]);
  const [showFastingTimer, setShowFastingTimer] = useState(false);
  // SSR-safe initial value to avoid React 19 hydration mismatches
  const [tasbihSoundMode, setTasbihSoundMode] = useState<TasbihSoundMode>('olive_wood');
  const [soundModeNotice, setSoundModeNotice] = useState<string | null>(null);
  const soundNoticeTimerRef = useRef<number | null>(null);
  const rippleSeqRef = useRef(0);
  const rippleTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const lastAppliedSeqRef = useRef<number | null>(null);

  useEffect(() => {
    const initialMode = audioEngine.getTasbihSoundMode();
    setTasbihSoundMode((prev) => (prev === initialMode ? prev : initialMode));
    const unsub = audioEngine.subscribe(() => {
      const nextMode = audioEngine.getTasbihSoundMode();
      setTasbihSoundMode((prev) => (prev === nextMode ? prev : nextMode));
    });
    const timers = rippleTimersRef.current;
    return () => {
      unsub();
      if (soundNoticeTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(soundNoticeTimerRef.current);
      }
      timers.forEach((t) => globalThis.clearTimeout(t));
      timers.clear();
    };
  }, []);

  const allPhrases = useMemo(
    () => (customPhrases.length > 0 ? [...TASBIH_PHRASES, ...customPhrases] : TASBIH_PHRASES),
    [customPhrases]
  );
  const activePhrase = allPhrases[phraseIdx % allPhrases.length];

  useEffect(() => {
    if (!externalPhraseSelection) return;
    if (lastAppliedSeqRef.current === externalPhraseSelection.seq) return;
    const foundIdx = allPhrases.findIndex((p) => p.label === externalPhraseSelection.label);
    if (foundIdx >= 0) {
      lastAppliedSeqRef.current = externalPhraseSelection.seq;
      setChain100Mode(false);
      setPhraseIdx(foundIdx);
    }
  }, [externalPhraseSelection, allPhrases]);

  const chainInCycle = chainStep % 100;
  const chainStage = useMemo(
    () => resolvePostSalahChainStage(chainInCycle, locale),
    [chainInCycle, locale]
  );

  const cycleCount = chain100Mode
    ? chainStep === 0
      ? 0
      : ((chainStep - 1) % 100) + 1
    : tasbihCount === 0
      ? 0
      : ((tasbihCount - 1) % Math.max(1, activePhrase.target)) + 1;
  const effectiveTarget = chain100Mode ? 100 : Math.max(1, activePhrase.target);
  const cycleProgress = cycleCount / effectiveTarget;
  const isTasbihActive = cycleCount > 0;
  const isTasbihComplete = isTasbihActive && cycleCount >= effectiveTarget;

  useEffect(() => {
    onTasbihProgressChange?.(cycleProgress, isTasbihActive);
  }, [cycleProgress, isTasbihActive, onTasbihProgressChange]);

  useEffect(() => {
    registerLensElement(lensRef.current);
    return () => registerLensElement(null);
  }, [registerLensElement]);

  const handleCycleSoundMode = useCallback(() => {
    const order: TasbihSoundMode[] = ['olive_wood', 'aqiq_stone', 'silent'];
    const cur = audioEngine.getTasbihSoundMode();
    const next = order[(order.indexOf(cur) + 1) % order.length];
    audioEngine.setTasbihSoundMode(next);
    setTasbihSoundMode(next);
    void setSetting('tasbihSoundMode', next);
    audioEngine.playMisbahaBead(0, true, 33, next);

    const label =
      next === 'olive_wood'
        ? locale === 'fr'
          ? 'Misbaha bois d’olivier'
          : locale === 'en'
            ? 'Olive-Wood Misbaha'
            : locale === 'tr'
              ? 'Zeytin Ağacı Tesbih'
              : locale === 'id'
                ? 'Tasbih Kayu Zaitun'
                : locale === 'ur'
                  ? 'زیتون کی لکڑی کی تسبیح'
                  : 'مسبحة خشب الزيتون الطبيعي'
        : next === 'aqiq_stone'
          ? locale === 'fr'
            ? 'Misbaha pierre d’Aqîq'
            : locale === 'en'
              ? 'Yemeni Aqiq Bead'
              : locale === 'tr'
                ? 'Akik Taşı Tesbih'
                : locale === 'id'
                  ? 'Tasbih Batu Akik'
                  : locale === 'ur'
                    ? 'عقیق کی تسبیح'
                    : 'مسبحة حجر العقيق الهادئ'
          : locale === 'fr'
            ? 'Silencieux · Vibration'
            : locale === 'en'
              ? 'Silent · Haptic Only'
              : locale === 'tr'
                ? 'Sessiz · Titreşim'
                : locale === 'id'
                  ? 'Senyap · Getar'
                  : locale === 'ur'
                    ? 'خاموش · صرف ارتعاش'
                    : 'ذكر صامت · اهتزاز فقط';

    setSoundModeNotice(label);
    if (soundNoticeTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(soundNoticeTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      soundNoticeTimerRef.current = window.setTimeout(() => {
        setSoundModeNotice(null);
        soundNoticeTimerRef.current = null;
      }, 1900);
    }
  }, [locale]);

  const handleToggleChain100 = useCallback(() => {
    setChain100Mode((v) => !v);
    setChainStep(0);
  }, []);

  const handleCyclePhrase = useCallback(() => {
    if (chain100Mode) {
      setChain100Mode(false);
      setPhraseIdx(0);
    } else {
      setPhraseIdx((i) => (i + 1) % allPhrases.length);
    }
  }, [chain100Mode, allPhrases.length]);

  const handleReset = useCallback(() => {
    setChainStep(0);
    onResetTasbih();
  }, [onResetTasbih]);

  const handleLensTap = (e: React.MouseEvent<HTMLButtonElement>) => {
    const clientX = e.clientX > 0 ? e.clientX : undefined;
    const clientY = e.clientY > 0 ? e.clientY : undefined;
    triggerShockwave(clientX, clientY, 1.2);

    if (chain100Mode) {
      const nextStep = chainStep + 1;
      const mod = nextStep % 100;
      const isStageMilestone = mod === 33 || mod === 66 || mod === 99 || mod === 0;
      // Pass (chainStep + 2) when not a milestone so (chainStep + 1) % target !== 0 for any step count
      audioEngine.playMisbahaBead(chainStep, true, isStageMilestone ? 1 : chainStep + 2);
      if (mod === 0) {
        triggerCrescentMerge('#fde68a');
      }
      setChainStep(nextStep);
    } else {
      const target = Math.max(1, activePhrase.target);
      audioEngine.playMisbahaBead(tasbihCount, true, target);
      if ((tasbihCount + 1) % target === 0) {
        triggerCrescentMerge('#fde68a');
      }
    }
    onIncrementTasbih();

    if (useCssGlass) {
      const id = ++rippleSeqRef.current;
      setCssRipples((prev) => [...prev.slice(-3), id]);
      const t = globalThis.setTimeout(() => {
        rippleTimersRef.current.delete(t);
        setCssRipples((prev) => prev.filter((item) => item !== id));
      }, 850);
      rippleTimersRef.current.add(t);
    }
  };

  const liveNowMs = useLiveSecond();
  const showingFasting = schedule.ramadanFasting.active && showFastingTimer;
  const countdownText = useMemo(() => {
    if (showingFasting) {
      return schedule.ramadanFasting.formattedCountdown;
    }
    const targetDate = schedule.nextPrayer.time;
    if (targetDate instanceof Date && Number.isFinite(targetDate.getTime())) {
      return formatCountdown(Math.max(0, targetDate.getTime() - liveNowMs));
    }
    return schedule.nextPrayer.formattedCountdown;
  }, [
    showingFasting,
    schedule.ramadanFasting.formattedCountdown,
    schedule.nextPrayer.time,
    schedule.nextPrayer.formattedCountdown,
    liveNowMs,
  ]);

  const progressRatio = Math.max(0, Math.min(1, schedule.nextPrayer.progressRatio || 0));
  const progressPct = Math.round(progressRatio * 100);
  const prayerOrbitCircumference = 2 * Math.PI * 95;
  const tasbihOrbitCircumference = 2 * Math.PI * 89;
  const prayerAngleRad = progressRatio * 2 * Math.PI;
  const prayerTipX = 100 + 95 * Math.cos(prayerAngleRad);
  const prayerTipY = 100 + 95 * Math.sin(prayerAngleRad);

  return (
    <div className="relative flex flex-col items-center justify-center my-1 sm:my-2 select-none max-w-full">
      {/* Subtle Ambient Halo Aura behind the Circular Liquid Glass Orb (pure radial gradient, zero filter-blur cost) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-8 rounded-full opacity-55"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${schedule.palette.accentHex}34 0%, rgba(56, 189, 248, 0.12) 42%, transparent 70%)`,
        }}
      />

      {/* Main True Circular Optical Liquid Glass Orb (Zero Glassmorphism Frosting, Pure CSS Compositor Tap Scale) */}
      <div
        ref={lensRef}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') lensHoverRef.current = 1;
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') lensHoverRef.current = 0;
        }}
        className={`mishkah-liquid-lens mishkah-surface-adaptive relative aspect-square rounded-full flex flex-col items-center justify-between touch-manipulation active:scale-[0.988] transition-[transform,background-color,border-color,color] duration-150 ${
          compactCover
            ? 'w-[min(88vw,286px)] px-5 py-4 gap-1'
            : 'w-[clamp(312px,min(90vw,412px),392px)] px-6 py-5 sm:px-7 sm:py-6 gap-1.5'
        } ${
          useCssGlass
            ? glassMode === 'tinted'
              ? 'mishkah-liquid-lens-css-tinted'
              : 'mishkah-liquid-lens-css-clear'
            : glassMode === 'tinted'
              ? 'mishkah-liquid-lens-webgl-tinted'
              : 'mishkah-liquid-lens-webgl-clear'
        }`}
      >
        {/* Dedicated Optical Specular, Caustic Halo & Circular Astrolabe Rings (clipped cleanly inside circle, NEVER clipping text!) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full overflow-hidden pointer-events-none z-0"
        >
          {/* Rotating Ultra-Fine Prismatic Caustic Sheen (paused in Lite/CSS mode to save GPU/battery) */}
          <div
            className={`mishkah-orb-caustic-spin will-change-transform absolute -inset-2 rounded-full opacity-75 ${
              useCssGlass ? 'mishkah-orb-paused' : ''
            }`}
            style={{
              background:
                'conic-gradient(from 35deg, rgba(255,255,255,0.16) 0deg, transparent 58deg, rgba(125,211,252,0.10) 135deg, transparent 210deg, rgba(253,230,138,0.12) 290deg, rgba(255,255,255,0.16) 360deg)',
            }}
          />

          {/* Curved Top Convex Crystal Dome Reflection */}
          <div
            className="absolute top-[3%] left-1/2 -translate-x-1/2 w-[78%] h-[36%] rounded-full opacity-80"
            style={{
              background:
                'linear-gradient(175deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.08) 44%, transparent 76%)',
            }}
          />

          {/* Subtle Lower Internal Caustic Bounce */}
          <div
            className="absolute bottom-[2%] left-1/2 -translate-x-1/2 w-[74%] h-[30%] rounded-full opacity-70"
            style={{
              background: `radial-gradient(ellipse at 50% 85%, ${schedule.palette.accentHex}4d 0%, rgba(255,255,255,0.10) 44%, transparent 74%)`,
            }}
          />

          {/* Precision Concentric Astronomical & Tasbih Orbital Progress Rings */}
          <svg
            viewBox="0 0 200 200"
            className="absolute inset-0 w-full h-full"
          >
            <g transform="rotate(-90 100 100)">
              {/* Outer Prayer Horizon Track */}
              <circle
                cx="100"
                cy="100"
                r="95"
                fill="none"
                stroke={isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.11)'}
                strokeWidth="1.25"
              />
              {mounted && (
                <>
                  <circle
                    cx="100"
                    cy="100"
                    r="95"
                    fill="none"
                    stroke={isLight ? '#059669' : schedule.palette.accentHex}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeDasharray={prayerOrbitCircumference}
                    strokeDashoffset={prayerOrbitCircumference * (1 - progressRatio)}
                    opacity="0.92"
                    style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                  />
                  <circle
                    cx={prayerTipX}
                    cy={prayerTipY}
                    r="3.4"
                    fill={isLight ? '#059669' : '#ffffff'}
                    stroke={isLight ? '#ffffff' : schedule.palette.accentHex}
                    strokeWidth="1.6"
                  />
                </>
              )}

              {/* Inner Tasbih Cycle Whisper Ring */}
              <circle
                cx="100"
                cy="100"
                r="89"
                fill="none"
                stroke={isLight ? 'rgba(15,23,42,0.07)' : 'rgba(255,255,255,0.06)'}
                strokeWidth="1"
              />
              <circle
                cx="100"
                cy="100"
                r="89"
                fill="none"
                stroke={chain100Mode ? (isLight ? '#059669' : '#34d399') : isLight ? 'rgba(217,119,6,0.82)' : 'rgba(125,211,252,0.82)'}
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeDasharray={tasbihOrbitCircumference}
                strokeDashoffset={
                  tasbihOrbitCircumference * (1 - Math.max(0.02, cycleProgress))
                }
                opacity="0.88"
                style={{ transition: 'stroke-dashoffset 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </g>
          </svg>

          {/* Double-Wall Chromatic Optical Rim (Cyan/White/Amber Prism Edge) */}
          <div
            className="absolute inset-[1px] rounded-full"
            style={{
              boxShadow:
                'inset 0 2px 2.5px rgba(255,255,255,0.58), inset 0 -2px 3px rgba(255,255,255,0.22), inset 2.5px 0 8px rgba(125,211,252,0.28), inset -2.5px 0 8px rgba(253,230,138,0.28)',
            }}
          />

          {/* CSS/SVG Liquid Meniscus & Ripple Rings when WebGL is paused/lite */}
          {useCssGlass && (
            <>
              <div
                className="absolute inset-x-0 bottom-0 transition-all duration-500 ease-out"
                style={{
                  height: `${
                    isTasbihActive
                      ? Math.min(100, Math.round(cycleProgress * 100))
                      : Math.max(8, Math.round(progressRatio * 72))
                  }%`,
                  background: isTasbihComplete
                    ? `linear-gradient(180deg, ${schedule.palette.accentHex}52 0%, ${schedule.palette.accentHex}24 100%)`
                    : `linear-gradient(180deg, ${schedule.palette.accentHex}38 0%, ${schedule.palette.accentHex}12 100%)`,
                  borderTop: isTasbihComplete
                    ? 'none'
                    : `1.5px solid ${schedule.palette.accentHex}85`,
                  boxShadow: isTasbihComplete
                    ? `inset 0 0 36px ${schedule.palette.accentHex}45`
                    : `inset 0 6px 20px ${schedule.palette.accentHex}28`,
                }}
              />
              {cssRipples.map((rid) => (
                <span
                  key={rid}
                  className="absolute inset-6 rounded-full border border-white/55 animate-ping"
                />
              ))}
            </>
          )}
        </div>

        {/* Dedicated sibling Tasbih button so inner controls are never nested inside role="button" */}
        <button
          type="button"
          onClick={handleLensTap}
          aria-label={t.lens.ariaLabel}
          className="absolute inset-0 z-[1] rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80"
        />

        {/* Top Crescent & Circadian Phase Telemetry + Always-Visible Texts */}
        <TopPhaseBlock
          schedule={schedule}
          mounted={mounted}
          tasbihCount={chain100Mode ? chainStep : tasbihCount}
          cycleCount={cycleCount}
          dailyTasbihTotal={dailyTasbihTotal}
          chain100Mode={chain100Mode}
          chainStage={chainStage}
          onToggleChain100={handleToggleChain100}
          activePhraseId={activePhrase.id}
          activePhraseLabel={activePhrase.label}
          activePhraseTarget={effectiveTarget}
          progressPct={progressPct}
          showFastingTimer={showFastingTimer}
          setShowFastingTimer={setShowFastingTimer}
          onCyclePhrase={handleCyclePhrase}
          onResetTasbih={handleReset}
          tasbihSoundMode={tasbihSoundMode}
          soundModeNotice={soundModeNotice}
          onCycleSoundMode={handleCycleSoundMode}
          formattedCountdown={countdownText}
          compactCover={compactCover}
        />
      </div>
    </div>
  );
});

const TopPhaseBlock = React.memo(function TopPhaseBlock({
  schedule,
  mounted,
  tasbihCount,
  cycleCount,
  dailyTasbihTotal,
  chain100Mode,
  chainStage,
  onToggleChain100,
  activePhraseId,
  activePhraseLabel,
  activePhraseTarget,
  progressPct,
  showFastingTimer,
  setShowFastingTimer,
  onCyclePhrase,
  onResetTasbih,
  tasbihSoundMode,
  soundModeNotice,
  onCycleSoundMode,
  formattedCountdown,
  compactCover,
}: {
  schedule: PrayerScheduleSnapshot;
  mounted: boolean;
  tasbihCount: number;
  cycleCount: number;
  dailyTasbihTotal: number;
  chain100Mode: boolean;
  chainStage: ReturnType<typeof resolvePostSalahChainStage>;
  onToggleChain100: () => void;
  activePhraseId: string;
  activePhraseLabel: string;
  activePhraseTarget: number;
  progressPct: number;
  showFastingTimer: boolean;
  setShowFastingTimer: React.Dispatch<React.SetStateAction<boolean>>;
  onCyclePhrase: () => void;
  onResetTasbih: () => void;
  tasbihSoundMode: TasbihSoundMode;
  soundModeNotice: string | null;
  onCycleSoundMode: () => void;
  formattedCountdown: string;
  compactCover: boolean;
}) {
  const { locale, t } = useI18n();
  const isLight = useIsLightMode();
  const localizedPhrase = t.lens.tasbihPhrases.find((p) => p.id === activePhraseId);
  const rounds = Math.floor(tasbihCount / Math.max(1, activePhraseTarget));
  const nextPrayerName = getLocalizedPrayerName(schedule.nextPrayer.key, locale);
  const nextPrayerClock = mounted
    ? formatClockAr(schedule.nextPrayer.time, schedule.coordinates.timeZone)
    : '--:--';

  const fastingTargetLabel =
    locale === 'fr'
      ? schedule.ramadanFasting.isFastingWindow
        ? 'Jusqu’à l’Iftar (Maghrib)'
        : 'Jusqu’au Souhour (Fajr)'
      : locale === 'en'
        ? schedule.ramadanFasting.isFastingWindow
          ? 'Until Iftar (Maghrib)'
          : 'Until Suhoor (Fajr)'
        : schedule.ramadanFasting.targetLabelAr;

  const isShowingFasting = showFastingTimer && schedule.ramadanFasting.active;
  const countdownHeading = isShowingFasting
    ? fastingTargetLabel
    : `${t.lens.remainingTo} ${nextPrayerName}`;

  const displayArabic = chain100Mode
    ? chainStage.arabic
    : localizedPhrase
      ? localizedPhrase.arabic
      : activePhraseLabel;

  const displaySubTranslation = chain100Mode
    ? locale === 'ar'
      ? `المرحلة ${formatLocalizedNumber(chainStage.stageIdx, locale)}/٤ (${formatLocalizedNumber(chainStage.stageCurrent, locale)}/${formatLocalizedNumber(chainStage.stageTarget, locale)})`
      : chainStage.translation
    : localizedPhrase && locale !== 'ar'
      ? localizedPhrase.translation
      : null;

  const soundModeTitle =
    tasbihSoundMode === 'olive_wood'
      ? locale === 'fr'
        ? 'Son : Misbaha bois d’olivier naturel (toucher pour changer)'
        : locale === 'en'
          ? 'Sound: Natural Olive-Wood Misbaha (tap to switch)'
          : 'صوت المسبحة: خشب الزيتون الطبيعي (اضغط للتبديل)'
      : tasbihSoundMode === 'aqiq_stone'
        ? locale === 'fr'
          ? 'Son : Misbaha pierre d’Aqîq (toucher pour changer)'
          : locale === 'en'
            ? 'Sound: Yemeni Aqiq Stone Bead (tap to switch)'
            : 'صوت المسبحة: حجر العقيق الهادئ (اضغط للتبديل)'
        : locale === 'fr'
          ? 'Son : Silencieux · Vibration uniquement (toucher pour changer)'
          : locale === 'en'
            ? 'Sound: Silent · Haptic Only (tap to switch)'
            : 'صوت المسبحة: صامت · اهتزاز فقط (اضغط للتبديل)';

  return (
    <>
      {/* 1. Top Telemetry (Inscribed Circular Chord): Circadian Phase + Lunar Illumination + Hijri Date */}
      <div className="relative z-10 flex flex-col items-center gap-1 text-center pointer-events-none w-full max-w-[78%] pt-0.5">
        <div
          className={`inline-flex items-center justify-center flex-wrap gap-1 px-2.5 py-0.5 rounded-full border text-[10.5px] font-bold transition-colors ${
            isLight
              ? 'bg-white/82 border-slate-900/12 text-slate-900 shadow-sm'
              : 'bg-black/50 border-white/25 text-white shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
          }`}
        >
          <span
            className="w-1.5 h-1.5 rounded-full animate-pulse shrink-0"
            style={{ backgroundColor: schedule.palette.accentHex }}
          />
          <span>
            {mounted
              ? getLocalizedPhaseLabel(schedule.phase, locale, schedule.palette.labelAr)
              : t.lens.astronomicalLabel}
          </span>
          <span className={isLight ? 'text-slate-400' : 'text-white/55'}>•</span>
          <span className={`font-mono text-[10px] ${isLight ? 'text-amber-700' : 'text-amber-200'}`} dir="ltr">
            {mounted ? `${schedule.moon.illuminationPct}%` : '--%'} ☾
          </span>
        </div>

        <p
          className={`text-[11px] sm:text-xs font-bold tracking-wide px-1 leading-snug ${
            isLight
              ? 'text-slate-800'
              : 'text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.95),0_2px_12px_rgba(0,0,0,0.85)]'
          }`}
        >
          {mounted
            ? formatLocalizedHijriDate(schedule.hijri, locale)
            : t.lens.resolving}
        </p>
      </div>

      {/* 2. Center Astronomical Prayer Countdown + Exact Entry Time + Elapsed % */}
      <div className="relative z-10 flex flex-col items-center text-center my-auto pointer-events-none w-full max-w-[90%]">
        <div className="inline-flex items-center justify-center flex-wrap gap-1.5 mb-0.5">
          <span
            className={`text-xs sm:text-sm font-extrabold ${
              isLight
                ? 'text-slate-900'
                : 'text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.95),0_2px_14px_rgba(0,0,0,0.85)]'
            }`}
          >
            {mounted ? countdownHeading : t.lens.computing}
          </span>
          {mounted && !isShowingFasting && (
            <span
              dir="ltr"
              className={`px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold shadow-sm ${
                isLight
                  ? 'bg-amber-50/90 border-amber-400/50 text-amber-800'
                  : 'bg-black/48 border-amber-300/35 text-amber-200'
              }`}
            >
              {nextPrayerClock} · {progressPct}%
            </span>
          )}
        </div>

        <div
          dir="ltr"
          className={`font-mono tabular-nums leading-none font-extrabold tracking-tight ${
            isLight
              ? 'text-slate-950'
              : 'text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.95),0_4px_24px_rgba(0,0,0,0.85)]'
          } ${
            compactCover
              ? 'text-[1.7rem]'
              : 'text-[clamp(1.75rem,6.2vw,2.55rem)]'
          }`}
        >
          {mounted ? formattedCountdown : '--:--:--'}
        </div>

        {schedule.ramadanFasting.active && (
          <button
            type="button"
            data-no-tasbih="true"
            onClick={() => setShowFastingTimer((v) => !v)}
            className={`pointer-events-auto mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 min-h-[26px] rounded-full border text-[10px] font-bold shadow-md transition ${
              isLight
                ? 'bg-amber-100/90 hover:bg-amber-200 border-amber-500/45 text-amber-900'
                : 'bg-amber-500/25 hover:bg-amber-500/35 border-amber-300/45 text-amber-100'
            }`}
          >
            <Sparkles className="w-3 h-3 shrink-0" />
            <span>
              {showFastingTimer
                ? `${t.lens.showPrayerCountdown} ${nextPrayerName}`
                : fastingTargetLabel}
            </span>
          </button>
        )}
      </div>

      {/* 3. Bottom Interactive Tasbih (Inscribed Lower Chord) — Full Unclipped Phrase & Counter */}
      <div className="relative z-10 w-full max-w-[82%] flex flex-col items-center gap-1 pointer-events-none pb-1">
        <div className="flex items-center justify-center flex-wrap gap-1 w-full">
          <button
            type="button"
            data-no-tasbih="true"
            onClick={onCyclePhrase}
            className={`pointer-events-auto inline-flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-extrabold border transition max-w-[205px] sm:max-w-[240px] min-h-[28px] py-1 px-2.5 rounded-2xl shadow-sm touch-manipulation ${
              isLight
                ? 'text-amber-900 bg-white/88 hover:bg-white border-slate-900/14'
                : 'text-amber-100 hover:text-white bg-black/50 hover:bg-black/65 border-white/25'
            }`}
            title={t.lens.switchPhraseTitle}
          >
            <span className="whitespace-normal text-center leading-tight break-words">
              {displayArabic}
            </span>
            <RefreshCw className={`w-3 h-3 shrink-0 ${isLight ? 'text-amber-600' : 'text-amber-300'}`} />
          </button>

          <button
            type="button"
            data-no-tasbih="true"
            onClick={onToggleChain100}
            className={`pointer-events-auto px-2 py-0.5 min-h-[28px] rounded-full text-[10px] font-extrabold border transition shrink-0 touch-manipulation ${
              chain100Mode
                ? isLight
                  ? 'bg-emerald-600 border-emerald-700 text-white shadow-sm'
                  : 'bg-emerald-500/40 border-emerald-300/70 text-emerald-50 shadow-sm'
                : isLight
                  ? 'bg-white/85 hover:bg-white border-slate-900/14 text-slate-800'
                  : 'bg-black/48 hover:bg-black/62 border-white/25 text-white'
            }`}
            title={
              locale === 'fr'
                ? 'Tasbih post-prière 100× (33+33+33+1)'
                : locale === 'en'
                  ? 'Sunnah Post-Salah 100× Chain (33+33+33+1)'
                  : 'تسبيح ختم الصلاة المتسلسل (٣٣ + ٣٣ + ٣٣ + ١ = ١٠٠)'
            }
          >
            {locale === 'ar' ? '١٠٠×' : '100×'}
          </button>
        </div>

        {soundModeNotice ? (
          <span
            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold text-center max-w-[90%] leading-tight shadow-sm ${
              isLight
                ? 'bg-amber-100 border-amber-400/60 text-amber-900'
                : 'bg-amber-500/30 border-amber-300/50 text-amber-50'
            }`}
          >
            {soundModeNotice}
          </span>
        ) : displaySubTranslation ? (
          <span
            className={`text-[10px] font-semibold text-center max-w-[90%] leading-tight px-1 ${
              isLight
                ? 'text-emerald-800'
                : 'text-emerald-100 [text-shadow:0_1px_4px_rgba(0,0,0,0.95)]'
            }`}
          >
            {displaySubTranslation}
          </span>
        ) : null}

        <div className="flex items-center gap-1.5 flex-wrap justify-center max-w-[94%]">
          <span
            className={`text-[10.5px] font-bold ${
              isLight
                ? 'text-slate-800'
                : 'text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.95)]'
            }`}
          >
            {mounted && dailyTasbihTotal > 0
              ? `${t.lens.todayTotal} ${formatLocalizedNumber(dailyTasbihTotal, locale)}`
              : t.lens.tapToTasbih}
          </span>
          <span
            dir="ltr"
            className={`font-mono tabular-nums px-2 py-0.5 rounded-full border text-[11px] font-extrabold shadow-sm ${
              isLight
                ? 'bg-white/90 border-slate-900/14 text-slate-900'
                : 'bg-black/55 border-white/25 text-white'
            }`}
          >
            {cycleCount} / {activePhraseTarget}
          </span>
          {rounds > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full border text-[10px] font-extrabold ${
                isLight
                  ? 'bg-amber-100 border-amber-400/60 text-amber-900'
                  : 'bg-amber-400/30 border-amber-300/55 text-amber-100'
              }`}
            >
              {rounds}×
            </span>
          )}
          <button
            type="button"
            data-no-tasbih="true"
            onClick={onCycleSoundMode}
            title={soundModeTitle}
            aria-label={soundModeTitle}
            className={`pointer-events-auto w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-full active:scale-90 border transition touch-manipulation ${
              tasbihSoundMode === 'silent'
                ? isLight
                  ? 'bg-slate-200/85 border-slate-300 text-slate-600 hover:text-slate-900'
                  : 'bg-slate-900/70 border-white/20 text-white/65 hover:text-white'
                : tasbihSoundMode === 'aqiq_stone'
                  ? isLight
                    ? 'bg-amber-100 border-amber-400/60 text-amber-800 hover:bg-amber-200'
                    : 'bg-amber-500/30 border-amber-300/55 text-amber-100 hover:bg-amber-500/40'
                  : isLight
                    ? 'bg-white/88 hover:bg-white border-slate-900/14 text-emerald-700'
                    : 'bg-black/52 hover:bg-black/70 border-white/25 text-emerald-200'
            }`}
          >
            {tasbihSoundMode === 'silent' ? (
              <VolumeX className="w-3 h-3" />
            ) : tasbihSoundMode === 'aqiq_stone' ? (
              <Volume1 className="w-3 h-3" />
            ) : (
              <Volume2 className="w-3 h-3" />
            )}
          </button>
          <button
            type="button"
            data-no-tasbih="true"
            onClick={onResetTasbih}
            aria-label={t.lens.resetTasbihAria}
            className={`pointer-events-auto w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-full active:scale-90 border transition touch-manipulation ${
              isLight
                ? 'bg-white/88 hover:bg-white text-slate-800 border-slate-900/14'
                : 'bg-black/52 hover:bg-black/70 text-white border-white/25'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>
    </>
  );
});
