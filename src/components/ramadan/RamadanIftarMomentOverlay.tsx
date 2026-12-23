'use client';

import React, { useState } from 'react';
import { Check, Copy, MoonStar, ScrollText, X } from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';
import type { PrayerScheduleSnapshot } from '@/lib/prayerEngine';
import {
  computeFastingJourneyPhase,
  type RamadanEditionState,
  type RamadanHubTab,
} from '@/lib/ramadanEngine';
import { RAMADAN_ESSENTIAL_DUAS } from '@/data/ramadanData';

interface RamadanIftarMomentOverlayProps {
  schedule: PrayerScheduleSnapshot;
  ramadanState: RamadanEditionState;
  forcePreview: boolean;
  onClosePreview: () => void;
  onOpenHub: (tab: RamadanHubTab) => void;
}

export const RamadanIftarMomentOverlay = React.memo(function RamadanIftarMomentOverlay({
  schedule,
  ramadanState,
  forcePreview,
  onClosePreview,
  onOpenHub,
}: RamadanIftarMomentOverlayProps) {
  const { locale, dir } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [dismissedDateKey, setDismissedDateKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const phase = computeFastingJourneyPhase({
    isFastingWindow: schedule.ramadanFasting.isFastingWindow,
    fajrMs: schedule.prayers.fajr.getTime(),
    maghribMs: schedule.prayers.maghrib.getTime(),
    nowMs: schedule.timestamp,
  });

  const todayKey = new Date(schedule.timestamp).toISOString().slice(0, 10);
  const isAutoWindow =
    schedule.ramadanFasting.isFastingWindow &&
    phase.minutesToMaghrib <= (ramadanState.preIftarAlertMinutes || 15) &&
    phase.minutesToMaghrib >= 0 &&
    dismissedDateKey !== todayKey;

  if (!forcePreview && !isAutoWindow) return null;

  const iftarDua = RAMADAN_ESSENTIAL_DUAS.find((d) => d.id === 'iftar') ?? RAMADAN_ESSENTIAL_DUAS[0];

  const handleCopy = () => {
    audioEngine.playSoftUiTap(false);
    try {
      void navigator.clipboard?.writeText(iftarDua.arabic);
    } catch {
      // ignore
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDismiss = () => {
    audioEngine.playSoftUiTap(false);
    if (forcePreview) {
      onClosePreview();
    } else {
      setDismissedDateKey(todayKey);
    }
  };

  return (
    <div
      dir={dir}
      className="fixed bottom-24 sm:bottom-8 inset-x-3 sm:inset-x-auto sm:end-6 sm:max-w-md z-[65] pointer-events-auto"
    >
      <LiquidGlassSurface
        radiusPx={24}
        layerOrder={3}
        className={`p-4 border ramadan-gold-border shadow-2xl space-y-2.5 relative overflow-hidden ${
          isLight
            ? 'bg-gradient-to-br from-amber-50/95 via-white/95 to-emerald-50/90 text-slate-900'
            : 'bg-gradient-to-br from-amber-950/90 via-slate-950/88 to-emerald-950/85 text-white'
        }`}
      >
        <div className="ramadan-shimmer-bar absolute inset-x-0 top-0 h-[2px]" />

        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                isLight
                  ? 'bg-amber-200/70 border-amber-500/45'
                  : 'bg-amber-400/25 border-amber-300/50'
              }`}
            >
              <MoonStar className={`w-4 h-4 ${isLight ? 'text-amber-800' : 'text-amber-300'}`} />
            </span>
            <div>
              <p className={`text-[11px] font-black ${isLight ? 'text-amber-800' : 'text-amber-200'}`}>
                {L('الساعة الذهبية قبيل الإفطار', 'Moment Doré avant l’Iftar', 'Golden Pre-Iftar Moment')}
              </p>
              <p className={`font-mono text-xs font-black ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>
                {schedule.ramadanFasting.formattedCountdown}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={L('إغلاق', 'Fermer', 'Dismiss')}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition ${
              isLight
                ? 'bg-slate-900/5 hover:bg-slate-900/10 text-slate-700'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className={`font-serif text-base leading-relaxed ${isLight ? 'text-slate-900' : 'text-amber-50'}`}>
          {iftarDua.arabic}
        </p>
        {!isAr && (
          <p className={`text-[11px] leading-relaxed ${isLight ? 'text-slate-600' : 'text-white/75'}`}>
            {isFr ? iftarDua.fr : iftarDua.en}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-[11px] font-bold transition ${
              isLight
                ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-600/40 text-amber-950'
                : 'bg-amber-400/20 hover:bg-amber-400/30 border-amber-300/45 text-amber-100'
            }`}
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copied ? L('تم النسخ', 'Copié', 'Copied') : L('نسخ الدعاء', 'Copier', 'Copy Dua')}
          </button>
          <button
            type="button"
            onClick={() => {
              onClosePreview();
              onOpenHub('duas');
            }}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-[11px] font-bold transition ${
              isLight
                ? 'bg-white/85 hover:bg-slate-100 border-slate-300 text-slate-800'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
            }`}
          >
            <ScrollText className="w-3 h-3" />
            {L('خزنة الأدعية', 'Duas', 'Dua Vault')}
          </button>
        </div>
      </LiquidGlassSurface>
    </div>
  );
});
