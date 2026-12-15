'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BookHeart,
  BookOpen,
  Brain,
  Compass,
  Download,
  History,
  Scale,
  Search,
  Shield,
  Sparkles,
  Waves,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { ALL_SURAHS_META } from '@/data/quranSeed';
import { SEEDED_ATHKAR, getLocalizedThikr } from '@/data/athkar';
import { ASMA_AL_HUSNA, getLocalizedAsma } from '@/data/spiritualData';
import {
  getLocalizedPropheticWisdom,
  PROPHETIC_WISDOM_LIBRARY,
} from '@/data/propheticLibrary';
import { getLocalizedSeerahItem, SEERAH_TIMELINE } from '@/data/seerahTimeline';
import {
  normalizeArabicForSearch,
  searchQuranFullText,
  type QuranSearchHit,
} from '@/lib/offlineStore';
import { audioEngine } from '@/lib/audioEngine';
import { isCapacitorNative } from '@/lib/nativeBridge';
import { useI18n } from '@/lib/i18n';

export type SpotlightActionTarget =
  | { kind: 'surah'; surahId: number; ayahNumber?: number }
  | { kind: 'athkar'; category?: string }
  | { kind: 'hifz'; surahId?: number }
  | { kind: 'ai' }
  | { kind: 'hadith' }
  | { kind: 'ruqyah' }
  | { kind: 'fiqh' }
  | { kind: 'manasik' }
  | { kind: 'analytics' }
  | { kind: 'seerah' }
  | { kind: 'mirath' }
  | { kind: 'sadaqah' }
  | { kind: 'zakat' }
  | { kind: 'asma' }
  | { kind: 'qibla' }
  | { kind: 'standby' }
  | { kind: 'updates' }
  | { kind: 'soundscape'; scene: 'haramain' | 'rain' | 'fajr' | 'desert' }
  | { kind: 'sakinah'; tab?: 'mixer' | 'breathing' | 'khushu' }
  | { kind: 'dua_academy'; tab?: 'duas' | 'wird' | 'tajweed' | 'quiz' }
  | { kind: 'studio_cosmic'; tab?: 'studio' | 'journal' | 'cosmic' | 'wrapped' };

interface SpotlightModalProps {
  open: boolean;
  onClose: () => void;
  onExecuteTarget: (target: SpotlightActionTarget) => void;
}

interface SpotlightRow {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  target: SpotlightActionTarget;
}

export const SpotlightModal = React.memo(function SpotlightModal({
  open,
  onClose,
  onExecuteTarget,
}: SpotlightModalProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [query, setQuery] = useState('');
  const [verseHits, setVerseHits] = useState<QuranSearchHit[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setVerseHits([]);
      return;
    }
    let active = true;
    const tId = window.setTimeout(() => {
      void searchQuranFullText(trimmed, 8).then((hits) => {
        if (active) setVerseHits(hits);
      });
    }, 90);
    return () => {
      active = false;
      window.clearTimeout(tId);
    };
  }, [open, query]);

  const quickCommands: SpotlightRow[] = useMemo(
    () => [
      {
        id: 'cmd-hifz',
        badge: L('جديد 6.0', 'Nouveau 6.0', 'New 6.0'),
        title: L('مختبر الحفظ الذكي والمتشابهات (SM-2)', 'Studio Hifz & Mutashabihat', 'Smart Hifz SM-2 & Mutashabihat'),
        subtitle: L('إخفاء تدريجي للكلمات، مراجعة متباعدة، واختبار التثبيت', 'Masquage progressif et révision espacée', 'Progressive word masking & spaced repetition'),
        icon: <Brain className="w-4 h-4 text-emerald-300" />,
        target: { kind: 'hifz' },
      },
      ...(isCapacitorNative()
        ? [
            {
              id: 'cmd-updates',
              badge: L('جديد 6.3', 'Nouveau 6.3', 'New 6.3'),
              title: L('مركز التحديث المباشر من داخل التطبيق', 'Centre de mises à jour en direct', 'In-App Live Update Center'),
              subtitle: L('فحص التحديثات، تحميل وتثبيت APK بتحقق SHA-256، وقنوات Stable/Beta', 'Vérifier, télécharger (SHA-256) et appliquer les mises à jour', 'Check updates, download verified APK (SHA-256), & switch channels'),
              icon: <Download className="w-4 h-4 text-amber-300" />,
              target: { kind: 'updates' as const },
            },
          ]
        : []),
      {
        id: 'cmd-ruqyah',
        badge: L('تحصين وشفاء', 'Guérison', 'Healing'),
        title: L('برنامج الرقية الشرعية الصوتي والتفاعلي', 'Sanctuaire de Ruqyah Légitime', 'Authentic Ruqyah Sanctuary'),
        subtitle: L('آيات الشفاء بتلاوة القراء مع العداد والأدعية المأثورة', 'Versets de guérison avec audio et compteur', 'Quranic healing verses with live audio & counter'),
        icon: <Shield className="w-4 h-4 text-teal-300" />,
        target: { kind: 'ruqyah' },
      },
      {
        id: 'cmd-hadith',
        badge: L('السنة النبوية', 'Sounnah', 'Sunnah'),
        title: L('موسوعة جوامع الكلم والأربعين النووية', 'Trésor des Hadiths Prophétiques', 'Prophetic Hadith Treasury'),
        subtitle: L('متون وشروح وعمل يومي وبطاقات مشاركة فنية', 'Sagesses, actions du jour et cartes de partage', 'Maxims, daily practice & shareable art cards'),
        icon: <BookHeart className="w-4 h-4 text-amber-300" />,
        target: { kind: 'hadith' },
      },
      {
        id: 'cmd-manasik',
        badge: L('الحرمان', 'Pèlerinage', 'Pilgrimage'),
        title: L('مرافق الحج والعمرة وعدّاد الطواف والسعي (٧ أشواط)', 'Compagnon Hajj & ‘Omra + Compteur Tawaf', 'Hajj & Umrah Companion + 7-Lap Tawaf Counter'),
        subtitle: L('تتبع حي لأشواط الطواف والسعي والتلبية ومناسك الأيام', 'Suivi en direct des 7 tours de Tawaf et Sa‘i', 'Live 7-circuit Tawaf & Sa‘i tracker'),
        icon: <Compass className="w-4 h-4 text-amber-200" />,
        target: { kind: 'manasik' },
      },
      {
        id: 'cmd-fiqh',
        badge: L('فقه ميسر', 'Fiqh', 'Fiqh'),
        title: L('مرشد سجود السهو الذكي وصلاة الاستخارة والجنازة', 'Assistant Sujud as-Sahw & Istikhara', 'Smart Sujud as-Sahw Wizard & Istikharah'),
        subtitle: L('اعرف فوراً متى تسجد قبل السلام أو بعده', 'Savoir immédiatement quand se prosterner', 'Instant before/after Salam decision helper'),
        icon: <Sparkles className="w-4 h-4 text-indigo-300" />,
        target: { kind: 'fiqh' },
      },
      {
        id: 'cmd-analytics',
        badge: L('إحصاءات', 'Analyses', 'Analytics'),
        title: L('لوحة البصيرة والخريطة الحرارية لـ ٨٤ يوماً', 'Carte Thermique Spirituelle (84j)', '84-Day Spiritual Consistency Heatmap'),
        subtitle: L('مؤشر الاستقامة، نسبة الجماعة، وأوسمة النور', 'Score Istiqamah, ratio Jama‘ah et médailles', 'Istiqamah score, Jama‘ah ratio & badges'),
        icon: <Activity className="w-4 h-4 text-emerald-300" />,
        target: { kind: 'analytics' },
      },
      {
        id: 'cmd-mirath',
        badge: L('الفرائض', 'Fara’id', 'Fara’id'),
        title: L('حاسبة المواريث الشرعية الدقيقة (العول والرد والحجب)', 'Calculateur d’Héritage Islamique (Mirath)', 'Islamic Inheritance (Mirath) Calculator'),
        subtitle: L('قسمة التركة والديون والوصية والفروض والتعصيب', 'Calcul complet des parts coraniques', 'Exact Quranic shares, ‘Awl, Radd & Hajb'),
        icon: <Scale className="w-4 h-4 text-amber-300" />,
        target: { kind: 'mirath' },
      },
      {
        id: 'cmd-seerah',
        badge: L('التاريخ', 'Sîrah', 'Seerah'),
        title: L('الخط الزمني التفاعلي للسيرة النبوية الشريفة', 'Chronologie de la Sîrah Prophétique', 'Interactive Seerah Timeline'),
        subtitle: L('محطات العهد المكي والمدني والدروس التربوية', 'Étapes mecquoises et médinoises', 'Meccan & Medinan milestones & lessons'),
        icon: <History className="w-4 h-4 text-sky-300" />,
        target: { kind: 'seerah' },
      },
      {
        id: 'cmd-v7-sakinah',
        badge: L('جديد v7.0', 'Nouveau v7.0', 'New v7.0'),
        title: L('مختبر السكينة والخشوع الصوتي والتنفس الإيماني', 'Studio Sakinah, Sons & Respiration', 'Sakinah Soundscapes, Breathing & Khushu'),
        subtitle: L('خلاط أصوات طبيعية بدون إنترنت + تنفس 4-7-8 + محراب الخشوع', 'Mixeur hors-ligne + respiration guidée', 'Offline multi-channel soundscape mixer + guided breathing'),
        icon: <Waves className="w-4 h-4 text-emerald-300" />,
        target: { kind: 'sakinah', tab: 'mixer' },
      },
      {
        id: 'cmd-v7-duas',
        badge: L('جديد v7.0', 'Nouveau v7.0', 'New v7.0'),
        title: L('موسوعة الأدعية بالحالة النفسية + جدول الورد وتحدي 40 يوماً', 'Encyclopédie Duas & Wird 40 jours', 'Mood-to-Dua Vault & 40-Day Wird Planner'),
        subtitle: L('اختر شعورك لتجد الدعاء المناسب + تحديات الثبات اليومية', 'Duas selon votre état + défis spirituels', 'Curated Duas by emotion + daily wird & 40-day challenges'),
        icon: <BookHeart className="w-4 h-4 text-amber-300" />,
        target: { kind: 'dua_academy', tab: 'duas' },
      },
      {
        id: 'cmd-v7-tajweed',
        badge: L('جديد v7.0', 'Nouveau v7.0', 'New v7.0'),
        title: L('أكاديمية التجويد التفاعلية + اختبارات القرآن والسيرة', 'Académie Tajweed & Quiz Coran', 'Interactive Tajweed Academy & Islamic Quiz'),
        subtitle: L('8 دروس تجويد ملوّنة + اختبارات بنظام النقاط والمستويات XP', 'Leçons Tajweed + Quiz avec XP et rangs', '8 visual Tajweed lessons + XP & streak quiz'),
        icon: <Brain className="w-4 h-4 text-cyan-300" />,
        target: { kind: 'dua_academy', tab: 'tajweed' },
      },
      {
        id: 'cmd-v7-studio',
        badge: L('جديد v7.0', 'Nouveau v7.0', 'New v7.0'),
        title: L('استوديو تصميم بطاقات الآيات والأدعية (PNG عالي الدقة)', 'Studio de Cartes Coraniques PNG', 'Ayah & Dua Visual PNG Card Studio'),
        subtitle: L('صمّم بطاقات ستوري 9:16 ومربعة بخلفيات زجاجية فاخرة', 'Formats Story 9:16, Carré 1:1 et thèmes', 'Create 9:16 Story & 1:1 luxury cards & export PNG'),
        icon: <Sparkles className="w-4 h-4 text-violet-300" />,
        target: { kind: 'studio_cosmic', tab: 'studio' },
      },
      {
        id: 'cmd-v7-cosmic',
        badge: L('جديد v7.0', 'Nouveau v7.0', 'New v7.0'),
        title: L('دفتر المحاسبة وسجل الدعوات + المرصد الفلكي للقمر والحصاد الأسبوعي', 'Journal Muhasabah, Lune & Bilan', 'Muhasabah Journal, Lunar Almanac & Weekly Wrapped'),
        subtitle: L('تتبّع دعواتك المستجابة، أطوار القمر الحية، وتقريرك الأسبوعي', 'Journal privé, phases lunaires & bilan', 'Private reflections, answered duas, moon phases & wrapped'),
        icon: <Compass className="w-4 h-4 text-indigo-300" />,
        target: { kind: 'studio_cosmic', tab: 'cosmic' },
      },
      {
        id: 'cmd-rain',
        badge: L('صوت تفاعلي', 'Audio DSP', 'Audio DSP'),
        title: L('تشغيل مشهد «مطر السكينة الهادئ»', 'Lancer l’ambiance « Pluie Paisible »', 'Play “Sakina Rain” Soundscape'),
        subtitle: L('توليد صوتي طبيعي هادئ للخشوع والتدبر بدون إنترنت', 'Synthèse acoustique relaxante hors-ligne', 'Offline procedural rainfall & warm harmonic pad'),
        icon: <Waves className="w-4 h-4 text-sky-200" />,
        target: { kind: 'soundscape', scene: 'rain' },
      },
    ],
    [L]
  );

  const results = useMemo<SpotlightRow[]>(() => {
    const q = normalizeArabicForSearch(query).toLowerCase().trim();
    if (!q) return quickCommands;

    const out: SpotlightRow[] = [];

    // 1. Matching Commands
    for (const cmd of quickCommands) {
      const hay = normalizeArabicForSearch(`${cmd.title} ${cmd.subtitle} ${cmd.badge}`).toLowerCase();
      if (hay.includes(q)) out.push(cmd);
    }

    // 2. Matching Surahs (capped at 4 so other categories stay visible)
    let surahHits = 0;
    for (const s of ALL_SURAHS_META) {
      const hay = normalizeArabicForSearch(
        `سورة ${s.nameArabic} ${s.nameTranslit} ${s.id}`
      ).toLowerCase();
      if (hay.includes(q)) {
        out.push({
          id: `surah-${s.id}`,
          badge: L(`سورة ${s.id}`, `Sourate ${s.id}`, `Surah ${s.id}`),
          title: isAr ? `سورة ${s.nameArabic}` : `${s.nameTranslit} (${s.nameArabic})`,
          subtitle: L(
            `${s.versesCount} آية • تبدأ في صفحة ${s.startPage} • الجزء ${s.juzStart}`,
            `${s.versesCount} versets • Page ${s.startPage} • Juz ${s.juzStart}`,
            `${s.versesCount} ayahs • Page ${s.startPage} • Juz ${s.juzStart}`
          ),
          icon: <BookOpen className="w-4 h-4 text-amber-300" />,
          target: { kind: 'surah', surahId: s.id },
        });
        surahHits += 1;
        if (surahHits >= 4) break;
      }
    }

    // 3. Matching Prophetic Hadiths (capped at 3)
    let hadithHits = 0;
    for (const h of PROPHETIC_WISDOM_LIBRARY) {
      const loc = getLocalizedPropheticWisdom(h, locale);
      const hay = normalizeArabicForSearch(
        `${h.titleAr} ${h.maximAr} ${loc.title} ${loc.maxim}`
      ).toLowerCase();
      if (hay.includes(q)) {
        out.push({
          id: `hadith-${h.id}`,
          badge: L('حديث شريف', 'Hadith', 'Hadith'),
          title: loc.title,
          subtitle: loc.maxim.slice(0, 95),
          icon: <BookHeart className="w-4 h-4 text-emerald-300" />,
          target: { kind: 'hadith' },
        });
        hadithHits += 1;
        if (hadithHits >= 3) break;
      }
    }

    // 4. Matching Asma al-Husna & Adhkar (up to 3 each)
    let asmaHits = 0;
    for (const a of ASMA_AL_HUSNA) {
      const locA = getLocalizedAsma(a, locale);
      const hay = normalizeArabicForSearch(`${a.nameAr} ${locA.meaning}`).toLowerCase();
      if (hay.includes(q)) {
        out.push({
          id: `asma-${a.index}`,
          badge: L('أسماء الله الحسنى', 'Asma Al-Husna', '99 Names'),
          title: `${a.nameAr} (#${a.index})`,
          subtitle: locA.meaning,
          icon: <Sparkles className="w-4 h-4 text-amber-200" />,
          target: { kind: 'asma' },
        });
        asmaHits += 1;
        if (asmaHits >= 3) break;
      }
    }

    let thikrHits = 0;
    for (const th of SEEDED_ATHKAR) {
      const locT = getLocalizedThikr(th, locale);
      const hay = normalizeArabicForSearch(`${th.title} ${th.arabicText} ${locT.title}`).toLowerCase();
      if (hay.includes(q)) {
        out.push({
          id: `thikr-${th.id}`,
          badge: L('ذكر ودعاء', 'Dhikr', 'Dhikr'),
          title: locT.title,
          subtitle: th.arabicText.slice(0, 85),
          icon: <Sparkles className="w-4 h-4 text-teal-200" />,
          target: { kind: 'athkar', category: th.category },
        });
        thikrHits += 1;
        if (thikrHits >= 3) break;
      }
    }

    // 5. Matching Seerah (up to 3)
    let seerahHits = 0;
    for (const sr of SEERAH_TIMELINE) {
      const locS = getLocalizedSeerahItem(sr, locale);
      const hay = normalizeArabicForSearch(`${sr.titleAr} ${locS.title} ${locS.summary}`).toLowerCase();
      if (hay.includes(q)) {
        out.push({
          id: `seerah-${sr.id}`,
          badge: L('السيرة', 'Sîrah', 'Seerah'),
          title: locS.title,
          subtitle: `${locS.year} — ${locS.location}`,
          icon: <History className="w-4 h-4 text-sky-300" />,
          target: { kind: 'seerah' },
        });
        seerahHits += 1;
        if (seerahHits >= 3) break;
      }
    }

    // 6. Full-text Quran Verse Hits
    for (const vh of verseHits) {
      const sMeta = ALL_SURAHS_META[vh.surahId - 1];
      out.push({
        id: `ayah-${vh.verseKey}`,
        badge: `${isAr ? sMeta?.nameArabic : sMeta?.nameTranslit} ${vh.verseKey}`,
        title: `﴿ ${vh.textUthmani.slice(0, 95)}${vh.textUthmani.length > 95 ? '...' : ''} ﴾`,
        subtitle: L(
          `صفحة ${vh.pageNumber} • الجزء ${vh.juzNumber}`,
          `Page ${vh.pageNumber} • Juz ${vh.juzNumber}`,
          `Page ${vh.pageNumber} • Juz ${vh.juzNumber}`
        ),
        icon: <BookOpen className="w-4 h-4 text-emerald-200" />,
        target: { kind: 'surah', surahId: vh.surahId, ayahNumber: vh.ayahNumber },
      });
    }

    return out.slice(0, 22);
  }, [query, quickCommands, verseHits, isAr, locale, L]);

  const executeRow = useCallback(
    (row: SpotlightRow) => {
      audioEngine.playCrystalDroplet(3, false);
      onExecuteTarget(row.target);
      onClose();
    },
    [onExecuteTarget, onClose]
  );

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={L('الباحث الشامل الفوري', 'Recherche Globale Mishkah', 'Mishkah Global Spotlight')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[85] flex items-start justify-center pt-6 sm:pt-16 px-3 mishkah-modal-backdrop"
    >
      <div className="w-full max-w-2xl mishkah-sheet-enter">
        <LiquidGlassSurface
          radiusPx={28}
          layerOrder={3}
          className="overflow-hidden border border-white/25 shadow-2xl flex flex-col max-h-[82dvh]"
        >
          {/* Search Input Header */}
          <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-white/15 bg-slate-950/55">
            <Search className="w-5 h-5 text-amber-300 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  onClose();
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActiveIndex((i) => Math.min(Math.max(0, results.length - 1), i + 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActiveIndex((i) => Math.max(0, i - 1));
                } else if (e.key === 'Enter' && results[activeIndex]) {
                  e.preventDefault();
                  executeRow(results[activeIndex]);
                }
              }}
              placeholder={L(
                'ابحث في القرآن (٦٢٣٦ آية)، الأحاديث، الرقية، المواريث، السيرة، أو الأوامر...',
                'Rechercher un verset, une sourate, un hadith, la Ruqyah, le Mirath...',
                'Search any Quran verse, Surah, Hadith, Ruqyah, Mirath, Seerah or tool...'
              )}
              className="flex-1 bg-transparent text-sm sm:text-base text-white placeholder:text-white/45 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveIndex(0);
                }}
                className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-white/75"
              >
                {L('مسح', 'Effacer', 'Clear')}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Results List */}
          <div className="overflow-y-auto p-2.5 space-y-1.5">
            {results.length === 0 ? (
              <div className="py-8 text-center text-xs text-white/65">
                {L(
                  'لم يُعثر على نتائج مطابقة — جرّب كلمة قرآنية أو اسم سورة أو أداة.',
                  'Aucun résultat trouvé — essayez un mot coranique ou un outil.',
                  'No matching results — try another Quranic word, Surah, or tool.'
                )}
              </div>
            ) : (
              results.map((row, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => executeRow(row)}
                    className={`w-full text-start p-3 rounded-2xl border flex items-center justify-between gap-3 transition ${
                      isSelected
                        ? 'bg-emerald-500/20 border-emerald-300/45 shadow-sm'
                        : 'bg-white/[0.03] hover:bg-white/[0.08] border-transparent'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-black/35 border border-white/12 flex items-center justify-center shrink-0 mt-0.5">
                        {row.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-extrabold text-white truncate">
                            {row.title}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-[10px] font-bold text-amber-200">
                            {row.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/65 truncate mt-0.5">
                          {row.subtitle}
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-white/45 shrink-0" />
                  </button>
                );
              })
            )}
          </div>

          <div className="px-4 py-2 border-t border-white/10 bg-black/35 flex items-center justify-between text-[10px] text-white/55">
            <span>
              {L(
                'يعمل ١٠٠٪ بدون إنترنت عبر الفهرس المحلي المشفر',
                'Recherche instantanée 100 % hors-ligne',
                '100% Instant Offline Local Index'
              )}
            </span>
            <span dir="ltr" className="hidden sm:inline font-mono">
              ↑↓ Navigate • Enter Open • Esc Close • Ctrl+K
            </span>
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
