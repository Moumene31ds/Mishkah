'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Layers,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ALL_SURAHS_META, toArabicDigits, type QuranVerse } from '@/data/quranSeed';
import { QURAN_RECITERS } from '@/data/muezzins';
import {
  computeHifzStats,
  createHifzCard,
  CURATED_MUTASHABIHAT,
  generateHifzClozeQuestion,
  getLocalizedMutashabihText,
  getVerseMaskedTokens,
  gradeHifzCardSM2,
  scanSurahMutashabihatOffline,
  type DynamicMutashabihMatch,
  type HifzCardRecord,
  type HifzGrade,
  type HifzMaskMode,
} from '@/lib/hifzEngine';
import {
  getBundledQuranIndex,
  getHifzDeck,
  getSurahVersesOfflineFirst,
  getTodayDateKey,
  recordSpiritualActivityHour,
  removeHifzCard,
  upsertHifzCard,
} from '@/lib/offlineStore';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';

interface HifzStudioViewProps {
  selectedSurahId: number;
  onChangeSurahId: (surahId: number) => void;
  onOpenSurahInMushaf?: (surahId: number) => void;
}

type HifzSubTab = 'practice' | 'deck' | 'quiz' | 'mutashabihat';

export const HifzStudioView = React.memo(function HifzStudioView({
  selectedSurahId,
  onChangeSurahId,
  onOpenSurahInMushaf,
}: HifzStudioViewProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [subTab, setSubTab] = useState<HifzSubTab>('practice');
  const [surahVerses, setSurahVerses] = useState<QuranVerse[]>([]);
  const [ayahStart, setAyahStart] = useState<number>(1);
  const [ayahEnd, setAyahEnd] = useState<number>(7);
  const [maskMode, setMaskMode] = useState<HifzMaskMode>('fade-35');
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [repeatTriple, setRepeatTriple] = useState<boolean>(true);
  const [audioState, setAudioState] = useState(() => audioEngine.getState());

  // SM-2 Deck state
  const [deck, setDeck] = useState<HifzCardRecord[]>([]);
  const [gradeFeedback, setGradeFeedback] = useState<string | null>(null);

  // Cloze Quiz state
  const [quizSeed, setQuizSeed] = useState(1);
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);

  // Mutashabihat state
  const [dynamicParallels, setDynamicParallels] = useState<DynamicMutashabihMatch[]>([]);
  const [scanningMutashabih, setScanningMutashabih] = useState(false);

  const pendingRangeRef = useRef<{ surahId: number; start: number; end: number } | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const surahMeta = useMemo(
    () => ALL_SURAHS_META.find((s) => s.id === selectedSurahId) || ALL_SURAHS_META[0],
    [selectedSurahId]
  );

  useEffect(() => {
    void getHifzDeck().then(setDeck);
  }, []);

  useEffect(() => {
    return audioEngine.subscribe(() => {
      const next = audioEngine.getState();
      setAudioState((prev) => {
        if (
          prev.isQuranPlaying === next.isQuranPlaying &&
          prev.activeQuranVerseKey === next.activeQuranVerseKey &&
          prev.activeReciterId === next.activeReciterId
        ) {
          return prev;
        }
        return next;
      });
    });
  }, []);

  useEffect(() => {
    let active = true;
    setRevealedMap({});
    setPickedOption(null);
    void getSurahVersesOfflineFirst(selectedSurahId).then((res) => {
      if (!active) return;
      setSurahVerses(res.verses);
      const maxV = res.verses.length || surahMeta.versesCount;
      const pending = pendingRangeRef.current;
      if (pending && pending.surahId === selectedSurahId) {
        pendingRangeRef.current = null;
        const clampedStart = Math.max(1, Math.min(maxV, pending.start));
        const clampedEnd = Math.max(clampedStart, Math.min(maxV, pending.end));
        setAyahStart(clampedStart);
        setAyahEnd(clampedEnd);
      } else {
        setAyahStart(1);
        setAyahEnd(Math.min(maxV, 7));
      }
    });
    return () => {
      active = false;
    };
  }, [selectedSurahId, surahMeta.versesCount]);

  // Run dynamic offline 6,236-verse Mutashabihat scan when opening Mutashabihat tab
  useEffect(() => {
    if (subTab !== 'mutashabihat' || surahVerses.length === 0) return;
    let active = true;
    setScanningMutashabih(true);
    void getBundledQuranIndex().then((idx) => {
      if (!active) return;
      if (idx) {
        const found = scanSurahMutashabihatOffline(
          selectedSurahId,
          surahVerses,
          idx.allVerses,
          10
        );
        setDynamicParallels(found);
      } else {
        setDynamicParallels([]);
      }
      setScanningMutashabih(false);
    });
    return () => {
      active = false;
    };
  }, [subTab, selectedSurahId, surahVerses]);

  const todayKey = getTodayDateKey();
  const stats = useMemo(() => computeHifzStats(deck, todayKey), [deck, todayKey]);

  const rangeVerses = useMemo(() => {
    const start = Math.max(1, Math.min(ayahStart, ayahEnd));
    const end = Math.max(ayahStart, ayahEnd);
    return surahVerses.filter((v) => v.ayahNumber >= start && v.ayahNumber <= end);
  }, [surahVerses, ayahStart, ayahEnd]);

  const activeCardId = `hifz-${selectedSurahId}:${Math.min(ayahStart, ayahEnd)}-${Math.max(
    ayahStart,
    ayahEnd
  )}`;
  const existingCard = useMemo(
    () => deck.find((c) => c.id === activeCardId) || null,
    [deck, activeCardId]
  );

  const handleGradeRange = async (grade: HifzGrade) => {
    const base =
      existingCard ||
      createHifzCard(selectedSurahId, ayahStart, ayahEnd, todayKey);
    const updated = gradeHifzCardSM2(base, grade, todayKey);
    const nextDeck = await upsertHifzCard(updated);
    setDeck(nextDeck);
    audioEngine.playCrystalDroplet(grade === 5 ? 6 : 3, grade >= 4);
    void recordSpiritualActivityHour();

    setGradeFeedback(
      L(
        `تم تحديث بطاقة المراجعة ✓ — الموعد القادم بعد ${updated.intervalDays} يوم (${updated.nextReviewDateKey})`,
        `Carte SM-2 mise à jour ✓ — Prochaine révision dans ${updated.intervalDays} j (${updated.nextReviewDateKey})`,
        `SM-2 Card updated ✓ — Next review in ${updated.intervalDays}d (${updated.nextReviewDateKey})`
      )
    );
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null;
      setGradeFeedback(null);
    }, 4500);
  };

  const handlePlayVerseAudio = (v: QuranVerse) => {
    if (audioState.isQuranPlaying && audioState.activeQuranVerseKey === v.verseKey) {
      audioEngine.stopQuranAyah();
      return;
    }
    if (!Number.isFinite(v.globalNumber) || (v.globalNumber ?? 0) < 1) {
      return;
    }
    const reciter =
      QURAN_RECITERS.find((r) => r.id === audioState.activeReciterId) || QURAN_RECITERS[0];
    void audioEngine.playQuranAyah({
      globalAyahNumber: v.globalNumber as number,
      verseKey: v.verseKey,
      surahLabel: isAr ? `سورة ${surahMeta.nameArabic}` : surahMeta.nameTranslit,
      reciter,
      repeatCount: repeatTriple ? 3 : 1,
      locale,
    });
  };

  const clozeQuestion = useMemo(
    () => generateHifzClozeQuestion(rangeVerses.length >= 2 ? rangeVerses : surahVerses, quizSeed),
    [rangeVerses, surahVerses, quizSeed]
  );

  const handlePickQuizOption = (opt: string) => {
    if (!clozeQuestion || pickedOption) return;
    setPickedOption(opt);
    if (opt === clozeQuestion.missingWord) {
      setQuizStreak((s) => s + 1);
      setQuizCorrectCount((c) => c + 1);
      audioEngine.playCrystalDroplet(5, true);
      void recordSpiritualActivityHour();
    } else {
      setQuizStreak(0);
      audioEngine.playCrystalDroplet(1, false);
    }
  };

  return (
    <div className="mishkah-surface-adaptive space-y-4">
      {/* Top KPI & Sub-navigation Banner */}
      <div className="p-4 rounded-3xl bg-gradient-to-br from-emerald-950/55 via-slate-900/70 to-indigo-950/45 border border-emerald-300/30 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-400/20 border border-emerald-300/40 flex items-center justify-center text-emerald-200 shrink-0">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                {L(
                  'مختبر الحفظ الذكي والمتشابهات (SM-2)',
                  'Studio Hifz Intelligent & Mutashabihat (SM-2)',
                  'Smart Hifz SM-2 & Mutashabihat Studio'
                )}
              </h3>
              <p className="text-[11px] text-white/70">
                {L(
                  'إخفاء تدريجي للكلمات، مراجعة متباعدة علمية، اختبار ملء الفراغ، وكاشف المتشابهات القرآنية.',
                  'Masquage progressif des mots, répétition espacée SM-2, quiz actif et parallèles verbaux.',
                  'Progressive word masking, SM-2 spaced repetition, active cloze quiz & verbal parallels.'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px]">
            <span className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 font-bold text-amber-100">
              {L('مستحق اليوم:', 'À réviser :', 'Due Today:')}{' '}
              {formatLocalizedNumber(stats.dueTodayCount, locale)}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 font-bold text-emerald-100">
              {L('المحفوظ:', 'Mémorisé :', 'Memorized:')}{' '}
              {formatLocalizedNumber(stats.memorizedAyahsCount, locale)}{' '}
              {L('آية', 'v.', 'ayahs')}
            </span>
          </div>
        </div>

        {/* 4 Sub-Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {(
            [
              {
                id: 'practice' as HifzSubTab,
                icon: <EyeOff className="w-3.5 h-3.5" />,
                ar: 'الإخفاء والتسميع',
                fr: 'Masquage & Récit',
                en: 'Mask & Recite',
              },
              {
                id: 'deck' as HifzSubTab,
                icon: <Layers className="w-3.5 h-3.5" />,
                ar: `بطاقات SM-2 (${stats.totalCards})`,
                fr: `Cartes SM-2 (${stats.totalCards})`,
                en: `SM-2 Deck (${stats.totalCards})`,
              },
              {
                id: 'quiz' as HifzSubTab,
                icon: <HelpCircle className="w-3.5 h-3.5" />,
                ar: 'اختبار الكلمة',
                fr: 'Quiz Cloze',
                en: 'Word Quiz',
              },
              {
                id: 'mutashabihat' as HifzSubTab,
                icon: <Sparkles className="w-3.5 h-3.5" />,
                ar: 'المتشابهات',
                fr: 'Mutashabihat',
                en: 'Mutashabihat',
              },
            ] as const
          ).map((tItem) => (
            <button
              key={tItem.id}
              type="button"
              onClick={() => setSubTab(tItem.id)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold border transition ${
                subTab === tItem.id
                  ? 'bg-emerald-400/25 border-emerald-300/50 text-emerald-50 shadow-sm'
                  : 'bg-black/25 border-white/10 text-white/75 hover:bg-white/10'
              }`}
            >
              {tItem.icon}
              <span className="truncate">{L(tItem.ar, tItem.fr, tItem.en)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Surah & Ayah Range Selector (shared across Practice / Quiz / Mutashabihat) */}
      {subTab !== 'deck' && (
        <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/12 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedSurahId}
              onChange={(e) => onChangeSurahId(Number(e.target.value))}
              aria-label={L('اختر السورة', 'Choisir la sourate', 'Select Surah')}
              className="rounded-xl bg-slate-950/90 border border-white/20 px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-emerald-300"
            >
              {ALL_SURAHS_META.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id}. {isAr ? `سورة ${s.nameArabic}` : s.nameTranslit} ({s.versesCount})
                </option>
              ))}
            </select>

            {subTab === 'practice' && (
              <div className="inline-flex items-center gap-1.5 text-xs text-white/80 bg-black/30 px-2.5 py-1.5 rounded-xl border border-white/10">
                <span>{L('من آية', 'De', 'From')}</span>
                <input
                  type="number"
                  min={1}
                  max={surahMeta.versesCount}
                  aria-label={L('من آية', 'Verset de début', 'Start Ayah')}
                  value={ayahStart}
                  onChange={(e) =>
                    setAyahStart(
                      Math.max(1, Math.min(surahMeta.versesCount, Number(e.target.value) || 1))
                    )
                  }
                  className="w-14 rounded-lg bg-slate-900 border border-white/20 px-2 py-0.5 text-center font-mono text-amber-200"
                />
                <span>{L('إلى', 'à', 'to')}</span>
                <input
                  type="number"
                  min={1}
                  max={surahMeta.versesCount}
                  aria-label={L('إلى آية', 'Verset de fin', 'End Ayah')}
                  value={ayahEnd}
                  onChange={(e) =>
                    setAyahEnd(
                      Math.max(1, Math.min(surahMeta.versesCount, Number(e.target.value) || 1))
                    )
                  }
                  className="w-14 rounded-lg bg-slate-900 border border-white/20 px-2 py-0.5 text-center font-mono text-amber-200"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {subTab === 'practice' && (
              <button
                type="button"
                onClick={() => setRepeatTriple((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition ${
                  repeatTriple
                    ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                    : 'bg-white/5 border-white/15 text-white/70'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{L('تكرار صوتي ×٣', 'Audio ×3', 'Audio ×3')}</span>
              </button>
            )}
            {onOpenSurahInMushaf && (
              <button
                type="button"
                onClick={() => onOpenSurahInMushaf(selectedSurahId)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white/90 transition"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-200" />
                <span>{L('في المصحف', 'Mushaf', 'In Mushaf')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 1: PROGRESSIVE MASKING & SM-2 SELF-GRADING */}
      {subTab === 'practice' && (
        <div className="space-y-3.5">
          {/* Mask Level Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'full' as HifzMaskMode, ar: 'عرض كامل', fr: 'Complet', en: 'Full Text' },
                  { id: 'first-word' as HifzMaskMode, ar: 'أول كلمة فقط', fr: '1er mot', en: 'First Word' },
                  { id: 'fade-35' as HifzMaskMode, ar: 'إخفاء ٣٥٪', fr: 'Masquer 35%', en: 'Hide 35%' },
                  { id: 'fade-65' as HifzMaskMode, ar: 'إخفاء ٦٥٪', fr: 'Masquer 65%', en: 'Hide 65%' },
                  { id: 'blind' as HifzMaskMode, ar: 'غيب كامل ١٠٠٪', fr: 'Aveugle 100%', en: 'Blind 100%' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMaskMode(m.id);
                    setRevealedMap({});
                  }}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${
                    maskMode === m.id
                      ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                      : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/10'
                  }`}
                >
                  {L(m.ar, m.fr, m.en)}
                </button>
              ))}
            </div>

            {Object.keys(revealedMap).length > 0 && (
              <button
                type="button"
                onClick={() => setRevealedMap({})}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white/80"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{L('إعادة إخفاء الكلمات', 'Remasquer', 'Re-hide Words')}</span>
              </button>
            )}
          </div>

          <div className="text-[11px] text-white/65">
            {L(
              'المس أي كلمة مخفية لكشفها فوراً والتحقق من تسميعك، أو شغّل القارئ للمطابقة السمعية.',
              'Touchez n’importe quel mot masqué pour le révéler instantanément ou écoutez la récitation.',
              'Tap any masked word pill to reveal and verify your recitation, or play audio to check.'
            )}
          </div>

          {/* Masked Verses Stream */}
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pe-1">
            {rangeVerses.map((v) => {
              const tokens = getVerseMaskedTokens(v.verseKey, v.textUthmani, maskMode);
              const isPlayingThis =
                audioState.isQuranPlaying && audioState.activeQuranVerseKey === v.verseKey;

              return (
                <div
                  key={v.verseKey}
                  className="p-3.5 rounded-2xl bg-slate-950/55 border border-white/12 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-amber-200/90">
                      {v.verseKey}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {maskMode !== 'full' && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...revealedMap };
                            const anyHidden = tokens.some(
                              (tk) => tk.hidden && !next[`${v.verseKey}:${tk.index}`]
                            );
                            tokens.forEach((tk) => {
                              if (tk.hidden) {
                                next[`${v.verseKey}:${tk.index}`] = anyHidden;
                              }
                            });
                            setRevealedMap(next);
                          }}
                          className="p-1.5 rounded-full bg-white/8 hover:bg-white/15 text-white/75"
                          title={L('كشف/إخفاء الآية', 'Révéler/Masquer', 'Toggle Verse')}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePlayVerseAudio(v)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                          isPlayingThis
                            ? 'bg-emerald-500/30 border-emerald-300/50 text-emerald-100'
                            : 'bg-white/10 hover:bg-white/20 border-white/15 text-white/85'
                        }`}
                      >
                        {isPlayingThis ? (
                          <Pause className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                        <span>{isPlayingThis ? L('إيقاف', 'Stop', 'Stop') : L('استماع', 'Audio', 'Listen')}</span>
                      </button>
                    </div>
                  </div>

                  <div
                    dir="rtl"
                    className="font-quran text-xl sm:text-2xl leading-[2.2] text-white flex flex-wrap items-center gap-x-2 gap-y-2"
                  >
                    {tokens.map((tk) => {
                      const key = `${v.verseKey}:${tk.index}`;
                      const isRevealed = !tk.hidden || Boolean(revealedMap[key]);
                      if (isRevealed) {
                        if (tk.hidden) {
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                setRevealedMap((prev) => ({ ...prev, [key]: false }));
                              }}
                              className="px-1.5 rounded-lg bg-emerald-500/20 border border-emerald-300/35 text-emerald-100 cursor-pointer transition"
                            >
                              {tk.token}
                            </button>
                          );
                        }
                        return <span key={key}>{tk.token}</span>;
                      }
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            audioEngine.playCrystalDroplet(2, false);
                            setRevealedMap((prev) => ({ ...prev, [key]: true }));
                          }}
                          className="px-3 py-0.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-dashed border-amber-300/45 text-amber-200/75 text-sm font-sans tracking-widest select-none active:scale-95 transition"
                        >
                          {'•'.repeat(Math.min(6, Math.max(3, Math.ceil(tk.token.length / 2))))}
                        </button>
                      );
                    })}
                    <span className="text-amber-300 text-lg font-sans px-1">
                      ﴿{toArabicDigits(v.ayahNumber)}﴾
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* SM-2 Grading Bar */}
          <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-300/30 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-emerald-100">
                {L(
                  'قيّم إتقانك لهذا المقطع لجدولته بخوارزمية التكرار المتباعد (SM-2):',
                  'Évaluez votre récitation pour programmer la révision espacée (SM-2) :',
                  'Grade your recall to schedule optimal SM-2 spaced repetition:'
                )}
              </div>
              {existingCard && (
                <span className="text-[11px] text-amber-200 font-mono">
                  EF {existingCard.easinessFactor} • {existingCard.intervalDays}d
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  {
                    grade: 0 as HifzGrade,
                    ar: 'نسيت ↺ (غداً)',
                    fr: 'Oublié ↺ (1j)',
                    en: 'Again ↺ (1d)',
                    cls: 'bg-rose-500/20 hover:bg-rose-500/30 border-rose-300/40 text-rose-100',
                  },
                  {
                    grade: 3 as HifzGrade,
                    ar: 'بصعوبة (قريباً)',
                    fr: 'Difficile',
                    en: 'Hard',
                    cls: 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-300/40 text-amber-100',
                  },
                  {
                    grade: 4 as HifzGrade,
                    ar: 'جيد ✓ (متزن)',
                    fr: 'Bien ✓',
                    en: 'Good ✓',
                    cls: 'bg-sky-500/20 hover:bg-sky-500/30 border-sky-300/40 text-sky-100',
                  },
                  {
                    grade: 5 as HifzGrade,
                    ar: 'راسخ متقن ★',
                    fr: 'Maîtrisé ★',
                    en: 'Mastered ★',
                    cls: 'bg-emerald-500/25 hover:bg-emerald-500/35 border-emerald-300/50 text-emerald-100',
                  },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.grade}
                  type="button"
                  onClick={() => void handleGradeRange(btn.grade)}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold active:scale-95 transition ${btn.cls}`}
                >
                  {L(btn.ar, btn.fr, btn.en)}
                </button>
              ))}
            </div>

            {gradeFeedback && (
              <div className="text-xs font-semibold text-emerald-200 pt-1">{gradeFeedback}</div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SM-2 DECK & 30-JUZ MASTERY MAP */}
      {subTab === 'deck' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/12">
              <div className="text-[11px] text-white/65">
                {L('مراجعات مستحقة اليوم', 'Révisions du jour', 'Due Today')}
              </div>
              <div className="text-xl font-extrabold text-amber-200 mt-1">
                {formatLocalizedNumber(stats.dueTodayCount, locale)}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/12">
              <div className="text-[11px] text-white/65">
                {L('إجمالي الآيات المحفوظة', 'Versets mémorisés', 'Memorized Ayahs')}
              </div>
              <div className="text-xl font-extrabold text-emerald-200 mt-1">
                {formatLocalizedNumber(stats.memorizedAyahsCount, locale)}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/12">
              <div className="text-[11px] text-white/65">
                {L('مؤشر ثبات الذاكرة', 'Rétention estimée', 'Memory Retention')}
              </div>
              <div className="text-xl font-extrabold text-sky-200 mt-1">
                {formatLocalizedNumber(stats.averageRetentionPct, locale)}%
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/12">
              <div className="text-[11px] text-white/65">
                {L('مقاطع راسخة (Mature)', 'Cartes consolidées', 'Mature Cards')}
              </div>
              <div className="text-xl font-extrabold text-violet-200 mt-1">
                {formatLocalizedNumber(stats.matureCardsCount, locale)}
              </div>
            </div>
          </div>

          {/* 30-Juz Hifz Mastery Grid */}
          <div className="p-4 rounded-2xl bg-black/30 border border-white/12 space-y-2.5">
            <div className="text-xs font-bold text-white/85 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-300" />
              <span>
                {L(
                  'خريطة إتقان الأجزاء الثلاثين (٣٠ جزءاً)',
                  'Carte de maîtrise des 30 Juz',
                  '30-Juz Hifz Mastery Map'
                )}
              </span>
            </div>
            <div className="grid grid-cols-6 sm:grid-cols-10 gap-1.5">
              {stats.juzMasteryPct.map((pct, idx) => (
                <div
                  key={idx}
                  className={`p-2 rounded-xl border text-center transition ${
                    pct >= 60
                      ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                      : pct > 0
                        ? 'bg-amber-400/20 border-amber-300/40 text-amber-100'
                        : 'bg-white/[0.03] border-white/10 text-white/50'
                  }`}
                >
                  <div className="text-[10px] font-bold">
                    {L(`ج${idx + 1}`, `J${idx + 1}`, `J${idx + 1}`)}
                  </div>
                  <div className="text-[10px] font-mono">{pct}%</div>
                </div>
              ))}
            </div>
          </div>

          {/* Saved Cards List */}
          {deck.length === 0 ? (
            <div className="p-6 rounded-2xl bg-white/[0.04] border border-white/10 text-center space-y-2">
              <p className="text-xs text-white/75">
                {L(
                  'لا توجد بطاقات حفظ مسجلة بعد — اختر أي سورة ومقطع في تبويب «الإخفاء والتسميع» ثم قيّم حفظك لإضافته.',
                  'Aucune carte enregistrée. Allez dans « Masquage & Récit » et évaluez un passage pour l’ajouter.',
                  'No Hifz cards yet. Practice any verse range in “Mask & Recite” and grade yourself to start your SM-2 deck.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[290px] overflow-y-auto pe-1">
              {deck
                .slice()
                .sort((a, b) => a.nextReviewDateKey.localeCompare(b.nextReviewDateKey))
                .map((card) => {
                  const sMeta = ALL_SURAHS_META[card.surahId - 1];
                  const isDue = card.nextReviewDateKey <= todayKey;
                  return (
                    <div
                      key={card.id}
                      className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 ${
                        isDue
                          ? 'bg-amber-500/12 border-amber-300/35'
                          : 'bg-white/[0.04] border-white/10'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          {isAr
                            ? `سورة ${sMeta?.nameArabic || card.surahId}`
                            : sMeta?.nameTranslit || `Surah ${card.surahId}`}{' '}
                          ({card.ayahStart}–{card.ayahEnd})
                        </div>
                        <div className="text-[11px] text-white/65">
                          {isDue
                            ? L('مستحق للمراجعة اليوم ●', 'À réviser aujourd’hui ●', 'Due Today ●')
                            : `${L('المراجعة القادمة:', 'Prochaine :', 'Next:')} ${card.nextReviewDateKey}`}{' '}
                          • EF {card.easinessFactor}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (card.surahId === selectedSurahId) {
                              setAyahStart(card.ayahStart);
                              setAyahEnd(card.ayahEnd);
                              setSubTab('practice');
                            } else {
                              pendingRangeRef.current = {
                                surahId: card.surahId,
                                start: card.ayahStart,
                                end: card.ayahEnd,
                              };
                              onChangeSurahId(card.surahId);
                              setSubTab('practice');
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-[11px] font-bold text-emerald-100"
                        >
                          {L('سمِّع الآن', 'Réciter', 'Review')}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const next = await removeHifzCard(card.id);
                            setDeck(next);
                          }}
                          aria-label={L('حذف البطاقة', 'Supprimer la carte', 'Delete card')}
                          className="p-1.5 rounded-xl bg-white/8 hover:bg-rose-500/25 text-white/65 hover:text-rose-200 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: INTERACTIVE CLOZE WORD QUIZ */}
      {subTab === 'quiz' && !clozeQuestion && (
        <div className="p-6 rounded-3xl bg-slate-950/65 border border-white/12 text-center space-y-2">
          <p className="text-xs text-white/75">
            {L(
              'لا توجد كلمات كافية لتوليد اختبار من هذا المقطع — جرّب توسيع نطاق الآيات أو اختيار سورة أخرى.',
              'Pas assez de mots pour générer un quiz sur ce passage — essayez d’élargir la plage ou de changer de sourate.',
              'Not enough words in this range to generate a cloze quiz — try widening the ayah range or selecting another Surah.'
            )}
          </p>
        </div>
      )}

      {subTab === 'quiz' && clozeQuestion && (
        <div className="p-4 sm:p-5 rounded-3xl bg-slate-950/65 border border-amber-300/30 space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-200">
              {L('اختبار تثبيت المفردات القرآنية', 'Quiz du mot manquant', 'Active Quran Word Recall')} •{' '}
              {clozeQuestion.verseKey}
            </span>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-emerald-100 font-bold">
                {L('سلسلة صحيحة:', 'Série :', 'Streak:')} {quizStreak} 🔥
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10 text-white/80 font-mono">
                ✓ {quizCorrectCount}
              </span>
            </div>
          </div>

          <div
            dir="rtl"
            className="p-4 rounded-2xl bg-black/40 border border-white/10 font-quran text-xl sm:text-2xl leading-[2.2] text-center text-white"
          >
            <span>{clozeQuestion.beforeText} </span>
            <span className="inline-block mx-1.5 px-4 py-0.5 rounded-xl bg-amber-400/20 border border-amber-300/50 text-amber-200 font-bold">
              {pickedOption ? clozeQuestion.missingWord : ' ؟؟؟ '}
            </span>
            <span> {clozeQuestion.afterText}</span>
          </div>

          <div dir="rtl" className="grid grid-cols-2 gap-2.5">
            {clozeQuestion.options.map((opt) => {
              const isCorrect = opt === clozeQuestion.missingWord;
              const isSelected = pickedOption === opt;
              let btnStyle =
                'bg-white/8 hover:bg-white/15 border-white/15 text-white';
              if (pickedOption) {
                if (isCorrect) {
                  btnStyle =
                    'bg-emerald-500/30 border-emerald-300/60 text-emerald-50 shadow-md';
                } else if (isSelected) {
                  btnStyle = 'bg-rose-500/30 border-rose-300/60 text-rose-100';
                } else {
                  btnStyle = 'bg-white/5 border-white/10 text-white/45';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(pickedOption)}
                  onClick={() => handlePickQuizOption(opt)}
                  className={`p-3 rounded-2xl border font-quran text-lg sm:text-xl font-bold transition ${btnStyle}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {pickedOption && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span
                className={`text-xs font-bold ${
                  pickedOption === clozeQuestion.missingWord
                    ? 'text-emerald-300'
                    : 'text-amber-200'
                }`}
              >
                {pickedOption === clozeQuestion.missingWord
                  ? L('أحسنت! إجابة متقنة زادك الله نوراً ✓', 'Excellent ! Bonne réponse ✓', 'Spot on! May Allah bless your memory ✓')
                  : `${L('الكلمة الصحيحة هي:', 'Le mot exact est :', 'Correct word:')} ${clozeQuestion.missingWord}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPickedOption(null);
                  setQuizSeed((s) => s + 1);
                }}
                className="px-4 py-2 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/50 text-xs font-extrabold text-amber-50 transition"
              >
                {L('السؤال التالي ←', 'Question suivante →', 'Next Question →')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: MUTASHABIHAT EXPLORER (DYNAMIC + CURATED) */}
      {subTab === 'mutashabihat' && (
        <div className="space-y-4 max-h-[400px] overflow-y-auto pe-1">
          {/* Live Dynamic Scanner across 6,236 Offline Verses */}
          <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-300/30 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-indigo-100 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>
                  {L(
                    `الفحص الآلي للمتشابهات اللفظية في سورة ${surahMeta.nameArabic}`,
                    `Parallèles détectés pour Sourate ${surahMeta.nameTranslit}`,
                    `Live Verbal Parallels in Surah ${surahMeta.nameTranslit}`
                  )}
                </span>
              </div>
              <span className="text-[10px] text-indigo-200/80">
                {scanningMutashabih
                  ? L('يفحص ٦٢٣٦ آية...', 'Analyse...', 'Scanning 6,236 ayahs...')
                  : `${dynamicParallels.length} ${L('موضع', 'trouvés', 'matches')}`}
              </span>
            </div>

            {dynamicParallels.length === 0 && !scanningMutashabih ? (
              <p className="text-xs text-white/70">
                {L(
                  'هذه السورة منفردة بمطالعها وخواتيمها الأربعة دون تطابق حرفي رباعي مع سور أخرى — تصفح القواعد الذهبية أدناه.',
                  'Cette sourate possède des ouvertures/fins uniques sur 4 mots — consultez les règles d’or ci-dessous.',
                  'This Surah has unique 4-word openings/endings — explore the golden rules below.'
                )}
              </p>
            ) : (
              <div className="space-y-2.5">
                {dynamicParallels.map((m) => (
                  <div
                    key={`${m.sourceVerseKey}-${m.sharedPhraseAr}`}
                    className="p-3 rounded-xl bg-black/35 border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-bold">
                        {L('العبارة المشتركة:', 'Expression commune :', 'Shared Phrase:')}{' '}
                        <span className="font-quran text-sm">{m.sharedPhraseAr}</span>
                      </span>
                      <span className="font-mono text-white/65">{m.sourceVerseKey}</span>
                    </div>
                    <p dir="rtl" className="font-quran text-base text-white/95">
                      ﴿ {m.sourceText} ﴾
                    </p>
                    <div className="space-y-1 pt-1 border-t border-white/10">
                      {m.parallels.map((p) => {
                        const pMeta = ALL_SURAHS_META[p.surahId - 1];
                        return (
                          <div
                            key={p.verseKey}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs bg-white/[0.03] px-2.5 py-1.5 rounded-lg"
                          >
                            <p dir="rtl" className="font-quran text-sm text-emerald-100">
                              ﴿ {p.uthmaniText} ﴾
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                const ayahNum = Number(p.verseKey.split(':')[1]) || 1;
                                const targetMeta = ALL_SURAHS_META[p.surahId - 1];
                                const maxAyah = targetMeta?.versesCount || ayahNum;
                                const endAyah = Math.min(maxAyah, ayahNum + 4);
                                if (p.surahId === selectedSurahId) {
                                  setAyahStart(ayahNum);
                                  setAyahEnd(endAyah);
                                } else {
                                  pendingRangeRef.current = {
                                    surahId: p.surahId,
                                    start: ayahNum,
                                    end: endAyah,
                                  };
                                  onChangeSurahId(p.surahId);
                                }
                                setSubTab('practice');
                              }}
                              className="shrink-0 text-[11px] font-bold text-amber-200 hover:underline self-end sm:self-center"
                            >
                              {isAr ? pMeta?.nameArabic : pMeta?.nameTranslit} ({p.verseKey})
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Curated Golden Rules */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold text-amber-200 px-1">
              {L(
                'القواعد الذهبية لضبط أشهر المتشابهات في القرآن الكريم',
                'Règles d’or mnémoniques des versets semblables',
                'Golden Mnemonic Rules for Famous Mutashabihat'
              )}
            </h4>
            {CURATED_MUTASHABIHAT.map((item) => {
              const loc = getLocalizedMutashabihText(item, locale);
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/12 space-y-2"
                >
                  <div className="text-xs font-extrabold text-white">{loc.theme}</div>
                  <div className="p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-300/25 text-xs text-emerald-100 leading-relaxed">
                    <CheckCircle2 className="w-3.5 h-3.5 inline me-1 text-emerald-300" />
                    {loc.rule}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {item.occurrences.map((occ) => {
                      const oMeta = ALL_SURAHS_META[occ.surahId - 1];
                      return (
                        <button
                          key={occ.verseKey}
                          type="button"
                          onClick={() => {
                            const ayahNum = Number(occ.verseKey.split(':')[1]) || 1;
                            const targetMeta = ALL_SURAHS_META[occ.surahId - 1];
                            const maxAyah = targetMeta?.versesCount || ayahNum;
                            const endAyah = Math.min(maxAyah, ayahNum + 4);
                            if (occ.surahId === selectedSurahId) {
                              setAyahStart(ayahNum);
                              setAyahEnd(endAyah);
                            } else {
                              pendingRangeRef.current = {
                                surahId: occ.surahId,
                                start: ayahNum,
                                end: endAyah,
                              };
                              onChangeSurahId(occ.surahId);
                            }
                            setSubTab('practice');
                          }}
                          className="p-2.5 rounded-xl bg-black/30 hover:bg-black/45 border border-white/10 text-start transition"
                        >
                          <div className="text-[10px] font-bold text-amber-200 mb-1">
                            {isAr ? `سورة ${oMeta?.nameArabic}` : oMeta?.nameTranslit} ({occ.verseKey})
                          </div>
                          <p dir="rtl" className="font-quran text-sm text-white/90 leading-relaxed">
                            {occ.snippetAr}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
