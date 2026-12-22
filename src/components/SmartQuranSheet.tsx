'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Brain,
  CheckCircle2,
  HeartHandshake,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { MushafReaderView } from '@/components/MushafReaderView';
import { MishkahAICompanion } from '@/components/MishkahAICompanion';

const HifzStudioView = dynamic(
  () => import('@/components/HifzStudioView').then((m) => m.HifzStudioView),
  { ssr: false }
);
import { ALL_SURAHS_META } from '@/data/quranSeed';
import {
  ATHKAR_CATEGORIES,
  getLocalizedAthkarCategory,
  getLocalizedThikr,
  type ThikrCategory,
  type ThikrItem,
} from '@/data/athkar';
import {
  getAthkarWithProgress,
  getKhatmahPlan,
  getLastReadPosition,
  getTodayDateKey,
  recordSpiritualActivityHour,
  resetCategoryAthkarProgress,
  saveKhatmahPlan,
  updateThikrProgress,
  type KhatmahPlanState,
} from '@/lib/offlineStore';
import {
  recalculateKhatmahStructured,
  type KhatmahRecalcResponse,
} from '@/lib/aiCompanion';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n } from '@/lib/i18n';

export type SheetTab = 'quran' | 'hifz' | 'khatmah' | 'ai';

interface SmartQuranSheetProps {
  open: boolean;
  initialTab?: SheetTab;
  initialJuz?: number | null;
  initialSurahId?: number | null;
  initialAyah?: number | null;
  initialAthkarCategory?: ThikrCategory | null;
  onClose: () => void;
}

export const SmartQuranSheet = React.memo(function SmartQuranSheet({
  open,
  initialTab = 'quran',
  initialJuz = null,
  initialSurahId = null,
  initialAyah = null,
  initialAthkarCategory = null,
  onClose,
}: SmartQuranSheetProps) {
  const { locale, t } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [tab, setTab] = useState<SheetTab>(initialTab);
  const [selectedSurahId, setSelectedSurahId] = useState<number>(initialSurahId || 97);
  const jumpSeqRef = useRef(0);
  const [jumpToPage, setJumpToPage] = useState<{ page: number; seq: number } | null>(null);
  const [surahJumpRequest, setSurahJumpRequest] = useState<{
    surahId: number;
    ayahNumber?: number;
    seq: number;
  } | null>(null);
  const [todayDateKey, setTodayDateKey] = useState<string>(() => getTodayDateKey());
  const handleVersesLoaded = useCallback(() => {}, []);

  // Khatmah & Athkar state
  const [khatmah, setKhatmah] = useState<KhatmahPlanState | null>(null);
  const [khatmahAdvice, setKhatmahAdvice] = useState<KhatmahRecalcResponse | null>(null);
  const [recalcLoading, setRecalcLoading] = useState(false);
  const [athkarCategory, setAthkarCategory] = useState<ThikrCategory>(
    initialAthkarCategory || 'morning'
  );
  const [athkarList, setAthkarList] = useState<Array<ThikrItem & { currentCount: number }>>([]);

  const handleJumpToSurahAyah = useCallback((surahId: number, ayahNumber?: number) => {
    setSelectedSurahId(surahId);
    setSurahJumpRequest({
      surahId,
      ayahNumber,
      seq: ++jumpSeqRef.current,
    });
    setTab('quran');
  }, []);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialAthkarCategory) {
      setAthkarCategory(initialAthkarCategory);
    }
  }, [initialAthkarCategory]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (initialSurahId && initialSurahId >= 1 && initialSurahId <= 114) {
      setSelectedSurahId(initialSurahId);
      setSurahJumpRequest({
        surahId: initialSurahId,
        ayahNumber: initialAyah ?? undefined,
        seq: ++jumpSeqRef.current,
      });
    }
  }, [initialSurahId, initialAyah]);

  useEffect(() => {
    if (!open) return;
    setTodayDateKey(getTodayDateKey());
    getKhatmahPlan().then(setKhatmah);
    getAthkarWithProgress().then(setAthkarList);
    if (!initialSurahId) {
      void getLastReadPosition().then((pos) => {
        if (pos?.surahId && pos.surahId >= 1 && pos.surahId <= 114) {
          setSelectedSurahId(pos.surahId);
        }
      });
    }
  }, [open, initialSurahId]);

  const handleMarkPageReadFromMushaf = useCallback(async (pageNumber: number) => {
    const plan = await getKhatmahPlan();
    const todayKey = getTodayDateKey();
    const clampedPage = Math.min(plan.totalPages, Math.max(1, pageNumber));
    const nextCompleted = Math.max(
      plan.completedPages ?? Math.max(0, plan.currentPage - 1),
      clampedPage
    );
    const nextCursor = Math.min(plan.totalPages, nextCompleted + 1);
    const nextLogDates = !plan.completedLogDates.includes(todayKey)
      ? [...plan.completedLogDates, todayKey].slice(-120)
      : plan.completedLogDates;
    const updated: KhatmahPlanState = {
      ...plan,
      currentPage: nextCursor,
      completedPages: nextCompleted,
      lastReadDateIso: todayKey,
      completedLogDates: nextLogDates,
    };
    setKhatmah(updated);
    await saveKhatmahPlan(updated);
    void recordSpiritualActivityHour();
  }, []);

  const khatmahMetrics = useMemo(() => {
    if (!khatmah) return null;
    const completedPages =
      typeof khatmah.completedPages === 'number'
        ? khatmah.completedPages
        : Math.max(0, khatmah.currentPage - 1);
    const startMs = new Date(`${khatmah.startDateIso}T12:00:00`).getTime();
    const todayMs = new Date(`${todayDateKey}T12:00:00`).getTime();
    const refMs = Number.isFinite(todayMs) ? todayMs : Date.now();
    const elapsedDays = Number.isFinite(startMs)
      ? Math.max(0, Math.floor((refMs - startMs) / 86400000))
      : 0;
    const remainingDays = Math.max(1, khatmah.totalDays - elapsedDays);
    const remainingPages = Math.max(0, khatmah.totalPages - completedPages);
    const dailyTargetPages = Math.max(1, Math.ceil(remainingPages / remainingDays));
    const perPrayerPages = Math.max(1, Math.ceil(dailyTargetPages / 5));
    const fromPage = Math.min(khatmah.totalPages, completedPages + 1);
    const toPage = Math.min(khatmah.totalPages, fromPage + dailyTargetPages - 1);
    return {
      completedPages,
      remainingDays,
      remainingPages,
      dailyTargetPages,
      perPrayerPages,
      fromPage,
      toPage,
    };
  }, [khatmah, todayDateKey]);

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const currentSurah = ALL_SURAHS_META.find((s) => s.id === selectedSurahId) || ALL_SURAHS_META[0];

  const handleAdvanceKhatmah = async (pagesDelta: number, markMissedDay = false) => {
    if (!khatmah) return;
    const todayKey = getTodayDateKey();
    const prevCompleted =
      typeof khatmah.completedPages === 'number'
        ? khatmah.completedPages
        : Math.max(0, khatmah.currentPage - 1);
    const nextCompleted = Math.min(khatmah.totalPages, Math.max(0, prevCompleted + pagesDelta));
    const nextPage = Math.min(khatmah.totalPages, Math.max(1, nextCompleted + 1));
    const nextMissed = markMissedDay ? khatmah.missedDaysCount + 1 : khatmah.missedDaysCount;
    const nextLogDates =
      pagesDelta > 0 && !khatmah.completedLogDates.includes(todayKey)
        ? [...khatmah.completedLogDates, todayKey].slice(-120)
        : khatmah.completedLogDates;

    const updated: KhatmahPlanState = {
      ...khatmah,
      currentPage: nextPage,
      completedPages: nextCompleted,
      missedDaysCount: nextMissed,
      lastReadDateIso: todayKey,
      completedLogDates: nextLogDates,
    };
    setKhatmah(updated);
    await saveKhatmahPlan(updated);
    void recordSpiritualActivityHour();

    setRecalcLoading(true);
    try {
      const startMs = new Date(`${updated.startDateIso}T12:00:00`).getTime();
      const elapsedDays = Number.isFinite(startMs)
        ? Math.max(0, Math.floor((Date.now() - startMs) / 86400000))
        : 0;
      const remainingDays = Math.max(1, updated.totalDays - elapsedDays);
      const remainingPages = Math.max(0, updated.totalPages - nextCompleted);
      const advice = await recalculateKhatmahStructured({
        remainingPages,
        remainingDays,
        missedDays: updated.missedDaysCount,
        currentPage: nextPage,
        locale,
      });
      setKhatmahAdvice(advice.data);
    } finally {
      setRecalcLoading(false);
    }
  };

  const handleResetKhatmah = async () => {
    if (!khatmah) return;
    const todayKey = getTodayDateKey();
    const fresh: KhatmahPlanState = {
      ...khatmah,
      currentPage: 1,
      completedPages: 0,
      missedDaysCount: 0,
      startDateIso: todayKey,
      lastReadDateIso: todayKey,
      completedLogDates: [],
    };
    setKhatmah(fresh);
    setKhatmahAdvice(null);
    await saveKhatmahPlan(fresh);
    audioEngine.playCrystalDroplet(4, true);
  };

  const handleTapThikr = async (item: ThikrItem & { currentCount: number }) => {
    if (item.currentCount >= item.targetCount) return;
    const next = Math.min(item.targetCount, item.currentCount + 1);
    // Pass 0-based pre-increment index so milestone haptic fires on exact completion (e.g. 3/3, 33/33, 100/100)!
    audioEngine.playCrystalDroplet(item.currentCount, true, item.targetCount);
    setAthkarList((prev) =>
      prev.map((a) => (a.id === item.id ? { ...a, currentCount: next } : a))
    );
    await updateThikrProgress(item.id, next);
    void recordSpiritualActivityHour();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={t.quranModal.tabQuran}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-40 items-end sm:items-center justify-center sm:p-5 mishkah-modal-backdrop`}
    >
      <div className="w-full sm:max-w-4xl mobile-sheet-frame flex flex-col mishkah-sheet-enter">
        <LiquidGlassSurface
          radiusPx={28}
          layerOrder={3}
          className="flex flex-col max-h-full min-h-0 overflow-hidden rounded-t-[28px] rounded-b-none sm:rounded-[32px]"
        >
          {/* Mobile Bottom-Sheet Drag Pill */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Header & Tabs */}
          <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-3 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0">
              <button
                type="button"
                onClick={() => setTab('quran')}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[40px] rounded-2xl text-xs font-bold border active:scale-95 transition touch-manipulation ${
                  tab === 'quran'
                    ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                    : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>{t.quranModal.tabQuran}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('hifz')}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[40px] rounded-2xl text-xs font-bold border active:scale-95 transition touch-manipulation ${
                  tab === 'hifz'
                    ? 'bg-violet-400/25 border-violet-300/50 text-violet-100'
                    : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                }`}
              >
                <Brain className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>{L('الحفظ والمتشابهات', 'Hifz & SM-2', 'Hifz & SM-2')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('khatmah')}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[40px] rounded-2xl text-xs font-bold border active:scale-95 transition touch-manipulation ${
                  tab === 'khatmah'
                    ? 'bg-indigo-400/20 border-indigo-300/45 text-indigo-100'
                    : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                }`}
              >
                <HeartHandshake className="w-4 h-4 shrink-0" />
                <span>{t.quranModal.tabKhatmah}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('ai')}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[40px] rounded-2xl text-xs font-bold border active:scale-95 transition touch-manipulation ${
                  tab === 'ai'
                    ? 'bg-teal-400/25 border-teal-300/50 text-teal-100'
                    : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{L('المساعد الذكي ✨', 'Assistant IA ✨', 'AI Companion ✨')}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.quranModal.closeAria}
              className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 hover:text-white transition touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tab Body */}
          <div className="overflow-y-auto mobile-sheet-scroll flex-1 min-h-0 px-3.5 sm:px-6 py-4 space-y-4 mobile-sheet-bottom-pad">
            <div className={tab === 'quran' ? 'block' : 'hidden'}>
              <MushafReaderView
                selectedSurahId={selectedSurahId}
                onSelectSurahId={setSelectedSurahId}
                onVersesLoaded={handleVersesLoaded}
                initialJuz={initialJuz}
                initialPage={jumpToPage}
                surahJumpRequest={surahJumpRequest}
                onMarkPageRead={handleMarkPageReadFromMushaf}
                isVisible={open && tab === 'quran'}
              />
            </div>

            {tab === 'hifz' && (
              <HifzStudioView
                selectedSurahId={selectedSurahId}
                onChangeSurahId={setSelectedSurahId}
                onOpenSurahInMushaf={(sId) => {
                  setSelectedSurahId(sId);
                  setSurahJumpRequest({ surahId: sId, seq: ++jumpSeqRef.current });
                  setTab('quran');
                }}
              />
            )}

            {tab === 'khatmah' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Adaptive Guilt-Free Khatmah Planner */}
                <div className="lg:col-span-5 space-y-3">
                  {khatmah && khatmahMetrics && (
                    <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-white">{t.quranModal.khatmahTitle}</h3>
                        <span className="font-mono text-xs text-amber-200" dir="ltr">
                          {khatmahMetrics.completedPages} / {khatmah.totalPages}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/65">{t.quranModal.khatmahSubtitle}</p>

                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${
                            isAr
                              ? 'bg-gradient-to-l from-amber-300 to-emerald-400'
                              : 'bg-gradient-to-r from-amber-300 to-emerald-400'
                          }`}
                          style={{
                            width: `${Math.round((khatmahMetrics.completedPages / khatmah.totalPages) * 100)}%`,
                          }}
                        />
                      </div>

                      {/* Instant Today's Wird Target Card + 1-Tap Jump to Mushaf */}
                      {khatmahMetrics.remainingPages > 0 && (
                        <div className="p-3 rounded-xl bg-amber-400/12 border border-amber-300/30 flex items-center justify-between gap-2">
                          <div className="space-y-0.5 text-xs">
                            <div className="font-bold text-amber-100 flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                              <span>
                                {L(
                                  `ورد اليوم: ص ${khatmahMetrics.fromPage} ← ص ${khatmahMetrics.toPage}`,
                                  `Wird du jour : p. ${khatmahMetrics.fromPage} → p. ${khatmahMetrics.toPage}`,
                                  `Today’s Wird: p. ${khatmahMetrics.fromPage} → p. ${khatmahMetrics.toPage}`
                                )}
                              </span>
                            </div>
                            <div className="text-[10px] text-white/70">
                              {L(
                                `${khatmahMetrics.dailyTargetPages} صفحة يومياً (~${khatmahMetrics.perPrayerPages} ص بعد كل صلاة)`,
                                `${khatmahMetrics.dailyTargetPages} p./jour (~${khatmahMetrics.perPrayerPages} p. après chaque prière)`,
                                `${khatmahMetrics.dailyTargetPages} pages/day (~${khatmahMetrics.perPrayerPages}p after each Salah)`
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setJumpToPage({
                                page: khatmahMetrics.fromPage,
                                seq: ++jumpSeqRef.current,
                              });
                              setTab('quran');
                            }}
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-[11px] font-bold text-amber-50 transition touch-manipulation"
                          >
                            <span>{L('اقرأ الورد', 'Lire', 'Read Wird')}</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-xs text-white/75">
                        <span>
                          {t.quranModal.pagesRead}: {khatmahMetrics.completedPages}
                        </span>
                        <select
                          aria-label={t.quranModal.khatmahTitle}
                          value={khatmah.totalDays}
                          onChange={(e) => {
                            const updated = { ...khatmah, totalDays: Number(e.target.value) };
                            setKhatmah(updated);
                            setKhatmahAdvice(null);
                            void saveKhatmahPlan(updated);
                          }}
                          className="rounded-lg bg-slate-900/80 border border-white/20 px-2 py-1 text-xs text-white"
                        >
                          <option value={7}>{L('ختمة ٧ أيام', '7 jours', '7 Days')}</option>
                          <option value={15}>{L('ختمة ١٥ يومًا', '15 jours', '15 Days')}</option>
                          <option value={30}>{L('ختمة ٣٠ يومًا (رمضان)', '30 jours (Ramadan)', '30 Days (Ramadan)')}</option>
                          <option value={60}>{L('ختمة هادئة (٦٠ يومًا)', '60 jours (Serein)', '60 Days (Gentle)')}</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => void handleAdvanceKhatmah(4)}
                          className="py-2 px-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/35 text-xs font-bold text-emerald-100"
                        >
                          {L('+٤ صفحات', '+4 pages', '+4 Pages')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAdvanceKhatmah(20)}
                          className="py-2 px-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/35 text-xs font-bold text-amber-100"
                        >
                          {L('+جزء (٢٠ ص)', '+1 Juz (20 p.)', '+1 Juz (20p)')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAdvanceKhatmah(0, true)}
                          className="py-2 px-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-300/35 text-xs font-bold text-indigo-100"
                        >
                          {t.quranModal.missedDayBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAdvanceKhatmah(-1)}
                          disabled={khatmahMetrics.completedPages <= 0}
                          className="py-2 px-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 border border-white/15 text-xs font-bold text-white/85"
                        >
                          {L('تراجع -١ ص', 'Annuler -1 p.', 'Undo -1 p.')}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        {khatmahMetrics.completedPages >= khatmah.totalPages && (
                          <span className="text-[11px] font-bold text-emerald-200">
                            {L('تقبّل الله ختمتك المباركة! 🎉', 'Khatmah complétée !', 'Khatmah Complete!')}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleResetKhatmah()}
                          className="ms-auto inline-flex items-center gap-1 text-[11px] text-amber-200/85 hover:text-amber-100"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{L('ختمة جديدة', 'Nouvelle Khatmah', 'New Khatmah')}</span>
                        </button>
                      </div>

                      {recalcLoading && (
                        <p className="text-[11px] text-white/70 animate-pulse">
                          {t.quranModal.recalculating}
                        </p>
                      )}

                      {khatmahAdvice && (
                        <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-300/25 space-y-1.5 text-xs">
                          <div className="font-bold text-emerald-200">
                            {khatmahAdvice.planPaceAr}
                          </div>
                          <p className="text-white/85">{khatmahAdvice.encouragementAr}</p>
                          <p className="text-[11px] text-amber-100/90">
                            💡 {khatmahAdvice.practicalTipAr}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Offline-First Athkar Collections */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex flex-wrap gap-1.5">
                      {ATHKAR_CATEGORIES.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setAthkarCategory(c.id)}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${
                            athkarCategory === c.id
                              ? 'bg-amber-400/25 border-amber-300/45 text-amber-100'
                              : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                          }`}
                        >
                          {getLocalizedAthkarCategory(c.id, locale)}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const categoryIds = athkarList
                          .filter((p) => p.category === athkarCategory)
                          .map((p) => p.id);
                        void resetCategoryAthkarProgress(categoryIds);
                        setAthkarList((prev) =>
                          prev.map((p) =>
                            p.category === athkarCategory ? { ...p, currentCount: 0 } : p
                          )
                        );
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-white/65 hover:text-white"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t.quranModal.resetAthkar}</span>
                    </button>
                  </div>

                  <div className="space-y-2.5 lg:max-h-[400px] lg:overflow-y-auto pe-0.5">
                    {athkarList
                      .filter((item) => item.category === athkarCategory)
                      .map((item) => {
                        const done = item.currentCount >= item.targetCount;
                        const locThikr = getLocalizedThikr(item, locale);
                        return (
                          <div
                            key={item.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => void handleTapThikr(item)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                void handleTapThikr(item);
                              }
                            }}
                            className={`p-3.5 rounded-2xl border cursor-pointer transition space-y-2 ${
                              done
                                ? 'bg-emerald-500/15 border-emerald-300/40'
                                : 'bg-white/5 border-white/15 hover:bg-white/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-amber-200">
                                {locThikr.title}
                              </span>
                              <span
                                dir="ltr"
                                className={`inline-flex items-center gap-1 font-mono text-xs px-2.5 py-0.5 rounded-full border ${
                                  done
                                    ? 'bg-emerald-400/25 border-emerald-300/45 text-emerald-100'
                                    : 'bg-black/30 border-white/15 text-white'
                                }`}
                              >
                                {done && <CheckCircle2 className="w-3 h-3" />}
                                {item.currentCount} / {item.targetCount}
                              </span>
                            </div>
                            <p dir="rtl" className="font-quran text-lg leading-loose text-white">
                              {item.arabicText}
                            </p>
                            {locThikr.translation && (
                              <p className="text-xs text-sky-100/85 leading-relaxed">
                                {locThikr.translation}
                              </p>
                            )}
                            <div className="flex items-center justify-between gap-2 text-[10px] text-white/55">
                              <span>{locThikr.virtue}</span>
                              <span className="shrink-0 ms-2">{locThikr.source}</span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'ai' && (
              <MishkahAICompanion
                open={open && tab === 'ai'}
                selectedSurahId={selectedSurahId}
                onJumpToSurahAyah={handleJumpToSurahAyah}
              />
            )}
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
