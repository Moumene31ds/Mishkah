'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  BellOff,
  BookHeart,
  CheckCircle2,
  Clock,
  MoonStar,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';
import type { FivePrayerKey } from '@/lib/offlineStore';
import { audioEngine } from '@/lib/audioEngine';
import {
  ADHAN_FAJR_PHRASES,
  ADHAN_STANDARD_PHRASES,
  computeIqamaCountdown,
  getActiveAdhanPhrase,
  POST_ADHAN_DUA,
} from '@/lib/adhanCeremonyEngine';

export interface AdhanWakeEvent {
  id: string;
  prayerKey: FivePrayerKey;
  prayerName: string;
  clockTime: string;
  hijriDate: string;
  cityName: string;
  muezzinName?: string;
  iqamaMinutes?: number;
  startedAtMs?: number;
  isFajr?: boolean;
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
  const { locale, L } = useI18n();
  const isLight = useIsLightMode();
  const [ceremonyView, setCeremonyView] = useState<'adhan' | 'dua'>('adhan');
  const [duaRead, setDuaRead] = useState(false);
  const [selectedSnooze, setSelectedSnooze] = useState<number>(snoozeMinutes || 5);
  const [manualPhraseIdx, setManualPhraseIdx] = useState<number | null>(null);
  const [audioSnap, setAudioSnap] = useState(() => audioEngine.getState());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setSelectedSnooze(snoozeMinutes || 5);
  }, [snoozeMinutes]);

  useEffect(() => {
    if (!event) return;
    setCeremonyView('adhan');
    setDuaRead(false);
    setManualPhraseIdx(null);
    setAudioSnap(audioEngine.getState());
    setNowMs(Date.now());

    const unsub = audioEngine.subscribe(() => {
      setAudioSnap(audioEngine.getState());
    });
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      unsub();
      window.clearInterval(tick);
      window.removeEventListener('keydown', onKey);
    };
  }, [event, onDismiss]);

  const isFajr = Boolean(event?.isFajr ?? event?.prayerKey === 'fajr');
  const phraseList = isFajr ? ADHAN_FAJR_PHRASES : ADHAN_STANDARD_PHRASES;
  const activePhrase = useMemo(() => {
    if (manualPhraseIdx !== null && phraseList[manualPhraseIdx]) {
      return phraseList[manualPhraseIdx];
    }
    return getActiveAdhanPhrase(audioSnap.adhanProgressRatio || 0, isFajr);
  }, [manualPhraseIdx, phraseList, audioSnap.adhanProgressRatio, isFajr]);

  const iqamaSnapshot = useMemo(() => {
    const start = event?.startedAtMs ?? nowMs;
    const mins = event?.iqamaMinutes ?? 15;
    return computeIqamaCountdown(start, mins, nowMs);
  }, [event?.startedAtMs, event?.iqamaMinutes, nowMs]);

  const isAr = locale === 'ar' || locale === 'ur';
  const isFr = locale === 'fr';
  const phraseMuezzinText = isAr
    ? activePhrase.muezzinAr
    : isFr
      ? activePhrase.muezzinFr
      : activePhrase.muezzinEn;
  const phraseResponseText = isAr
    ? activePhrase.responseAr
    : isFr
      ? activePhrase.responseFr
      : activePhrase.responseEn;

  const cardSurface = isLight
    ? 'bg-white/80 border-slate-300/70 text-slate-900 shadow-sm'
    : 'bg-white/[0.06] border-white/15 text-white';
  const subText = isLight ? 'text-slate-600' : 'text-white/70';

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
          className={`mishkah-surface-adaptive fixed inset-0 z-[125] safe-area-shell overflow-y-auto flex flex-col items-center justify-between px-5 py-7 backdrop-blur-md select-none ${
            isLight
              ? 'bg-gradient-to-b from-[#fffbeb]/96 via-[#f0fdf4]/95 to-[#f1f5f9]/97 text-slate-900'
              : 'bg-gradient-to-b from-[#040712]/97 via-[#0a1224]/96 to-[#050810]/98 text-white'
          }`}
        >
          {/* Top bar */}
          <div className="w-full max-w-md flex items-center justify-between gap-2">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-bold ${
                isLight
                  ? 'bg-amber-100 border-amber-300 text-amber-900'
                  : 'bg-amber-400/15 border-amber-300/35 text-amber-200'
              }`}
            >
              <MoonStar className="w-3.5 h-3.5 animate-pulse" />
              <span>{event.cityName}</span>
            </div>

            {(event.iqamaMinutes ?? 15) > 0 && (
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-mono text-xs font-bold ${
                  isLight
                    ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                    : 'bg-emerald-500/15 border-emerald-300/35 text-emerald-200'
                }`}
                dir="ltr"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {isAr ? 'الإقامة' : isFr ? 'Iqama' : 'Iqama'} {iqamaSnapshot.formattedMMSS}
                </span>
              </div>
            )}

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
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition ${
                isLight
                  ? 'bg-slate-200/80 hover:bg-slate-300 border-slate-300 text-slate-800'
                  : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
              }`}
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          {/* Center Prayer Header + Interactive Ceremony / Dua Sanctuary */}
          <div className="w-full max-w-md flex flex-col items-center text-center my-auto py-4 space-y-4">
            <div className="relative flex items-center justify-center">
              <span className="absolute w-28 h-28 rounded-full border border-amber-400/20 animate-ping" />
              <div
                className={`relative w-20 h-20 rounded-full border flex items-center justify-center ${
                  isLight
                    ? 'bg-gradient-to-br from-amber-200 via-amber-100 to-emerald-100 border-amber-400/60 shadow-lg'
                    : 'bg-gradient-to-br from-amber-300/30 via-amber-500/20 to-emerald-400/25 border-amber-200/45 shadow-[0_0_50px_rgba(251,191,36,0.3)]'
                }`}
              >
                <MoonStar className={`w-9 h-9 ${isLight ? 'text-amber-700' : 'text-amber-200'}`} />
              </div>
            </div>

            <div>
              <div
                className={`text-[11px] uppercase tracking-widest font-semibold mb-0.5 ${
                  isLight ? 'text-amber-700' : 'text-amber-200/85'
                }`}
              >
                {L({
                  ar: 'حان الآن موعد الأذان',
                  en: 'Time for Prayer',
                  fr: 'Heure de la Prière',
                  tr: 'Ezan Vakti Girdi',
                  id: 'Waktunya Sholat',
                  ur: 'نماز کا وقت ہو گیا',
                })}
              </div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight">{event.prayerName}</h2>
              <div className="flex items-center justify-center gap-3 mt-1">
                <span
                  className={`text-2xl font-mono font-bold tracking-wider ${
                    isLight ? 'text-amber-700' : 'text-amber-300'
                  }`}
                >
                  {event.clockTime}
                </span>
                <span className={`text-xs ${subText}`}>• {event.hijriDate}</span>
              </div>
              {event.muezzinName && (
                <div
                  className={`inline-block mt-2 px-3 py-0.5 rounded-full border text-[11px] font-semibold ${
                    isLight
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white/8 border-white/15 text-emerald-200'
                  }`}
                >
                  {event.muezzinName}
                </div>
              )}
            </div>

            {/* Mode Switcher: Call & Response vs Post-Adhan Dua */}
            <div
              className={`inline-flex rounded-full p-1 border text-xs font-bold ${
                isLight ? 'bg-slate-200/70 border-slate-300' : 'bg-white/10 border-white/15'
              }`}
            >
              <button
                type="button"
                onClick={() => setCeremonyView('adhan')}
                className={`px-3.5 py-1.5 rounded-full transition ${
                  ceremonyView === 'adhan'
                    ? isLight
                      ? 'bg-amber-500 text-white'
                      : 'bg-amber-400/25 text-amber-100'
                    : subText
                }`}
              >
                {L({
                  ar: 'الترديد مع المؤذن',
                  en: 'Call & Response',
                  fr: 'Répéter l’Adhan',
                  tr: 'Ezan Tekrarı',
                  id: 'Ikuti Adzan',
                  ur: 'مؤذن کا جواب',
                })}
              </button>
              <button
                type="button"
                onClick={() => setCeremonyView('dua')}
                className={`px-3.5 py-1.5 rounded-full transition inline-flex items-center gap-1.5 ${
                  ceremonyView === 'dua'
                    ? isLight
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-500/30 text-emerald-100'
                    : subText
                }`}
              >
                <BookHeart className="w-3.5 h-3.5" />
                <span>
                  {L({
                    ar: 'دعاء ما بعد الأذان',
                    en: 'Post-Adhan Dua',
                    fr: 'Invocation après l’Adhan',
                    tr: 'Ezan Duası',
                    id: 'Doa Sesudah Adzan',
                    ur: 'اذان کے بعد کی دعا',
                  })}
                </span>
              </button>
            </div>

            {ceremonyView === 'adhan' ? (
              <div className={`w-full rounded-3xl border p-4 space-y-3 text-center ${cardSurface}`}>
                {/* Live Adhan progress bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className={subText}>
                      {isAr
                        ? `النداء ${activePhrase.index + 1} من ${phraseList.length}`
                        : `Step ${activePhrase.index + 1} / ${phraseList.length}`}
                    </span>
                    <span className="font-mono" dir="ltr">
                      {Math.round((audioSnap.adhanProgressRatio || 0) * 100)}%
                    </span>
                  </div>
                  <div
                    className={`h-1.5 w-full rounded-full overflow-hidden ${
                      isLight ? 'bg-slate-200' : 'bg-white/10'
                    }`}
                  >
                    <div
                      className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                      style={{
                        width: `${Math.max(
                          6,
                          Math.round(((activePhrase.index + 1) / phraseList.length) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Muezzin call */}
                <div>
                  <div className={`text-[10px] font-bold mb-1 ${subText}`}>
                    {L({
                      ar: 'يقول المؤذن الآن',
                      en: 'Muezzin calls',
                      fr: 'Le muezzin appelle',
                      tr: 'Müezzin okuyor',
                      id: 'Muadzin menyeru',
                      ur: 'مؤذن پکار رہے ہیں',
                    })}
                  </div>
                  <p className="font-quran text-2xl sm:text-[26px] leading-relaxed font-bold">
                    {phraseMuezzinText}
                  </p>
                </div>

                {/* Sunnah response */}
                <div
                  className={`rounded-2xl p-3 border ${
                    activePhrase.isHayya || activePhrase.isFajrSpecial
                      ? isLight
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-emerald-500/15 border-emerald-300/40 text-emerald-100'
                      : isLight
                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                        : 'bg-amber-400/10 border-amber-300/30 text-amber-100'
                  }`}
                >
                  <div className="text-[10px] font-bold opacity-80 mb-0.5">
                    {L({
                      ar: 'السنة أن تقول سراً',
                      en: 'Sunnah response',
                      fr: 'Réponse prophétique',
                      tr: 'Sünnet cevabı',
                      id: 'Jawaban Sunnah',
                      ur: 'سنت جواب',
                    })}
                  </div>
                  <p className="font-quran text-lg sm:text-xl font-bold leading-relaxed">
                    {phraseResponseText}
                  </p>
                </div>

                {/* Manual step navigation pills (useful when muted) */}
                <div className="flex items-center justify-center gap-1.5 pt-1">
                  {phraseList.map((p) => (
                    <button
                      key={p.index}
                      type="button"
                      onClick={() => setManualPhraseIdx(p.index)}
                      aria-label={`Phrase ${p.index + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        p.index === activePhrase.index
                          ? 'w-6 bg-amber-400'
                          : isLight
                            ? 'w-2 bg-slate-300 hover:bg-slate-400'
                            : 'w-2 bg-white/25 hover:bg-white/45'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className={`w-full rounded-3xl border p-4 space-y-3 text-center ${cardSurface}`}>
                <div
                  className={`text-[10px] font-bold ${
                    isLight ? 'text-emerald-700' : 'text-emerald-300'
                  }`}
                >
                  {isAr ? POST_ADHAN_DUA.sourceAr : isFr ? POST_ADHAN_DUA.sourceFr : POST_ADHAN_DUA.sourceEn}
                </div>
                <p dir="rtl" className="font-quran text-xl sm:text-2xl leading-[2.05]">
                  {POST_ADHAN_DUA.ar}
                </p>
                {!isAr && (
                  <p className={`text-xs leading-relaxed ${subText}`}>
                    {isFr ? POST_ADHAN_DUA.fr : POST_ADHAN_DUA.en}
                  </p>
                )}
                <div className="text-[11px] font-semibold text-amber-300/90">
                  {L({
                    ar: '«الدعاء بين الأذان والإقامة لا يُرَدّ»',
                    en: '“Dua between Adhan and Iqama is never rejected”',
                    fr: '« L’invocation entre l’Adhan et l’Iqama n’est pas rejetée »',
                    tr: '“Ezan ile kamet arasındaki dua reddedilmez”',
                    id: '“Doa antara Adzan dan Iqamah tidak ditolak”',
                    ur: '«اذان اور اقامت کے درمیان دعا رد نہیں ہوتی»',
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setDuaRead(true)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                    duaRead
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : isLight
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100 hover:bg-emerald-500/30'
                  }`}
                >
                  {duaRead
                    ? L({ ar: 'قرأتُ الدعاء ✓ تقبّل الله', en: 'Dua Read ✓', fr: 'Invocation lue ✓', tr: 'Okundu ✓', id: 'Sudah Dibaca ✓', ur: 'دعا پڑھ لی ✓' })
                    : L({ ar: 'قرأتُ الدعاء ✓', en: 'Mark Dua Read ✓', fr: 'Marquer comme lu ✓', tr: 'Okudum ✓', id: 'Tandai Dibaca ✓', ur: 'دعا مکمل ✓' })}
                </button>
              </div>
            )}

            {/* Live Adhan Volume Slider */}
            <div className={`w-full flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border ${cardSurface}`}>
              <Volume2 className={`w-4 h-4 shrink-0 ${isLight ? 'text-amber-700' : 'text-amber-300'}`} />
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={audioSnap.adhanVolume}
                onChange={(e) => audioEngine.setAdhanVolume(Number(e.target.value))}
                aria-label="Adhan volume"
                className="flex-1 accent-amber-400"
              />
              <span className="font-mono text-xs font-bold min-w-[38px]" dir="ltr">
                {Math.round(audioSnap.adhanVolume * 100)}%
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="w-full max-w-md space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => onMarkPrayed(event.prayerKey)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-black text-base shadow-[0_12px_35px_rgba(16,185,129,0.4)] active:scale-[0.98] transition flex items-center justify-center gap-2"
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

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => onSnooze(selectedSnooze)}
                  className={`py-3 px-3 rounded-2xl border text-xs font-bold active:scale-[0.98] transition flex items-center justify-center gap-1.5 ${
                    isLight
                      ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                      : 'bg-white/10 hover:bg-white/15 border-white/15 text-amber-100'
                  }`}
                >
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>
                    {L({
                      ar: `غفوة ${selectedSnooze} د`,
                      en: `Snooze ${selectedSnooze}m`,
                      fr: `+${selectedSnooze} min`,
                      tr: `Ertele ${selectedSnooze}dk`,
                      id: `Tunda ${selectedSnooze}m`,
                      ur: `${selectedSnooze} منٹ بعد`,
                    })}
                  </span>
                </button>
                <div className="flex items-center justify-center gap-1">
                  {[5, 10, 15].map((mVal) => (
                    <button
                      key={mVal}
                      type="button"
                      onClick={() => setSelectedSnooze(mVal)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition ${
                        selectedSnooze === mVal
                          ? 'bg-amber-400 text-slate-950'
                          : isLight
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-white/10 text-white/65'
                      }`}
                    >
                      {mVal}m
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={onMosqueQuiet}
                className={`py-3 px-3 rounded-2xl border text-xs font-bold active:scale-[0.98] transition flex items-center justify-center gap-1.5 self-stretch ${
                  isLight
                    ? 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900'
                    : 'bg-white/10 hover:bg-white/15 border-white/15 text-sky-100'
                }`}
              >
                <BellOff className="w-4 h-4 text-sky-400" />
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
              className={`w-full py-2.5 rounded-2xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
                isLight
                  ? 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-800'
                  : 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-400/30 text-rose-200'
              }`}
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
