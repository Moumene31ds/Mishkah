'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { BellOff, CheckCircle2, Clock, MoonStar, VolumeX, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';
import type { FivePrayerKey } from '@/lib/offlineStore';

export interface AdhanWakeEvent {
  id: string;
  prayerKey: FivePrayerKey;
  prayerName: string;
  clockTime: string;
  hijriDate: string;
  cityName: string;
  muezzinName?: string;
}

interface AdhanWakeOverlayProps {
  event: AdhanWakeEvent | null;
  snoozeMinutes: number;
  onMarkPrayed: (prayerKey: FivePrayerKey) => void;
  onSnooze: (minutes: number) => void;
  onMosqueQuiet: () => void;
  onDismiss: () => void;
}

export const AdhanWakeOverlay = React.memo(function AdhanWakeOverlay({
  event,
  snoozeMinutes,
  onMarkPrayed,
  onSnooze,
  onMosqueQuiet,
  onDismiss,
}: AdhanWakeOverlayProps) {
  const { L } = useI18n();
  const isLight = useIsLightMode();

  useEffect(() => {
    if (!event) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [event, onDismiss]);

  return (
    <AnimatePresence>
      {event && (
        <m.div
          key={event.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          role="dialog"
          aria-modal="true"
          aria-label={event.prayerName}
          className={`mishkah-surface-adaptive fixed inset-0 z-[125] safe-area-shell overflow-y-auto flex flex-col items-center justify-between px-6 py-10 backdrop-blur-md select-none ${
            isLight
              ? 'bg-gradient-to-b from-[#fffbeb]/95 via-[#f0fdf4]/94 to-[#f1f5f9]/96 text-slate-900'
              : 'bg-gradient-to-b from-[#040712]/97 via-[#0a1224]/96 to-[#050810]/98 text-white'
          }`}
        >
          {/* Top bar */}
          <div className="w-full max-w-md flex items-center justify-between">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200 text-xs font-bold">
              <MoonStar className="w-3.5 h-3.5 animate-pulse" />
              <span>{event.cityName}</span>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={L({
                ar: 'إغلاق',
                en: 'Close',
                fr: 'Fermer',
                tr: 'Kapat',
                id: 'Tutup',
                ur: 'بند کریں',
              })}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Center pulsing orb & prayer clock */}
          <div className="flex flex-col items-center text-center my-auto py-6">
            <div className="relative mb-6 flex items-center justify-center">
              <span className="absolute w-44 h-44 rounded-full border border-amber-300/20 animate-ping" />
              <span className="absolute w-36 h-36 rounded-full border border-emerald-300/25 animate-pulse" />
              <div className="relative w-28 h-28 rounded-full bg-gradient-to-br from-amber-300/30 via-amber-500/20 to-emerald-400/25 border border-amber-200/45 shadow-[0_0_60px_rgba(251,191,36,0.35)] flex items-center justify-center">
                <MoonStar className="w-12 h-12 text-amber-200 drop-shadow-[0_0_16px_rgba(251,191,36,0.7)]" />
              </div>
            </div>

            <div className="text-xs uppercase tracking-widest text-amber-200/80 font-semibold mb-1">
              {L({
                ar: 'حان الآن موعد الأذان',
                en: 'Time for Prayer',
                fr: 'Heure de la Prière',
                tr: 'Ezan Vakti Girdi',
                id: 'Waktunya Sholat',
                ur: 'نماز کا وقت ہو گیا',
              })}
            </div>
            <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-white mb-2">
              {event.prayerName}
            </h2>
            <div className="text-3xl font-mono font-bold text-amber-300 tracking-wider mb-2">
              {event.clockTime}
            </div>
            <div className="text-xs text-white/70">{event.hijriDate}</div>
            {event.muezzinName && (
              <div className="mt-3 px-3 py-1 rounded-full bg-white/8 border border-white/15 text-[11px] text-emerald-200">
                {event.muezzinName}
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="w-full max-w-md space-y-3">
            <button
              type="button"
              onClick={() => onMarkPrayed(event.prayerKey)}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-black text-base shadow-[0_12px_35px_rgba(16,185,129,0.4)] active:scale-[0.98] transition flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {L({
                  ar: 'صليتُ — تقبّل الله ✓',
                  en: 'I Prayed — Mark Done ✓',
                  fr: 'Priée — Valider ✓',
                  tr: 'Namazı Kıldım ✓',
                  id: 'Sudah Sholat ✓',
                  ur: 'نماز ادا کی ✓',
                })}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onSnooze(snoozeMinutes)}
                className="py-3.5 px-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-bold text-amber-100 active:scale-[0.98] transition flex items-center justify-center gap-2"
              >
                <Clock className="w-4 h-4 text-amber-300" />
                <span>
                  {L({
                    ar: `غفوة ${snoozeMinutes} د`,
                    en: `Snooze ${snoozeMinutes}m`,
                    fr: `+${snoozeMinutes} min`,
                    tr: `Ertele ${snoozeMinutes}dk`,
                    id: `Tunda ${snoozeMinutes}m`,
                    ur: `${snoozeMinutes} منٹ بعد`,
                  })}
                </span>
              </button>

              <button
                type="button"
                onClick={onMosqueQuiet}
                className="py-3.5 px-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-bold text-sky-100 active:scale-[0.98] transition flex items-center justify-center gap-2"
              >
                <BellOff className="w-4 h-4 text-sky-300" />
                <span>
                  {L({
                    ar: 'سكون المسجد ٢٥د',
                    en: 'Mosque Quiet 25m',
                    fr: 'Silence 25 min',
                    tr: 'Cami Sessiz 25dk',
                    id: 'Senyap 25m',
                    ur: 'مسجد خاموشی 25م',
                  })}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              className="w-full py-3 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-bold text-rose-200 transition flex items-center justify-center gap-2"
            >
              <VolumeX className="w-4 h-4" />
              <span>
                {L({
                  ar: 'إيقاف صوت الأذان وإغلاق',
                  en: 'Stop Adhan & Dismiss',
                  fr: 'Arrêter l’Adhan',
                  tr: 'Ezanı Durdur ve Kapat',
                  id: 'Hentikan Adzan & Tutup',
                  ur: 'اذان روکیں اور بند کریں',
                })}
              </span>
            </button>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
});
