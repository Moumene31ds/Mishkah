'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { ALL_SURAHS_META, SEEDED_VERSES, toArabicDigits, type QuranVerse } from '@/data/quranSeed';
import { QURAN_RECITERS, getLocalizedReciter } from '@/data/muezzins';
import { getOfflineTafsirByVerseKey, getSurahVersesOfflineFirst } from '@/lib/offlineStore';
import { audioEngine, type QuranAyahPlaybackItem } from '@/lib/audioEngine';
import { renderTajweedWord } from '@/lib/tajweedHighlighter';
import { useI18n } from '@/lib/i18n';

const POPULAR_TV_SURAH_IDS = [1, 2, 18, 36, 55, 56, 67, 78, 87, 93, 97, 112, 113, 114];

function computeGlobalAyahNumber(surahId: number, ayahNumber: number): number {
  let offset = 0;
  for (const s of ALL_SURAHS_META) {
    if (s.id < surahId) offset += s.versesCount;
  }
  return offset + ayahNumber;
}

export const TVQuranCinema = React.memo(function TVQuranCinema() {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [selectedSurahId, setSelectedSurahId] = useState<number>(1);
  const [verses, setVerses] = useState<QuranVerse[]>(SEEDED_VERSES[1] ?? []);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [loadingVerses, setLoadingVerses] = useState(false);
  const [tafsirText, setTafsirText] = useState<string | null>(null);
  const [showTajweed, setShowTajweed] = useState(true);
  const [showTafsir, setShowTafsir] = useState(true);
  const [reciterIdx, setReciterIdx] = useState(0);
  const [audioState, setAudioState] = useState(() => audioEngine.getState());

  const currentReciter = QURAN_RECITERS[reciterIdx] ?? QURAN_RECITERS[0];
  const currentSurahMeta = useMemo(
    () => ALL_SURAHS_META.find((s) => s.id === selectedSurahId) ?? ALL_SURAHS_META[0],
    [selectedSurahId]
  );

  const currentVerse = verses[activeIndex] ?? verses[0] ?? null;

  useEffect(() => {
    const unsub = audioEngine.subscribe(() => {
      setAudioState(audioEngine.getState());
    });
    return unsub;
  }, []);

  // Load selected Surah verses offline-first
  useEffect(() => {
    let cancelled = false;
    setLoadingVerses(true);
    void getSurahVersesOfflineFirst(selectedSurahId)
      .then((res) => {
        if (cancelled) return;
        const list = res.verses?.length ? res.verses : (SEEDED_VERSES[selectedSurahId] ?? []);
        setVerses(list);
        setActiveIndex(0);
      })
      .catch(() => {
        if (!cancelled) {
          setVerses(SEEDED_VERSES[selectedSurahId] ?? []);
          setActiveIndex(0);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingVerses(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSurahId]);

  // Load Tafsir subtitle for active verse
  useEffect(() => {
    if (!currentVerse || !showTafsir) {
      setTafsirText(null);
      return;
    }
    if (currentVerse.tafsirMuyassar) {
      setTafsirText(currentVerse.tafsirMuyassar);
      return;
    }
    let cancelled = false;
    void getOfflineTafsirByVerseKey(currentVerse.verseKey).then((txt) => {
      if (!cancelled) setTafsirText(txt);
    });
    return () => {
      cancelled = true;
    };
  }, [currentVerse, showTafsir]);

  const buildPlaybackItem = useCallback(
    (idx: number): QuranAyahPlaybackItem | null => {
      const v = verses[idx];
      if (!v) return null;
      return {
        globalAyahNumber: v.globalNumber ?? computeGlobalAyahNumber(v.surahId, v.ayahNumber),
        verseKey: v.verseKey,
        surahLabel: currentSurahMeta?.nameArabic || `سورة ${selectedSurahId}`,
        reciter: currentReciter,
        pageNumber: v.pageNumber,
      };
    },
    [verses, currentSurahMeta, selectedSurahId, currentReciter]
  );

  const playVerseAtIndex = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(verses.length - 1, idx));
      const item = buildPlaybackItem(clamped);
      if (!item) return;
      setActiveIndex(clamped);
      void audioEngine.playQuranAyah({
        ...item,
        locale,
        resolveUpcoming: (vk) => {
          const i = verses.findIndex((x) => x.verseKey === vk);
          if (i < 0) return [];
          const out: QuranAyahPlaybackItem[] = [];
          for (let j = i + 1; j <= Math.min(verses.length - 1, i + 3); j += 1) {
            const nextItem = buildPlaybackItem(j);
            if (nextItem) out.push(nextItem);
          }
          return out;
        },
        resolvePrevious: (vk) => {
          const i = verses.findIndex((x) => x.verseKey === vk);
          return i > 0 ? buildPlaybackItem(i - 1) : null;
        },
        onItemStarted: (started) => {
          const i = verses.findIndex((x) => x.verseKey === started.verseKey);
          if (i >= 0) setActiveIndex(i);
        },
      });
    },
    [verses, buildPlaybackItem, locale]
  );

  const handleTogglePlay = useCallback(() => {
    if (audioState.isQuranPlaying) {
      audioEngine.stopQuranAyah(true);
    } else {
      playVerseAtIndex(activeIndex);
    }
  }, [audioState.isQuranPlaying, playVerseAtIndex, activeIndex]);

  const handleNextVerse = useCallback(() => {
    const next = Math.min(verses.length - 1, activeIndex + 1);
    setActiveIndex(next);
    if (audioState.isQuranPlaying) playVerseAtIndex(next);
  }, [verses.length, activeIndex, audioState.isQuranPlaying, playVerseAtIndex]);

  const handlePrevVerse = useCallback(() => {
    const prev = Math.max(0, activeIndex - 1);
    setActiveIndex(prev);
    if (audioState.isQuranPlaying) playVerseAtIndex(prev);
  }, [activeIndex, audioState.isQuranPlaying, playVerseAtIndex]);

  const verseWords = useMemo(() => {
    if (!currentVerse) return [];
    return currentVerse.textUthmani.trim().split(/\s+/).filter(Boolean);
  }, [currentVerse]);

  const surahShelf = useMemo(
    () =>
      POPULAR_TV_SURAH_IDS.map((id) => ALL_SURAHS_META.find((s) => s.id === id)).filter(
        (s): s is NonNullable<typeof s> => Boolean(s)
      ),
    []
  );

  const reciterInfo = getLocalizedReciter(currentReciter, locale);

  return (
    <div className="flex flex-col justify-between h-full gap-4">
      {/* Top Bar: Surah Title, Reciter Selector & Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/12 bg-white/[0.05] backdrop-blur-xl px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-400/20 border border-emerald-300/35 flex items-center justify-center">
            <BookOpen className="w-6 h-6 text-emerald-200" />
          </div>
          <div>
            <div className="text-xl lg:text-2xl font-black text-white">
              {L(`سورة ${currentSurahMeta?.nameArabic ?? ''}`, `Sourate ${currentSurahMeta?.nameTranslit ?? ''}`, `Surah ${currentSurahMeta?.nameTranslit ?? ''}`)}
            </div>
            <div className="text-sm text-emerald-200/80">
              {L(
                `الآية ${toArabicDigits(currentVerse?.ayahNumber ?? 1)} من ${toArabicDigits(currentSurahMeta?.versesCount ?? verses.length)} • ${reciterInfo.name}`,
                `Verset ${currentVerse?.ayahNumber ?? 1}/${currentSurahMeta?.versesCount ?? verses.length} • ${reciterInfo.name}`,
                `Ayah ${currentVerse?.ayahNumber ?? 1}/${currentSurahMeta?.versesCount ?? verses.length} • ${reciterInfo.name}`
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            data-tv-focusable="true"
            onClick={() => setReciterIdx((prev) => (prev + 1) % QURAN_RECITERS.length)}
            className="mishkah-tv-focusable px-4 py-2.5 rounded-2xl bg-white/[0.08] border border-white/15 text-sm font-bold text-white inline-flex items-center gap-2"
          >
            <Volume2 className="w-4 h-4 text-amber-300" />
            <span>{reciterInfo.name}</span>
          </button>

          <button
            type="button"
            data-tv-focusable="true"
            onClick={() => setShowTajweed((v) => !v)}
            className={`mishkah-tv-focusable px-4 py-2.5 rounded-2xl border text-sm font-bold inline-flex items-center gap-2 ${
              showTajweed
                ? 'bg-emerald-500/25 border-emerald-300/45 text-emerald-100'
                : 'bg-white/[0.06] border-white/15 text-white/75'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>{L('تجويد ملوّن', 'Tajwid', 'Tajweed')}</span>
          </button>

          <button
            type="button"
            data-tv-focusable="true"
            onClick={() => setShowTafsir((v) => !v)}
            className={`mishkah-tv-focusable px-4 py-2.5 rounded-2xl border text-sm font-bold ${
              showTafsir
                ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                : 'bg-white/[0.06] border-white/15 text-white/75'
            }`}
          >
            {L('التفسير الميسّر', 'Tafsir', 'Tafsir')}
          </button>
        </div>
      </div>

      {/* Center Stage: Giant Luminous Ayah Theater */}
      <div className="flex-1 rounded-[36px] border border-emerald-300/20 bg-gradient-to-b from-black/55 via-[#06121b]/75 to-black/60 backdrop-blur-2xl px-8 lg:px-14 py-8 flex flex-col items-center justify-center text-center shadow-[0_30px_100px_rgba(0,0,0,0.6)] relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-1/4 top-0 h-32 bg-emerald-400/10 blur-3xl rounded-full" />

        {loadingVerses ? (
          <div className="text-2xl font-bold text-amber-200 animate-pulse">
            {L('جارٍ تحميل آيات السورة…', 'Chargement de la sourate…', 'Loading Surah verses…')}
          </div>
        ) : currentVerse ? (
          <>
            <p
              dir="rtl"
              className="font-quran text-[clamp(2.1rem,4.1vw,4.1rem)] leading-[2.05] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.6)] max-w-6xl"
            >
              {showTajweed
                ? verseWords.map((word, idx) => (
                    <React.Fragment key={`${currentVerse.verseKey}-${idx}`}>
                      {renderTajweedWord(word, true, verseWords[idx + 1])}
                      {idx < verseWords.length - 1 ? ' ' : ''}
                    </React.Fragment>
                  ))
                : currentVerse.textUthmani}{' '}
              <span className="inline-flex items-center justify-center text-amber-300/95 text-[0.72em] ms-2">
                ۝{toArabicDigits(currentVerse.ayahNumber)}
              </span>
            </p>

            {showTafsir && tafsirText && (
              <div className="mt-6 max-w-4xl rounded-2xl border border-white/10 bg-black/40 px-6 py-3.5 text-lg lg:text-xl text-amber-50/85 leading-relaxed">
                {tafsirText}
              </div>
            )}
          </>
        ) : null}

        {/* Cinema Transport Controls */}
        <div className="mt-7 flex items-center gap-4">
          <button
            type="button"
            data-tv-focusable="true"
            onClick={handlePrevVerse}
            className="mishkah-tv-focusable px-5 py-3.5 rounded-2xl bg-white/10 border border-white/20 text-white font-bold inline-flex items-center gap-2"
          >
            <ChevronRight className="w-5 h-5" />
            <span>{L('الآية السابقة', 'Précédent', 'Prev Ayah')}</span>
          </button>

          <button
            type="button"
            data-tv-focusable="true"
            data-tv-autofocus="true"
            onClick={handleTogglePlay}
            className="mishkah-tv-focusable px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 font-black text-lg inline-flex items-center gap-2.5 shadow-[0_0_40px_rgba(52,211,153,0.4)]"
          >
            {audioState.isQuranPlaying ? (
              <>
                <Pause className="w-6 h-6" />
                <span>{L('إيقاف التلاوة', 'Pause', 'Stop Recitation')}</span>
              </>
            ) : (
              <>
                <Play className="w-6 h-6" />
                <span>{L('تشغيل التلاوة', 'Réciter', 'Play Recitation')}</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-tv-focusable="true"
            onClick={handleNextVerse}
            className="mishkah-tv-focusable px-5 py-3.5 rounded-2xl bg-white/10 border border-white/20 text-white font-bold inline-flex items-center gap-2"
          >
            <span>{L('الآية التالية', 'Suivant', 'Next Ayah')}</span>
            <ChevronLeft className="w-5 h-5" />
          </button>

          {audioState.isQuranPlaying && (
            <button
              type="button"
              data-tv-focusable="true"
              onClick={() => audioEngine.stopQuranAyah(true)}
              className="mishkah-tv-focusable p-3.5 rounded-2xl bg-rose-500/25 border border-rose-300/40 text-rose-100"
              aria-label={L('إيقاف', 'Arrêter', 'Stop')}
            >
              <Square className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Horizontal D-Pad Surah Shelf */}
      <div className="flex items-center gap-3 overflow-x-auto pb-1 no-scrollbar">
        {surahShelf.map((surah) => {
          const isSelected = surah.id === selectedSurahId;
          return (
            <button
              key={surah.id}
              type="button"
              data-tv-focusable="true"
              onClick={() => setSelectedSurahId(surah.id)}
              className={`mishkah-tv-focusable shrink-0 rounded-2xl px-5 py-3 border text-start transition-all ${
                isSelected
                  ? 'bg-emerald-400/25 border-emerald-300/70 text-white shadow-[0_0_24px_rgba(52,211,153,0.25)]'
                  : 'bg-white/[0.05] border-white/12 text-white/80'
              }`}
            >
              <div className="text-base font-black">{surah.nameArabic}</div>
              <div className="text-xs text-white/55">
                {surah.nameTranslit} • {surah.versesCount}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
});
