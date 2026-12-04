'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Brain,
  CheckCircle2,
  HeartHandshake,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { MushafReaderView } from '@/components/MushafReaderView';

const HifzStudioView = dynamic(
  () => import('@/components/HifzStudioView').then((m) => m.HifzStudioView),
  { ssr: false }
);
import { ALL_SURAHS_META, type QuranVerse } from '@/data/quranSeed';
import { QURAN_RECITERS } from '@/data/muezzins';
import {
  EMOTIONAL_HEART_COMPASS,
  type EmotionalRemedy,
} from '@/data/propheticLibrary';
import {
  ATHKAR_CATEGORIES,
  getLocalizedAthkarCategory,
  getLocalizedThikr,
  type ThikrCategory,
  type ThikrItem,
} from '@/data/athkar';
import {
  getAIChatHistory,
  getAthkarWithProgress,
  getBundledQuranIndex,
  getKhatmahPlan,
  getLastReadPosition,
  getSurahVersesOfflineFirst,
  getTodayDateKey,
  recordSpiritualActivityHour,
  resetCategoryAthkarProgress,
  saveAIChatHistory,
  saveKhatmahPlan,
  saveTadabburBookmark,
  updateThikrProgress,
  type AIChatTurnRecord,
  type KhatmahPlanState,
} from '@/lib/offlineStore';
import {
  analyzeRecitationStructured,
  askSpiritualCompanionAI,
  getCustomGeminiApiKey,
  isGeminiAIReady,
  recalculateKhatmahStructured,
  setCustomGeminiApiKey,
  startLiveTajweedListener,
  type CompanionAskResponse,
  type CompanionPersona,
  type KhatmahRecalcResponse,
  type LiveRecitationController,
  type TajweedAnalysisResponse,
} from '@/lib/aiCompanion';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n } from '@/lib/i18n';

export type SheetTab = 'quran' | 'tajweed' | 'hifz' | 'khatmah' | 'ai';

interface SmartQuranSheetProps {
  open: boolean;
  initialTab?: SheetTab;
  initialJuz?: number | null;
  initialSurahId?: number | null;
  initialAthkarCategory?: ThikrCategory | null;
  onClose: () => void;
}

export const SmartQuranSheet = React.memo(function SmartQuranSheet({
  open,
  initialTab = 'quran',
  initialJuz = null,
  initialSurahId = null,
  initialAthkarCategory = null,
  onClose,
}: SmartQuranSheetProps) {
  const { locale, t } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [tab, setTab] = useState<SheetTab>(initialTab);
  const [selectedSurahId, setSelectedSurahId] = useState<number>(initialSurahId || 97);
  const [jumpToPage, setJumpToPage] = useState<number | null>(null);
  const [verses, setVerses] = useState<QuranVerse[]>([]);

  // Tajweed Live Recitation state
  const [reciteVerseIdx, setReciteVerseIdx] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string>('');
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [liveFeedback, setLiveFeedback] = useState<string>('');
  const [tajweedResult, setTajweedResult] = useState<TajweedAnalysisResponse | null>(null);
  const [analyzingTajweed, setAnalyzingTajweed] = useState(false);
  const listenerRef = useRef<LiveRecitationController | null>(null);
  const listeningCancelRef = useRef(false);
  const liveTranscriptRef = useRef<string>('');
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveSamplesRef = useRef<Float32Array>(new Float32Array(128));
  const waveRmsRef = useRef(0);

  // Khatmah & Athkar state
  const [khatmah, setKhatmah] = useState<KhatmahPlanState | null>(null);
  const [khatmahAdvice, setKhatmahAdvice] = useState<KhatmahRecalcResponse | null>(null);
  const [recalcLoading, setRecalcLoading] = useState(false);
  const [athkarCategory, setAthkarCategory] = useState<ThikrCategory>(
    initialAthkarCategory || 'morning'
  );
  const [athkarList, setAthkarList] = useState<Array<ThikrItem & { currentCount: number }>>([]);

  // Interactive Gemini AI Spiritual Companion + Multi-Turn Thread + Emotional Compass
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPersona, setAiPersona] = useState<CompanionPersona>('tadabbur');
  const [chatTurns, setChatTurns] = useState<AIChatTurnRecord[]>([]);
  const [aiReply, setAiReply] = useState<{ data: CompanionAskResponse; source: 'ai' | 'offline' } | null>(null);
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionalRemedy | null>(null);
  const [emotionVerse, setEmotionVerse] = useState<QuranVerse | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [customKeyDraft, setCustomKeyDraft] = useState('');
  const [keySavedNotice, setKeySavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCustomKeyDraft(getCustomGeminiApiKey());
      void getAIChatHistory().then(setChatTurns);
    }
  }, [open]);

  const handleSelectEmotion = useCallback(async (remedy: EmotionalRemedy) => {
    audioEngine.playCrystalDroplet(3, false);
    setSelectedEmotion(remedy);
    const idx = await getBundledQuranIndex();
    const key = `${remedy.surahId}:${remedy.ayahNumber}`;
    setEmotionVerse(idx?.byKey.get(key) || null);
  }, []);

  const handleAskAI = useCallback(
    async (presetQuestion?: string) => {
      const q = (presetQuestion ?? aiQuestion).trim();
      if (!q || aiLoading) return;
      if (!presetQuestion) setAiQuestion('');
      setAiLoading(true);
      const userTurn: AIChatTurnRecord = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: q,
        createdAt: Date.now(),
      };
      const updatedWithUser = [...chatTurns, userTurn].slice(-30);
      setChatTurns(updatedWithUser);

      try {
        const sMeta = ALL_SURAHS_META[selectedSurahId - 1];
        const ctx = sMeta
          ? `سورة ${sMeta.nameArabic} (${sMeta.nameTranslit}) — رقم ${sMeta.id}`
          : '';
        const res = await askSpiritualCompanionAI({
          question: q,
          surahContext: ctx,
          locale,
          persona: aiPersona,
          history: chatTurns.slice(-6).map((c) => ({ role: c.role, text: c.text })),
        });
        setAiReply(res);
        const botTurn: AIChatTurnRecord = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.data.answer,
          quranicReference: res.data.quranicReference,
          actionableStep: res.data.actionableStep,
          source: res.source,
          createdAt: Date.now(),
        };
        const finalTurns = [...updatedWithUser, botTurn].slice(-30);
        setChatTurns(finalTurns);
        void saveAIChatHistory(finalTurns);
        void recordSpiritualActivityHour();
      } finally {
        setAiLoading(false);
      }
    },
    [aiQuestion, aiLoading, selectedSurahId, locale, aiPersona, chatTurns]
  );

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
    }
  }, [initialSurahId]);

  useEffect(() => {
    if (!open) return;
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

  useEffect(() => {
    if (!open || tab !== 'tajweed') return;
    let active = true;
    setReciteVerseIdx(0);
    getSurahVersesOfflineFirst(selectedSurahId).then((res) => {
      if (!active) return;
      setVerses(res.verses);
    });
    return () => {
      active = false;
    };
  }, [open, tab, selectedSurahId]);

  // Draw fluid waveform in Tajweed tab (runs RAF ONLY while mic is actively listening; draws single static frame when idle!)
  useEffect(() => {
    if (!open || tab !== 'tajweed') return;
    let raf = 0;
    const renderFrame = (time: number) => {
      const canvas = waveCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          const rms = isListening ? Math.max(0.04, waveRmsRef.current * 4.5) : 0.025;
          const samples = waveSamplesRef.current;

          for (let layer = 0; layer < 3; layer++) {
            ctx.beginPath();
            const hue = layer === 0 ? '52, 211, 153' : layer === 1 ? '251, 191, 36' : '129, 140, 248';
            ctx.strokeStyle = `rgba(${hue}, ${layer === 0 ? 0.9 : 0.45})`;
            ctx.lineWidth = layer === 0 ? 2.5 : 1.5;

            for (let x = 0; x <= w; x += 4) {
              const norm = x / w;
              const sIdx = Math.min(samples.length - 1, Math.floor(norm * samples.length));
              const audioY = isListening ? samples[sIdx] * h * 1.15 : 0;
              const harmonic =
                Math.sin(norm * 10 + time * 0.004 * (layer + 1)) * h * 0.16 * rms;
              const y = h * 0.5 + audioY + harmonic;
              if (x === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
        }
      }
      if (isListening && (typeof document === 'undefined' || !document.hidden)) {
        raf = requestAnimationFrame(renderFrame);
      }
    };
    renderFrame(0);
    return () => cancelAnimationFrame(raf);
  }, [open, tab, isListening]);

  // Cleanup ONLY mic listener on close — keep Quran playback running in background floating pill!
  useEffect(() => {
    if (!open) {
      listeningCancelRef.current = true;
      if (listenerRef.current) {
        void listenerRef.current.stop();
        listenerRef.current = null;
        setIsListening(false);
      }
    }
  }, [open]);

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
    const elapsedDays = Number.isFinite(startMs)
      ? Math.max(0, Math.floor((Date.now() - startMs) / 86400000))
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
  }, [khatmah]);

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const currentSurah = ALL_SURAHS_META.find((s) => s.id === selectedSurahId) || ALL_SURAHS_META[0];
  const targetReciteVerse = verses[reciteVerseIdx] || verses[0];

  const handleToggleRecitationMic = async () => {
    if (isListening) {
      listeningCancelRef.current = true;
      setIsListening(false);
      const ctrl = listenerRef.current;
      listenerRef.current = null;

      const recResult = ctrl
        ? await ctrl.stop()
        : { hadSpeechAudio: false, audioBase64: undefined, mimeType: undefined };

      if (targetReciteVerse) {
        setAnalyzingTajweed(true);
        try {
          const analysis = await analyzeRecitationStructured({
            expectedAyah: targetReciteVerse.textUthmani,
            verseKey: targetReciteVerse.verseKey,
            audioBase64: recResult.audioBase64,
            mimeType: recResult.mimeType,
            transcriptHint: liveTranscriptRef.current.trim(),
            hadSpeechAudio: recResult.hadSpeechAudio,
            locale,
          });
          setTajweedResult(analysis.data);
        } finally {
          setAnalyzingTajweed(false);
        }
      }
      return;
    }

    if (!targetReciteVerse) return;
    listeningCancelRef.current = false;
    setTajweedResult(null);
    liveTranscriptRef.current = '';
    setLiveTranscript('');
    setLiveFeedback('');
    setIsListening(true);
    void recordSpiritualActivityHour();

    const ctrl = await startLiveTajweedListener({
      expectedAyah: targetReciteVerse.textUthmani,
      verseKey: targetReciteVerse.verseKey,
      locale,
      onWaveformFrame: (samples, rms) => {
        waveSamplesRef.current = new Float32Array(samples);
        waveRmsRef.current = rms;
      },
      onLiveTranscript: (txt) => {
        liveTranscriptRef.current = `${liveTranscriptRef.current}${txt}`;
        setLiveTranscript(liveTranscriptRef.current);
      },
      onLiveFeedbackText: (txt) => setLiveFeedback((prev) => `${prev}${txt}`),
      onModeResolved: (_, noteAr) => setLiveStatus(noteAr),
      onError: (msg) => {
        setLiveStatus(msg);
        setIsListening(false);
      },
    });

    if (listeningCancelRef.current) {
      await ctrl.stop();
      return;
    }
    listenerRef.current = ctrl;
  };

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
    setRecalcLoading(false);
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
                onClick={() => setTab('tajweed')}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[40px] rounded-2xl text-xs font-bold border active:scale-95 transition touch-manipulation ${
                  tab === 'tajweed'
                    ? 'bg-emerald-400/20 border-emerald-300/45 text-emerald-100'
                    : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                }`}
              >
                <Mic className="w-4 h-4 shrink-0" />
                <span>{t.quranModal.tabTajweed}</span>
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
                onVersesLoaded={setVerses}
                initialJuz={initialJuz}
                initialPage={jumpToPage}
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
                  setTab('quran');
                }}
              />
            )}

            {tab === 'tajweed' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">{t.quranModal.tajweedTitle}</h3>
                    <p className="text-xs text-white/65">{t.quranModal.tajweedSubtitle}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={t.mushaf.tabSurah}
                      value={selectedSurahId}
                      onChange={(e) => {
                        setSelectedSurahId(Number(e.target.value));
                        setReciteVerseIdx(0);
                        setTajweedResult(null);
                      }}
                      className="rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-1.5 text-xs text-amber-100 font-semibold"
                    >
                      {ALL_SURAHS_META.map((s) => (
                        <option key={s.id} value={s.id} className="bg-slate-900">
                          {s.id}. {isAr ? `سورة ${s.nameArabic}` : `${s.nameTranslit} (${s.nameArabic})`}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={t.quranModal.selectAyah}
                      value={reciteVerseIdx}
                      onChange={(e) => {
                        setReciteVerseIdx(Number(e.target.value));
                        setTajweedResult(null);
                      }}
                      className="rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-1.5 text-xs text-white"
                    >
                      {verses.map((v, i) => (
                        <option key={v.verseKey} value={i} className="bg-slate-900">
                          {L('آية', 'Verset', 'Ayah')} {v.ayahNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {targetReciteVerse && (
                  <div className="p-5 rounded-2xl bg-white/[0.06] border border-white/15 text-center space-y-3">
                    <p dir="rtl" className="font-quran text-2xl sm:text-3xl leading-[2.3] text-amber-50">
                      {targetReciteVerse.textUthmani}
                    </p>

                    {/* Reactive Liquid Waveform Canvas */}
                    <div className="relative h-28 rounded-2xl bg-slate-950/50 border border-white/10 overflow-hidden">
                      <canvas
                        ref={waveCanvasRef}
                        width={640}
                        height={112}
                        className="w-full h-full"
                      />
                      <div className="absolute inset-x-0 bottom-2 text-center text-[11px] text-white/70 px-2">
                        {liveStatus || t.quranModal.startReciting}
                      </div>
                    </div>

                    <div className="flex justify-center">
                      <button
                        type="button"
                        disabled={analyzingTajweed}
                        onClick={() => void handleToggleRecitationMic()}
                        className={`inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-bold text-sm border transition disabled:opacity-50 ${
                          isListening
                            ? 'bg-rose-500/25 border-rose-300/50 text-rose-100 animate-pulse'
                            : 'bg-emerald-500/25 hover:bg-emerald-500/35 border-emerald-300/50 text-emerald-50'
                        }`}
                      >
                        {isListening ? (
                          <>
                            <MicOff className="w-4 h-4" />
                            <span>{t.quranModal.stopAnalyze}</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-4 h-4" />
                            <span>
                              {analyzingTajweed
                                ? t.quranModal.analyzingBtn
                                : t.quranModal.startReciting}
                            </span>
                          </>
                        )}
                      </button>
                    </div>

                    {(liveTranscript || liveFeedback) && (
                      <div className="text-start p-3.5 rounded-2xl bg-black/25 border border-white/10 space-y-1.5 text-xs">
                        {liveTranscript && (
                          <p className="text-white/85">
                            <strong className="text-emerald-300">
                              {t.quranModal.liveTranscriptLabel}:{' '}
                            </strong>
                            <span dir="rtl">{liveTranscript}</span>
                          </p>
                        )}
                        {liveFeedback && (
                          <p className="text-amber-100">
                            <strong className="text-amber-300">
                              {t.quranModal.liveGuidanceLabel}:{' '}
                            </strong>
                            {liveFeedback}
                          </p>
                        )}
                      </div>
                    )}

                    {analyzingTajweed && (
                      <p className="text-xs text-emerald-200 animate-pulse">
                        {t.quranModal.analyzingBtn}
                      </p>
                    )}

                    {tajweedResult && (
                      <div className="text-start p-4 rounded-2xl bg-emerald-950/35 border border-emerald-300/30 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-emerald-200">
                            {tajweedResult.encouragementAr}
                          </span>
                          <span
                            dir="ltr"
                            className={`font-mono px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0 ${
                              tajweedResult.ungradedOffline
                                ? 'bg-sky-400/20 text-sky-100'
                                : tajweedResult.accuracyScore > 0
                                  ? 'bg-emerald-400/20 text-emerald-100'
                                  : 'bg-amber-400/20 text-amber-100'
                            }`}
                          >
                            {tajweedResult.ungradedOffline
                              ? L('تمرين أوفلاين', 'Hors ligne', 'Offline Practice')
                              : `${t.quranModal.accuracyLabel}: ${Math.round(tajweedResult.accuracyScore)}%`}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {tajweedResult.ruleNotes.map((note, idx) => (
                            <div
                              key={idx}
                              className={`p-3 rounded-xl border text-xs space-y-1 ${
                                note.severity === 'mastered'
                                  ? 'bg-emerald-500/10 border-emerald-300/25'
                                  : 'bg-amber-500/10 border-amber-300/25'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span dir="rtl" className="font-quran text-base text-white">
                                  {note.word}
                                </span>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/85">
                                  {note.ruleNameAr}
                                </span>
                              </div>
                              <p className="text-[11px] text-white/80 leading-relaxed">
                                {note.guidanceAr}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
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
                              setJumpToPage(khatmahMetrics.fromPage);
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
              <div className="space-y-4">
                {/* Offline Emotional Heart Compass («بماذا يشعر قلبك الآن؟») */}
                <div className="p-4 rounded-3xl bg-gradient-to-r from-amber-950/45 via-slate-900/75 to-teal-950/45 border border-amber-300/30 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs sm:text-sm font-extrabold text-amber-100">
                        {L(
                          'بوصلة المشاعر والشفاء القرآني — بماذا يشعر قلبك الآن؟ (تعمل بدون إنترنت)',
                          'Boussole Émotionnelle Coranique — Que ressent votre cœur ? (100 % hors-ligne)',
                          'Quranic Heart Compass — How Does Your Heart Feel Right Now? (Offline)'
                        )}
                      </h4>
                    </div>
                    {selectedEmotion && (
                      <button
                        type="button"
                        onClick={() => setSelectedEmotion(null)}
                        className="text-[11px] text-white/65 hover:text-white"
                      >
                        {L('إغلاق البطاقة', 'Fermer', 'Close')}
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {EMOTIONAL_HEART_COMPASS.map((em) => {
                      const active = selectedEmotion?.id === em.id;
                      return (
                        <button
                          key={em.id}
                          type="button"
                          onClick={() => void handleSelectEmotion(em)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                            active
                              ? 'bg-amber-400/25 border-amber-300/55 text-amber-50 shadow-sm'
                              : 'bg-black/30 border-white/12 text-white/80 hover:bg-white/10'
                          }`}
                        >
                          <span>{em.emoji}</span>
                          <span>{L(em.labelAr, em.labelFr, em.labelEn)}</span>
                        </button>
                      );
                    })}
                  </div>

                  {selectedEmotion && (
                    <div className="p-3.5 rounded-2xl bg-black/40 border border-amber-300/30 space-y-2.5">
                      {emotionVerse && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-amber-200">
                              {ALL_SURAHS_META[selectedEmotion.surahId - 1]?.nameArabic} ({emotionVerse.verseKey})
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const reciter = QURAN_RECITERS[0];
                                  void audioEngine.playQuranAyah({
                                    globalAyahNumber: emotionVerse.globalNumber || 1,
                                    verseKey: emotionVerse.verseKey,
                                    reciter,
                                    locale,
                                  });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-[11px] font-bold text-emerald-100"
                              >
                                <Play className="w-3 h-3" />
                                <span>{L('استمع للآية', 'Écouter', 'Listen')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSurahId(selectedEmotion.surahId);
                                  setTab('quran');
                                }}
                                className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white/85"
                              >
                                {L('فتح السورة', 'Sourate', 'Open Surah')}
                              </button>
                            </div>
                          </div>
                          <p dir="rtl" className="font-quran text-lg sm:text-xl text-white leading-loose">
                            ﴿ {emotionVerse.textUthmani} ﴾
                          </p>
                        </div>
                      )}

                      <p className="text-xs text-emerald-100/95 leading-relaxed">
                        {L(
                          selectedEmotion.comfortAr,
                          selectedEmotion.comfortFr,
                          selectedEmotion.comfortEn
                        )}
                      </p>

                      <p dir="rtl" className="font-quran text-sm sm:text-base text-amber-100 bg-white/5 p-2.5 rounded-xl border border-white/10">
                        {selectedEmotion.duaAr}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-white/75">
                          💡 {L(selectedEmotion.practicalStepAr, selectedEmotion.practicalStepFr, selectedEmotion.practicalStepEn)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleAskAI(
                              L(
                                `أشعر الآن بـ «${selectedEmotion.labelAr}»؛ أعطني تدبراً عميقاً لآية (${selectedEmotion.surahId}:${selectedEmotion.ayahNumber}) ووصية إيمانية عملية.`,
                                `Je ressens « ${selectedEmotion.labelFr} » ; offre-moi une méditation profonde du verset (${selectedEmotion.surahId}:${selectedEmotion.ayahNumber}).`,
                                `I am feeling “${selectedEmotion.labelEn}”; share a deep reflection on verse (${selectedEmotion.surahId}:${selectedEmotion.ayahNumber}).`
                              )
                            )
                          }
                          className="px-3 py-1.5 rounded-full bg-teal-500/25 hover:bg-teal-500/35 border border-teal-300/45 text-[11px] font-extrabold text-teal-100"
                        >
                          {L('توسّع مع المساعد الذكي ✨', 'Approfondir avec l’IA ✨', 'Deepen with Gemini AI ✨')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Multi-Turn Gemini AI Scholarly Companion */}
                <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-emerald-950/55 via-slate-900/70 to-amber-950/40 border border-emerald-300/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-200 shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-extrabold text-white">
                          {L(
                            'رفيق مِشكاة الذكي — محادثة ممتدة وتخصصات علمية',
                            'Compagnon IA Mishkah — Dialogue continu & Spécialités',
                            'Mishkah Gemini AI — Multi-Turn Scholarly Chat'
                          )}
                        </h3>
                        <p className="text-[11px] text-white/70">
                          {L(
                            'يتذكر سياق حوارك، ويدعم التخصص في التدبر أو التجويد أو التحفيظ أو فقه العبادات.',
                            'Mémorise le fil de votre échange en Tafsir, Tajwid, Hifz ou Adoration.',
                            'Remembers conversation context across Tafsir, Tajweed, Hifz & Worship.'
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          isGeminiAIReady()
                            ? 'bg-emerald-500/20 border-emerald-300/45 text-emerald-100'
                            : 'bg-amber-500/20 border-amber-300/45 text-amber-100'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{isGeminiAIReady() ? 'Gemini AI ✓' : L('مفتاح', 'Clé', 'Key')}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowKeyConfig((v) => !v)}
                        className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-[10px] font-bold text-white/85 transition"
                      >
                        {L('المفتاح', 'Clé API', 'API Key')}
                      </button>
                      {chatTurns.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setChatTurns([]);
                            setAiReply(null);
                            void saveAIChatHistory([]);
                          }}
                          title={L('مسح المحادثة', 'Effacer', 'Clear Chat')}
                          className="p-1.5 rounded-full bg-white/10 hover:bg-rose-500/25 text-white/70 hover:text-rose-200 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Specialist Persona Selector */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'tadabbur' as CompanionPersona, ar: '📖 عالم التدبر', fr: '📖 Tafsir', en: '📖 Tafsir Scholar' },
                        { id: 'tajweed' as CompanionPersona, ar: '🎙️ معلّم التجويد', fr: '🎙️ Tajwid', en: '🎙️ Tajweed Coach' },
                        { id: 'hifz' as CompanionPersona, ar: '🧠 شيخ التحفيظ', fr: '🧠 Mentor Hifz', en: '🧠 Hifz Mentor' },
                        { id: 'worship' as CompanionPersona, ar: '🌿 فقه وتزكية', fr: '🌿 Adoration', en: '🌿 Worship Guide' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setAiPersona(p.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                          aiPersona === p.id
                            ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-50'
                            : 'bg-black/25 border-white/10 text-white/70 hover:bg-white/10'
                        }`}
                      >
                        {L(p.ar, p.fr, p.en)}
                      </button>
                    ))}
                  </div>

                  {showKeyConfig && (
                    <div className="p-3 rounded-2xl bg-black/35 border border-white/15 space-y-2">
                      <div className="text-[11px] text-white/75">
                        {L(
                          'التطبيق مزوّد بمفتاح مدمج يعمل تلقائياً؛ يمكنك اختيارياً إدخال مفتاح Google AI Studio خاص بك أدناه:',
                          'Une clé intégrée est déjà active ; vous pouvez optionnellement définir votre propre clé Gemini :',
                          'Built-in Gemini AI is already active; optionally set your own personal Gemini API key below:'
                        )}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="password"
                          value={customKeyDraft}
                          onChange={(e) => setCustomKeyDraft(e.target.value)}
                          placeholder="AIzaSy... (اختياري / Optional)"
                          dir="ltr"
                          className="flex-1 rounded-xl bg-slate-950/90 border border-white/20 px-3 py-2 text-xs font-mono text-white placeholder:text-white/40 focus:outline-none focus:border-emerald-300"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setCustomGeminiApiKey(customKeyDraft);
                            setKeySavedNotice(
                              customKeyDraft.trim()
                                ? L('تم حفظ المفتاح المخصّص ✓', 'Clé personnalisée enregistrée ✓', 'Custom key saved ✓')
                                : L('تمت العودة للمفتاح المدمج التلقائي ✓', 'Retour à la clé intégrée ✓', 'Restored built-in key ✓')
                            );
                          }}
                          className="px-3.5 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-xs font-bold text-emerald-100 transition"
                        >
                          {L('حفظ', 'Enregistrer', 'Save')}
                        </button>
                      </div>
                      {keySavedNotice && <div className="text-[11px] text-emerald-200">{keySavedNotice}</div>}
                    </div>
                  )}

                  {/* Quick Scholarly Prompts */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      L(
                        `ما أهم مقاصد سورة ${ALL_SURAHS_META[selectedSurahId - 1]?.nameArabic || 'الفاتحة'} ولطائفها التدبرية؟`,
                        `Quels sont les thèmes majeurs de Sourate ${ALL_SURAHS_META[selectedSurahId - 1]?.nameTranslit || 'Al-Fatiha'} ?`,
                        `What are the core themes and spiritual gems of Surah ${ALL_SURAHS_META[selectedSurahId - 1]?.nameTranslit || 'Al-Fatiha'}?`
                      ),
                      L(
                        `اذكر أبرز أحكام التجويد والمتشابهات في سورة ${ALL_SURAHS_META[selectedSurahId - 1]?.nameArabic || 'الفاتحة'}`,
                        `Quelles règles de Tajwid observer dans Sourate ${ALL_SURAHS_META[selectedSurahId - 1]?.nameTranslit || 'Al-Fatiha'} ?`,
                        `Key Tajweed rules & Mutashabihat in Surah ${ALL_SURAHS_META[selectedSurahId - 1]?.nameTranslit || 'Al-Fatiha'}`
                      ),
                      L(
                        'صمّم لي جدول مراجعة يومي مرن للجمع بين الحفظ الجديد والمراجعة القديمة',
                        'Propose-moi un programme équilibré entre nouveau Hifz et révision',
                        'Design a balanced daily routine combining new Hifz and review'
                      ),
                    ].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={aiLoading}
                        onClick={() => void handleAskAI(preset)}
                        className="px-3 py-1.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] text-amber-100/95 transition text-start"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  {/* Multi-Turn Conversation Thread */}
                  {chatTurns.length > 0 && (
                    <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1 pt-1">
                      {chatTurns.map((turn) =>
                        turn.role === 'user' ? (
                          <div key={turn.id} className="flex justify-end">
                            <div className="max-w-[85%] px-3.5 py-2.5 rounded-2xl bg-amber-400/20 border border-amber-300/35 text-xs text-amber-50 font-semibold">
                              {turn.text}
                            </div>
                          </div>
                        ) : (
                          <div
                            key={turn.id}
                            className="p-4 rounded-2xl bg-black/40 border border-white/12 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-extrabold text-emerald-200 flex items-center gap-1">
                                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                <span>{L('رفيق مِشكاة', 'Compagnon Mishkah', 'Mishkah Scholar')}</span>
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await saveTadabburBookmark({
                                      id: `ai-${turn.id}`,
                                      verseKey: `${selectedSurahId}:1`,
                                      root: 'تدبر ذكي',
                                      meaningAr: turn.text.slice(0, 320),
                                      tafsirMuyassar: turn.quranicReference || '',
                                      asbabAlNuzul: turn.actionableStep || '',
                                      savedAt: Date.now(),
                                    });
                                    setSavedNoticeId(turn.id);
                                    audioEngine.playCrystalDroplet(4, true);
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[10px] font-bold text-amber-100"
                                >
                                  <Bookmark className="w-3 h-3" />
                                  <span>
                                    {savedNoticeId === turn.id
                                      ? L('حُفظت بالدفتر ✓', 'Enregistré ✓', 'Saved ✓')
                                      : L('حفظ بالدفتر', 'Sauver', 'Bookmark')}
                                  </span>
                                </button>
                                <span className="text-[10px] text-white/55">
                                  {turn.source === 'ai' ? 'Gemini AI' : 'Offline'}
                                </span>
                              </div>
                            </div>

                            <p className="text-xs sm:text-sm text-white/90 leading-loose whitespace-pre-line">
                              {turn.text}
                            </p>

                            {turn.quranicReference && (
                              <div className="p-2.5 rounded-xl bg-amber-400/10 border border-amber-300/25 font-quran text-sm text-amber-50">
                                {turn.quranicReference}
                              </div>
                            )}
                            {turn.actionableStep && (
                              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-300/25 text-xs text-emerald-100">
                                💡 {turn.actionableStep}
                              </div>
                            )}
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {/* Input Form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleAskAI();
                    }}
                    className="flex flex-col sm:flex-row gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={aiQuestion}
                      onChange={(e) => setAiQuestion(e.target.value)}
                      placeholder={L(
                        'تحاور مع رفيق مِشكاة في التفسير، التجويد، الحفظ، أو سؤالك الإيماني...',
                        'Échangez en continu sur un verset, le Tajwid, le Hifz...',
                        'Continue your scholarly chat on Tafsir, Tajweed, Hifz...'
                      )}
                      className="flex-1 rounded-2xl bg-slate-950/85 border border-white/20 px-4 py-3 text-xs sm:text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300"
                    />
                    <button
                      type="submit"
                      disabled={aiLoading || !aiQuestion.trim()}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-2xl bg-gradient-to-r from-emerald-500/35 to-amber-500/35 hover:from-emerald-500/45 hover:to-amber-500/45 disabled:opacity-45 border border-amber-300/45 text-xs sm:text-sm font-extrabold text-white transition"
                    >
                      <Sparkles className={`w-4 h-4 text-amber-200 ${aiLoading ? 'animate-spin' : ''}`} />
                      <span>
                        {aiLoading
                          ? L('يتدبّر الإجابة...', 'Réflexion IA...', 'Thinking...')
                          : L('إرسال', 'Envoyer', 'Send')}
                      </span>
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
