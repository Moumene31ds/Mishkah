'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookHeart,
  Check,
  CheckCircle2,
  Compass,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Search,
  Share2,
  Shield,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  getLocalizedPropheticWisdom,
  MANASIK_STEPS,
  PROPHETIC_WISDOM_LIBRARY,
  RUQYAH_STATIONS,
  SUJUD_SAHW_CASES,
  type PropheticTheme,
  type PropheticWisdomCard,
  type RuqyahStation,
} from '@/data/propheticLibrary';
import { QURAN_RECITERS } from '@/data/muezzins';
import { toArabicDigits, type QuranVerse } from '@/data/quranSeed';
import {
  DEFAULT_MANASIK_STATE,
  getHadithBookmarks,
  getManasikState,
  getSurahVersesOfflineFirst,
  normalizeArabicForSearch,
  recordSpiritualActivityHour,
  saveManasikState,
  toggleHadithBookmark,
  type ManasikLiveState,
} from '@/lib/offlineStore';
import { generateHadithShareCard } from '@/lib/shareCardGenerator';
import { shareArtworkDataUrl } from '@/lib/nativeBridge';
import { audioEngine } from '@/lib/audioEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';

export type SunnahManasikTab = 'hadith' | 'ruqyah' | 'fiqh' | 'manasik';

interface SunnahAndManasikModalProps {
  open: boolean;
  initialTab?: SunnahManasikTab;
  onClose: () => void;
}

export const SunnahAndManasikModal = React.memo(function SunnahAndManasikModal({
  open,
  initialTab = 'hadith',
  onClose,
}: SunnahAndManasikModalProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [tab, setTab] = useState<SunnahManasikTab>(initialTab);
  const [hadithSearch, setHadithSearch] = useState('');
  const [hadithFilter, setHadithFilter] = useState<'all' | 'saved' | PropheticTheme>('all');
  const [savedHadiths, setSavedHadiths] = useState<string[]>([]);
  const [sharingId, setSharingId] = useState<string | null>(null);

  // Ruqyah state
  const [ruqyahCounts, setRuqyahCounts] = useState<Record<string, number>>({});
  const [ruqyahVersesMap, setRuqyahVersesMap] = useState<Record<string, QuranVerse[]>>({});
  const [audioState, setAudioState] = useState(() => audioEngine.getState());

  // Fiqh & Sujud as-Sahw Wizard state
  const [selectedSahwId, setSelectedSahwId] = useState<string>('missed_wajib');

  // Manasik (Hajj & Umrah) live tracker state
  const [manasik, setManasik] = useState<ManasikLiveState>(DEFAULT_MANASIK_STATE);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return audioEngine.subscribe(() => setAudioState(audioEngine.getState()));
  }, []);

  useEffect(() => {
    if (!open) return;
    void getHadithBookmarks().then(setSavedHadiths);
    void getManasikState().then(setManasik);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Hydrate Quranic Ruqyah verses from local Uthmani bundle when Ruqyah tab opens
  useEffect(() => {
    if (!open || tab !== 'ruqyah') return;
    let active = true;
    void (async () => {
      const nextMap: Record<string, QuranVerse[]> = {};
      for (const st of RUQYAH_STATIONS) {
        if (st.kind === 'quran' && st.surahId) {
          const res = await getSurahVersesOfflineFirst(st.surahId);
          const start = st.ayahStart || 1;
          const end = st.ayahEnd || start;
          nextMap[st.id] = res.verses.filter(
            (v) => v.ayahNumber >= start && v.ayahNumber <= end
          );
        }
      }
      if (active) setRuqyahVersesMap(nextMap);
    })();
    return () => {
      active = false;
    };
  }, [open, tab]);

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;

  const filteredHadiths = useMemo(() => {
    const q = normalizeArabicForSearch(hadithSearch).toLowerCase().trim();
    return PROPHETIC_WISDOM_LIBRARY.filter((item) => {
      if (hadithFilter === 'saved' && !savedHadiths.includes(item.id)) return false;
      if (hadithFilter !== 'all' && hadithFilter !== 'saved' && item.theme !== hadithFilter) {
        return false;
      }
      if (!q) return true;
      const hay = normalizeArabicForSearch(
        `${item.titleAr} ${item.maximAr} ${item.reflectionAr} ${item.titleFr} ${item.maximFr} ${item.titleEn} ${item.maximEn}`
      ).toLowerCase();
      return hay.includes(q);
    });
  }, [hadithSearch, hadithFilter, savedHadiths]);

  if (!open && !hasOpenedRef.current) return null;

  const handleShareHadith = async (card: PropheticWisdomCard) => {
    if (sharingId) return;
    setSharingId(card.id);
    try {
      const loc = getLocalizedPropheticWisdom(card, locale);
      const dataUrl = await generateHadithShareCard({
        number: card.number,
        title: loc.title,
        maxim: loc.maxim,
        reflection: loc.reflection,
        reference: loc.reference,
        locale,
      });
      await shareArtworkDataUrl({
        dataUrl,
        fileName: `mishkah-hadith-${card.number}.png`,
        title: loc.title,
        text: `${loc.maxim} — ${loc.reference}`,
      });
    } finally {
      setSharingId(null);
    }
  };

  const handlePlayRuqyahStation = (st: RuqyahStation) => {
    const verses = ruqyahVersesMap[st.id] || [];
    if (verses.length === 0) return;
    const first = verses[0];
    if (audioState.isQuranPlaying && audioState.activeQuranVerseKey === first.verseKey) {
      audioEngine.stopQuranAyah();
      return;
    }
    const reciter =
      QURAN_RECITERS.find((r) => r.id === audioState.activeReciterId) || QURAN_RECITERS[0];

    void audioEngine.playQuranAyah({
      globalAyahNumber: first.globalNumber || 1,
      verseKey: first.verseKey,
      surahLabel: isAr ? st.titleAr : isFr ? st.titleFr : st.titleEn,
      reciter,
      locale,
      resolveUpcoming: (currKey) => {
        const idx = verses.findIndex((v) => v.verseKey === currKey);
        if (idx < 0) return [];
        return verses.slice(idx + 1).map((nv) => ({
          globalAyahNumber: nv.globalNumber || 1,
          verseKey: nv.verseKey,
          surahLabel: isAr ? st.titleAr : isFr ? st.titleFr : st.titleEn,
          reciter,
        }));
      },
    });
  };

  const totalRuqyahTarget = RUQYAH_STATIONS.reduce((acc, s) => acc + s.targetCount, 0);
  const totalRuqyahDone = RUQYAH_STATIONS.reduce(
    (acc, s) => acc + Math.min(s.targetCount, ruqyahCounts[s.id] || 0),
    0
  );

  const updateManasik = async (patch: Partial<ManasikLiveState>) => {
    const next: ManasikLiveState = {
      ...manasik,
      ...patch,
      updatedAt: Date.now(),
    };
    setManasik(next);
    await saveManasikState(next);
  };

  const selectedSahw =
    SUJUD_SAHW_CASES.find((c) => c.id === selectedSahwId) || SUJUD_SAHW_CASES[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={L('موسوعة السنة والرقية والمناسك', 'Sounnah, Ruqyah & Manasik', 'Sunnah, Ruqyah & Manasik')}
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
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Header & Tabs */}
          <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-3 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0">
              {(
                [
                  {
                    id: 'hadith' as SunnahManasikTab,
                    icon: <BookHeart className="w-4 h-4 shrink-0" />,
                    ar: 'جوامع الكلم',
                    fr: 'Hadiths',
                    en: 'Hadith Treasury',
                  },
                  {
                    id: 'ruqyah' as SunnahManasikTab,
                    icon: <Shield className="w-4 h-4 shrink-0" />,
                    ar: 'الرقية الشرعية',
                    fr: 'Ruqyah',
                    en: 'Ruqyah Sanctuary',
                  },
                  {
                    id: 'fiqh' as SunnahManasikTab,
                    icon: <HelpCircle className="w-4 h-4 shrink-0" />,
                    ar: 'فقه الصلاة والسهو',
                    fr: 'Fiqh & Sahw',
                    en: 'Prayer & Sahw Guide',
                  },
                  {
                    id: 'manasik' as SunnahManasikTab,
                    icon: <Compass className="w-4 h-4 shrink-0" />,
                    ar: 'الحج والعمرة',
                    fr: 'Hajj & ‘Omra',
                    en: 'Hajj & Umrah',
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[40px] rounded-2xl text-xs font-bold border active:scale-95 transition touch-manipulation ${
                    tab === item.id
                      ? 'bg-emerald-400/25 border-emerald-300/50 text-emerald-100'
                      : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                  }`}
                >
                  {item.icon}
                  <span>{L(item.ar, item.fr, item.en)}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={L('إغلاق', 'Fermer', 'Close')}
              className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-white/85 shrink-0 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto mobile-sheet-scroll overscroll-contain p-4 sm:p-6 mobile-modal-scroll-pad space-y-4">
            {/* TAB 1: PROPHETIC HADITH TREASURY */}
            {tab === 'hadith' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-white/45 absolute top-1/2 -translate-y-1/2 start-3.5" />
                    <input
                      type="text"
                      value={hadithSearch}
                      onChange={(e) => setHadithSearch(e.target.value)}
                      placeholder={L(
                        'ابحث في جوامع الكلم والأربعين النووية...',
                        'Rechercher une sagesse prophétique...',
                        'Search Prophetic maxims & Nawawi wisdom...'
                      )}
                      className="w-full rounded-2xl bg-slate-950/75 border border-white/15 ps-10 pe-4 py-2.5 text-xs sm:text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-emerald-300"
                    />
                  </div>
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {(
                      [
                        { id: 'all', ar: 'الكل', fr: 'Tout', en: 'All' },
                        { id: 'saved', ar: 'المحفوظات ★', fr: 'Favoris ★', en: 'Saved ★' },
                        { id: 'intention', ar: 'النيات', fr: 'Intention', en: 'Intention' },
                        { id: 'heart', ar: 'صلاح القلب', fr: 'Cœur', en: 'Heart' },
                        { id: 'ethics', ar: 'الأخلاق', fr: 'Éthique', en: 'Character' },
                        { id: 'worship', ar: 'العبادة', fr: 'Adoration', en: 'Worship' },
                        { id: 'mercy', ar: 'الرحمة', fr: 'Miséricorde', en: 'Mercy' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setHadithFilter(f.id)}
                        className={`shrink-0 px-3 py-2 rounded-xl text-[11px] font-bold border transition ${
                          hadithFilter === f.id
                            ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                            : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                        }`}
                      >
                        {L(f.ar, f.fr, f.en)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {filteredHadiths.map((card) => {
                    const loc = getLocalizedPropheticWisdom(card, locale);
                    const isSaved = savedHadiths.includes(card.id);
                    return (
                      <div
                        key={card.id}
                        className="p-4 rounded-3xl bg-white/[0.05] border border-white/12 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-amber-200">
                              #{card.number} • {loc.reference}
                            </span>
                            <h3 className="text-sm sm:text-base font-extrabold text-white mt-1.5">
                              {loc.title}
                            </h3>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                audioEngine.playCrystalDroplet(2, false);
                                const next = await toggleHadithBookmark(card.id);
                                setSavedHadiths(next);
                              }}
                              aria-label="Save"
                              className={`p-2 rounded-full border transition ${
                                isSaved
                                  ? 'bg-amber-400/25 border-amber-300/50 text-amber-200'
                                  : 'bg-white/8 border-white/15 text-white/65 hover:text-white'
                              }`}
                            >
                              <Star className={`w-4 h-4 ${isSaved ? 'fill-amber-300' : ''}`} />
                            </button>
                            <button
                              type="button"
                              disabled={sharingId === card.id}
                              onClick={() => void handleShareHadith(card)}
                              aria-label="Share"
                              className="p-2 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/40 text-emerald-100 transition"
                            >
                              <Share2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {!isAr && (
                          <p
                            dir="rtl"
                            className="font-quran text-lg sm:text-xl text-amber-100/95 leading-loose bg-black/30 p-3 rounded-2xl border border-white/10"
                          >
                            {card.maximAr}
                          </p>
                        )}

                        <p
                          className={`${
                            isAr
                              ? 'font-quran text-lg sm:text-xl text-amber-50 leading-loose bg-black/30 p-3.5 rounded-2xl border border-amber-300/20'
                              : 'text-xs sm:text-sm text-white/90 font-semibold leading-relaxed'
                          }`}
                        >
                          {loc.maxim}
                        </p>

                        <p className="text-xs text-white/80 leading-relaxed">{loc.reflection}</p>

                        <div className="p-3 rounded-2xl bg-emerald-500/12 border border-emerald-300/30 flex items-start gap-2">
                          <Sparkles className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                          <div className="text-xs text-emerald-50">
                            <span className="font-extrabold text-emerald-200">
                              {L('العمل اليومي المقترح: ', 'Action du jour : ', 'Today’s Practice: ')}
                            </span>
                            {loc.action}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: AUTHENTIC RUQYAH SANCTUARY */}
            {tab === 'ruqyah' && (
              <div className="space-y-4">
                <div className="p-4 rounded-3xl bg-gradient-to-r from-emerald-950/65 to-teal-950/50 border border-emerald-300/35 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-white">
                        {L(
                          'برنامج الرقية الشرعية والتحصين الكامل',
                          'Programme Complet de Ruqyah Légitime',
                          'Complete Authentic Ruqyah & Healing Program'
                        )}
                      </h3>
                      <p className="text-[11px] text-white/70">
                        {L(
                          'آيات الشفاء والحفظ من المصحف العثماني مع التلاوة الصوتية والأدعية النبوية المأثورة.',
                          'Versets coraniques avec récitation audio et invocations prophétiques authentiques.',
                          'Quranic healing verses with live audio recitation and authentic Prophetic formulas.'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRuqyahCounts({})}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white/85"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{L('تصفير', 'Réinitialiser', 'Reset')}</span>
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold text-emerald-200">
                      <span>
                        {L('التقدم في الورد:', 'Progression :', 'Session Progress:')}
                      </span>
                      <span dir="ltr">
                        {totalRuqyahDone} / {totalRuqyahTarget}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/40 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all duration-300"
                        style={{
                          width: `${Math.round((totalRuqyahDone / Math.max(1, totalRuqyahTarget)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {RUQYAH_STATIONS.map((st) => {
                    const count = ruqyahCounts[st.id] || 0;
                    const done = count >= st.targetCount;
                    const verses = ruqyahVersesMap[st.id] || [];
                    const isPlaying =
                      st.kind === 'quran' &&
                      verses.some(
                        (v) =>
                          audioState.isQuranPlaying &&
                          audioState.activeQuranVerseKey === v.verseKey
                      );

                    return (
                      <div
                        key={st.id}
                        className={`p-4 rounded-3xl border space-y-3 transition ${
                          done
                            ? 'bg-emerald-500/15 border-emerald-300/45'
                            : 'bg-white/[0.05] border-white/12'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h4 className="text-xs sm:text-sm font-extrabold text-white">
                              {L(st.titleAr, st.titleFr, st.titleEn)}
                            </h4>
                            <span className="text-[10px] text-amber-200/80">{st.sourceLabelAr}</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {st.kind === 'quran' && verses.length > 0 && (
                              <button
                                type="button"
                                onClick={() => handlePlayRuqyahStation(st)}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                                  isPlaying
                                    ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                                    : 'bg-white/10 hover:bg-white/20 border-white/15 text-white/90'
                                }`}
                              >
                                {isPlaying ? (
                                  <Pause className="w-3.5 h-3.5" />
                                ) : (
                                  <Play className="w-3.5 h-3.5" />
                                )}
                                <span>{isPlaying ? L('إيقاف', 'Stop', 'Stop') : L('تلاوة', 'Audio', 'Listen')}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                const next = Math.min(st.targetCount, count + 1);
                                audioEngine.playCrystalDroplet(count, true, st.targetCount);
                                setRuqyahCounts((prev) => ({ ...prev, [st.id]: next }));
                                void recordSpiritualActivityHour();
                              }}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border active:scale-95 transition ${
                                done
                                  ? 'bg-emerald-500/35 border-emerald-300/60 text-emerald-50'
                                  : 'bg-amber-400/20 hover:bg-amber-400/30 border-amber-300/45 text-amber-100'
                              }`}
                            >
                              {done ? '✓ ' : ''}
                              {count} / {st.targetCount}
                            </button>
                          </div>
                        </div>

                        <div
                          dir="rtl"
                          className="p-3.5 rounded-2xl bg-black/35 border border-white/10 font-quran text-lg sm:text-xl leading-[2.1] text-white"
                        >
                          {st.kind === 'quran'
                            ? verses.map((v) => (
                                <span key={v.verseKey}>
                                  {v.textUthmani}{' '}
                                  <span className="text-amber-300 text-base">
                                    ﴿{toArabicDigits(v.ayahNumber)}﴾{' '}
                                  </span>
                                </span>
                              ))
                            : st.sunnahTextAr}
                        </div>

                        {!isAr && (
                          <p className="text-xs text-white/75 leading-relaxed">
                            {isFr ? st.meaningFr : st.meaningEn}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: INTERACTIVE FIQH, SUJUD AS-SAHW WIZARD & ISTIKHARAH */}
            {tab === 'fiqh' && (
              <div className="space-y-4">
                {/* Smart Sujud as-Sahw Interactive Decision Helper */}
                <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-amber-950/45 via-slate-900/70 to-emerald-950/45 border border-amber-300/35 space-y-3.5">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-amber-100">
                      {L(
                        'مرشد سجود السهو الذكي — ماذا حدث في صلاتك؟',
                        'Assistant Interactif Sujud as-Sahw — Que s’est-il passé ?',
                        'Interactive Sujud as-Sahw Helper — What Happened in Prayer?'
                      )}
                    </h3>
                    <p className="text-[11px] text-white/70">
                      {L(
                        'اختر الحالة التي عرضت لك في الصلاة لبيان الموضع والحكم الفقهي الميسر فوراً:',
                        'Sélectionnez votre situation pour connaître immédiatement la règle :',
                        'Select your exact situation for immediate step-by-step guidance:'
                      )}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    {SUJUD_SAHW_CASES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          audioEngine.playCrystalDroplet(2, false);
                          setSelectedSahwId(c.id);
                        }}
                        className={`w-full text-start px-3.5 py-2.5 rounded-2xl border text-xs font-bold transition ${
                          selectedSahwId === c.id
                            ? 'bg-amber-400/25 border-amber-300/55 text-white shadow-sm'
                            : 'bg-black/30 border-white/10 text-white/75 hover:bg-white/10'
                        }`}
                      >
                        {L(c.labelAr, c.labelFr, c.labelEn)}
                      </button>
                    ))}
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-300/40 space-y-2">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400/25 border border-emerald-300/50 text-xs font-extrabold text-emerald-100">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {L(
                          selectedSahw.timingAr,
                          selectedSahw.timingFr,
                          selectedSahw.timingEn
                        )}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-white/95 leading-relaxed">
                      {L(
                        selectedSahw.rulingAr,
                        selectedSahw.rulingFr,
                        selectedSahw.rulingEn
                      )}
                    </p>
                  </div>
                </div>

                {/* Salat al-Istikharah & Salat al-Janazah Guides */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-4 rounded-3xl bg-white/[0.05] border border-white/12 space-y-2.5">
                    <h4 className="text-sm font-extrabold text-amber-200">
                      {L(
                        'صفة صلاة الاستخارة النبوية',
                        'Guide de la Prière de Consultation (Istikhara)',
                        'How to Pray Salat al-Istikharah'
                      )}
                    </h4>
                    <p className="text-xs text-white/80 leading-relaxed">
                      {L(
                        '١. صلِّ ركعتين من غير الفريضة بخشوع وحضور قلب.\n٢. بعد السلام (أو قبل السلام بعد التشهد) ارفع يديك واحمد الله وصلِّ على النبي ﷺ.\n٣. ادعُ بدعاء الاستخارة وسمِّ حاجتك عند قوله: «إن كنت تعلم أن هذا الأمر [اذكر حاجتك] خير لي...».',
                        '1. Accomplissez deux unités volontaires hors prière obligatoire.\n2. Louez Allah et priez sur le Prophète ﷺ.\n3. Récitez l’invocation d’Istikhara en nommant votre projet précis.',
                        '1. Pray two voluntary Rak‘ahs outside obligatory prayers.\n2. Praise Allah and send blessings upon the Prophet ﷺ.\n3. Recite the Istikharah Dua, naming your specific matter.'
                      )}
                    </p>
                    <p
                      dir="rtl"
                      className="font-quran text-base text-amber-50 leading-loose bg-black/35 p-3 rounded-2xl border border-white/10"
                    >
                      اللَّهُمَّ إِنِّي أَسْتَخِيرُكَ بِعِلْمِكَ، وَأَسْتَقْدِرُكَ بِقُدْرَتِكَ، وَأَسْأَلُكَ مِنْ فَضْلِكَ الْعَظِيمِ، فَإِنَّكَ تَقْدِرُ وَلَا أَقْدِرُ، وَتَعْلَمُ وَلَا أَعْلَمُ، وَأَنْتَ عَلَّامُ الْغُيُوبِ...
                    </p>
                  </div>

                  <div className="p-4 rounded-3xl bg-white/[0.05] border border-white/12 space-y-2.5">
                    <h4 className="text-sm font-extrabold text-emerald-200">
                      {L(
                        'صفة صلاة الجنازة (أربع تكبيرات بلا ركوع)',
                        'Guide de la Prière Funéraire (Salat al-Janazah)',
                        'Salat al-Janazah (4 Standing Takbirs)'
                      )}
                    </h4>
                    <ul className="text-xs text-white/85 space-y-2 leading-relaxed">
                      <li>
                        <strong className="text-amber-200">١. التكبيرة الأولى:</strong>{' '}
                        {L(
                          'قراءة سورة الفاتحة سراً.',
                          'Réciter Sourate Al-Fatihah à voix basse.',
                          'Recite Surah Al-Fatihah quietly.'
                        )}
                      </li>
                      <li>
                        <strong className="text-amber-200">٢. التكبيرة الثانية:</strong>{' '}
                        {L(
                          'الصلاة الإبراهيمية (اللهم صلِّ على محمد وعلى آل محمد...).',
                          'La prière Ibrahimiyyah complète sur le Prophète ﷺ.',
                          'Send Salawat Ibrahimiyyah upon the Prophet ﷺ.'
                        )}
                      </li>
                      <li>
                        <strong className="text-amber-200">٣. التكبيرة الثالثة:</strong>{' '}
                        {L(
                          'الدعاء الخالص للميت: «اللهم اغفر له وارحمه وعافه واعفُ عنه وأكرم نزله ووسع مدخله».',
                          'Invocation sincère de pardon et de miséricorde pour le défunt.',
                          'Sincere supplication of forgiveness and mercy for the deceased.'
                        )}
                      </li>
                      <li>
                        <strong className="text-amber-200">٤. التكبيرة الرابعة:</strong>{' '}
                        {L(
                          'سكتة لطيفة أو «اللهم لا تحرمنا أجره ولا تفتنا بعده» ثم التسليم.',
                          'Courte invocation générale puis Salam final à droite.',
                          'Brief pause / general Dua, then conclude with Taslim.'
                        )}
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: INTERACTIVE HAJJ & UMRAH COMPANION + LIVE 7-CIRCUIT TAWAF & SA'I TRACKER */}
            {tab === 'manasik' && (
              <div className="space-y-4">
                {/* Live 7-Circuit Tawaf & Sa'i Counters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Tawaf 7 Circuits */}
                  <div className="p-4 rounded-3xl bg-gradient-to-br from-amber-950/50 to-slate-900/75 border border-amber-300/35 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-extrabold text-amber-100">
                          🕋 {L('عدّاد أشواط الطواف (٧)', 'Compteur de Tawaf (7)', 'Live Tawaf Counter (7)')}
                        </h4>
                        <p className="text-[11px] text-white/65">
                          {manasik.tawafCircuits >= 7
                            ? L('أتممتَ ٧ أشواط — صلِّ ركعتين خلف المقام ✓', '7 tours accomplis — 2 Rak‘at derrière le Maqam ✓', '7 Circuits complete — Pray 2 Rak‘ahs behind Maqam ✓')
                            : L('ابدأ من الحجر الأسود واجعل الكعبة عن يسارك', 'Débutez à la Pierre Noire (Kaaba à gauche)', 'Start at Black Stone with Kaaba on your left')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void updateManasik({ tawafCircuits: 0 })}
                        className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/75"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <div
                          key={n}
                          className={`h-8 rounded-xl flex items-center justify-center text-xs font-extrabold border transition ${
                            n <= manasik.tawafCircuits
                              ? 'bg-amber-400/35 border-amber-300/70 text-amber-50'
                              : 'bg-black/30 border-white/10 text-white/45'
                          }`}
                        >
                          {n}
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(7, manasik.tawafCircuits + 1);
                        audioEngine.playCrystalDroplet(manasik.tawafCircuits, true, 7);
                        void updateManasik({ tawafCircuits: next });
                      }}
                      className="w-full py-2.5 rounded-2xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/55 text-xs font-extrabold text-amber-50 active:scale-98 transition"
                    >
                      {manasik.tawafCircuits >= 7
                        ? L('اكتمل الطواف بفضل الله ✓', 'Tawaf complet ✓', 'Tawaf Completed ✓')
                        : L(
                            `تسجيل إتمام الشوط ${manasik.tawafCircuits + 1} من ٧`,
                            `Valider le tour ${manasik.tawafCircuits + 1} / 7`,
                            `Complete Circuit ${manasik.tawafCircuits + 1} of 7`
                          )}
                    </button>
                  </div>

                  {/* Sa'i 7 Laps */}
                  <div className="p-4 rounded-3xl bg-gradient-to-br from-emerald-950/50 to-slate-900/75 border border-emerald-300/35 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-extrabold text-emerald-100">
                          ⛰️ {L('عدّاد السعي بين الصفا والمروة (٧)', 'Compteur de Sa‘i (7)', 'Safa & Marwah Sa‘i (7)')}
                        </h4>
                        <p className="text-[11px] text-white/65">
                          {manasik.saiLaps >= 7
                            ? L('تمّ السعي عند المروة — بقي الحلق أو التقصير ✓', 'Sa‘i achevé à Al-Marwah ✓', 'Sa‘i completed atop Al-Marwah ✓')
                            : (manasik.saiLaps + 1) % 2 === 1
                              ? L(`الشوط ${manasik.saiLaps + 1}: من الصفا ← إلى المروة`, `Parcours ${manasik.saiLaps + 1} : Safa → Marwah`, `Lap ${manasik.saiLaps + 1}: Safa → Marwah`)
                              : L(`الشوط ${manasik.saiLaps + 1}: من المروة ← إلى الصفا`, `Parcours ${manasik.saiLaps + 1} : Marwah → Safa`, `Lap ${manasik.saiLaps + 1}: Marwah → Safa`)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void updateManasik({ saiLaps: 0 })}
                        className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/75"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <div
                          key={n}
                          className={`h-8 rounded-xl flex items-center justify-center text-xs font-extrabold border transition ${
                            n <= manasik.saiLaps
                              ? 'bg-emerald-400/35 border-emerald-300/70 text-emerald-50'
                              : 'bg-black/30 border-white/10 text-white/45'
                          }`}
                        >
                          {n}
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(7, manasik.saiLaps + 1);
                        audioEngine.playCrystalDroplet(manasik.saiLaps, true, 7);
                        void updateManasik({ saiLaps: next });
                      }}
                      className="w-full py-2.5 rounded-2xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/55 text-xs font-extrabold text-emerald-50 active:scale-98 transition"
                    >
                      {manasik.saiLaps >= 7
                        ? L('اكتمل السعي بفضل الله ✓', 'Sa‘i complet ✓', 'Sa‘i Completed ✓')
                        : L(
                            `تسجيل إتمام الشوط ${manasik.saiLaps + 1} من ٧`,
                            `Valider le parcours ${manasik.saiLaps + 1} / 7`,
                            `Complete Lap ${manasik.saiLaps + 1} of 7`
                          )}
                    </button>
                  </div>
                </div>

                {/* Rite Toggle: Umrah vs Hajj + Talbiyah Counter */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-white/5 border border-white/12">
                  <div className="inline-flex rounded-xl bg-black/35 p-1 border border-white/10">
                    {(['umrah', 'hajj'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => void updateManasik({ activeRite: r })}
                        className={`px-4 py-1.5 rounded-lg text-xs font-extrabold transition ${
                          manasik.activeRite === r
                            ? 'bg-amber-400/25 text-amber-100 border border-amber-300/45'
                            : 'text-white/70 hover:text-white'
                        }`}
                      >
                        {r === 'umrah'
                          ? L('مناسك العمرة', 'Rites de la ‘Omra', 'Umrah Steps')
                          : L('مناسك الحج يومًا بيوم', 'Rites du Hajj', 'Hajj Day-by-Day')}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playCrystalDroplet(manasik.talbiyahCount, false);
                      void updateManasik({ talbiyahCount: manasik.talbiyahCount + 1 });
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/40 text-xs font-bold text-amber-100 active:scale-95 transition"
                  >
                    <span>{L('لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ', 'Talbiyah', 'Talbiyah')}</span>
                    <span className="px-2 py-0.5 rounded-full bg-black/40 font-mono text-amber-200">
                      {formatLocalizedNumber(manasik.talbiyahCount, locale)}
                    </span>
                  </button>
                </div>

                {/* Step-by-Step Interactive Manasik Checklist */}
                <div className="space-y-2.5">
                  {MANASIK_STEPS.filter((s) => s.rite === manasik.activeRite).map((step) => {
                    const isChecked = manasik.completedStepIds.includes(step.id);
                    return (
                      <div
                        key={step.id}
                        className={`p-4 rounded-3xl border space-y-2.5 transition ${
                          isChecked
                            ? 'bg-emerald-500/15 border-emerald-300/45'
                            : 'bg-white/[0.04] border-white/12'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-bold text-amber-200">
                              {L(step.dayBadgeAr, step.dayBadgeFr, step.dayBadgeEn)}
                            </span>
                            <h4 className="text-sm font-extrabold text-white mt-0.5">
                              {L(step.titleAr, step.titleFr, step.titleEn)}
                            </h4>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              audioEngine.playCrystalDroplet(3, !isChecked);
                              const nextIds = isChecked
                                ? manasik.completedStepIds.filter((id) => id !== step.id)
                                : [...manasik.completedStepIds, step.id];
                              void updateManasik({ completedStepIds: nextIds });
                            }}
                            className={`p-2 rounded-xl border transition ${
                              isChecked
                                ? 'bg-emerald-500/35 border-emerald-300/60 text-emerald-50'
                                : 'bg-white/10 border-white/20 text-white/70 hover:bg-white/20'
                            }`}
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </div>

                        <p className="text-xs text-white/80 leading-relaxed">
                          {L(step.guideAr, step.guideFr, step.guideEn)}
                        </p>

                        <p
                          dir="rtl"
                          className="font-quran text-base text-amber-50 leading-loose bg-black/35 p-3 rounded-2xl border border-white/10"
                        >
                          {step.duaAr}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
