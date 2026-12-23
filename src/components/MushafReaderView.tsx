'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import {
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Flame,
  Gauge,
  Headphones,
  Languages,
  Layers,
  Maximize2,
  Minimize2,
  Moon,
  Palette,
  Pause,
  Play,
  Repeat,
  ScrollText,
  Search,
  Share2,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Star,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_SURAHS_META,
  toArabicDigits,
  type QuranVerse,
  type QuranWord,
} from '@/data/quranSeed';
import { getLocalizedReciter, QURAN_RECITERS } from '@/data/muezzins';
import {
  clearOfflineQuranAudioCache,
  deleteTadabburBookmark,
  downloadAllQuranOffline,
  downloadJuzAmmaAudioOffline,
  downloadSurahAudioOffline,
  getBundledQuranIndex,
  getBundledQuranIndexSync,
  getCachedVerseCount,
  getJuzVersesOffline,
  getLastReadPosition,
  getOfflineQuranAudioStats,
  getOfflineTafsirMapForVerses,
  getPageVersesOffline,
  getQuranBookmarks,
  getSajdaVersesOffline,
  getSavedTadabburs,
  getSettingsBatch,
  getSurahTranslationOfflineFirst,
  getSurahVersesOfflineFirst,
  isSurahAudioCachedOffline,
  normalizeArabicForSearch,
  recordSpiritualActivityHour,
  saveLastReadPosition,
  saveTadabburBookmark,
  searchQuranFullText,
  setSetting,
  toggleQuranBookmark,
  updateQuranBookmarkTag,
  type CachedTadabburEntry,
  type LastReadPosition,
  type QuranBookmarkRecord,
  type QuranBookmarkTag,
  type QuranSearchHit,
  type SavedTadabburRecord,
} from '@/lib/offlineStore';
import { fetchTadabburStructured } from '@/lib/aiCompanion';
import {
  audioEngine,
  type QuranAyahPlaybackItem,
  type QuranRepeatCount,
  type QuranSleepTimerMode,
} from '@/lib/audioEngine';
import {
  computeAyahWordTimingWindows,
  findActiveRecitedWordIndex,
  renderTajweedWord,
  TAJWEED_LEGEND_ITEMS,
} from '@/lib/tajweedHighlighter';
import { generateAyahShareCard } from '@/lib/shareCardGenerator';
import { shareArtworkDataUrl } from '@/lib/nativeBridge';
import { useI18n } from '@/lib/i18n';
import { getTodayDateKey } from '@/lib/offlineStore';
import {
  computeTeleprompterPxPerSec,
  countArabicLetters,
  estimateReadingPace,
  formatSessionClock,
  getLineHeightValue,
  loadDailyReadingProgress,
  recordVersesReadProgress,
  type DailyReadingProgress,
  type MushafReadingTheme,
  type ReadingLineHeightPreset,
} from '@/lib/readingSessionEngine';

type NavMode = 'surah' | 'page' | 'juz' | 'themes' | 'search' | 'bookmarks';
type DisplayStyle = 'cards' | 'mushaf';
type MushafTheme = MushafReadingTheme;

const QIYAM_SPEED_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5] as const;

const QURAN_THEMATIC_COLLECTIONS = [
  {
    id: 'sakina',
    titleAr: 'السكينة والطمأنينة',
    titleFr: 'Sérénité & Paix du cœur',
    titleEn: 'Tranquility & Inner Peace',
    refs: [
      { surahId: 13, ayah: 28, labelAr: 'ألا بذكر الله تطمئن القلوب' },
      { surahId: 94, ayah: 5, labelAr: 'فإن مع العسر يسرا' },
      { surahId: 48, ayah: 4, labelAr: 'أنزل السكينة في قلوب المؤمنين' },
      { surahId: 2, ayah: 286, labelAr: 'لا يكلف الله نفساً إلا وسعها' },
    ],
  },
  {
    id: 'dua',
    titleAr: 'جوامع الدعاء والفرج',
    titleFr: 'Invocations & Délivrance',
    titleEn: 'Comprehensive Duas & Relief',
    refs: [
      { surahId: 2, ayah: 186, labelAr: 'فإني قريب أجيب دعوة الداع' },
      { surahId: 21, ayah: 87, labelAr: 'لا إله إلا أنت سبحانك إني كنت من الظالمين' },
      { surahId: 3, ayah: 8, labelAr: 'ربنا لا تزغ قلوبنا بعد إذ هديتنا' },
      { surahId: 20, ayah: 25, labelAr: 'رب اشرح لي صدري ويسر لي أمري' },
    ],
  },
  {
    id: 'tawakkul',
    titleAr: 'التوكل والرزق والبركة',
    titleFr: 'Confiance en Allah & Subsistance',
    titleEn: 'Reliance & Provision',
    refs: [
      { surahId: 65, ayah: 2, labelAr: 'ومن يتق الله يجعل له مخرجاً' },
      { surahId: 65, ayah: 3, labelAr: 'ومن يتوكل على الله فهو حسبه' },
      { surahId: 14, ayah: 7, labelAr: 'لئن شكرتم لأزيدنكم' },
      { surahId: 71, ayah: 10, labelAr: 'فقلت استغفروا ربكم إنه كان غفاراً' },
    ],
  },
  {
    id: 'parents',
    titleAr: 'بر الوالدين والرحمة',
    titleFr: 'Bonté envers les parents & Miséricorde',
    titleEn: 'Honoring Parents & Mercy',
    refs: [
      { surahId: 17, ayah: 23, labelAr: 'وبالوالدين إحساناً' },
      { surahId: 17, ayah: 24, labelAr: 'رب ارحمهما كما ربياني صغيراً' },
      { surahId: 39, ayah: 53, labelAr: 'لا تقنطوا من رحمة الله' },
      { surahId: 49, ayah: 10, labelAr: 'إنما المؤمنون إخوة' },
    ],
  },
] as const;

interface MushafReaderViewProps {
  selectedSurahId: number;
  onSelectSurahId: (surahId: number) => void;
  onVersesLoaded: (verses: QuranVerse[]) => void;
  initialJuz?: number | null;
  initialPage?: number | { page: number; seq: number } | null;
  surahJumpRequest?: { surahId: number; ayahNumber?: number; seq: number } | null;
  onMarkPageRead?: (pageNumber: number) => void;
  isVisible?: boolean;
}

type HifdhBlurMode = 'off' | 'cue' | 'full';

const BOOKMARK_TAGS: Array<{
  id: QuranBookmarkTag;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  cls: string;
}> = [
  { id: 'wird', labelAr: 'ورد', labelFr: 'Wird', labelEn: 'Wird', cls: 'bg-emerald-400/20 border-emerald-300/45 text-emerald-100' },
  { id: 'hifdh', labelAr: 'حفظ', labelFr: 'Hifdh', labelEn: 'Hifdh', cls: 'bg-amber-400/20 border-amber-300/45 text-amber-100' },
  { id: 'tadabbur', labelAr: 'تدبر', labelFr: 'Tadabbur', labelEn: 'Tadabbur', cls: 'bg-indigo-400/20 border-indigo-300/45 text-indigo-100' },
  { id: 'dua', labelAr: 'دعاء', labelFr: 'Dou‘a', labelEn: 'Dua', cls: 'bg-rose-400/20 border-rose-300/45 text-rose-100' },
];

export const MushafReaderView = React.memo(function MushafReaderView({
  selectedSurahId,
  onSelectSurahId,
  onVersesLoaded,
  initialJuz = null,
  initialPage = null,
  surahJumpRequest = null,
  onMarkPageRead,
  isVisible = true,
}: MushafReaderViewProps) {
  const { locale, t } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const isRtlLocale = locale === 'ar' || locale === 'ur';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);
  const fmtNum = (n: number) => (isAr ? toArabicDigits(n) : String(n));

  const resolvedInitialPage =
    typeof initialPage === 'number'
      ? initialPage
      : initialPage && typeof initialPage === 'object'
        ? initialPage.page
        : null;
  const initialPageSeq =
    initialPage && typeof initialPage === 'object' ? initialPage.seq : resolvedInitialPage;

  const [navMode, setNavMode] = useState<NavMode>(
    resolvedInitialPage ? 'page' : initialJuz ? 'juz' : 'surah'
  );
  const [mobileIndexOpen, setMobileIndexOpen] = useState<boolean>(false);
  const [displayStyle, setDisplayStyle] = useState<DisplayStyle>('cards');
  const [mushafTheme, setMushafTheme] = useState<MushafTheme>('glass');
  const [sajdaVerses, setSajdaVerses] = useState<QuranVerse[]>([]);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const [selectedPage, setSelectedPage] = useState<number>(resolvedInitialPage || 598);
  const [selectedJuz, setSelectedJuz] = useState<number>(initialJuz || 30);
  const [surahQuery, setSurahQuery] = useState('');
  const [fullSearchQuery, setFullSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<QuranSearchHit[]>([]);
  const [searchingQuran, setSearchingQuran] = useState(false);

  const [verses, setVerses] = useState<QuranVerse[]>(() => {
    const syncIdx = getBundledQuranIndexSync();
    if (!syncIdx) return [];
    if (resolvedInitialPage) return syncIdx.byPage.get(resolvedInitialPage) || [];
    if (initialJuz) return syncIdx.byJuz.get(initialJuz) || [];
    return syncIdx.bySurah.get(selectedSurahId) || [];
  });
  const [visibleVerseLimit, setVisibleVerseLimit] = useState<number>(32);
  const [verseSource, setVerseSource] = useState<string>('bundled');
  const [loadingVerses, setLoadingVerses] = useState(false);
  const [bundleReady, setBundleReady] = useState(() => Boolean(getBundledQuranIndexSync()));
  const [cachedTotalVerses, setCachedTotalVerses] = useState(0);
  const [offlineDownloadPct, setOfflineDownloadPct] = useState<number | null>(null);
  const [offlineDownloadLabel, setOfflineDownloadLabel] = useState('');

  // Advanced Reader Features: Hifdh (Off / Cue / Full + Word-by-Word), Tajweed Colors, Inline Tafsir, A-B Loop, Sleep Timer, Offline Audio Vault
  const [hifdhMode, setHifdhMode] = useState<HifdhBlurMode>('off');
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(() => new Set());
  const [revealedWordCounts, setRevealedWordCounts] = useState<Record<string, number>>({});
  const [tajweedColorsEnabled, setTajweedColorsEnabled] = useState<boolean>(true);
  const [showTajweedLegend, setShowTajweedLegend] = useState<boolean>(false);
  const [showInlineTafsir, setShowInlineTafsir] = useState<boolean>(false);
  const [inlineTafsirMap, setInlineTafsirMap] = useState<Record<string, string>>({});
  const [showTranslation, setShowTranslation] = useState<boolean>(locale !== 'ar');
  const [translationsMap, setTranslationsMap] = useState<Record<string, string>>({});
  const [repeatCount, setRepeatCount] = useState<QuranRepeatCount>(1);
  const [rangeLoopEnabled, setRangeLoopEnabled] = useState(false);
  const [loopStartAyah, setLoopStartAyah] = useState(1);
  const [loopEndAyah, setLoopEndAyah] = useState(5);
  const [surahAudioCached, setSurahAudioCached] = useState(false);
  const [surahAudioDlPct, setSurahAudioDlPct] = useState<number | null>(null);
  const [juzAmmaDlState, setJuzAmmaDlState] = useState<{ pct: number; surahAr: string } | null>(null);
  const [offlineAudioCount, setOfflineAudioCount] = useState<number>(0);
  const audioDlAbortRef = useRef<AbortController | null>(null);
  const [bookmarkFilterTag, setBookmarkFilterTag] = useState<QuranBookmarkTag | 'all'>('all');
  const [playbackRate, setPlaybackRate] = useState<0.75 | 1 | 1.25>(1);
  const [qiyamAutoScroll, setQiyamAutoScroll] = useState(false);
  const [qiyamSpeed, setQiyamSpeed] = useState<number>(1);
  const [lineHeightPreset, setLineHeightPreset] = useState<ReadingLineHeightPreset>('balanced');
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [ayahRulerEnabled, setAyahRulerEnabled] = useState<boolean>(false);
  const [focusedVerseKey, setFocusedVerseKey] = useState<string | null>(null);
  const [sessionSeconds, setSessionSeconds] = useState<number>(0);
  const [sessionVersesRead, setSessionVersesRead] = useState<number>(0);
  const [sessionHasanat, setSessionHasanat] = useState<number>(0);
  const countedSessionVersesRef = useRef<Set<string>>(new Set());
  const [dailyStats, setDailyStats] = useState<DailyReadingProgress>(() =>
    loadDailyReadingProgress(getTodayDateKey())
  );

  const [highlightVerseKey, setHighlightVerseKey] = useState<string | null>(null);
  const [quranFontSize, setQuranFontSize] = useState(26);
  const [reciterId, setReciterId] = useState<string>(QURAN_RECITERS[0].id);
  const [continuousPlay, setContinuousPlay] = useState(true);
  const [audioState, setAudioState] = useState(audioEngine.getState());

  const [lastRead, setLastRead] = useState<LastReadPosition | null>(null);
  const [bookmarks, setBookmarks] = useState<QuranBookmarkRecord[]>([]);
  const [savedTadabburNotes, setSavedTadabburNotes] = useState<SavedTadabburRecord[]>([]);
  const [pageSyncNotice, setPageSyncNotice] = useState<number | null>(null);

  const [tadabburLoading, setTadabburLoading] = useState(false);
  const [activeTadabbur, setActiveTadabbur] = useState<{
    entry: CachedTadabburEntry;
    ayahText: string;
  } | null>(null);
  const [savedTadabburKey, setSavedTadabburKey] = useState<string | null>(null);
  const [sharingCardKey, setSharingCardKey] = useState<string | null>(null);
  const tadabburReqIdRef = useRef(0);
  const cleanupTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      cleanupTimersRef.current.forEach((id) => window.clearTimeout(id));
      cleanupTimersRef.current = [];
    };
  }, []);

  const versesRef = useRef<QuranVerse[]>([]);
  const verseByKeyRef = useRef<Map<string, QuranVerse>>(new Map());
  const bundledIndexRef = useRef<Awaited<ReturnType<typeof getBundledQuranIndex>> | null>(null);
  const nextPageVersesRef = useRef<{ page: number; verses: QuranVerse[] } | null>(null);
  const navModeRef = useRef<NavMode>(navMode);
  const selectedPageRef = useRef<number>(selectedPage);
  const pendingPageAutoPlayRef = useRef(false);
  const continuousPlayRef = useRef(continuousPlay);
  const reciterIdRef = useRef(reciterId);
  const repeatCountRef = useRef(repeatCount);
  const rangeLoopRef = useRef({ enabled: rangeLoopEnabled, start: loopStartAyah, end: loopEndAyah });
  const playbackRateRef = useRef(playbackRate);
  const readerScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    versesRef.current = verses;
    const nextMap = new Map<string, QuranVerse>();
    for (const v of verses) nextMap.set(v.verseKey, v);
    if (nextPageVersesRef.current) {
      for (const v of nextPageVersesRef.current.verses) {
        if (!nextMap.has(v.verseKey)) nextMap.set(v.verseKey, v);
      }
    }
    verseByKeyRef.current = nextMap;
    if (pendingPageAutoPlayRef.current && verses.length > 0 && navMode === 'page') {
      pendingPageAutoPlayRef.current = false;
      void playVerseAtIdx(0);
    }
  }, [verses, navMode]);

  useEffect(() => {
    navModeRef.current = navMode;
  }, [navMode]);

  useEffect(() => {
    selectedPageRef.current = selectedPage;
  }, [selectedPage]);

  useEffect(() => {
    continuousPlayRef.current = continuousPlay;
  }, [continuousPlay]);

  useEffect(() => {
    reciterIdRef.current = reciterId;
  }, [reciterId]);

  useEffect(() => {
    repeatCountRef.current = repeatCount;
  }, [repeatCount]);

  useEffect(() => {
    rangeLoopRef.current = {
      enabled: rangeLoopEnabled,
      start: Math.min(loopStartAyah, loopEndAyah),
      end: Math.max(loopStartAyah, loopEndAyah),
    };
  }, [rangeLoopEnabled, loopStartAyah, loopEndAyah]);

  useEffect(() => {
    setRangeLoopEnabled(false);
    setLoopStartAyah(1);
    const maxV = ALL_SURAHS_META.find((s) => s.id === selectedSurahId)?.versesCount ?? 5;
    setLoopEndAyah(Math.min(maxV, 5));
  }, [selectedSurahId]);

  useEffect(() => {
    if (navMode !== 'surah' || verses.length === 0) {
      setSurahAudioCached(false);
      return;
    }
    const rec = QURAN_RECITERS.find((r) => r.id === reciterId) || QURAN_RECITERS[0];
    void isSurahAudioCachedOffline(verses, rec.bitrate, rec.id).then(setSurahAudioCached);
  }, [navMode, verses, reciterId]);

  useEffect(() => {
    if (resolvedInitialPage && resolvedInitialPage >= 1 && resolvedInitialPage <= 604) {
      setSelectedPage(resolvedInitialPage);
      setNavMode('page');
    }
  }, [resolvedInitialPage, initialPageSeq]);

  useEffect(() => {
    if (surahJumpRequest && surahJumpRequest.surahId >= 1 && surahJumpRequest.surahId <= 114) {
      setNavMode('surah');
      onSelectSurahId(surahJumpRequest.surahId);
      if (surahJumpRequest.ayahNumber && surahJumpRequest.ayahNumber >= 1) {
        setHighlightVerseKey(`${surahJumpRequest.surahId}:${surahJumpRequest.ayahNumber}`);
      } else {
        setHighlightVerseKey(null);
      }
      setActiveTadabbur(null);
      setMobileIndexOpen(false);
    }
  }, [surahJumpRequest, onSelectSurahId]);

  useEffect(() => {
    playbackRateRef.current = playbackRate;
    audioEngine.setQuranPlaybackRate(playbackRate);
  }, [playbackRate]);

  useEffect(() => {
    if (initialJuz && initialJuz >= 1 && initialJuz <= 30) {
      setSelectedJuz(initialJuz);
      setNavMode('juz');
    }
  }, [initialJuz]);

  const isVisibleRef = useRef(isVisible);
  isVisibleRef.current = isVisible;

  useEffect(() => {
    if (isVisible) {
      setAudioState(audioEngine.getState());
    }
  }, [isVisible]);

  // Subscribe to audio state — throttle high-frequency progress updates so 3,063-line MushafReaderView
  // does not re-render 12 times/sec across 286–564 verses!
  useEffect(() => {
    const unsub = audioEngine.subscribe(() => {
      const next = audioEngine.getState();
      setAudioState((prev) => {
        const coreChanged =
          prev.isQuranPlaying !== next.isQuranPlaying ||
          prev.activeQuranVerseKey !== next.activeQuranVerseKey ||
          prev.sleepTimerMode !== next.sleepTimerMode ||
          prev.quranStatusNote !== next.quranStatusNote ||
          prev.quranPlaybackRate !== next.quranPlaybackRate ||
          prev.activeSurahLabel !== next.activeSurahLabel;
        if (!isVisibleRef.current) {
          return coreChanged ? next : prev;
        }
        // Only propagate progress changes at 5% steps (~20 updates per ayah instead of 12/sec)
        const prevBucket = Math.floor((prev.quranProgress || 0) * 20);
        const nextBucket = Math.floor((next.quranProgress || 0) * 20);
        if (!coreChanged && prevBucket === nextBucket) {
          return prev;
        }
        return next;
      });
    });
    return () => {
      unsub();
    };
  }, []);

  useEffect(() => {
    void recordSpiritualActivityHour();
    getCachedVerseCount().then(setCachedTotalVerses);
    getBundledQuranIndex().then((idx) => {
      bundledIndexRef.current = idx;
      setBundleReady(Boolean(idx && idx.allVerses.length >= 6236));
    });
    void getSettingsBatch({
      quranFontSize: 26 as number,
      quranReciterId: QURAN_RECITERS[0].id as string,
      mushafTheme: 'glass' as MushafTheme,
      quranTajweedColors: true as boolean,
      quranInlineTafsir: false as boolean,
      quranLineHeight: 'balanced' as ReadingLineHeightPreset,
      quranAyahRuler: false as boolean,
      quranQiyamSpeed: 1 as number,
    }).then((s) => {
      if (s.quranFontSize >= 20 && s.quranFontSize <= 36) setQuranFontSize(s.quranFontSize);
      if (QURAN_RECITERS.some((r) => r.id === s.quranReciterId)) setReciterId(s.quranReciterId);
      if (
        s.mushafTheme === 'glass' ||
        s.mushafTheme === 'sepia' ||
        s.mushafTheme === 'oled' ||
        s.mushafTheme === 'parchment'
      ) {
        setMushafTheme(s.mushafTheme);
      }
      if (
        s.quranLineHeight === 'compact' ||
        s.quranLineHeight === 'balanced' ||
        s.quranLineHeight === 'spacious'
      ) {
        setLineHeightPreset(s.quranLineHeight);
      }
      if (typeof s.quranAyahRuler === 'boolean') {
        setAyahRulerEnabled(s.quranAyahRuler);
      }
      if (typeof s.quranQiyamSpeed === 'number' && s.quranQiyamSpeed >= 0.5 && s.quranQiyamSpeed <= 2.5) {
        setQiyamSpeed(s.quranQiyamSpeed);
      }
      setTajweedColorsEnabled(Boolean(s.quranTajweedColors));
      setShowInlineTafsir(Boolean(s.quranInlineTafsir));
    });
    getOfflineQuranAudioStats().then((st) => setOfflineAudioCount(st.totalCachedFiles));
    getLastReadPosition().then(setLastRead);
    getQuranBookmarks().then(setBookmarks);
    getSavedTadabburs().then(setSavedTadabburNotes);
    return () => {
      audioDlAbortRef.current?.abort();
    };
  }, []);

  // Load 100% offline Inline Tafsir Al-Muyassar when toggled on
  useEffect(() => {
    if (!showInlineTafsir || verses.length === 0) return;
    if (navMode !== 'surah' && navMode !== 'page' && navMode !== 'juz') return;
    let active = true;
    void getOfflineTafsirMapForVerses(verses).then((map) => {
      if (active) setInlineTafsirMap(map);
    });
    return () => {
      active = false;
    };
  }, [showInlineTafsir, verses, navMode]);

  useEffect(() => {
    if (navMode === 'themes' && sajdaVerses.length === 0) {
      void getSajdaVersesOffline().then(setSajdaVerses);
    }
    if (navMode === 'bookmarks') {
      void getSavedTadabburs().then(setSavedTadabburNotes);
    }
  }, [navMode, sajdaVerses.length]);

  // Load offline-first FR/EN translation across Surah, Page, and Juz reading modes!
  useEffect(() => {
    if (!showTranslation) return;
    if (navMode !== 'surah' && navMode !== 'page' && navMode !== 'juz') return;
    const surahIds =
      navMode === 'surah'
        ? [selectedSurahId]
        : Array.from(new Set(verses.map((v) => v.surahId)));
    if (surahIds.length === 0) return;

    let active = true;
    const trLocale: 'fr' | 'en' = locale === 'fr' ? 'fr' : 'en';
    void Promise.all(
      surahIds.map(async (sid) => ({
        sid,
        map: await getSurahTranslationOfflineFirst(sid, trLocale),
      }))
    ).then((results) => {
      if (!active) return;
      const merged: Record<string, string> = {};
      for (const { sid, map } of results) {
        for (const [ayahNum, text] of Object.entries(map)) {
          merged[`${sid}:${ayahNum}`] = text;
        }
      }
      setTranslationsMap(merged);
    });
    return () => {
      active = false;
    };
  }, [showTranslation, navMode, selectedSurahId, verses, locale]);

  // Qiyam silky rAF auto-scroll teleprompter (0.5x–2.5x speed, works on inner pane & mobile sheet)
  useEffect(() => {
    if (!qiyamAutoScroll) return;
    let rafId = 0;
    let lastTs = performance.now();
    let carry = 0;
    const pxPerSec = computeTeleprompterPxPerSec(qiyamSpeed);

    const tick = (nowTs: number) => {
      const dtSec = Math.min(0.1, Math.max(0, (nowTs - lastTs) / 1000));
      lastTs = nowTs;
      const innerEl = readerScrollRef.current;
      const scrollEl =
        innerEl && innerEl.scrollHeight > innerEl.clientHeight + 8
          ? innerEl
          : (innerEl?.closest('.mobile-sheet-scroll') as HTMLElement | null);
      if (scrollEl) {
        if (scrollEl.scrollTop + scrollEl.clientHeight >= scrollEl.scrollHeight - 4) {
          setQiyamAutoScroll(false);
          return;
        }
        carry += pxPerSec * dtSec;
        if (carry >= 1) {
          const step = Math.floor(carry);
          scrollEl.scrollTop += step;
          carry -= step;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [qiyamAutoScroll, qiyamSpeed]);

  // Screen Wake Lock while reading in Focus Mode or Qiyam Auto-Scroll
  useEffect(() => {
    if (!isVisible || (!focusMode && !qiyamAutoScroll)) return;
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let released = false;
    let sentinel: { release: () => Promise<void> } | null = null;
    const req = (
      navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      }
    ).wakeLock;
    if (req) {
      req
        .request('screen')
        .then((s) => {
          if (released) {
            void s.release().catch(() => {});
          } else {
            sentinel = s;
          }
        })
        .catch(() => {});
    }
    return () => {
      released = true;
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [isVisible, focusMode, qiyamAutoScroll]);

  // Live reading session elapsed timer (only active while reader is visible)
  useEffect(() => {
    if (!isVisible) return;
    const id = window.setInterval(() => {
      setSessionSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isVisible]);

  // Helper to record a verse read in session + persistent daily streak
  const recordVerseReadForSession = useCallback((verse: QuranVerse) => {
    if (countedSessionVersesRef.current.has(verse.verseKey)) return;
    countedSessionVersesRef.current.add(verse.verseKey);
    const letters = countArabicLetters(verse.textUthmani);
    setSessionVersesRead((c) => c + 1);
    setSessionHasanat((h) => h + letters * 10);
    const updated = recordVersesReadProgress(getTodayDateKey(), 1, letters);
    setDailyStats(updated);
  }, []);

  // Automatically record active audio-recited verses for Hasanat & daily streak
  useEffect(() => {
    if (!audioState.isQuranPlaying || !audioState.activeQuranVerseKey) return;
    const activeV = verseByKeyRef.current.get(audioState.activeQuranVerseKey);
    if (activeV) {
      recordVerseReadForSession(activeV);
      setFocusedVerseKey(activeV.verseKey);
    }
  }, [audioState.isQuranPlaying, audioState.activeQuranVerseKey, recordVerseReadForSession]);

  // Load active slice (Surah / Mushaf Page / Juz) — synchronous 0ms fast-path when index is prewarmed in RAM!
  useEffect(() => {
    let active = true;
    if (navMode === 'search' || navMode === 'bookmarks' || navMode === 'themes') return;

    setRevealedKeys(new Set());
    setRevealedWordCounts({});

    const syncIdx = getBundledQuranIndexSync();
    if (syncIdx) {
      bundledIndexRef.current = syncIdx;
      if (navMode === 'surah') {
        const syncVerses = syncIdx.bySurah.get(selectedSurahId) || [];
        setVerses(syncVerses);
        setVerseSource('bundled');
        setLoadingVerses(false);
        onVersesLoaded(syncVerses);
        // Silently check in background if enriched word morphology was cached in IndexedDB
        void getSurahVersesOfflineFirst(selectedSurahId).then((res) => {
          if (active && res.verses !== syncVerses && res.verses.length > 0) {
            setVerses(res.verses);
            onVersesLoaded(res.verses);
          }
        });
        return () => {
          active = false;
        };
      }
      if (navMode === 'page') {
        const syncPage = syncIdx.byPage.get(selectedPage) || [];
        setVerses(syncPage);
        setVerseSource('bundled');
        setLoadingVerses(false);
        if (selectedPage < 604) {
          const nxt = syncIdx.byPage.get(selectedPage + 1) || [];
          nextPageVersesRef.current = { page: selectedPage + 1, verses: nxt };
          for (const v of nxt) {
            if (!verseByKeyRef.current.has(v.verseKey)) {
              verseByKeyRef.current.set(v.verseKey, v);
            }
          }
          audioEngine.refreshQuranPreloads();
        } else {
          nextPageVersesRef.current = null;
        }
        return () => {
          active = false;
        };
      }
      if (navMode === 'juz') {
        const syncJuz = syncIdx.byJuz.get(selectedJuz) || [];
        setVerses(syncJuz);
        setVerseSource('bundled');
        setLoadingVerses(false);
        return () => {
          active = false;
        };
      }
    }

    setLoadingVerses(true);
    const load = async () => {
      if (navMode === 'surah') {
        const res = await getSurahVersesOfflineFirst(selectedSurahId);
        if (!active) return;
        setVerses(res.verses);
        setVerseSource(res.source);
        onVersesLoaded(res.verses);
        getCachedVerseCount().then((c) => active && setCachedTotalVerses(c));
      } else if (navMode === 'page') {
        const pageVerses = await getPageVersesOffline(selectedPage);
        if (!active) return;
        setVerses(pageVerses);
        setVerseSource('bundled');
        if (selectedPage < 604) {
          void getPageVersesOffline(selectedPage + 1).then((nxt) => {
            if (!active) return;
            nextPageVersesRef.current = { page: selectedPage + 1, verses: nxt };
            for (const v of nxt) {
              if (!verseByKeyRef.current.has(v.verseKey)) {
                verseByKeyRef.current.set(v.verseKey, v);
              }
            }
            audioEngine.refreshQuranPreloads();
          });
        } else {
          nextPageVersesRef.current = null;
        }
      } else if (navMode === 'juz') {
        const juzVerses = await getJuzVersesOffline(selectedJuz);
        if (!active) return;
        setVerses(juzVerses);
        setVerseSource('bundled');
      }
      if (active) setLoadingVerses(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [navMode, selectedSurahId, selectedPage, selectedJuz, onVersesLoaded]);

  // Progressive Instant Windowing: reset only when the verse list itself changes
  // StrictMode-safe: never schedule RAF inside a setState updater!
  useEffect(() => {
    if (verses.length <= 36) {
      setVisibleVerseLimit(verses.length);
      return;
    }
    let currentLimit = 32;
    setVisibleVerseLimit(currentLimit);

    let raf = 0;
    let cancelled = false;
    const step = () => {
      if (cancelled) return;
      currentLimit = Math.min(verses.length, currentLimit + 56);
      setVisibleVerseLimit((prev) => Math.max(prev, currentLimit));
      if (currentLimit < verses.length) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [verses]);

  // Expand visible window monotonically when audio/highlight jumps deeper into a long Surah
  useEffect(() => {
    const targetKey = audioState.activeQuranVerseKey || highlightVerseKey;
    if (!targetKey || verses.length <= 36) return;
    const jumpIdx = verses.findIndex((v) => v.verseKey === targetKey);
    if (jumpIdx >= 0) {
      setVisibleVerseLimit((prev) => Math.max(prev, Math.min(verses.length, jumpIdx + 16)));
    }
  }, [audioState.activeQuranVerseKey, highlightVerseKey, verses]);

  useEffect(() => {
    audioEngine.refreshQuranPreloads();
  }, [continuousPlay, reciterId, verses]);

  // Instant Arabic full-text search across 6,236 Ayahs + Direct Reference Jump (e.g. "2:255", "18:10")
  useEffect(() => {
    if (navMode !== 'search') return;
    const trimmed = fullSearchQuery.trim();
    const refMatch = /^(\d{1,3})\s*[:/-]\s*(\d{1,3})$/.exec(trimmed);
    if (refMatch) {
      const sid = Number(refMatch[1]);
      const aid = Number(refMatch[2]);
      let active = true;
      setSearchingQuran(true);
      void getBundledQuranIndex()
        .then((idx) => {
          if (!active) return;
          const v = idx?.byKey.get(`${sid}:${aid}`);
          setSearchHits(
            v
              ? [
                  {
                    verseKey: v.verseKey,
                    surahId: v.surahId,
                    ayahNumber: v.ayahNumber,
                    pageNumber: v.pageNumber,
                    juzNumber: v.juzNumber,
                    globalNumber: v.globalNumber || 1,
                    textUthmani: v.textUthmani,
                  },
                ]
              : []
          );
        })
        .catch(() => {
          if (active) setSearchHits([]);
        })
        .finally(() => {
          if (active) setSearchingQuran(false);
        });
      return () => {
        active = false;
      };
    }
    if (trimmed.length < 2) {
      setSearchHits([]);
      setSearchingQuran(false);
      return;
    }
    let active = true;
    setSearchingQuran(true);
    const timer = window.setTimeout(() => {
      void searchQuranFullText(trimmed, 45)
        .then((hits) => {
          if (!active) return;
          setSearchHits(hits);
        })
        .catch(() => {
          if (active) setSearchHits([]);
        })
        .finally(() => {
          if (active) setSearchingQuran(false);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [navMode, fullSearchQuery]);

  // Auto-scroll highlighted/playing Ayah smoothly into reader viewport (does not depend on visibleVerseLimit so it never fights user scroll!)
  useEffect(() => {
    const key = audioState.activeQuranVerseKey || highlightVerseKey;
    if (!key || !readerScrollRef.current || verses.length === 0) return;
    const targetEl = readerScrollRef.current.querySelector(`[data-verse-key="${key}"]`);
    if (targetEl instanceof HTMLElement) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [audioState.activeQuranVerseKey, highlightVerseKey, verses]);

  const currentSurah = useMemo(
    () => ALL_SURAHS_META.find((s) => s.id === selectedSurahId) || ALL_SURAHS_META[0],
    [selectedSurahId]
  );

  const surahLabel = (s: (typeof ALL_SURAHS_META)[number]) =>
    isAr ? `سورة ${s.nameArabic}` : `${s.nameTranslit} (${s.nameArabic})`;

  const filteredSurahs = useMemo(() => {
    const rawQ = surahQuery.trim();
    if (!rawQ) return ALL_SURAHS_META;
    const normQ = normalizeArabicForSearch(rawQ);
    const lowerQ = rawQ.toLowerCase();
    return ALL_SURAHS_META.filter(
      (s) =>
        normalizeArabicForSearch(s.nameArabic).includes(normQ) ||
        s.nameTranslit.toLowerCase().includes(lowerQ) ||
        String(s.id) === rawQ
    );
  }, [surahQuery]);

  const toPlaybackItem = (verse: QuranVerse): QuranAyahPlaybackItem | null => {
    const globalNum =
      verse.globalNumber ?? bundledIndexRef.current?.byKey.get(verse.verseKey)?.globalNumber;
    if (!globalNum) return null;
    const reciter =
      QURAN_RECITERS.find((r) => r.id === reciterIdRef.current) || QURAN_RECITERS[0];
    const sMeta = ALL_SURAHS_META[verse.surahId - 1];
    return {
      globalAyahNumber: globalNum,
      verseKey: verse.verseKey,
      surahLabel: sMeta ? surahLabel(sMeta) : undefined,
      reciter,
      pageNumber: verse.pageNumber,
    };
  };

  const resolveUpcomingAyahs = (currentVerseKey: string): QuranAyahPlaybackItem[] => {
    if (!continuousPlayRef.current) return [];
    const currentList = versesRef.current;
    let currentIdx = currentList.findIndex((v) => v.verseKey === currentVerseKey);
    let activeList = currentList;

    if (
      currentIdx < 0 &&
      navModeRef.current === 'page' &&
      nextPageVersesRef.current &&
      nextPageVersesRef.current.verses.length > 0
    ) {
      const nextIdx = nextPageVersesRef.current.verses.findIndex(
        (v) => v.verseKey === currentVerseKey
      );
      if (nextIdx >= 0) {
        activeList = nextPageVersesRef.current.verses;
        currentIdx = nextIdx;
      }
    }
    if (currentIdx < 0) return [];

    // Hifdh A–B Ayah Range Loop in Surah Mode (loops endAyah -> startAyah seamlessly!)
    const loopCfg = rangeLoopRef.current;
    if (loopCfg.enabled && navModeRef.current === 'surah' && activeList.length > 0) {
      const curAyah = activeList[currentIdx]?.ayahNumber ?? 1;
      const nextInRange =
        curAyah >= loopCfg.end
          ? activeList.find((v) => v.ayahNumber === loopCfg.start)
          : activeList.find((v) => v.ayahNumber === curAyah + 1);
      if (nextInRange) {
        const builtLoop = toPlaybackItem(nextInRange);
        return builtLoop ? [builtLoop] : [];
      }
    }

    const candidates: QuranVerse[] = [];
    for (let offset = 1; offset <= 2; offset++) {
      if (currentIdx + offset < activeList.length) {
        candidates.push(activeList[currentIdx + offset]);
      } else if (
        navModeRef.current === 'page' &&
        activeList === currentList &&
        nextPageVersesRef.current?.page === selectedPageRef.current + 1
      ) {
        const overflowIdx = currentIdx + offset - activeList.length;
        const nextPageVerse = nextPageVersesRef.current.verses[overflowIdx];
        if (nextPageVerse) candidates.push(nextPageVerse);
      }
    }

    const items: QuranAyahPlaybackItem[] = [];
    for (const c of candidates) {
      const built = toPlaybackItem(c);
      if (built) items.push(built);
    }
    return items;
  };

  const resolvePreviousAyah = (currentVerseKey: string): QuranAyahPlaybackItem | null => {
    const currentList = versesRef.current;
    const currentIdx = currentList.findIndex((v) => v.verseKey === currentVerseKey);
    if (currentIdx > 0) {
      return toPlaybackItem(currentList[currentIdx - 1]);
    }
    return null;
  };

  const persistVerseProgressNonBlocking = (verse: QuranVerse) => {
    const pos: LastReadPosition = {
      surahId: verse.surahId,
      ayahNumber: verse.ayahNumber,
      pageNumber: verse.pageNumber,
      juzNumber: verse.juzNumber,
      updatedAt: Date.now(),
    };
    setLastRead(pos);
    void saveLastReadPosition(pos);
    void recordSpiritualActivityHour();
  };

  const playVerseAtIdx = async (idx: number) => {
    const list = versesRef.current;
    const verse = list[idx];
    if (!verse) return;

    if (!verse.globalNumber && !bundledIndexRef.current) {
      bundledIndexRef.current = await getBundledQuranIndex();
    }
    const item = toPlaybackItem(verse);
    if (!item) return;

    persistVerseProgressNonBlocking(verse);

    await audioEngine.playQuranAyah({
      ...item,
      repeatCount: repeatCountRef.current,
      getRepeatCount: () => repeatCountRef.current,
      playbackRate: playbackRateRef.current,
      locale,
      resolveUpcoming: resolveUpcomingAyahs,
      resolvePrevious: resolvePreviousAyah,
      onItemStarted: (started) => {
        const startedVerse =
          verseByKeyRef.current.get(started.verseKey) ??
          bundledIndexRef.current?.byKey.get(started.verseKey);
        if (startedVerse) {
          persistVerseProgressNonBlocking(startedVerse);
        }
        if (
          navModeRef.current === 'page' &&
          started.pageNumber &&
          started.pageNumber !== selectedPageRef.current
        ) {
          selectedPageRef.current = started.pageNumber;
          setSelectedPage(started.pageNumber);
        }
      },
      onEndReached: () => {
        if (
          continuousPlayRef.current &&
          navModeRef.current === 'page' &&
          selectedPageRef.current < 604
        ) {
          pendingPageAutoPlayRef.current = true;
          setSelectedPage((p) => Math.min(604, p + 1));
          return true;
        }
        return false;
      },
    });
  };

  const handleTogglePlayAyah = async (verse: QuranVerse, idx: number) => {
    if (audioState.isQuranPlaying && audioState.activeQuranVerseKey === verse.verseKey) {
      audioEngine.stopQuranAyah();
      return;
    }
    await playVerseAtIdx(idx);
  };

  const handleTapWordOrVerse = async (
    verse: QuranVerse,
    word?: QuranWord,
    ev?: React.MouseEvent
  ) => {
    ev?.stopPropagation();
    if (hifdhMode !== 'off' && !revealedKeys.has(verse.verseKey)) {
      const baseVisible = hifdhMode === 'cue' ? 2 : 0;
      const curRevealedCount = revealedWordCounts[verse.verseKey] ?? baseVisible;
      const nextCount = curRevealedCount + 1;
      if (word && nextCount < verse.words.length) {
        setRevealedWordCounts((prev) => ({ ...prev, [verse.verseKey]: nextCount }));
        audioEngine.playCrystalDroplet(nextCount, true);
        return;
      }
      setRevealedKeys((prev) => {
        const next = new Set(prev);
        next.add(verse.verseKey);
        return next;
      });
      audioEngine.playCrystalDroplet(1, true);
      return;
    }

    audioEngine.playCrystalDroplet(word ? word.position : verse.ayahNumber, true);
    const myReqId = ++tadabburReqIdRef.current;
    setTadabburLoading(true);
    setHighlightVerseKey(verse.verseKey);
    setFocusedVerseKey(verse.verseKey);
    recordVerseReadForSession(verse);
    void recordSpiritualActivityHour();

    const pos: LastReadPosition = {
      surahId: verse.surahId,
      ayahNumber: verse.ayahNumber,
      pageNumber: verse.pageNumber,
      juzNumber: verse.juzNumber,
      updatedAt: Date.now(),
    };
    void saveLastReadPosition(pos).then(() => setLastRead(pos));

    try {
      const entry = await fetchTadabburStructured({
        verseKey: verse.verseKey,
        ayahText: verse.textUthmani,
        wordText: word?.textUthmani,
        wordPosition: word?.position,
        locale,
      });
      if (myReqId === tadabburReqIdRef.current) {
        setActiveTadabbur({ entry, ayahText: verse.textUthmani });
      }
    } finally {
      if (myReqId === tadabburReqIdRef.current) {
        setTadabburLoading(false);
      }
    }
  };

  const verseActionsRef = useRef({
    play: handleTogglePlayAyah,
    tap: handleTapWordOrVerse,
    bookmark: (v: QuranVerse) => {
      void toggleQuranBookmark(v).then((res) => setBookmarks(res.bookmarks));
    },
    reveal: (verseKey: string) => {
      setRevealedKeys((prev) => {
        const next = new Set(prev);
        next.add(verseKey);
        return next;
      });
      audioEngine.playCrystalDroplet(2, true);
    },
  });
  verseActionsRef.current.play = handleTogglePlayAyah;
  verseActionsRef.current.tap = handleTapWordOrVerse;

  const stablePlayAyah = useCallback((v: QuranVerse, idx: number) => {
    void verseActionsRef.current.play(v, idx);
  }, []);
  const stableTapWordOrVerse = useCallback(
    (v: QuranVerse, w?: QuranWord, e?: React.MouseEvent) => {
      void verseActionsRef.current.tap(v, w, e);
    },
    []
  );
  const stableBookmarkAyah = useCallback((v: QuranVerse) => {
    verseActionsRef.current.bookmark(v);
  }, []);
  const stableRevealAyah = useCallback((verseKey: string) => {
    verseActionsRef.current.reveal(verseKey);
  }, []);

  const renderedVerses = useMemo(
    () => (verses.length > visibleVerseLimit ? verses.slice(0, visibleVerseLimit) : verses),
    [verses, visibleVerseLimit]
  );

  const handleDownloadFullQuran = async () => {
    if (offlineDownloadPct !== null) return;
    setOfflineDownloadPct(8);
    setOfflineDownloadLabel(t.mushaf.downloadingBtn);
    try {
      const res = await downloadAllQuranOffline((pct, label) => {
        setOfflineDownloadPct(pct);
        setOfflineDownloadLabel(label);
      });
      setCachedTotalVerses(res.totalVerses);
      setOfflineDownloadLabel(
        res.ok
          ? t.mushaf.downloadDoneBadge
          : L(
              'تعذر التثبيت الكامل الآن — يمكنك القراءة من النسخة المدمجة',
              'Installation complète reportée — la copie intégrée reste accessible',
              'Full sync deferred — the built-in copy remains readable offline'
            )
      );
    } catch {
      setOfflineDownloadLabel(
        L(
          'تعذر التثبيت الكامل الآن — يمكنك القراءة من النسخة المدمجة',
          'Installation complète reportée — la copie intégrée reste accessible',
          'Full sync deferred — the built-in copy remains readable offline'
        )
      );
    } finally {
      const tid = window.setTimeout(() => setOfflineDownloadPct(null), 2600);
      cleanupTimersRef.current.push(tid);
    }
  };

  const handleDownloadSurahAudio = async () => {
    if (surahAudioDlPct !== null || juzAmmaDlState !== null || verses.length === 0) return;
    const rec = QURAN_RECITERS.find((r) => r.id === reciterId) || QURAN_RECITERS[0];
    const ctrl = new AbortController();
    audioDlAbortRef.current = ctrl;
    setSurahAudioDlPct(1);
    try {
      const res = await downloadSurahAudioOffline({
        verses,
        bitrate: rec.bitrate,
        reciterId: rec.id,
        signal: ctrl.signal,
        onProgress: (done, total) => {
          setSurahAudioDlPct(Math.round((done / Math.max(1, total)) * 100));
        },
      });
      if (res.ok) {
        setSurahAudioCached(true);
        audioEngine.playCrystalDroplet(4, true);
      }
      void getOfflineQuranAudioStats().then((st) => setOfflineAudioCount(st.totalCachedFiles));
    } finally {
      audioDlAbortRef.current = null;
      const tid = window.setTimeout(() => setSurahAudioDlPct(null), 900);
      cleanupTimersRef.current.push(tid);
    }
  };

  const handleDownloadJuzAmmaAudio = async () => {
    if (juzAmmaDlState !== null || surahAudioDlPct !== null) return;
    const rec = QURAN_RECITERS.find((r) => r.id === reciterId) || QURAN_RECITERS[0];
    const ctrl = new AbortController();
    audioDlAbortRef.current = ctrl;
    setJuzAmmaDlState({ pct: 1, surahAr: '' });
    try {
      const res = await downloadJuzAmmaAudioOffline({
        bitrate: rec.bitrate,
        reciterId: rec.id,
        signal: ctrl.signal,
        onProgress: (done, total, surahAr) => {
          setJuzAmmaDlState({
            pct: Math.round((done / Math.max(1, total)) * 100),
            surahAr,
          });
        },
      });
      if (res.ok) {
        audioEngine.playCrystalDroplet(5, true);
        if (navMode === 'surah' && verses.length > 0) {
          void isSurahAudioCachedOffline(verses, rec.bitrate, rec.id).then(setSurahAudioCached);
        }
      }
      void getOfflineQuranAudioStats().then((st) => setOfflineAudioCount(st.totalCachedFiles));
    } finally {
      audioDlAbortRef.current = null;
      const tid = window.setTimeout(() => setJuzAmmaDlState(null), 1200);
      cleanupTimersRef.current.push(tid);
    }
  };

  const handleCancelAudioDownload = () => {
    audioDlAbortRef.current?.abort();
    audioDlAbortRef.current = null;
    setSurahAudioDlPct(null);
    setJuzAmmaDlState(null);
  };

  const handleClearAudioVault = async () => {
    audioDlAbortRef.current?.abort();
    await clearOfflineQuranAudioCache();
    setSurahAudioCached(false);
    setOfflineAudioCount(0);
  };

  const handleJumpToHit = (surahId: number, verseKey: string, pageNumber?: number) => {
    setNavMode('surah');
    onSelectSurahId(surahId);
    if (pageNumber) setSelectedPage(pageNumber);
    setHighlightVerseKey(verseKey);
    setActiveTadabbur(null);
    setMobileIndexOpen(false);
  };

  const bookmarkedKeys = useMemo(
    () => new Set(bookmarks.map((b) => b.verseKey)),
    [bookmarks]
  );

  const headerTitle =
    navMode === 'surah'
      ? surahLabel(currentSurah)
      : navMode === 'page'
        ? `${t.mushaf.pagePrefix} ${fmtNum(selectedPage)}`
        : navMode === 'juz'
          ? `${t.mushaf.juzPrefix} ${fmtNum(selectedJuz)}`
          : navMode === 'themes'
            ? L('الفهرس الموضوعي والسجدات', 'Thèmes & Sajdah', 'Themes & Sajdah')
            : navMode === 'search'
              ? t.mushaf.tabSearch
              : t.mushaf.tabBookmarks;

  return (
    <div className={focusMode ? 'space-y-3' : 'grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4'}>
      {/* Mobile Compact Index Drawer Toggle (eliminates scrolling past 114 Surahs on phones) */}
      <div className={`${focusMode ? 'hidden' : 'lg:hidden'} space-y-2`}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileIndexOpen((v) => !v)}
            className="flex-1 flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-2xl bg-amber-400/15 hover:bg-amber-400/25 active:scale-[0.99] border border-amber-300/35 text-start transition touch-manipulation"
          >
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="font-quran text-base font-bold text-amber-100 truncate">
                {headerTitle}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-200 shrink-0">
              <span>
                {mobileIndexOpen
                  ? L('إخفاء الفهرس', 'Masquer', 'Hide Index')
                  : L('الفهرس والبحث', 'Index & Recherche', 'Surah / Search')}
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  mobileIndexOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
          </button>
        </div>

        {/* Always-accessible mobile page turner & bookmark filter strip */}
        {!mobileIndexOpen && navMode === 'page' && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white/5 border border-white/15">
            <button
              type="button"
              disabled={selectedPage <= 1}
              onClick={() => setSelectedPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 disabled:opacity-40 text-xs text-white"
            >
              {isRtlLocale ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
              <span>{L('السابقة', 'Préc.', 'Prev')}</span>
            </button>
            <span dir="ltr" className="font-mono text-xs font-bold text-amber-200">
              {selectedPage} / 604
            </span>
            <button
              type="button"
              disabled={selectedPage >= 604}
              onClick={() => setSelectedPage((p) => Math.min(604, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 disabled:opacity-40 text-xs text-white"
            >
              <span>{L('التالية', 'Suiv.', 'Next')}</span>
              {isRtlLocale ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}

        {!mobileIndexOpen && navMode === 'bookmarks' && (
          <div className="flex flex-wrap items-center gap-1 px-3 py-2 rounded-2xl bg-white/5 border border-white/15">
            <button
              type="button"
              onClick={() => setBookmarkFilterTag('all')}
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                bookmarkFilterTag === 'all'
                  ? 'bg-white/20 border-white/40 text-white'
                  : 'bg-white/5 border-white/10 text-white/65'
              }`}
            >
              {L('الكل', 'Tout', 'All')}
            </button>
            {BOOKMARK_TAGS.map((tg) => (
              <button
                key={tg.id}
                type="button"
                onClick={() => setBookmarkFilterTag(tg.id)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  bookmarkFilterTag === tg.id
                    ? tg.cls
                    : 'bg-white/5 border-white/10 text-white/65'
                }`}
              >
                {L(tg.labelAr, tg.labelFr, tg.labelEn)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Sidebar: Offline Status + Mode Navigation + Surah/Page/Juz Picker */}
      <div className={focusMode ? 'hidden' : `${mobileIndexOpen ? 'block' : 'hidden'} lg:block lg:col-span-4 space-y-3`}>
        {/* Offline Bundle Status */}
        <div className="p-3 rounded-2xl bg-white/5 border border-white/15 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white/90">{t.mushaf.versesCachedLabel}</span>
            <span className="font-mono text-[11px] text-emerald-300" dir="ltr">
              {bundleReady ? '6236 / 6236 ✓' : `${cachedTotalVerses} / 6236`}
            </span>
          </div>
          {!bundleReady && cachedTotalVerses < 6236 && (
            <button
              type="button"
              onClick={() => void handleDownloadFullQuran()}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/35 text-xs font-bold text-emerald-100 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.mushaf.downloadFullBtn}</span>
            </button>
          )}
          {offlineDownloadPct !== null && (
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${offlineDownloadPct}%` }}
                />
              </div>
              <p className="text-[10px] text-emerald-200">{offlineDownloadLabel}</p>
            </div>
          )}
          {offlineDownloadPct === null && offlineDownloadLabel && (
            <p className="text-[10px] text-emerald-200">{offlineDownloadLabel}</p>
          )}
        </div>

        {/* Offline Audio Vault Manager (Juz Amma 37-Surah Pack + Storage Stats) */}
        <div className="p-3 rounded-2xl bg-white/5 border border-white/15 space-y-2">
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="font-bold text-white/90 inline-flex items-center gap-1.5">
              <Headphones className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{L('خزنة التلاوة أوفلاين', 'Audio hors ligne', 'Offline Audio Vault')}</span>
            </span>
            <span className="font-mono text-[10px] text-amber-200/90" dir="ltr">
              {offlineAudioCount} {L('ملف', 'mp3', 'mp3')}
            </span>
          </div>
          {juzAmmaDlState !== null ? (
            <div className="space-y-1.5">
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${juzAmmaDlState.pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-amber-100">
                <span>
                  {L(
                    `تنزيل جزء عمّ (${fmtNum(juzAmmaDlState.pct)}%) ${juzAmmaDlState.surahAr ? `· ${juzAmmaDlState.surahAr}` : ''}`,
                    `Juz ‘Amma (${juzAmmaDlState.pct}%)`,
                    `Juz ‘Amma (${juzAmmaDlState.pct}%)`
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleCancelAudioDownload}
                  className="text-rose-300 hover:text-rose-200 font-bold"
                >
                  {L('إلغاء', 'Annuler', 'Cancel')}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleDownloadJuzAmmaAudio()}
                disabled={surahAudioDlPct !== null}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/35 text-[11px] font-bold text-amber-100 transition disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{L('تنزيل جزء عمّ كاملاً (٣٧ سورة)', 'Télécharger Juz ‘Amma (37)', 'Download Juz ‘Amma (37)')}</span>
              </button>
              {offlineAudioCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleClearAudioVault()}
                  title={L('مسح التلاوات المحفوظة', 'Vider le cache audio', 'Clear cached audio')}
                  className="p-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/15 text-white/60 hover:text-rose-200 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Last Read Resume Pill */}
        {lastRead && (
          <button
            type="button"
            onClick={() =>
              handleJumpToHit(
                lastRead.surahId,
                `${lastRead.surahId}:${lastRead.ayahNumber}`,
                lastRead.pageNumber
              )
            }
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/30 text-start transition"
          >
            <div className="flex items-center gap-2 text-[11px] text-amber-100">
              <BookMarked className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                {t.mushaf.continueFrom}:{' '}
                <strong>
                  {ALL_SURAHS_META[lastRead.surahId - 1]
                    ? isAr
                      ? ALL_SURAHS_META[lastRead.surahId - 1].nameArabic
                      : ALL_SURAHS_META[lastRead.surahId - 1].nameTranslit
                    : ''}{' '}
                  ({lastRead.ayahNumber})
                </strong>
              </span>
            </div>
            <span className="font-mono text-[10px] text-amber-200/80">
              {t.mushaf.pagePrefix} {fmtNum(lastRead.pageNumber)}
            </span>
          </button>
        )}

        {/* Navigation Mode Pills */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1">
          {(
            [
              { id: 'surah', label: t.mushaf.tabSurah, icon: BookOpen },
              { id: 'page', label: t.mushaf.tabPage, icon: Layers },
              { id: 'juz', label: t.mushaf.tabJuz, icon: Sparkles },
              { id: 'themes', label: L('موضوعات', 'Thèmes', 'Themes'), icon: BookMarked },
              { id: 'search', label: t.mushaf.tabSearch, icon: Search },
              { id: 'bookmarks', label: t.mushaf.tabBookmarks, icon: Star },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const active = navMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setNavMode(m.id);
                  if (m.id === 'themes' || m.id === 'bookmarks') {
                    setMobileIndexOpen(false);
                  }
                }}
                className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-[10px] font-bold transition ${
                  active
                    ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                    : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="truncate max-w-full">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Left Sidebar Selector Content */}
        {navMode === 'surah' && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 1, ar: 'الفاتحة', lat: 'Al-Fatihah' },
                { id: 2, ar: 'البقرة', lat: 'Al-Baqarah' },
                { id: 18, ar: 'الكهف', lat: 'Al-Kahf' },
                { id: 36, ar: 'يس', lat: 'Ya-Sin' },
                { id: 55, ar: 'الرحمن', lat: 'Ar-Rahman' },
                { id: 67, ar: 'الملك', lat: 'Al-Mulk' },
              ].map((quick) => (
                <button
                  key={quick.id}
                  type="button"
                  onClick={() => {
                    onSelectSurahId(quick.id);
                    setActiveTadabbur(null);
                    setHighlightVerseKey(null);
                    setMobileIndexOpen(false);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                    selectedSurahId === quick.id
                      ? 'bg-emerald-400/20 border-emerald-300/45 text-emerald-100'
                      : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/15'
                  }`}
                >
                  {isAr ? quick.ar : quick.lat}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-white/50 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={surahQuery}
                onChange={(e) => setSurahQuery(e.target.value)}
                placeholder={t.mushaf.searchSurahPlaceholder}
                className="w-full rounded-xl bg-white/5 border border-white/15 ps-8 pe-3 py-2 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-amber-300/60"
              />
            </div>

            <div className="max-h-[260px] lg:max-h-[340px] overflow-y-auto space-y-1.5 pe-1">
              {filteredSurahs.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onSelectSurahId(s.id);
                    setActiveTadabbur(null);
                    setHighlightVerseKey(null);
                    setMobileIndexOpen(false);
                  }}
                  style={{ contentVisibility: 'auto', containIntrinsicSize: '0 52px' }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-start transition ${
                    s.id === selectedSurahId
                      ? 'bg-amber-400/20 border-amber-300/45 text-white'
                      : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center font-mono text-[11px]">
                      {s.id}
                    </span>
                    <div>
                      <div className="text-xs font-bold">{surahLabel(s)}</div>
                      <div className="text-[10px] text-white/55">
                        {s.revelationPlace === 'makkah' ? t.mushaf.meccan : t.mushaf.medinan} •{' '}
                        {fmtNum(s.versesCount)} {t.mushaf.versesUnit}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-white/50">
                    {t.mushaf.pagePrefix} {fmtNum(s.startPage)}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {navMode === 'page' && (
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">{t.mushaf.tabPage} (1–604)</span>
              <span dir="ltr" className="font-mono text-xs text-amber-200 font-bold">
                {selectedPage} / 604
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={604}
              value={selectedPage}
              onChange={(e) => setSelectedPage(Number(e.target.value))}
              aria-label={t.mushaf.tabPage}
              className="w-full accent-amber-300"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={selectedPage <= 1}
                onClick={() => setSelectedPage((p) => Math.max(1, p - 1))}
                className="flex-1 inline-flex items-center justify-center gap-1 py-2 min-h-[38px] rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs text-white"
              >
                {isRtlLocale ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                <span>{L('السابقة', 'Préc.', 'Prev')}</span>
              </button>
              <button
                type="button"
                disabled={selectedPage >= 604}
                onClick={() => setSelectedPage((p) => Math.min(604, p + 1))}
                className="flex-1 inline-flex items-center justify-center gap-1 py-2 min-h-[38px] rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs text-white"
              >
                <span>{L('التالية', 'Suiv.', 'Next')}</span>
                {isRtlLocale ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
            </div>
            {onMarkPageRead && (
              <button
                type="button"
                onClick={() => {
                  onMarkPageRead(selectedPage);
                  setPageSyncNotice(selectedPage);
                  audioEngine.playCrystalDroplet(2, true);
                  const noticeTimer = window.setTimeout(() => {
                    setPageSyncNotice(null);
                    const idx = cleanupTimersRef.current.indexOf(noticeTimer);
                    if (idx >= 0) cleanupTimersRef.current.splice(idx, 1);
                  }, 2200);
                  cleanupTimersRef.current.push(noticeTimer);
                }}
                className="w-full py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/35 text-[11px] font-bold text-emerald-100 transition"
              >
                {pageSyncNotice === selectedPage
                  ? L(`تم تسجيل الصفحة ${fmtNum(selectedPage)} في الختمة ✓`, `Page ${selectedPage} enregistrée ✓`, `Page ${selectedPage} logged to Khatmah ✓`)
                  : L(`سجّل صفحة ${fmtNum(selectedPage)} في ختمتي`, `Marquer page ${selectedPage} lue`, `Mark Page ${selectedPage} in Khatmah`)}
              </button>
            )}
          </div>
        )}

        {navMode === 'juz' && (
          <div className="grid grid-cols-5 gap-1.5 max-h-[340px] overflow-y-auto pe-1">
            {Array.from({ length: 30 }, (_, idx) => idx + 1).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => {
                  setSelectedJuz(j);
                  setMobileIndexOpen(false);
                }}
                className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                  selectedJuz === j
                    ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                    : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                }`}
              >
                {t.mushaf.juzPrefix} {fmtNum(j)}
              </button>
            ))}
          </div>
        )}

        {navMode === 'search' && (
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-2">
            <label className="block text-xs font-bold text-amber-100">
              {t.mushaf.tabSearch} (6,236)
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-white/50 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={fullSearchQuery}
                onChange={(e) => setFullSearchQuery(e.target.value)}
                placeholder={t.mushaf.searchTextPlaceholder}
                className="w-full rounded-xl bg-black/25 border border-white/20 ps-8 pe-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-amber-300"
              />
            </div>
            <p className="text-[10px] text-white/60">
              {L(
                'ابحث بأي كلمة بدون تشكيل، أو اكتب رقم السورة والآية مباشرة مثل 2:255 أو 18:10.',
                'Recherche hors ligne sans voyelles, ou référence directe ex. 2:255 ou 18:10.',
                'Offline search without diacritics, or jump directly via reference e.g. 2:255 or 18:10.'
              )}
            </p>
          </div>
        )}

        {navMode === 'themes' && (
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-1.5 text-xs text-white/75">
            <div className="font-bold text-amber-100">
              {L('المستكشف الموضوعي وآيات السجدة (أوفلاين)', 'Explorateur thématique & 15 Sajdah', 'Offline Thematic Index & 15 Sajdahs')}
            </div>
            <p className="text-[11px] text-white/60">
              {L(
                'اختر موضوعاً أو سجدة تلاوة للانتقال المباشر إلى الآية مع التدبّر والتلاوة.',
                'Touchez un thème ou une Sajdah pour accéder directement au verset.',
                'Tap any topic or Sajdah verse to jump straight to reading & Tadabbur.'
              )}
            </p>
          </div>
        )}

        {navMode === 'bookmarks' && (
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-2 text-xs text-white/75">
            <div className="font-bold text-amber-100">
              {t.mushaf.tabBookmarks} ({fmtNum(bookmarks.length)})
            </div>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setBookmarkFilterTag('all')}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  bookmarkFilterTag === 'all'
                    ? 'bg-white/20 border-white/40 text-white'
                    : 'bg-white/5 border-white/10 text-white/65'
                }`}
              >
                {L('الكل', 'Tout', 'All')}
              </button>
              {BOOKMARK_TAGS.map((tg) => (
                <button
                  key={tg.id}
                  type="button"
                  onClick={() => setBookmarkFilterTag(tg.id)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    bookmarkFilterTag === tg.id
                      ? tg.cls
                      : 'bg-white/5 border-white/10 text-white/65'
                  }`}
                >
                  {L(tg.labelAr, tg.labelFr, tg.labelEn)}
                </button>
              ))}
            </div>
            {bookmarks.length === 0 && (
              <p className="text-[11px] text-white/60">{t.mushaf.noBookmarks}</p>
            )}
          </div>
        )}
      </div>

      {/* Right Pane: Main Quran Uthmani Reader + Hifdh/Translation/Audio Controls + Tadabbur */}
      <div className={focusMode ? 'space-y-3' : 'lg:col-span-8 space-y-3'}>
        {/* Top Toolbar */}
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-2.5">
          {focusMode && (
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-200">
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{L('وضع الخشوع — قراءة مركّزة بدون مشتّتات', 'Mode Focus — Lecture sereine', 'Focus Mode — Distraction-Free')}</span>
              </div>
              <button
                type="button"
                onClick={() => setFocusMode(false)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-[11px] font-bold text-amber-100 transition"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>{L('إنهاء الخشوع', 'Quitter', 'Exit Focus')}</span>
              </button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-1">
              <div>
                <h3 className="font-quran text-xl text-amber-100">{headerTitle}</h3>
                <p className="text-[11px] text-white/75">
                  {hifdhMode !== 'off' ? t.mushaf.tapToReveal : t.mushaf.tapWordHint}
                </p>
              </div>

              {verses.length > 0 && (navMode === 'surah' || navMode === 'page' || navMode === 'juz') && (() => {
                const firstVerse = verses[0];
                const activePage = navMode === 'page' ? selectedPage : firstVerse?.pageNumber || 1;
                const activeJuz = navMode === 'juz' ? selectedJuz : firstVerse?.juzNumber || 1;
                const activeHizb = Math.min(60, Math.max(1, Math.ceil((activePage / 604) * 60)));
                const paceEst = estimateReadingPace(verses.map((v) => v.textUthmani));
                const estMin = Math.max(1, paceEst.estimatedRemainingMinutes || Math.round(verses.length * 0.25));
                const progressPct = Math.min(100, Math.max(1, Math.round((activePage / 604) * 100)));
                return (
                  <div className="flex flex-col items-end gap-1 min-w-[165px]">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/35 text-amber-100">
                        {L(`ج ${fmtNum(activeJuz)}`, `Juz ${activeJuz}`, `Juz ${activeJuz}`)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white/90">
                        {L(`حزب ${fmtNum(activeHizb)}`, `Hizb ${activeHizb}`, `Hizb ${activeHizb}`)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-emerald-100">
                        {L(`≈ ${fmtNum(estMin)} د قراءة`, `≈ ${estMin} min`, `≈ ${estMin} min`)}
                      </span>
                    </div>
                    <div className="w-full flex items-center gap-1.5">
                      <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-amber-300 to-emerald-400 transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[9.5px] text-white/75" dir="ltr">
                        {activePage}/604
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Live Reading Session Telemetry Strip */}
            {(navMode === 'surah' || navMode === 'page' || navMode === 'juz') && (
              <div className="w-full flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-[10px]">
                <div className="flex flex-wrap items-center gap-2.5 text-white/85">
                  <span className="inline-flex items-center gap-1 font-mono text-sky-200" dir="ltr">
                    <Timer className="w-3 h-3" />
                    {formatSessionClock(sessionSeconds)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-200 font-bold">
                    <Sparkles className="w-3 h-3" />
                    <span>
                      +{fmtNum(sessionHasanat)} {L('حسنة', 'Hassanat', 'Hasanat')}
                    </span>
                  </span>
                  {sessionVersesRead > 0 && (
                    <span className="text-white/70">
                      {L(`${fmtNum(sessionVersesRead)} آية في الجلسة`, `${sessionVersesRead} v. lus`, `${sessionVersesRead} v. read`)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-100 font-bold">
                    <Flame className="w-3 h-3 text-amber-300" />
                    <span>
                      {fmtNum(dailyStats.streakDays)} {L('يوم', 'j', 'd')}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-white/75" dir="ltr">
                    {dailyStats.todayVersesRead}/{dailyStats.dailyGoalVerses}
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Reading layout switcher */}
              {(navMode === 'surah' || navMode === 'page' || navMode === 'juz') && (
                <div className="inline-flex rounded-full bg-white/10 border border-white/15 p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setDisplayStyle('cards')}
                    className={`px-2.5 py-1 rounded-full font-bold transition ${
                      displayStyle === 'cards'
                        ? 'bg-amber-400/25 text-amber-100'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {t.mushaf.styleCards}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisplayStyle('mushaf')}
                    className={`px-2.5 py-1 rounded-full font-bold transition ${
                      displayStyle === 'mushaf'
                        ? 'bg-amber-400/25 text-amber-100'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {t.mushaf.styleMushaf}
                  </button>
                </div>
              )}

              {/* Color-Coded Tajweed Rules Toggle */}
              {(navMode === 'surah' || navMode === 'page' || navMode === 'juz') && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !tajweedColorsEnabled;
                    setTajweedColorsEnabled(next);
                    void setSetting('quranTajweedColors', next);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                    tajweedColorsEnabled
                      ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                      : 'bg-white/10 border-white/15 text-white/75 hover:text-white'
                  }`}
                >
                  <Palette className="w-3 h-3" />
                  <span>{L('تجويد ملوّن', 'Tajwid coloré', 'Tajweed Colors')}</span>
                </button>
              )}

              {/* Inline Offline Tafsir Al-Muyassar Toggle */}
              {(navMode === 'surah' || navMode === 'page' || navMode === 'juz') && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !showInlineTafsir;
                    setShowInlineTafsir(next);
                    void setSetting('quranInlineTafsir', next);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                    showInlineTafsir
                      ? 'bg-emerald-400/25 border-emerald-300/50 text-emerald-100'
                      : 'bg-white/10 border-white/15 text-white/75 hover:text-white'
                  }`}
                >
                  <BookOpen className="w-3 h-3" />
                  <span>{L('التفسير المدمج', 'Tafsir intégré', 'Inline Tafsir')}</span>
                </button>
              )}

              {/* Hifdh Memorization Blur Mode ('off' -> 'cue' first-2-words -> 'full' blur) */}
              <button
                type="button"
                onClick={() => {
                  setHifdhMode((m) => (m === 'off' ? 'cue' : m === 'cue' ? 'full' : 'off'));
                  setRevealedKeys(new Set());
                  setRevealedWordCounts({});
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                  hifdhMode !== 'off'
                    ? 'bg-indigo-400/25 border-indigo-300/45 text-indigo-100'
                    : 'bg-white/10 border-white/15 text-white/75 hover:text-white'
                }`}
              >
                {hifdhMode !== 'off' ? (
                  <EyeOff className="w-3 h-3" />
                ) : (
                  <Eye className="w-3 h-3" />
                )}
                <span>
                  {hifdhMode === 'off'
                    ? t.mushaf.hifdhModeOff
                    : hifdhMode === 'cue'
                      ? L('حفظ: أول كلمتين', 'Hifdh : 2 premiers mots', 'Hifdh: First 2 Words')
                      : t.mushaf.hifdhModeOn}
                </span>
              </button>

              {/* Translation Toggle (FR / EN) across Surah, Page & Juz modes */}
              {(navMode === 'surah' || navMode === 'page' || navMode === 'juz') && (
                <button
                  type="button"
                  onClick={() => setShowTranslation((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                    showTranslation
                      ? 'bg-sky-400/25 border-sky-300/45 text-sky-100'
                      : 'bg-white/10 border-white/15 text-white/75 hover:text-white'
                  }`}
                >
                  <Languages className="w-3 h-3" />
                  <span>{showTranslation ? t.mushaf.translationOn : t.mushaf.translationOff}</span>
                </button>
              )}

              {/* Qiyam Auto-Scroll Teleprompter + Speed Stepper */}
              <div className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/15 p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setQiyamAutoScroll((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold transition ${
                    qiyamAutoScroll
                      ? 'bg-emerald-400/25 text-emerald-100'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  <ScrollText className="w-3 h-3" />
                  <span>{L('تمرير القيام', 'Défilement Qiyam', 'Qiyam Scroll')}</span>
                </button>
                {qiyamAutoScroll && (
                  <div className="inline-flex items-center gap-0.5 pe-1" dir="ltr">
                    <button
                      type="button"
                      onClick={() => {
                        const idx = QIYAM_SPEED_STEPS.findIndex((s) => s >= qiyamSpeed);
                        const next = QIYAM_SPEED_STEPS[Math.max(0, (idx < 0 ? 2 : idx) - 1)];
                        setQiyamSpeed(next);
                        void setSetting('quranQiyamSpeed', next);
                      }}
                      className="px-1.5 py-0.5 rounded-full hover:bg-white/15 text-emerald-100 font-bold"
                      aria-label="Slower scroll"
                    >
                      −
                    </button>
                    <span className="font-mono text-[9.5px] text-emerald-200 min-w-[28px] text-center">
                      {qiyamSpeed}x
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const idx = QIYAM_SPEED_STEPS.findIndex((s) => s >= qiyamSpeed);
                        const next =
                          QIYAM_SPEED_STEPS[Math.min(QIYAM_SPEED_STEPS.length - 1, (idx < 0 ? 2 : idx) + 1)];
                        setQiyamSpeed(next);
                        void setSetting('quranQiyamSpeed', next);
                      }}
                      className="px-1.5 py-0.5 rounded-full hover:bg-white/15 text-emerald-100 font-bold"
                      aria-label="Faster scroll"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>

              {/* Focus Mode (وضع الخشوع) */}
              <button
                type="button"
                onClick={() => setFocusMode((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                  focusMode
                    ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                    : 'bg-white/10 border-white/15 text-white/75 hover:text-white'
                }`}
              >
                {focusMode ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                <span>{L('وضع الخشوع', 'Mode Focus', 'Focus')}</span>
              </button>

              {/* Ayah Focus Ruler (مسطرة التتبع) */}
              <button
                type="button"
                onClick={() => {
                  const next = !ayahRulerEnabled;
                  setAyahRulerEnabled(next);
                  void setSetting('quranAyahRuler', next);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                  ayahRulerEnabled
                    ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                    : 'bg-white/10 border-white/15 text-white/75 hover:text-white'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>{L('مسطرة التتبع', 'Règle visuelle', 'Ayah Ruler')}</span>
              </button>

              {/* Line Height Comfort Presets */}
              <div className="inline-flex rounded-full bg-white/10 border border-white/15 p-0.5 text-[10px]">
                {(
                  [
                    { id: 'compact', label: L('مضغوط', 'Serré', 'Tight') },
                    { id: 'balanced', label: L('متوازن', 'Équil.', 'Bal.') },
                    { id: 'spacious', label: L('مريح', 'Aéré', 'Wide') },
                  ] as const
                ).map((lh) => (
                  <button
                    key={lh.id}
                    type="button"
                    onClick={() => {
                      setLineHeightPreset(lh.id);
                      void setSetting('quranLineHeight', lh.id);
                    }}
                    className={`px-2 py-1 rounded-full font-bold transition ${
                      lineHeightPreset === lh.id
                        ? 'bg-sky-400/25 text-sky-100'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {lh.label}
                  </button>
                ))}
              </div>

              {/* Eye-Comfort Reading Theme (Glass / Warm Paper Sepia / Madinah Parchment / AMOLED True Black) */}
              <div className="inline-flex rounded-full bg-white/10 border border-white/15 p-0.5 text-[10px]">
                {(
                  [
                    { id: 'glass', label: L('زجاج', 'Verre', 'Glass') },
                    { id: 'sepia', label: L('ورقي', 'Sépia', 'Sepia') },
                    { id: 'parchment', label: L('مديني', 'Médine', 'Madinah') },
                    { id: 'oled', label: 'OLED' },
                  ] as const
                ).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => {
                      setMushafTheme(th.id);
                      void setSetting('mushafTheme', th.id);
                    }}
                    className={`px-2 py-1 rounded-full font-bold transition touch-manipulation ${
                      mushafTheme === th.id
                        ? 'bg-emerald-400/25 text-emerald-100'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {th.label}
                  </button>
                ))}
              </div>

              {/* Font zoom */}
              <div className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/15 px-2 py-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(20, quranFontSize - 2);
                    setQuranFontSize(next);
                    void setSetting('quranFontSize', next);
                  }}
                  aria-label={L('تصغير الخط', 'Réduire la police', 'Decrease font size')}
                  className="px-1.5 py-0.5 hover:text-amber-200 text-white/80 font-bold"
                >
                  A-
                </button>
                <span className="font-mono text-[10px] text-white/65" dir="ltr">
                  {quranFontSize}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.min(36, quranFontSize + 2);
                    setQuranFontSize(next);
                    void setSetting('quranFontSize', next);
                  }}
                  aria-label={L('تكبير الخط', 'Agrandir la police', 'Increase font size')}
                  className="px-1.5 py-0.5 hover:text-amber-200 text-white/80 font-bold"
                >
                  A+
                </button>
              </div>
            </div>
          </div>

          {/* Synchronized Qari Recitation Strip + Repeat Loop + A-B Range + Offline Audio */}
          {verses.length > 0 && (navMode === 'surah' || navMode === 'page' || navMode === 'juz') && (
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Headphones className="w-4 h-4 text-emerald-300 shrink-0" />
                  <select
                    value={reciterId}
                    onChange={(e) => {
                      setReciterId(e.target.value);
                      void setSetting('quranReciterId', e.target.value);
                    }}
                    aria-label={t.mushaf.reciterLabel}
                    className="rounded-xl bg-slate-900/80 border border-white/15 px-2.5 py-1 text-[11px] text-white focus:outline-none focus:border-emerald-300"
                  >
                    {QURAN_RECITERS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {getLocalizedReciter(r, locale).name}
                      </option>
                    ))}
                  </select>

                  {/* Hifdh Repeat Cycle (1x -> 3x -> 5x -> ∞) */}
                  <button
                    type="button"
                    onClick={() =>
                      setRepeatCount((c) =>
                        c === 1 ? 3 : c === 3 ? 5 : c === 5 ? 99 : 1
                      )
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl border text-[10px] font-bold transition ${
                      repeatCount > 1
                        ? 'bg-amber-400/20 border-amber-300/40 text-amber-100'
                        : 'bg-white/5 border-white/15 text-white/70 hover:text-white'
                    }`}
                  >
                    <Repeat className="w-3 h-3" />
                    <span>
                      {repeatCount === 1
                        ? t.mushaf.repeatOnce
                        : repeatCount === 3
                          ? t.mushaf.repeat3x
                          : repeatCount === 5
                            ? t.mushaf.repeat5x
                            : '∞'}
                    </span>
                  </button>

                  {/* Playback Speed (0.75x / 1x / 1.25x) */}
                  <button
                    type="button"
                    onClick={() =>
                      setPlaybackRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 0.75 : 1))
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white/5 border border-white/15 text-[10px] font-mono text-white/80 hover:text-white"
                    dir="ltr"
                  >
                    <Gauge className="w-3 h-3" />
                    <span>{playbackRate}×</span>
                  </button>

                  {/* A–B Ayah Range Loop Toggle (Surah Mode) */}
                  {navMode === 'surah' && verses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRangeLoopEnabled((v) => !v);
                        if (!rangeLoopEnabled) setContinuousPlay(true);
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl border text-[10px] font-bold transition ${
                        rangeLoopEnabled
                          ? 'bg-indigo-400/25 border-indigo-300/45 text-indigo-100'
                          : 'bg-white/5 border-white/15 text-white/70 hover:text-white'
                      }`}
                    >
                      <Repeat className="w-3 h-3" />
                      <span>
                        {L('نطاق آيات', 'Plage Ayahs', 'Ayah Range')}
                      </span>
                    </button>
                  )}

                  {/* Smart Sleep Timer ('off' -> 15m -> 30m -> 45m -> End of Surah) */}
                  <button
                    type="button"
                    onClick={() => {
                      const cur = audioState.sleepTimerMode;
                      const nextMode: QuranSleepTimerMode =
                        cur === 'off'
                          ? 15
                          : cur === 15
                            ? 30
                            : cur === 30
                              ? 45
                              : cur === 45
                                ? 'end-of-surah'
                                : 'off';
                      audioEngine.setSleepTimer(nextMode);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl border text-[10px] font-bold transition ${
                      audioState.sleepTimerMode !== 'off'
                        ? 'bg-violet-500/25 border-violet-300/45 text-violet-100'
                        : 'bg-white/5 border-white/15 text-white/70 hover:text-white'
                    }`}
                  >
                    <Moon className="w-3 h-3" />
                    <span>
                      {audioState.sleepTimerMode === 'off'
                        ? L('مؤقت نوم', 'Sommeil', 'Sleep Timer')
                        : audioState.sleepTimerMode === 'end-of-surah'
                          ? L('نهاية السورة', 'Fin sourate', 'End of Surah')
                          : audioState.sleepTimerRemainingSec !== null
                            ? `${Math.ceil(audioState.sleepTimerRemainingSec / 60)}m`
                            : `${audioState.sleepTimerMode}m`}
                    </span>
                  </button>

                  {/* 1-Tap Offline Surah Recitation Download (Surah Mode) */}
                  {navMode === 'surah' && (
                    <button
                      type="button"
                      onClick={() =>
                        surahAudioDlPct !== null
                          ? handleCancelAudioDownload()
                          : void handleDownloadSurahAudio()
                      }
                      disabled={surahAudioCached || juzAmmaDlState !== null}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[10px] font-bold transition ${
                        surahAudioCached
                          ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                          : 'bg-white/5 hover:bg-white/15 border-white/15 text-white/80'
                      }`}
                    >
                      {surahAudioCached ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-300" />
                          <span>{L('تلاوة أوفلاين', 'Audio hors ligne', 'Offline Audio')}</span>
                        </>
                      ) : surahAudioDlPct !== null ? (
                        <span>{fmtNum(surahAudioDlPct)}% ×</span>
                      ) : (
                        <>
                          <Download className="w-3 h-3 text-amber-200" />
                          <span>{L('حفظ التلاوة', 'Audio hors ligne', 'Save Audio')}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-white/75 cursor-pointer me-1">
                    <input
                      type="checkbox"
                      checked={continuousPlay}
                      onChange={(e) => setContinuousPlay(e.target.checked)}
                      className="accent-emerald-400 rounded"
                    />
                    <span>{t.mushaf.continuousLabel}</span>
                  </label>

                  {audioState.isQuranPlaying && (
                    <>
                      <button
                        type="button"
                        onClick={() => audioEngine.skipPrevQuranAyah()}
                        aria-label={L('الآية السابقة', 'Verset précédent', 'Previous Ayah')}
                        className="p-1.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-white/85"
                      >
                        <SkipBack className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => audioEngine.skipNextQuranAyah()}
                        aria-label={L('الآية التالية', 'Verset suivant', 'Next Ayah')}
                        className="p-1.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-white/85"
                      >
                        <SkipForward className="w-3 h-3" />
                      </button>
                    </>
                  )}

                  {audioState.isQuranPlaying ? (
                    <button
                      type="button"
                      onClick={() => audioEngine.stopQuranAyah()}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/35 text-[11px] font-bold text-rose-100"
                    >
                      <Square className="w-3 h-3" />
                      <span>
                        {t.mushaf.stopPlayBtn} ({audioState.activeQuranVerseKey})
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const startIdx =
                          rangeLoopEnabled && navMode === 'surah'
                            ? Math.max(
                                0,
                                verses.findIndex((v) => v.ayahNumber === loopStartAyah)
                              )
                            : 0;
                        void playVerseAtIdx(startIdx);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/35 text-[11px] font-bold text-emerald-100"
                    >
                      <Play className="w-3 h-3" />
                      <span>{t.mushaf.playSurahBtn}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* A–B Range Loop Start/End Selectors */}
              {rangeLoopEnabled && navMode === 'surah' && verses.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-300/25 text-[11px] text-indigo-100">
                  <span className="font-bold">
                    {L('تكرار النطاق للحفظ:', 'Boucle de mémorisation :', 'Hifdh Loop Range:')}
                  </span>
                  <label className="inline-flex items-center gap-1">
                    <span className="text-white/70">{L('من آية', 'De', 'From')}</span>
                    <select
                      value={loopStartAyah}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setLoopStartAyah(val);
                        if (val > loopEndAyah) setLoopEndAyah(val);
                      }}
                      className="rounded-lg bg-slate-900/90 border border-indigo-300/35 px-2 py-0.5 text-white font-mono"
                    >
                      {verses.map((v) => (
                        <option key={`s-${v.ayahNumber}`} value={v.ayahNumber}>
                          {fmtNum(v.ayahNumber)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="inline-flex items-center gap-1">
                    <span className="text-white/70">{L('إلى آية', 'à', 'To')}</span>
                    <select
                      value={loopEndAyah}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setLoopEndAyah(val);
                        if (val < loopStartAyah) setLoopStartAyah(val);
                      }}
                      className="rounded-lg bg-slate-900/90 border border-indigo-300/35 px-2 py-0.5 text-white font-mono"
                    >
                      {verses.map((v) => (
                        <option key={`e-${v.ayahNumber}`} value={v.ayahNumber}>
                          {fmtNum(v.ayahNumber)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Color-Coded Tajweed Interactive Legend Strip */}
          {tajweedColorsEnabled && (navMode === 'surah' || navMode === 'page' || navMode === 'juz') && (
            <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <button
                type="button"
                onClick={() => setShowTajweedLegend((v) => !v)}
                className="inline-flex items-center gap-1.5 text-amber-200/90 hover:text-amber-100 font-bold"
              >
                <Palette className="w-3 h-3 text-amber-300" />
                <span>{L('دليل ألوان أحكام التجويد', 'Légende des couleurs Tajwid', 'Tajweed Color Guide')}</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${showTajweedLegend ? 'rotate-180' : ''}`} />
              </button>
              <div className={`${showTajweedLegend ? 'flex' : 'hidden sm:flex'} flex-wrap items-center gap-2.5`}>
                {TAJWEED_LEGEND_ITEMS.map((item) => (
                  <span key={item.id} className={`inline-flex items-center gap-1 ${item.textClass}`}>
                    <span className={`w-2 h-2 rounded-full ${item.dotClass}`} />
                    <span>{L(item.ar, item.fr, item.en)}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {audioState.quranStatusNote && (
            <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-300/25 rounded-xl px-3 py-1.5">
              {audioState.quranStatusNote}
            </p>
          )}
        </div>

        {/* Tap-to-Tadabbur Floating Liquid Glass Card */}
        <AnimatePresence>
          {(tadabburLoading || activeTadabbur) && (
            <m.div
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.35, ease: [0.22, 1.35, 0.36, 1] }}
              className="p-4 rounded-2xl bg-amber-950/50 border border-amber-300/35 space-y-2.5 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span className="text-xs font-bold text-amber-100">
                    {t.mushaf.tadabburTitle} ({activeTadabbur?.entry.verseKey || ''})
                    {activeTadabbur?.entry.wordText
                      ? ` — «${activeTadabbur.entry.wordText}»`
                      : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {activeTadabbur && (
                    <button
                      type="button"
                      onClick={async () => {
                        const e = activeTadabbur.entry;
                        await saveTadabburBookmark({
                          id: e.cacheKey,
                          verseKey: e.verseKey,
                          wordText: e.wordText,
                          root: e.root,
                          meaningAr: e.meaningAr,
                          tafsirMuyassar: e.tafsirMuyassar,
                          asbabAlNuzul: e.asbabAlNuzul,
                          savedAt: Date.now(),
                        });
                        audioEngine.playCrystalDroplet(3, true);
                        setSavedTadabburKey(e.cacheKey);
                        void getSavedTadabburs().then(setSavedTadabburNotes);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/20 hover:bg-amber-400/35 border border-amber-300/35 text-[10px] font-bold text-amber-100 transition"
                    >
                      {savedTadabburKey === activeTadabbur.entry.cacheKey ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-300" />
                          <span>{t.mushaf.savedNoteBadge}</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3 h-3" />
                          <span>{t.mushaf.saveNoteBtn}</span>
                        </>
                      )}
                    </button>
                  )}
                  {activeTadabbur && (
                    <button
                      type="button"
                      onClick={async () => {
                        const { entry, ayahText } = activeTadabbur;
                        const [sStr, aStr] = entry.verseKey.split(':');
                        const sMeta = ALL_SURAHS_META.find((s) => s.id === Number(sStr));
                        setSharingCardKey(entry.cacheKey);
                        try {
                          const dataUrl = await generateAyahShareCard({
                            surahNameAr: sMeta
                              ? isAr
                                ? sMeta.nameArabic
                                : sMeta.nameTranslit
                              : 'Quran',
                            ayahNumber: Number(aStr) || 1,
                            ayahText,
                            tafsirExcerpt: entry.tafsirMuyassar,
                            locale,
                          });
                          await shareArtworkDataUrl({
                            dataUrl,
                            fileName: `mishkah-ayah-${sStr}-${aStr}.png`,
                            title: `${sMeta ? surahLabel(sMeta) : ''} — ${aStr}`,
                            text: ayahText,
                          });
                        } finally {
                          setSharingCardKey(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-400/20 hover:bg-emerald-400/35 border border-emerald-300/35 text-[10px] font-bold text-emerald-100 transition"
                    >
                      <Share2 className="w-3 h-3" />
                      <span>
                        {sharingCardKey === activeTadabbur.entry.cacheKey
                          ? '...'
                          : t.mushaf.shareCardBtn}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTadabbur(null)}
                    aria-label={L('إغلاق', 'Fermer', 'Close')}
                    className="p-1 rounded-full bg-white/10 text-white/75 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {tadabburLoading ? (
                <p className="text-xs text-white/75 animate-pulse">{t.mushaf.loadingSurah}</p>
              ) : (
                activeTadabbur && (
                  <div className="space-y-2 text-xs leading-relaxed text-white/90">
                    <div className="flex flex-wrap gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-100">
                        {t.mushaf.rootLabel}: {activeTadabbur.entry.root}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/85">
                        {activeTadabbur.entry.morphologyAr}
                      </span>
                    </div>
                    <p>
                      <strong className="text-amber-200">{t.mushaf.meaningLabel}: </strong>
                      {activeTadabbur.entry.meaningAr}
                    </p>
                    <p>
                      <strong className="text-amber-200">{t.mushaf.tafsirLabel}: </strong>
                      {activeTadabbur.entry.tafsirMuyassar}
                    </p>
                    {activeTadabbur.entry.source === 'ai' &&
                      activeTadabbur.entry.ibnKathirSummary.trim().length > 0 && (
                        <p>
                          <strong className="text-amber-200">{t.mushaf.ibnKathirLabel}: </strong>
                          {activeTadabbur.entry.ibnKathirSummary}
                        </p>
                      )}
                    <p>
                      <strong className="text-amber-200">{t.mushaf.asbabLabel}: </strong>
                      {activeTadabbur.entry.asbabAlNuzul}
                    </p>
                    <p className="pt-1 border-t border-white/10 text-emerald-200">
                      <strong className="text-emerald-300">{t.mushaf.reflectionLabel}: </strong>
                      {activeTadabbur.entry.spiritualReflection}
                    </p>
                  </div>
                )
              )}
            </m.div>
          )}
        </AnimatePresence>

        {/* Body Content (single unified scroll on phones, dedicated reader scroll on desktop + swipe page turn) */}
        <div
          ref={readerScrollRef}
          onTouchStart={(e) => {
            if (navMode === 'page') {
              touchStartXRef.current = e.touches[0]?.clientX ?? null;
              touchStartYRef.current = e.touches[0]?.clientY ?? null;
            }
          }}
          onTouchEnd={(e) => {
            if (navMode !== 'page' || touchStartXRef.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
            const endY = e.changedTouches[0]?.clientY ?? (touchStartYRef.current ?? 0);
            const dx = endX - touchStartXRef.current;
            const dy = endY - (touchStartYRef.current ?? endY);
            touchStartXRef.current = null;
            touchStartYRef.current = null;
            if (Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
              // Natural Arabic RTL book swipe: swipe right = next page, swipe left = previous page
              if (dx > 0) setSelectedPage((p) => Math.min(604, p + 1));
              else setSelectedPage((p) => Math.max(1, p - 1));
            }
          }}
          className={`space-y-3 ${focusMode ? 'lg:max-h-[68vh]' : 'lg:max-h-[450px]'} lg:overflow-y-auto pe-0.5 rounded-2xl transition-colors ${
            mushafTheme === 'oled'
              ? 'bg-black p-2 border border-white/10'
              : mushafTheme === 'sepia'
                ? 'bg-[#2a2117]/95 p-2 border border-amber-200/25'
                : mushafTheme === 'parchment'
                  ? 'bg-[#fbf5e6] text-[#2a1f12] p-2.5 border border-[#d9c394]/70 shadow-inner'
                  : 'mishkah-surface-adaptive'
          }`}
        >
          {/* Offline Thematic Quran Explorer + All 15 Sajdah Verses */}
          {navMode === 'themes' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {QURAN_THEMATIC_COLLECTIONS.map((col) => (
                  <div
                    key={col.id}
                    className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-2"
                  >
                    <h4 className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>{L(col.titleAr, col.titleFr, col.titleEn)}</span>
                    </h4>
                    <div className="space-y-1.5">
                      {col.refs.map((ref) => {
                        const sMeta = ALL_SURAHS_META[ref.surahId - 1];
                        const vKey = `${ref.surahId}:${ref.ayah}`;
                        return (
                          <button
                            key={vKey}
                            type="button"
                            onClick={() => handleJumpToHit(ref.surahId, vKey)}
                            className="w-full text-start px-3 py-2 rounded-xl bg-black/25 hover:bg-amber-400/15 border border-white/10 transition flex items-center justify-between gap-2 touch-manipulation"
                          >
                            <span dir="rtl" className="font-quran text-sm text-white/95 truncate">
                              {ref.labelAr}
                            </span>
                            <span className="text-[10px] font-mono text-amber-200/85 shrink-0">
                              {sMeta ? (isAr ? sMeta.nameArabic : sMeta.nameTranslit) : ''} ({fmtNum(ref.ayah)})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* All 15 Sajdah Verses in the Noble Quran */}
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-300/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold text-emerald-100">
                    ۩ {L('مواضع سجدات التلاوة في القرآن الكريم', 'Les 15 versets de prosternation (Sajdah)', 'All 15 Quranic Sajdah Verses')} ({fmtNum(sajdaVerses.length)})
                  </h4>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sajdaVerses.map((sv) => {
                    const sMeta = ALL_SURAHS_META[sv.surahId - 1];
                    return (
                      <button
                        key={sv.verseKey}
                        type="button"
                        onClick={() => handleJumpToHit(sv.surahId, sv.verseKey, sv.pageNumber)}
                        className="text-start p-2.5 rounded-xl bg-black/25 hover:bg-emerald-400/15 border border-emerald-300/20 transition space-y-1 touch-manipulation"
                      >
                        <div className="flex items-center justify-between text-[11px] text-emerald-200 font-bold">
                          <span>
                            {sMeta ? surahLabel(sMeta) : ''} • {fmtNum(sv.ayahNumber)}
                          </span>
                          <span className="font-mono text-[10px] text-white/60">
                            {t.mushaf.pagePrefix} {fmtNum(sv.pageNumber)}
                          </span>
                        </div>
                        <p dir="rtl" className="font-quran text-base text-white/90 line-clamp-1">
                          {sv.textUthmani}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Full-Quran Search Results View */}
          {navMode === 'search' && (
            <div className="space-y-2.5">
              {searchingQuran && (
                <p className="text-xs text-white/70 p-4 text-center">{t.mushaf.searching}</p>
              )}
              {!searchingQuran && fullSearchQuery.trim().length < 2 && (
                <p className="text-xs text-white/60 p-8 text-center">
                  {t.mushaf.searchTextPlaceholder}
                </p>
              )}
              {!searchingQuran && fullSearchQuery.trim().length >= 2 && searchHits.length === 0 && (
                <p className="text-xs text-white/65 p-8 text-center">{t.mushaf.noSearchHits}</p>
              )}
              {searchHits.map((hit) => {
                const sMeta = ALL_SURAHS_META[hit.surahId - 1];
                return (
                  <button
                    key={hit.verseKey}
                    type="button"
                    onClick={() => handleJumpToHit(hit.surahId, hit.verseKey, hit.pageNumber)}
                    className="w-full text-start p-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 transition space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px] text-amber-200">
                      <span className="font-bold">
                        {sMeta ? surahLabel(sMeta) : ''} • {fmtNum(hit.ayahNumber)}
                      </span>
                      <span className="font-mono text-white/60">
                        {t.mushaf.pagePrefix} {fmtNum(hit.pageNumber)} | {t.mushaf.juzPrefix}{' '}
                        {fmtNum(hit.juzNumber)}
                      </span>
                    </div>
                    <p
                      dir="rtl"
                      className="font-quran text-white leading-[2.2]"
                      style={{ fontSize: `${Math.max(20, quranFontSize - 2)}px` }}
                    >
                      {hit.textUthmani}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Bookmarks & Saved Tadabbur Notes View */}
          {navMode === 'bookmarks' && (() => {
            const filteredBookmarks =
              bookmarkFilterTag === 'all'
                ? bookmarks
                : bookmarks.filter((bm) => (bm.tag ?? 'wird') === bookmarkFilterTag);
            const quranTadabburNotes = savedTadabburNotes.filter((n) => n.verseKey.includes(':'));

            return (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  {filteredBookmarks.length === 0 && quranTadabburNotes.length === 0 ? (
                    <p className="text-xs text-white/60 p-8 text-center">{t.mushaf.noBookmarks}</p>
                  ) : (
                    filteredBookmarks.map((bm) => {
                      const sMeta = ALL_SURAHS_META[bm.surahId - 1];
                      const activeTag = bm.tag ?? 'wird';
                      return (
                        <div
                          key={bm.verseKey}
                          className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() =>
                                handleJumpToHit(bm.surahId, bm.verseKey, bm.pageNumber)
                              }
                              className="text-xs font-bold text-amber-200 hover:underline py-1"
                            >
                              {sMeta ? surahLabel(sMeta) : ''} — {fmtNum(bm.ayahNumber)} (
                              {t.mushaf.pagePrefix} {fmtNum(bm.pageNumber)})
                            </button>
                            <div className="flex items-center gap-1">
                              {BOOKMARK_TAGS.map((tg) => (
                                <button
                                  key={tg.id}
                                  type="button"
                                  onClick={() =>
                                    void updateQuranBookmarkTag(bm.verseKey, tg.id).then(
                                      setBookmarks
                                    )
                                  }
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition ${
                                    activeTag === tg.id
                                      ? tg.cls
                                      : 'bg-white/5 border-white/10 text-white/55 hover:text-white'
                                  }`}
                                >
                                  {L(tg.labelAr, tg.labelFr, tg.labelEn)}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  void toggleQuranBookmark({
                                    verseKey: bm.verseKey,
                                    surahId: bm.surahId,
                                    ayahNumber: bm.ayahNumber,
                                    pageNumber: bm.pageNumber,
                                    juzNumber: bm.juzNumber,
                                    textUthmani: bm.textUthmani,
                                    words: [],
                                  }).then((res) => setBookmarks(res.bookmarks))
                                }
                                aria-label={L('حذف العلامة', 'Supprimer le signet', 'Remove bookmark')}
                                className="w-7 h-7 rounded-full flex items-center justify-center text-amber-300 hover:text-rose-300 hover:bg-white/10 text-base transition"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                          <p dir="rtl" className="font-quran text-xl text-white leading-[2.1]">
                            {bm.textUthmani}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>

                {quranTadabburNotes.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-white/15">
                    <div className="text-xs font-bold text-emerald-200">
                      {L(
                        'ملاحظات التدبر المحفوظة',
                        'Notes de Tadabbur enregistrées',
                        'Saved Tadabbur Notes'
                      )}{' '}
                      ({fmtNum(quranTadabburNotes.length)})
                    </div>
                    {quranTadabburNotes.map((note) => {
                      const [sStr] = note.verseKey.split(':');
                      const sid = Number(sStr) || 1;
                      const sMeta = ALL_SURAHS_META[sid - 1];
                      return (
                        <div
                          key={note.id}
                          className="p-3.5 rounded-2xl bg-amber-950/25 border border-amber-300/25 space-y-1.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleJumpToHit(sid, note.verseKey)}
                              className="font-bold text-amber-200 hover:underline"
                            >
                              {sMeta ? surahLabel(sMeta) : ''} ({note.verseKey})
                              {note.wordText ? ` — «${note.wordText}»` : ''}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void deleteTadabburBookmark(note.id).then(() =>
                                  getSavedTadabburs().then(setSavedTadabburNotes)
                                )
                              }
                              aria-label={L(
                                'حذف الملاحظة',
                                'Supprimer la note',
                                'Delete saved Tadabbur note'
                              )}
                              className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-rose-300 hover:bg-white/10 text-base transition"
                            >
                              ×
                            </button>
                          </div>
                          <p className="text-white/85 leading-relaxed">{note.tafsirMuyassar}</p>
                          <p className="text-[11px] text-amber-100/75">
                            {t.mushaf.rootLabel}: {note.root} · {note.meaningAr}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Verses Reader View (Surah / Mushaf Page / Juz) */}
          {(navMode === 'surah' || navMode === 'page' || navMode === 'juz') && (
            <>
              {loadingVerses ? (
                <div className="p-8 text-center text-xs text-white/70">{t.mushaf.loadingSurah}</div>
              ) : verses.length === 0 ? (
                <div className="p-6 text-center text-xs text-white/70">
                  {t.mushaf.downloadFullBtn}
                </div>
              ) : displayStyle === 'mushaf' ? (
                /* Classic Continuous Flowing Mushaf View */
                <div
                  dir="rtl"
                  className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${
                    mushafTheme === 'parchment'
                      ? 'bg-[#f6edd5] border-[#d3b982]/70 text-[#2a1f12]'
                      : 'bg-amber-950/20 border-amber-200/20'
                  }`}
                >
                  {navMode === 'surah' && currentSurah.id !== 1 && currentSurah.id !== 9 && (
                    <div className="text-center py-2 border-b border-amber-200/15">
                      <p className={`font-quran text-2xl sm:text-3xl ${mushafTheme === 'parchment' ? 'text-[#5b3d17]' : 'text-amber-100'}`}>
                        بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                      </p>
                    </div>
                  )}

                  <div
                    className={`font-quran text-justify ${mushafTheme === 'parchment' ? 'text-[#24190e]' : 'text-white'}`}
                    style={{
                      fontSize: `${quranFontSize}px`,
                      lineHeight: getLineHeightValue(lineHeightPreset),
                    }}
                  >
                    {renderedVerses.map((v, idx) => {
                      const isPlaying =
                        audioState.isQuranPlaying &&
                        audioState.activeQuranVerseKey === v.verseKey;
                      const isRulerDimmed =
                        ayahRulerEnabled &&
                        focusedVerseKey !== null &&
                        focusedVerseKey !== v.verseKey &&
                        !isPlaying;
                      const isSurahStart = v.ayahNumber === 1 && navMode !== 'surah';
                      const sMeta = ALL_SURAHS_META[v.surahId - 1];
                      const isRevealed = revealedKeys.has(v.verseKey);
                      const visibleWordsLimit =
                        hifdhMode === 'off' || isRevealed
                          ? v.words.length
                          : (revealedWordCounts[v.verseKey] ?? (hifdhMode === 'cue' ? 2 : 0));
                      return (
                        <MushafFlowVerseItem
                          key={v.verseKey}
                          verse={v}
                          idx={idx}
                          isPlaying={isPlaying}
                          activeProgress={isPlaying ? audioState.quranProgress : 0}
                          isHighlighted={highlightVerseKey === v.verseKey}
                          isRulerDimmed={isRulerDimmed}
                          isSurahStart={isSurahStart}
                          surahBannerTitle={sMeta ? surahLabel(sMeta) : ''}
                          visibleWordsLimit={visibleWordsLimit}
                          tajweedColorsEnabled={tajweedColorsEnabled}
                          playBtnTitle={t.mushaf.playSurahBtn}
                          onTapWordOrVerse={stableTapWordOrVerse}
                          onTogglePlayAyah={stablePlayAyah}
                        />
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Detailed Cards View with Basmalah, Hifdh Blur, FR/EN Translation & Audio Control */
                <>
                  {navMode === 'surah' && currentSurah.id !== 1 && currentSurah.id !== 9 && (
                    <div className="py-3 px-4 rounded-2xl bg-amber-400/10 border border-amber-300/25 text-center">
                      <p dir="rtl" className="font-quran text-2xl sm:text-3xl text-amber-100">
                        بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                      </p>
                    </div>
                  )}

                  {renderedVerses.map((v, idx) => {
                    const isPlaying =
                      audioState.isQuranPlaying &&
                      audioState.activeQuranVerseKey === v.verseKey;
                    const isBookmarked = bookmarkedKeys.has(v.verseKey);
                    const sMeta = ALL_SURAHS_META[v.surahId - 1];
                    const showSurahBanner = v.ayahNumber === 1 && navMode !== 'surah';
                    const isRevealed = revealedKeys.has(v.verseKey);
                    const visibleWordsLimit =
                      hifdhMode === 'off' || isRevealed
                        ? v.words.length
                        : (revealedWordCounts[v.verseKey] ?? (hifdhMode === 'cue' ? 2 : 0));
                    const translationText = showTranslation
                      ? translationsMap[v.verseKey]
                      : undefined;
                    const inlineTafsirText = showInlineTafsir
                      ? inlineTafsirMap[v.verseKey]
                      : undefined;

                    const isRulerDimmed =
                      ayahRulerEnabled &&
                      focusedVerseKey !== null &&
                      focusedVerseKey !== v.verseKey &&
                      !isPlaying;

                    return (
                      <MushafCardVerseItem
                        key={v.verseKey}
                        verse={v}
                        idx={idx}
                        isPlaying={isPlaying}
                        activeProgress={isPlaying ? audioState.quranProgress : 0}
                        isHighlighted={highlightVerseKey === v.verseKey}
                        isRulerDimmed={isRulerDimmed}
                        isParchment={mushafTheme === 'parchment'}
                        lineHeightValue={getLineHeightValue(lineHeightPreset)}
                        isBookmarked={isBookmarked}
                        showSurahBanner={showSurahBanner}
                        surahBannerTitle={sMeta ? surahLabel(sMeta) : ''}
                        metaPrefix={navMode !== 'surah' && sMeta ? `${surahLabel(sMeta)} • ` : ''}
                        juzPageLabel={`${t.mushaf.juzPrefix} ${fmtNum(v.juzNumber)} • ${t.mushaf.pagePrefix} ${fmtNum(v.pageNumber)}`}
                        visibleWordsLimit={visibleWordsLimit}
                        quranFontSize={quranFontSize}
                        tajweedColorsEnabled={tajweedColorsEnabled}
                        isRtlLocale={isRtlLocale}
                        translationText={translationText}
                        inlineTafsirText={inlineTafsirText}
                        inlineTafsirPrefix={L('التفسير الميسّر: ', 'Tafsir Al-Muyassar : ', 'Tafsir: ')}
                        revealAllLabel={L('إظهار الآية', 'Tout afficher', 'Reveal All')}
                        sajdaLabel={L('سجدة تلاوة', 'Sajdah', 'Sajdah')}
                        listenLabel={L('استماع', 'Écouter', 'Listen')}
                        stopLabel={t.mushaf.stopPlayBtn}
                        playAria={t.mushaf.playSurahBtn}
                        bookmarkAria={t.mushaf.tabBookmarks}
                        tadabburTitle={t.mushaf.tadabburTitle}
                        onTapWordOrVerse={stableTapWordOrVerse}
                        onTogglePlayAyah={stablePlayAyah}
                        onToggleBookmark={stableBookmarkAyah}
                        onRevealAyah={stableRevealAyah}
                      />
                    );
                  })}
                </>
              )}
            </>
          )}
        </div>

        {/* Source pill */}
        <div className="flex items-center justify-end text-[10px] text-white/45">
          <span>
            {verseSource === 'bundled'
              ? L('رسم عثماني كامل (أوفلاين)', 'Texte Othmâni complet (hors ligne)', 'Full Uthmani Script (Offline)')
              : L('محفوظ محليًا', 'En cache local', 'Cached Locally')}
          </span>
        </div>
      </div>
    </div>
  );
});

const MushafFlowVerseItem = React.memo(function MushafFlowVerseItem({
  verse,
  idx,
  isPlaying,
  activeProgress,
  isHighlighted,
  isRulerDimmed = false,
  isSurahStart,
  surahBannerTitle,
  visibleWordsLimit,
  tajweedColorsEnabled,
  playBtnTitle,
  onTapWordOrVerse,
  onTogglePlayAyah,
}: {
  verse: QuranVerse;
  idx: number;
  isPlaying: boolean;
  activeProgress: number;
  isHighlighted: boolean;
  isRulerDimmed?: boolean;
  isSurahStart: boolean;
  surahBannerTitle: string;
  visibleWordsLimit: number;
  tajweedColorsEnabled: boolean;
  playBtnTitle: string;
  onTapWordOrVerse: (v: QuranVerse, w?: QuranWord, e?: React.MouseEvent) => void;
  onTogglePlayAyah: (v: QuranVerse, idx: number) => void;
}) {
  const wordTimingWindows = useMemo(
    () => (isPlaying ? computeAyahWordTimingWindows(verse.words) : null),
    [isPlaying, verse.words]
  );
  const activeRecitedWordIdx =
    isPlaying && wordTimingWindows
      ? findActiveRecitedWordIndex(wordTimingWindows, activeProgress)
      : -1;

  return (
    <>
      {isSurahStart && (
        <div className="my-4 py-2 px-4 rounded-2xl bg-amber-400/15 border border-amber-300/30 text-center space-y-1">
          <div className="text-lg font-bold text-amber-100">{surahBannerTitle}</div>
          {verse.surahId !== 1 && verse.surahId !== 9 && (
            <div className="text-xl text-white/95">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
          )}
        </div>
      )}
      <span
        data-verse-key={verse.verseKey}
        className={`mishkah-verse-auto inline rounded-xl px-1 transition ${
          isPlaying
            ? 'bg-emerald-400/20 text-emerald-50 ring-1 ring-emerald-300/45'
            : isHighlighted
              ? 'bg-amber-400/20 text-amber-50'
              : ''
        } ${isRulerDimmed ? 'opacity-45 hover:opacity-100' : ''}`}
      >
        {verse.words.map((w, wIdx) => {
          const blurWord = w.position > visibleWordsLimit;
          const isWordActive = isPlaying && wIdx === activeRecitedWordIdx;
          return (
            <button
              key={`${verse.verseKey}-${w.position}`}
              type="button"
              onClick={(e) => onTapWordOrVerse(verse, w, e)}
              className={`hover:text-amber-200 transition cursor-pointer mx-0.5 rounded-md px-0.5 ${
                isWordActive
                  ? 'bg-amber-300/35 text-amber-50 ring-1 ring-amber-200/70 shadow-sm'
                  : ''
              } ${blurWord ? 'blur-md opacity-40 select-none' : ''}`}
            >
              {renderTajweedWord(
                w.textUthmani,
                tajweedColorsEnabled && !blurWord,
                verse.words[wIdx + 1]?.textUthmani
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onTogglePlayAyah(verse, idx)}
          title={playBtnTitle}
          className="inline-flex items-center justify-center mx-1.5 px-2 py-0.5 rounded-full bg-amber-400/15 hover:bg-amber-400/30 border border-amber-300/35 font-mono text-xs text-amber-100 align-middle"
        >
          ﴿{toArabicDigits(verse.ayahNumber)}﴾{verse.isSajda ? ' ۩' : ''}
        </button>
      </span>
    </>
  );
});

const MushafCardVerseItem = React.memo(function MushafCardVerseItem({
  verse,
  idx,
  isPlaying,
  activeProgress,
  isHighlighted,
  isRulerDimmed = false,
  isParchment = false,
  lineHeightValue = 2.3,
  isBookmarked,
  showSurahBanner,
  surahBannerTitle,
  metaPrefix,
  juzPageLabel,
  visibleWordsLimit,
  quranFontSize,
  tajweedColorsEnabled,
  isRtlLocale,
  translationText,
  inlineTafsirText,
  inlineTafsirPrefix,
  revealAllLabel,
  sajdaLabel,
  listenLabel,
  stopLabel,
  playAria,
  bookmarkAria,
  tadabburTitle,
  onTapWordOrVerse,
  onTogglePlayAyah,
  onToggleBookmark,
  onRevealAyah,
}: {
  verse: QuranVerse;
  idx: number;
  isPlaying: boolean;
  activeProgress: number;
  isHighlighted: boolean;
  isRulerDimmed?: boolean;
  isParchment?: boolean;
  lineHeightValue?: number;
  isBookmarked: boolean;
  showSurahBanner: boolean;
  surahBannerTitle: string;
  metaPrefix: string;
  juzPageLabel: string;
  visibleWordsLimit: number;
  quranFontSize: number;
  tajweedColorsEnabled: boolean;
  isRtlLocale: boolean;
  translationText?: string;
  inlineTafsirText?: string;
  inlineTafsirPrefix: string;
  revealAllLabel: string;
  sajdaLabel: string;
  listenLabel: string;
  stopLabel: string;
  playAria: string;
  bookmarkAria: string;
  tadabburTitle: string;
  onTapWordOrVerse: (v: QuranVerse, w?: QuranWord, e?: React.MouseEvent) => void;
  onTogglePlayAyah: (v: QuranVerse, idx: number) => void;
  onToggleBookmark: (v: QuranVerse) => void;
  onRevealAyah: (verseKey: string) => void;
}) {
  const isAnyBlurred = visibleWordsLimit < verse.words.length;
  const wordTimingWindows = useMemo(
    () => (isPlaying ? computeAyahWordTimingWindows(verse.words) : null),
    [isPlaying, verse.words]
  );
  const activeRecitedWordIdx =
    isPlaying && wordTimingWindows
      ? findActiveRecitedWordIndex(wordTimingWindows, activeProgress)
      : -1;

  return (
    <>
      {showSurahBanner && (
        <div className="py-2.5 px-4 rounded-2xl bg-amber-400/15 border border-amber-300/30 text-center space-y-1">
          <div className="font-quran text-lg font-bold text-amber-100">{surahBannerTitle}</div>
          {verse.surahId !== 1 && verse.surahId !== 9 && (
            <div dir="rtl" className="font-quran text-xl text-white/95">
              بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
            </div>
          )}
        </div>
      )}

      <div
        data-verse-key={verse.verseKey}
        style={{ contentVisibility: 'auto', containIntrinsicSize: '0 136px' }}
        className={`p-4 rounded-2xl border transition space-y-2.5 ${
          isPlaying
            ? 'bg-emerald-500/15 border-emerald-300/50 shadow-[0_0_24px_rgba(52,211,153,0.16)]'
            : isHighlighted
              ? isParchment
                ? 'bg-amber-200/45 border-amber-600/45 ring-1 ring-amber-500/35'
                : 'bg-amber-500/10 border-amber-300/45'
              : isParchment
                ? 'bg-[#f6edd5]/90 border-[#d6be88]/65 hover:border-[#b9964f]'
                : 'bg-white/[0.04] border-white/10 hover:border-white/20'
        } ${isRulerDimmed ? 'opacity-55 hover:opacity-100' : ''}`}
      >
        <div
          dir="rtl"
          className={`flex flex-wrap items-baseline gap-x-2 gap-y-2 font-quran transition ${
            isParchment ? 'text-[#24190e]' : 'text-white'
          } ${
            isAnyBlurred ? 'cursor-pointer' : ''
          }`}
          style={{ fontSize: `${quranFontSize}px`, lineHeight: lineHeightValue }}
        >
          {verse.words.map((w, wIdx) => {
            const blurWord = w.position > visibleWordsLimit;
            const isWordActive = isPlaying && wIdx === activeRecitedWordIdx;
            return (
              <button
                key={`${verse.verseKey}-${w.position}`}
                type="button"
                onClick={(e) => onTapWordOrVerse(verse, w, e)}
                className={`hover:text-amber-200 hover:bg-amber-400/15 px-1 rounded-lg transition cursor-pointer ${
                  isWordActive
                    ? 'bg-amber-300/30 text-amber-50 ring-1 ring-amber-200/65 shadow-sm'
                    : ''
                } ${blurWord ? 'blur-md opacity-40 select-none' : ''}`}
                title={tadabburTitle}
              >
                {renderTajweedWord(
                  w.textUthmani,
                  tajweedColorsEnabled && !blurWord,
                  verse.words[wIdx + 1]?.textUthmani
                )}
              </button>
            );
          })}
          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30 font-mono text-xs text-amber-100">
            ﴿{toArabicDigits(verse.ayahNumber)}﴾
          </span>
          {isAnyBlurred && (
            <button
              type="button"
              onClick={() => onRevealAyah(verse.verseKey)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-400/20 hover:bg-indigo-400/35 border border-indigo-300/40 text-[10px] font-sans font-bold text-indigo-100"
            >
              <Eye className="w-3 h-3" />
              <span>{revealAllLabel}</span>
            </button>
          )}
          {verse.isSajda && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/35 text-[11px] font-sans font-bold text-emerald-100">
              ۩ {sajdaLabel}
            </span>
          )}
        </div>

        {isPlaying && (
          <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-300 via-amber-300 to-emerald-400 transition-all duration-100"
              style={{ width: `${Math.max(3, Math.round(activeProgress * 100))}%` }}
            />
          </div>
        )}

        {inlineTafsirText && !isAnyBlurred && (
          <p
            dir="rtl"
            className="text-xs text-amber-50/95 bg-amber-950/35 border border-amber-300/20 rounded-xl px-3 py-2 leading-relaxed"
          >
            <strong className="text-amber-200">{inlineTafsirPrefix}</strong>
            {inlineTafsirText}
          </p>
        )}

        {translationText && !isAnyBlurred && (
          <p
            dir={isRtlLocale ? 'ltr' : undefined}
            className="text-xs text-sky-100/90 bg-sky-950/30 border border-sky-300/15 rounded-xl px-3 py-2 leading-relaxed"
          >
            {translationText}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/55 pt-1 border-t border-white/10">
          <span>
            {metaPrefix}
            {juzPageLabel}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onTogglePlayAyah(verse, idx)}
              aria-label={isPlaying ? stopLabel : playAria}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border transition ${
                isPlaying
                  ? 'bg-emerald-400/25 border-emerald-300/45 text-emerald-100'
                  : 'bg-white/5 hover:bg-white/15 border-white/15 text-white/80'
              }`}
            >
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{isPlaying ? stopLabel : listenLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleBookmark(verse)}
              aria-label={bookmarkAria}
              className={`p-1 rounded-full border transition ${
                isBookmarked
                  ? 'bg-amber-400/25 border-amber-300/45 text-amber-200'
                  : 'bg-white/5 hover:bg-white/15 border-white/10 text-white/60'
              }`}
            >
              <Star className={`w-3 h-3 ${isBookmarked ? 'fill-amber-300' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => onTapWordOrVerse(verse)}
              className="text-amber-200/90 hover:text-amber-100 font-semibold"
            >
              {tadabburTitle}
            </button>
          </div>
        </div>
      </div>
    </>
  );
});
