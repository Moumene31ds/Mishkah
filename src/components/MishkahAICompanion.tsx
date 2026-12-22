'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Heart,
  KeyRound,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { ALL_SURAHS_META, type QuranVerse } from '@/data/quranSeed';
import { QURAN_RECITERS } from '@/data/muezzins';
import {
  EMOTIONAL_HEART_COMPASS,
  type EmotionalRemedy,
} from '@/data/propheticLibrary';
import {
  getAIChatHistory,
  getBundledQuranIndex,
  getSetting,
  recordSpiritualActivityHour,
  saveAIChatHistory,
  saveTadabburBookmark,
  setSetting,
  type AIChatTurnRecord,
} from '@/lib/offlineStore';
import {
  askSpiritualCompanionAI,
  getCustomGeminiApiKey,
  isGeminiAIReady,
  setCustomGeminiApiKey,
  type CompanionPersona,
} from '@/lib/aiCompanion';
import { audioEngine } from '@/lib/audioEngine';
import { useI18n } from '@/lib/i18n';

interface EnhancedTurn extends AIChatTurnRecord {
  followUpSuggestions?: string[];
  persona?: CompanionPersona;
}

export interface AIChatThread {
  id: string;
  title: string;
  persona: CompanionPersona;
  updatedAt: number;
  turns: EnhancedTurn[];
}

type AISubMode = 'chat' | 'heart' | 'tools';

interface MishkahAICompanionProps {
  open: boolean;
  selectedSurahId: number;
  onJumpToSurahAyah: (surahId: number, ayahNumber?: number) => void;
}

const THREADS_STORAGE_KEY = 'mishkah_ai_threads_v2';

const PERSONA_META: Array<{
  id: CompanionPersona;
  emoji: string;
  ar: string;
  fr: string;
  en: string;
  descAr: string;
  descFr: string;
  descEn: string;
  activeClass: string;
  badgeClass: string;
}> = [
  {
    id: 'tadabbur',
    emoji: '📖',
    ar: 'عالم التدبر',
    fr: 'Tafsir & Méditation',
    en: 'Tafsir Scholar',
    descAr: 'الميسر وابن كثير والسعدي',
    descFr: 'Sens profonds & contexte',
    descEn: 'Classical Tafsir & gems',
    activeClass: 'bg-emerald-500/22 border-emerald-300/55 text-emerald-50 shadow-[0_0_20px_rgba(52,211,153,0.18)]',
    badgeClass: 'text-emerald-200',
  },
  {
    id: 'tajweed',
    emoji: '🎙️',
    ar: 'معلّم التجويد',
    fr: 'Coach Tajwid',
    en: 'Tajweed Coach',
    descAr: 'المخارج والمدود والغنة',
    descFr: 'Règles & articulation',
    descEn: 'Articulation & Madd rules',
    activeClass: 'bg-amber-500/22 border-amber-300/55 text-amber-50 shadow-[0_0_20px_rgba(251,191,36,0.18)]',
    badgeClass: 'text-amber-200',
  },
  {
    id: 'hifz',
    emoji: '🧠',
    ar: 'شيخ التحفيظ',
    fr: 'Mentor Hifz',
    en: 'Hifz Mentor',
    descAr: 'المتشابهات وجداول المراجعة',
    descFr: 'Révision & versets proches',
    descEn: 'Plans & Mutashabihat',
    activeClass: 'bg-violet-500/22 border-violet-300/55 text-violet-50 shadow-[0_0_20px_rgba(167,139,250,0.18)]',
    badgeClass: 'text-violet-200',
  },
  {
    id: 'worship',
    emoji: '🌿',
    ar: 'فقه وتزكية',
    fr: 'Adoration & Cœur',
    en: 'Worship Guide',
    descAr: 'فقه ميسر وسكينة القلب',
    descFr: 'Fiqh apaisé & spiritualité',
    descEn: 'Fiqh & heart purification',
    activeClass: 'bg-cyan-500/22 border-cyan-300/55 text-cyan-50 shadow-[0_0_20px_rgba(34,211,238,0.18)]',
    badgeClass: 'text-cyan-200',
  },
];

function createEmptyThread(persona: CompanionPersona, title: string): AIChatThread {
  return {
    id: `th-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    persona,
    updatedAt: Date.now(),
    turns: [],
  };
}

function parseVerseRef(text?: string): { surahId: number; ayahNumber?: number } | null {
  if (!text) return null;
  const match = /(\d{1,3})\s*:\s*(\d{1,3})/.exec(text);
  if (!match) return null;
  const s = Number(match[1]);
  const a = Number(match[2]);
  if (!Number.isFinite(s) || s < 1 || s > 114) return null;
  return { surahId: s, ayahNumber: Number.isFinite(a) && a >= 1 ? a : undefined };
}

export const MishkahAICompanion = React.memo(function MishkahAICompanion({
  open,
  selectedSurahId,
  onJumpToSurahAyah,
}: MishkahAICompanionProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [subMode, setSubMode] = useState<AISubMode>('chat');
  const [threads, setThreads] = useState<AIChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [showThreadsDrawer, setShowThreadsDrawer] = useState(false);
  const [attachSurahContext, setAttachSurahContext] = useState(true);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [customKeyDraft, setCustomKeyDraft] = useState('');
  const [keySavedNotice, setKeySavedNotice] = useState<string | null>(null);

  // Heart compass
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionalRemedy | null>(null);
  const [emotionVerse, setEmotionVerse] = useState<QuranVerse | null>(null);

  // Optional Web Speech API dictation
  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const requestEpochRef = useRef(0);

  const currentSurah = useMemo(
    () => ALL_SURAHS_META[selectedSurahId - 1] || ALL_SURAHS_META[0],
    [selectedSurahId]
  );

  // Detect SpeechRecognition support
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  // Load persisted threads (auto-migrating legacy chat history into thread 1)
  useEffect(() => {
    if (!open) return;
    setCustomKeyDraft(getCustomGeminiApiKey());
    let cancelled = false;
    void (async () => {
      const saved = await getSetting<AIChatThread[]>(THREADS_STORAGE_KEY, []);
      if (cancelled) return;
      if (Array.isArray(saved) && saved.length > 0) {
        setThreads(saved);
        setActiveThreadId((prev) => (prev && saved.some((t) => t.id === prev) ? prev : saved[0].id));
        return;
      }
      const legacy = await getAIChatHistory();
      if (cancelled) return;
      const first = createEmptyThread(
        'tadabbur',
        legacy.length > 0
          ? legacy[0].text.slice(0, 32)
          : L('جلسة جديدة', 'Nouveau fil', 'New Session')
      );
      first.turns = legacy;
      setThreads([first]);
      setActiveThreadId(first.id);
      if (legacy.length > 0) {
        void setSetting(THREADS_STORAGE_KEY, [first]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, L]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) || threads[0] || null,
    [threads, activeThreadId]
  );

  const activePersona: CompanionPersona = activeThread?.persona || 'tadabbur';
  const turns = activeThread?.turns || [];

  const persistThreads = useCallback((next: AIChatThread[]) => {
    const trimmed = next.slice(0, 18);
    setThreads(trimmed);
    void setSetting(THREADS_STORAGE_KEY, trimmed);
  }, []);

  useEffect(() => {
    if (subMode === 'chat' && turns.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [turns.length, aiLoading, subMode]);

  const handleNewThread = useCallback(
    (persona: CompanionPersona = activePersona) => {
      const fresh = createEmptyThread(
        persona,
        L('جلسة تدبر جديدة', 'Nouvelle session', 'New Reflection')
      );
      persistThreads([fresh, ...threads]);
      setActiveThreadId(fresh.id);
      setSubMode('chat');
      setShowThreadsDrawer(false);
    },
    [activePersona, L, persistThreads, threads]
  );

  const handleDeleteThread = useCallback(
    (threadId: string) => {
      const remaining = threads.filter((t) => t.id !== threadId);
      if (remaining.length === 0) {
        const fresh = createEmptyThread('tadabbur', L('جلسة جديدة', 'Nouveau fil', 'New Session'));
        persistThreads([fresh]);
        setActiveThreadId(fresh.id);
        void saveAIChatHistory([]);
      } else {
        persistThreads(remaining);
        if (activeThreadId === threadId) setActiveThreadId(remaining[0].id);
      }
    },
    [threads, activeThreadId, L, persistThreads]
  );

  const handleSelectPersona = useCallback(
    (persona: CompanionPersona) => {
      if (!activeThread) return;
      const updated = threads.map((t) =>
        t.id === activeThread.id ? { ...t, persona, updatedAt: Date.now() } : t
      );
      persistThreads(updated);
    },
    [activeThread, threads, persistThreads]
  );

  const handleAskAI = useCallback(
    async (presetQuestion?: string) => {
      const q = (presetQuestion ?? aiQuestion).trim();
      if (!q || aiLoading) return;
      if (!presetQuestion) setAiQuestion('');
      setSubMode('chat');

      let targetThread = activeThread;
      let baseThreads = threads;
      if (!targetThread) {
        targetThread = createEmptyThread('tadabbur', q.slice(0, 32));
        baseThreads = [targetThread];
        setActiveThreadId(targetThread.id);
      }

      const myEpoch = ++requestEpochRef.current;
      const threadId = targetThread.id;
      const threadPersona = targetThread.persona;
      const prevTurns = targetThread.turns;

      const userTurn: EnhancedTurn = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: q,
        createdAt: Date.now(),
        persona: threadPersona,
      };
      const withUser: EnhancedTurn[] = [...prevTurns, userTurn].slice(-30);
      const nextTitle =
        prevTurns.length === 0 ? q.slice(0, 36) : targetThread.title;

      const updatedWithUser = baseThreads.map((t) =>
        t.id === threadId
          ? { ...t, title: nextTitle, turns: withUser, updatedAt: Date.now() }
          : t
      );
      persistThreads(updatedWithUser);
      setAiLoading(true);

      try {
        const ctx = attachSurahContext && currentSurah
          ? `سورة ${currentSurah.nameArabic} (${currentSurah.nameTranslit}) — رقم ${currentSurah.id}`
          : '';
        const res = await askSpiritualCompanionAI({
          question: q,
          surahContext: ctx,
          locale,
          persona: threadPersona,
          history: prevTurns.slice(-6).map((c) => ({ role: c.role, text: c.text })),
        });
        if (requestEpochRef.current !== myEpoch) return;
        const botTurn: EnhancedTurn = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.data.answer,
          quranicReference: res.data.quranicReference,
          actionableStep: res.data.actionableStep,
          followUpSuggestions: res.data.followUpSuggestions,
          source: res.source,
          persona: threadPersona,
          createdAt: Date.now(),
        };
        const finalTurns = [...withUser, botTurn].slice(-30);
        persistThreads(
          updatedWithUser.map((t) =>
            t.id === threadId ? { ...t, turns: finalTurns, updatedAt: Date.now() } : t
          )
        );
        void saveAIChatHistory(finalTurns);
        void recordSpiritualActivityHour();
      } catch {
        if (requestEpochRef.current !== myEpoch) return;
        const errTurn: EnhancedTurn = {
          id: `a-err-${Date.now()}`,
          role: 'assistant',
          text: L(
            'تعذر الاتصال بالمساعد الذكي حالياً. يرجى المحاولة مرة أخرى بعد لحظات.',
            'Connexion au compagnon IA temporairement indisponible. Veuillez réessayer.',
            'Unable to reach the AI companion right now. Please try again shortly.'
          ),
          source: 'offline',
          persona: threadPersona,
          createdAt: Date.now(),
        };
        persistThreads(
          updatedWithUser.map((t) =>
            t.id === threadId ? { ...t, turns: [...withUser, errTurn].slice(-30) } : t
          )
        );
      } finally {
        setAiLoading(false);
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
      }
    },
    [aiQuestion, aiLoading, activeThread, threads, attachSurahContext, currentSurah, locale, L, persistThreads]
  );

  const handleToggleDictation = useCallback(() => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    try {
      const rec = new Ctor();
      rec.lang = isAr ? 'ar-SA' : isFr ? 'fr-FR' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setAiQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  }, [listening, isAr, isFr]);

  const handleSelectEmotion = useCallback(async (remedy: EmotionalRemedy) => {
    audioEngine.playCrystalDroplet(3, false);
    setSelectedEmotion(remedy);
    const idx = await getBundledQuranIndex();
    setEmotionVerse(idx?.byKey.get(`${remedy.surahId}:${remedy.ayahNumber}`) || null);
  }, []);

  const quickTools = useMemo(
    () => [
      {
        id: 'map',
        persona: 'tadabbur' as CompanionPersona,
        emoji: '🗺️',
        title: L('خريطة السورة ومقاصدها', 'Carte & Thèmes de la sourate', 'Surah Map & Core Themes'),
        desc: L(
          `ملخص لطائف ومقاصد سورة ${currentSurah.nameArabic}`,
          `Thèmes majeurs de ${currentSurah.nameTranslit}`,
          `Themes & gems of Surah ${currentSurah.nameTranslit}`
        ),
        prompt: L(
          `قدّم لي خريطة معرفية واضحة ومقاصد سورة ${currentSurah.nameArabic} مع ٣ لطائف تدبرية عميقة.`,
          `Donne-moi une carte claire et 3 perles de méditation de Sourate ${currentSurah.nameTranslit}.`,
          `Give me a clear thematic map and 3 deep reflections of Surah ${currentSurah.nameTranslit}.`
        ),
      },
      {
        id: 'tajweed',
        persona: 'tajweed' as CompanionPersona,
        emoji: '🎯',
        title: L('فحص التجويد والمتشابهات', 'Audit Tajwid & Versets proches', 'Tajweed & Mutashabihat Check'),
        desc: L(
          `أدق الأحكام في سورة ${currentSurah.nameArabic}`,
          `Règles clés de ${currentSurah.nameTranslit}`,
          `Key rules in Surah ${currentSurah.nameTranslit}`
        ),
        prompt: L(
          `اذكر أبرز أحكام التجويد (المدود، الغنة، الإخفاء، القلقلة) والمتشابهات اللفظية في سورة ${currentSurah.nameArabic}.`,
          `Quelles règles de Tajwid (Madd, Ghounnah, Ikhfâ, Qalqalah) observer dans Sourate ${currentSurah.nameTranslit} ?`,
          `List key Tajweed rules and Mutashabihat nuances to watch in Surah ${currentSurah.nameTranslit}.`
        ),
      },
      {
        id: 'hifz',
        persona: 'hifz' as CompanionPersona,
        emoji: '📅',
        title: L('خطة حفظ ومراجعة مرنة', 'Programme Hifz équilibré', 'Custom Hifz & Review Plan'),
        desc: L(
          'توازن يومي بين الحفظ الجديد والمراجعة',
          'Équilibre entre nouveau Hifz et révision',
          'Balance new memorization & review'
        ),
        prompt: L(
          'صمّم لي جدولاً يومياً مرناً في ٣٠ دقيقة يجمع بين الحفظ الجديد وتثبيت المراجعة القديمة دون إرهاق.',
          'Conçois un planning quotidien doux de 30 min combinant nouveau Hifz et révision.',
          'Design a calm 30-minute daily schedule balancing new Hifz with long-term review.'
        ),
      },
      {
        id: 'heart',
        persona: 'worship' as CompanionPersona,
        emoji: '🕊️',
        title: L('وصية خشوع وسكينة', 'Conseil de sérénité & Khouchou‘', 'Khushu & Heart Serenity Guide'),
        desc: L(
          'خطوات عملية لحضور القلب في الصلاة',
          'Retrouver la présence du cœur en prière',
          'Practical steps for mindful Salah'
        ),
        prompt: L(
          'أعطني ٥ خطوات عملية لطيفة ومأثورة لاستحضار الخشوع وحضور القلب في الصلوات الخمس وسط انشغال اليوم.',
          'Donne-moi 5 étapes pratiques pour retrouver le Khouchou‘ dans la prière quotidienne.',
          'Share 5 gentle, prophetic practical steps to cultivate Khushu in daily prayers.'
        ),
      },
    ],
    [currentSurah, L]
  );

  return (
    <div className="space-y-3.5">
      {/* Zone 1: Top Workspace Command Bar */}
      <div className="p-3.5 sm:p-4 rounded-3xl bg-gradient-to-br from-emerald-950/60 via-slate-900/75 to-amber-950/45 border border-emerald-300/25 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400/25 to-emerald-400/25 border border-amber-300/45 flex items-center justify-center text-amber-200 shrink-0 shadow-[0_0_24px_rgba(251,191,36,0.18)]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-white truncate">
                  {L('استوديو رفيق مِشكاة الذكي', 'Studio IA Mishkah', 'Mishkah AI Studio')}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border shrink-0 ${
                    isGeminiAIReady()
                      ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                      : 'bg-amber-500/20 border-amber-300/40 text-amber-100'
                  }`}
                >
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  <span>{isGeminiAIReady() ? 'Gemini' : 'Offline'}</span>
                </span>
              </div>
              <p className="text-[11px] text-white/65 truncate">
                {L(
                  'محادثات متعددة · ربط مباشر بالمصحف · بوصلة القلوب',
                  'Fils multiples · Liens directs Coran · Boussole du cœur',
                  'Multi-Thread Memory · Direct Mushaf Jumps · Heart Compass'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAttachSurahContext((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold border transition ${
                attachSurahContext
                  ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                  : 'bg-white/5 border-white/15 text-white/60'
              }`}
              title={L('إرفاق سياق السورة الحالية', 'Attacher le contexte de la sourate', 'Attach current Surah context')}
            >
              <BookOpen className="w-3 h-3" />
              <span>{currentSurah.nameArabic}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowThreadsDrawer((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold bg-white/8 hover:bg-white/15 border border-white/15 text-white/85 transition"
            >
              <MessageSquare className="w-3 h-3" />
              <span>{threads.length}</span>
            </button>
            <button
              type="button"
              onClick={() => handleNewThread()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/40 text-emerald-100 transition"
            >
              <Plus className="w-3 h-3" />
              <span className="hidden sm:inline">{L('جديدة', 'Nouveau', 'New')}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowKeyConfig((v) => !v)}
              aria-label={L('مفتاح API', 'Clé API', 'API Key')}
              className={`p-1.5 rounded-full border transition ${
                showKeyConfig
                  ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                  : 'bg-white/8 hover:bg-white/15 border-white/15 text-white/75'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Sub-Mode Segmented Pill Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-black/30 border border-white/10">
          {(
            [
              { id: 'chat' as AISubMode, icon: MessageSquare, label: L('المحادثة العلمية', 'Dialogue IA', 'Scholarly Chat') },
              { id: 'heart' as AISubMode, icon: Heart, label: L('بوصلة القلب', 'Boussole du cœur', 'Heart Compass') },
              { id: 'tools' as AISubMode, icon: Wand2, label: L('قوالب سريعة', 'Outils rapides', 'Quick Tools') },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const active = subMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSubMode(m.id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-[11px] font-bold transition ${
                  active
                    ? 'bg-white/15 text-white border border-white/25 shadow-sm'
                    : 'text-white/65 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Optional Threads Switcher Drawer */}
        {showThreadsDrawer && (
          <div className="p-2.5 rounded-2xl bg-black/40 border border-white/12 space-y-1.5 max-h-44 overflow-y-auto">
            {threads.map((th) => (
              <div
                key={th.id}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition cursor-pointer ${
                  th.id === activeThread?.id
                    ? 'bg-emerald-500/20 border-emerald-300/40 text-white'
                    : 'bg-white/[0.03] border-white/10 text-white/75 hover:bg-white/10'
                }`}
                onClick={() => {
                  setActiveThreadId(th.id);
                  setShowThreadsDrawer(false);
                  setSubMode('chat');
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">{th.title}</div>
                  <div className="text-[10px] text-white/50">
                    {th.turns.length} {L('رسالة', 'msg', 'msgs')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteThread(th.id);
                  }}
                  className="p-1 rounded-lg hover:bg-rose-500/25 text-white/55 hover:text-rose-200"
                  aria-label={L('حذف المحادثة', 'Supprimer', 'Delete thread')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Optional BYOK API Key Panel */}
        {showKeyConfig && (
          <div className="p-3 rounded-2xl bg-black/40 border border-white/15 space-y-2">
            <p className="text-[11px] text-white/75">
              {L(
                'التطبيق مزوّد بمفتاح مدمج تلقائياً؛ يمكنك اختيارياً إضافة مفتاح Google AI Studio مشفّر محلياً (AES-256-GCM):',
                'Clé intégrée active ; vous pouvez optionnellement chiffrer votre clé Gemini personnelle :',
                'Built-in Gemini AI is active; optionally seal your own API key locally (AES-256-GCM):'
              )}
            </p>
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
                      ? L('تم التشفير والحفظ ✓', 'Clé chiffrée ✓', 'Sealed & Saved ✓')
                      : L('تمت العودة للمفتاح المدمج ✓', 'Clé intégrée restaurée ✓', 'Restored built-in key ✓')
                  );
                }}
                className="px-4 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-xs font-bold text-emerald-100"
              >
                {L('حفظ', 'Enregistrer', 'Save')}
              </button>
            </div>
            {keySavedNotice && <div className="text-[11px] text-emerald-200">{keySavedNotice}</div>}
          </div>
        )}
      </div>

      {/* Zone 2: Sub-Views */}
      {subMode === 'heart' && (
        <div className="p-4 rounded-3xl bg-gradient-to-br from-amber-950/40 via-slate-900/70 to-teal-950/40 border border-amber-300/25 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-extrabold text-amber-100">
              {L(
                'بوصلة المشاعر والشفاء القرآني — بماذا يشعر قلبك الآن؟',
                'Boussole Émotionnelle Coranique — Que ressent votre cœur ?',
                'Quranic Heart Compass — How Does Your Heart Feel?'
              )}
            </h4>
            {selectedEmotion && (
              <button
                type="button"
                onClick={() => setSelectedEmotion(null)}
                className="text-[11px] text-white/60 hover:text-white"
              >
                {L('إخفاء', 'Masquer', 'Hide')}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {EMOTIONAL_HEART_COMPASS.map((em) => {
              const active = selectedEmotion?.id === em.id;
              return (
                <button
                  key={em.id}
                  type="button"
                  onClick={() => void handleSelectEmotion(em)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-bold border transition text-start ${
                    active
                      ? 'bg-amber-400/25 border-amber-300/55 text-amber-50 shadow-md scale-[1.01]'
                      : 'bg-black/30 border-white/10 text-white/80 hover:bg-white/10'
                  }`}
                >
                  <span className="text-base">{em.emoji}</span>
                  <span className="truncate">{L(em.labelAr, em.labelFr, em.labelEn)}</span>
                </button>
              );
            })}
          </div>

          {selectedEmotion && (
            <div className="p-4 rounded-2xl bg-black/45 border border-amber-300/30 space-y-3">
              {emotionVerse && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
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
                        <span>▶ {L('استمع', 'Écouter', 'Listen')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onJumpToSurahAyah(selectedEmotion.surahId, selectedEmotion.ayahNumber)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white/90"
                      >
                        <span>{L('المصحف', 'Coran', 'Mushaf')}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <p dir="rtl" className="font-quran text-lg sm:text-xl text-white leading-loose">
                    ﴿ {emotionVerse.textUthmani} ﴾
                  </p>
                </div>
              )}

              <p className="text-xs text-emerald-100/95 leading-relaxed">
                {L(selectedEmotion.comfortAr, selectedEmotion.comfortFr, selectedEmotion.comfortEn)}
              </p>
              <p dir="rtl" className="font-quran text-sm sm:text-base text-amber-100 bg-white/5 p-3 rounded-xl border border-white/10">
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
                        `Je ressens « ${selectedEmotion.labelFr} » ; offre-moi une méditation du verset (${selectedEmotion.surahId}:${selectedEmotion.ayahNumber}).`,
                        `I am feeling “${selectedEmotion.labelEn}”; share a deep reflection on verse (${selectedEmotion.surahId}:${selectedEmotion.ayahNumber}).`
                      )
                    )
                  }
                  className="px-3.5 py-1.5 rounded-full bg-teal-500/25 hover:bg-teal-500/35 border border-teal-300/45 text-[11px] font-extrabold text-teal-100"
                >
                  {L('توسّع مع المساعد الذكي ✨', 'Approfondir avec l’IA ✨', 'Deepen in Chat ✨')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {subMode === 'tools' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {quickTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => {
                handleSelectPersona(tool.persona);
                void handleAskAI(tool.prompt);
              }}
              className="group p-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/12 hover:border-amber-300/35 text-start transition space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xl">{tool.emoji}</span>
                <ArrowUpRight className="w-4 h-4 text-white/40 group-hover:text-amber-200 transition" />
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-white">{tool.title}</div>
              <div className="text-[11px] text-white/65 leading-relaxed">{tool.desc}</div>
            </button>
          ))}
        </div>
      )}

      {subMode === 'chat' && (
        <div className="space-y-3">
          {/* Persona Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PERSONA_META.map((p) => {
              const active = activePersona === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPersona(p.id)}
                  className={`p-2.5 rounded-2xl border text-start transition ${
                    active
                      ? p.activeClass
                      : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm">{p.emoji}</span>
                    <span className="text-[11px] font-extrabold truncate">{L(p.ar, p.fr, p.en)}</span>
                  </div>
                  <div className="text-[10px] opacity-70 truncate mt-0.5">{L(p.descAr, p.descFr, p.descEn)}</div>
                </button>
              );
            })}
          </div>

          {/* Chat Stage */}
          <div className="p-3 sm:p-4 rounded-3xl bg-black/30 border border-white/10 space-y-3 min-h-[240px] max-h-[380px] overflow-y-auto">
            {turns.length === 0 ? (
              <div className="py-5 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500/20 to-amber-500/20 border border-amber-300/30 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-amber-200" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-extrabold text-white">
                    {L('كيف أُعينك اليوم في رحلتك مع القرآن؟', 'Comment puis-je vous accompagner aujourd’hui ?', 'How can I assist your Quranic journey today?')}
                  </p>
                  <p className="text-[11px] text-white/60">
                    {L('اختر أحد المقترحات أو اكتب سؤالك بالأسفل', 'Choisissez une suggestion ou posez votre question', 'Pick a starter prompt or ask below')}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                  {quickTools.slice(0, 3).map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => void handleAskAI(tool.prompt)}
                      className="px-3 py-1.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] text-amber-100 transition"
                    >
                      {tool.emoji} {tool.title}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              turns.map((turn) => {
                if (turn.role === 'user') {
                  return (
                    <div key={turn.id} className="flex justify-end">
                      <div className="max-w-[85%] px-4 py-2.5 rounded-2xl rounded-ee-md bg-gradient-to-r from-amber-400/25 to-emerald-500/20 border border-amber-300/35 text-xs sm:text-sm text-amber-50 font-semibold leading-relaxed">
                        {turn.text}
                      </div>
                    </div>
                  );
                }

                const refTarget = parseVerseRef(`${turn.quranicReference || ''} ${turn.text}`);
                return (
                  <div
                    key={turn.id}
                    className="p-4 rounded-2xl rounded-es-md bg-white/[0.04] border border-white/12 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-emerald-200 inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>{L('رفيق مِشكاة', 'Compagnon Mishkah', 'Mishkah Scholar')}</span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-white/10 text-white/60 font-mono">
                          {turn.source === 'ai' ? 'Gemini AI' : 'Offline'}
                        </span>
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(
                                `${turn.text}\n${turn.quranicReference || ''}\n${turn.actionableStep || ''}`.trim()
                              );
                              setCopiedId(turn.id);
                              setTimeout(() => setCopiedId((p) => (p === turn.id ? null : p)), 1800);
                            } catch {
                              // Ignore clipboard errors
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/8 hover:bg-white/18 text-[10px] font-bold text-white/80"
                        >
                          {copiedId === turn.id ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedId === turn.id ? L('نُسخ', 'Copié', 'Copied') : L('نسخ', 'Copier', 'Copy')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await saveTadabburBookmark({
                              id: `ai-${turn.id}`,
                              verseKey: refTarget
                                ? `${refTarget.surahId}:${refTarget.ayahNumber || 1}`
                                : `${selectedSurahId}:1`,
                              root: 'تدبر ذكي',
                              meaningAr: turn.text.slice(0, 320),
                              tafsirMuyassar: turn.quranicReference || '',
                              asbabAlNuzul: turn.actionableStep || '',
                              savedAt: Date.now(),
                            });
                            setSavedNoticeId(turn.id);
                            audioEngine.playCrystalDroplet(4, true);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/8 hover:bg-white/18 text-[10px] font-bold text-amber-100"
                        >
                          <Bookmark className="w-3 h-3" />
                          <span>
                            {savedNoticeId === turn.id
                              ? L('حُفظت ✓', 'Enregistré ✓', 'Saved ✓')
                              : L('حفظ', 'Sauver', 'Save')}
                          </span>
                        </button>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-white/92 leading-loose whitespace-pre-line">
                      {turn.text}
                    </p>

                    {turn.quranicReference && (
                      <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-300/25 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-quran text-sm sm:text-base text-amber-50 flex-1 min-w-[180px]">
                          {turn.quranicReference}
                        </span>
                        {refTarget && (
                          <button
                            type="button"
                            onClick={() => onJumpToSurahAyah(refTarget.surahId, refTarget.ayahNumber)}
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-[10px] font-bold text-amber-50 transition"
                          >
                            <BookOpen className="w-3 h-3" />
                            <span>{L('فتح في المصحف', 'Ouvrir Coran', 'Open in Mushaf')}</span>
                          </button>
                        )}
                      </div>
                    )}

                    {turn.actionableStep && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-300/25 text-xs text-emerald-100 leading-relaxed">
                        💡 {turn.actionableStep}
                      </div>
                    )}

                    {Array.isArray(turn.followUpSuggestions) && turn.followUpSuggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {turn.followUpSuggestions.slice(0, 3).map((sug, idx) => (
                          <button
                            key={idx}
                            type="button"
                            disabled={aiLoading}
                            onClick={() => void handleAskAI(sug)}
                            className="px-2.5 py-1 rounded-full bg-white/6 hover:bg-emerald-500/20 border border-white/15 hover:border-emerald-300/40 text-[10px] font-semibold text-white/85 transition text-start"
                          >
                            ↳ {sug}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {aiLoading && (
              <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-emerald-200">
                <Sparkles className="w-4 h-4 text-amber-300 animate-spin shrink-0" />
                <span>{L('يتدبّر رفيق مِشكاة الإجابة...', 'Réflexion en cours...', 'Reflecting on your question...')}</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        </div>
      )}

      {/* Zone 3: Smart Composer Dock */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleAskAI();
        }}
        className="flex items-end gap-2 p-2 rounded-2xl bg-slate-950/85 border border-white/18 focus-within:border-amber-300/60 transition"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={aiQuestion}
          onChange={(e) => {
            setAiQuestion(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.min(120, e.target.scrollHeight)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleAskAI();
            }
          }}
          placeholder={L(
            'اكتب سؤالك في التفسير، التجويد، الحفظ أو سؤالك الإيماني... (Enter للإرسال)',
            'Posez votre question (Tafsir, Tajwid, Hifz)...',
            'Ask about Tafsir, Tajweed, Hifz, or spiritual life... (Enter to send)'
          )}
          className="flex-1 bg-transparent px-2.5 py-2 text-xs sm:text-sm text-white placeholder:text-white/40 resize-none focus:outline-none max-h-[120px]"
        />
        {speechSupported && (
          <button
            type="button"
            onClick={handleToggleDictation}
            aria-label={L('إملاء صوتي', 'Dictée vocale', 'Voice dictation')}
            className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center border transition ${
              listening
                ? 'bg-rose-500/30 border-rose-300/60 text-rose-100 animate-pulse'
                : 'bg-white/8 hover:bg-white/15 border-white/15 text-white/75'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}
        <button
          type="submit"
          disabled={aiLoading || !aiQuestion.trim()}
          className="h-10 px-4 shrink-0 rounded-xl bg-gradient-to-r from-emerald-500/40 to-amber-500/40 hover:from-emerald-500/55 hover:to-amber-500/55 disabled:opacity-40 border border-amber-300/45 text-xs font-extrabold text-white inline-flex items-center gap-1.5 transition"
        >
          <Send className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{L('إرسال', 'Envoyer', 'Send')}</span>
        </button>
      </form>
    </div>
  );
});
