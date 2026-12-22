import { ALL_SURAHS_META, type QuranVerse } from '@/data/quranSeed';
import { normalizeArabicForSearch } from '@/lib/offlineStore';
import type { AppLocale } from '@/data/translations';

export type HifzMaskMode = 'full' | 'first-word' | 'fade-35' | 'fade-65' | 'blind';
export type HifzGrade = 0 | 3 | 4 | 5;
export type HifzMasteryLevel = 'new' | 'learning' | 'young' | 'mature';

export interface HifzCardRecord {
  /** e.g. "surah-67:1-5" or "ayah-2:255" */
  id: string;
  surahId: number;
  ayahStart: number;
  ayahEnd: number;
  easinessFactor: number; // SM-2 EF >= 1.3 (default 2.5)
  intervalDays: number;
  repetitions: number;
  nextReviewDateKey: string; // YYYY-MM-DD
  lastReviewedAt: number;
  lastGrade: HifzGrade;
  totalReviews: number;
  masteryLevel: HifzMasteryLevel;
}

export interface HifzStatsSummary {
  totalCards: number;
  dueTodayCount: number;
  memorizedAyahsCount: number;
  matureCardsCount: number;
  averageRetentionPct: number;
  juzMasteryPct: number[]; // length 30 (0..100)
}

export interface HifzClozeQuestion {
  verseKey: string;
  ayahNumber: number;
  beforeText: string;
  missingWord: string;
  afterText: string;
  options: string[];
}

export interface MutashabihPairItem {
  id: string;
  themeAr: string;
  themeFr: string;
  themeEn: string;
  ruleAr: string;
  ruleFr: string;
  ruleEn: string;
  occurrences: Array<{
    verseKey: string;
    surahId: number;
    ayahNumber: number;
    snippetAr: string;
    highlightAr: string;
  }>;
}

export const CURATED_MUTASHABIHAT: readonly MutashabihPairItem[] = [
  {
    id: 'baqarah-huda',
    themeAr: 'هُدًى لِّلْمُتَّقِينَ / هُدًى وَبُشْرَىٰ لِلْمُؤْمِنِينَ / هُدًى وَرَحْمَةً لِّلْمُحْسِنِينَ',
    themeFr: 'Ouvertures des sourates Al-Baqarah, An-Naml et Luqman',
    themeEn: 'Openings of Al-Baqarah, An-Naml & Luqman',
    ruleAr: 'قاعدة الضبط: البقرة «للمتقين» بالتقوى، النمل «وبشرى للمؤمنين» بالهمزتين، لقمان «ورحمة للمحسنين» بالحاء مع الحاء.',
    ruleFr: 'Astuce mnémonique : Al-Baqarah mentionne Al-Muttaqin, An-Naml associe Bushra & Mu’minin, Luqman associe Rahmah & Muhsinin.',
    ruleEn: 'Mnemonic rule: Al-Baqarah pairs with Al-Muttaqin; An-Naml pairs Bushra + Mu’minin; Luqman pairs Rahmah + Muhsinin.',
    occurrences: [
      {
        verseKey: '2:2',
        surahId: 2,
        ayahNumber: 2,
        snippetAr: 'ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ',
        highlightAr: 'هُدًى لِّلْمُتَّقِينَ',
      },
      {
        verseKey: '27:2',
        surahId: 27,
        ayahNumber: 2,
        snippetAr: 'هُدًى وَبُشْرَىٰ لِلْمُؤْمِنِينَ',
        highlightAr: 'وَبُشْرَىٰ لِلْمُؤْمِنِينَ',
      },
      {
        verseKey: '31:3',
        surahId: 31,
        ayahNumber: 3,
        snippetAr: 'هُدًى وَرَحْمَةً لِّلْمُحْسِنِينَ',
        highlightAr: 'وَرَحْمَةً لِّلْمُحْسِنِينَ',
      },
    ],
  },
  {
    id: 'rizq-imlaq',
    themeAr: 'وَلَا تَقْتُلُوا أَوْلَادَكُم مِّنْ إِمْلَاقٍ / خَشْيَةَ إِمْلَاقٍ',
    themeFr: 'Ne tuez pas vos enfants par pauvreté (Al-An‘am vs Al-Isra)',
    themeEn: 'Do not kill your children out of poverty vs fear of poverty',
    ruleAr: 'قاعدة الضبط: في الأنعام الفقر واقع حالاً فقال «مِّنْ إِمْلَاقٍ نَّحْنُ نَرْزُقُكُمْ وَإِيَّاهُمْ»، وفي الإسراء خوف مستقبلي للأبناء فقال «خَشْيَةَ إِمْلَاقٍ نَّحْنُ نَرْزُقُهُمْ وَإِيَّاكُمْ».',
    ruleFr: 'Dans Al-An‘am la pauvreté est présente (« min imlaq, Nahnu narzuqukum ») ; dans Al-Isra c’est la crainte future pour eux (« khashyata imlaq, Nahnu narzuquhum »).',
    ruleEn: 'In Al-An‘am poverty is present ("min imlaq — We provide for you and them"); in Al-Isra it is fear of future poverty ("khashyata imlaq — We provide for them and you").',
    occurrences: [
      {
        verseKey: '6:151',
        surahId: 6,
        ayahNumber: 151,
        snippetAr: 'وَلَا تَقْتُلُوا أَوْلَادَكُم مِّنْ إِمْلَاقٍ ۖ نَّحْنُ نَرْزُقُكُمْ وَإِيَّاهُمْ',
        highlightAr: 'مِّنْ إِمْلَاقٍ ۖ نَّحْنُ نَرْزُقُكُمْ',
      },
      {
        verseKey: '17:31',
        surahId: 17,
        ayahNumber: 31,
        snippetAr: 'وَلَا تَقْتُلُوا أَوْلَادَكُمْ خَشْيَةَ إِمْلَاقٍ ۖ نَّحْنُ نَرْزُقُهُمْ وَإِيَّاكُمْ',
        highlightAr: 'خَشْيَةَ إِمْلَاقٍ ۖ نَّحْنُ نَرْزُقُهُمْ',
      },
    ],
  },
  {
    id: 'balad-haram',
    themeAr: 'رَبِّ اجْعَلْ هَٰذَا بَلَدًا آمِنًا / اجْعَلْ هَٰذَا الْبَلَدَ آمِنًا',
    themeFr: 'Invocation d’Ibrahim pour La Mecque (Al-Baqarah vs Ibrahim)',
    themeEn: 'Ibrahim’s Dua for Makkah (Al-Baqarah vs Surah Ibrahim)',
    ruleAr: 'قاعدة الضبط: في البقرة دعا قبل عمارة مكة بالتنكير «بَلَدًا آمِنًا»، وفي سورة إبراهيم بعد استقرار البلد بالتعريف «الْبَلَدَ آمِنًا».',
    ruleFr: 'Dans Al-Baqarah (avant l’essor de la cité) c’est indéfini « baladan aminan » ; dans Ibrahim (après sa fondation) c’est défini « al-balada aminan ».',
    ruleEn: 'In Al-Baqarah (before settlement) it is indefinite "baladan aminan"; in Surah Ibrahim (after establishment) it is definite "al-balada aminan".',
    occurrences: [
      {
        verseKey: '2:126',
        surahId: 2,
        ayahNumber: 126,
        snippetAr: 'وَإِذْ قَالَ إِبْرَاهِيمُ رَبِّ اجْعَلْ هَٰذَا بَلَدًا آمِنًا',
        highlightAr: 'بَلَدًا آمِنًا',
      },
      {
        verseKey: '14:35',
        surahId: 14,
        ayahNumber: 35,
        snippetAr: 'وَإِذْ قَالَ إِبْرَاهِيمُ رَبِّ اجْعَلْ هَٰذَا الْبَلَدَ آمِنًا',
        highlightAr: 'الْبَلَدَ آمِنًا',
      },
    ],
  },
  {
    id: 'infijar-inbajasat',
    themeAr: 'فَانفَجَرَتْ مِنْهُ اثْنَتَا عَشْرَةَ عَيْنًا / فَانبَجَسَتْ مِنْهُ اثْنَتَا عَشْرَةَ عَيْنًا',
    themeFr: 'Les douze sources de Moussa (Al-Baqarah vs Al-A‘raf)',
    themeEn: 'Twelve springs of Musa: Fanfajarat vs Fanbajasat',
    ruleAr: 'قاعدة الضبط: الفاء مع البقرة «فَانفَجَرَتْ» (قوة تدفق في مقام تعداد النعم)، والباء مع الأعراف «فَانبَجَسَتْ» (أول النبع).',
    ruleFr: 'Al-Baqarah utilise « fanfajarat » (jaillissement abondant parmi les bienfaits), Al-A‘raf utilise « fanbajasat » (début du suintement).',
    ruleEn: 'Al-Baqarah uses "fanfajarat" (abundant gushing when listing blessings); Al-A‘raf uses "fanbajasat" (initial springing forth).',
    occurrences: [
      {
        verseKey: '2:60',
        surahId: 2,
        ayahNumber: 60,
        snippetAr: 'فَقُلْنَا اضْرِب بِّعَصَاكَ الْحَجَرَ ۖ فَانفَجَرَتْ مِنْهُ اثْنَتَا عَشْرَةَ عَيْنًا',
        highlightAr: 'فَانفَجَرَتْ',
      },
      {
        verseKey: '7:160',
        surahId: 7,
        ayahNumber: 160,
        snippetAr: 'أَنِ اضْرِب بِّعَصَاكَ الْحَجَرَ ۖ فَانبَجَسَتْ مِنْهُ اثْنَتَا عَشْرَةَ عَيْنًا',
        highlightAr: 'فَانبَجَسَتْ',
      },
    ],
  },
  {
    id: 'sabil-allah-صدوا',
    themeAr: 'وَصَدُّوا عَن سَبِيلِ اللَّهِ / يَصُدُّونَ عَن سَبِيلِ اللَّهِ',
    themeFr: 'Fins des versets sur le sentier d’Allah (An-Nisa vs Muhammad vs Al-Munafiqun)',
    themeEn: 'Turning away from the Path of Allah across Surahs',
    ruleAr: 'قاعدة الضبط: سورة محمد «الَّذِينَ كَفَرُوا وَصَدُّوا عَن سَبِيلِ اللَّهِ أَضَلَّ أَعْمَالَهُمْ»، والمنافقون «اتَّخَذُوا أَيْمَانَهُمْ جُنَّةً فَصَدُّوا عَن سَبِيلِ اللَّهِ».',
    ruleFr: 'Sourate Muhammad commence par « Alladhina kafaru wa saddu », tandis qu’Al-Munafiqun lie le serment avec « fa-saddu ».',
    ruleEn: 'Surah Muhammad opens with "Those who disbelieved and obstructed (wa saddu)", while Al-Munafiqun links oaths with "fa-saddu".',
    occurrences: [
      {
        verseKey: '47:1',
        surahId: 47,
        ayahNumber: 1,
        snippetAr: 'الَّذِينَ كَفَرُوا وَصَدُّوا عَن سَبِيلِ اللَّهِ أَضَلَّ أَعْمَالَهُمْ',
        highlightAr: 'وَصَدُّوا عَن سَبِيلِ اللَّهِ',
      },
      {
        verseKey: '63:2',
        surahId: 63,
        ayahNumber: 2,
        snippetAr: 'اتَّخَذُوا أَيْمَانَهُمْ جُنَّةً فَصَدُّوا عَن سَبِيلِ اللَّهِ',
        highlightAr: 'فَصَدُّوا عَن سَبِيلِ اللَّهِ',
      },
    ],
  },
  {
    id: 'juz-amma-openings',
    themeAr: 'فَوَاتِح السور بالتسبيح في الأجزاء الأخيرة (الحديد، الحشر، الصف، الجمعة، التغابن، الأعلى)',
    themeFr: 'Les sourates Al-Musabbihat (Sabbaḥa / Yusabbiḥu / Sabbiḥ)',
    themeEn: 'Al-Musabbihat Openings: Sabbaha, Yusabbihu & Sabbih',
    ruleAr: 'قاعدة الضبط: الحديد والحشر والصف بالماضي «سَبَّحَ لِلَّهِ»، الجمعة والتغابن بالمضارع «يُسَبِّحُ لِلَّهِ»، والأعلى بالأمر «سَبِّحِ اسْمَ رَبِّكَ الْأَعْلَى».',
    ruleFr: 'Passé « Sabbaha » (57, 59, 61), Présent « Yusabbihu » (62, 64), Impératif « Sabbih » (87).',
    ruleEn: 'Past tense "Sabbaha" (57, 59, 61), Present "Yusabbihu" (62, 64), Imperative "Sabbih" (87).',
    occurrences: [
      {
        verseKey: '57:1',
        surahId: 57,
        ayahNumber: 1,
        snippetAr: 'سَبَّحَ لِلَّهِ مَا فِي السَّمَاوَاتِ وَالْأَرْضِ ۖ وَهُوَ الْعَزِيزُ الْحَكِيمُ',
        highlightAr: 'سَبَّحَ لِلَّهِ (الحديد)',
      },
      {
        verseKey: '62:1',
        surahId: 62,
        ayahNumber: 1,
        snippetAr: 'يُسَبِّحُ لِلَّهِ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ الْمَلِكِ الْقُدُّوسِ',
        highlightAr: 'يُسَبِّحُ لِلَّهِ (الجمعة)',
      },
      {
        verseKey: '87:1',
        surahId: 87,
        ayahNumber: 1,
        snippetAr: 'سَبِّحِ اسْمَ رَبِّكَ الْأَعْلَى',
        highlightAr: 'سَبِّحِ اسْمَ (الأعلى)',
      },
    ],
  },
];

// Exact canonical Madinah Mushaf 30-Juz starting boundaries: [surahId, ayahNumber]
const JUZ_START_REFS: ReadonlyArray<readonly [number, number]> = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24],
  [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1],
  [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47],
  [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

export function getJuzIndexForAyah(surahId: number, ayahNumber: number): number {
  let juzIdx = 0;
  for (let i = 0; i < JUZ_START_REFS.length; i += 1) {
    const [s, a] = JUZ_START_REFS[i];
    if (surahId > s || (surahId === s && ayahNumber >= a)) {
      juzIdx = i;
    } else {
      break;
    }
  }
  return juzIdx;
}

function addDaysToDateKey(baseDateKey: string, days: number): string {
  const safeDays = Number.isFinite(days) ? Math.round(days) : 1;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(baseDateKey || '').trim());
  const now = new Date();
  const y = match ? Number(match[1]) : now.getFullYear();
  const m = match ? Number(match[2]) : now.getMonth() + 1;
  const d = match ? Number(match[3]) : now.getDate();
  const dt = new Date(y, m - 1, d + safeDays, 12, 0, 0);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

export function createHifzCard(
  surahId: number,
  ayahStart: number,
  ayahEnd: number,
  todayDateKey: string
): HifzCardRecord {
  const safeStart = Math.max(1, Math.min(ayahStart, ayahEnd));
  const safeEnd = Math.max(safeStart, Math.max(ayahStart, ayahEnd));
  return {
    id: `hifz-${surahId}:${safeStart}-${safeEnd}`,
    surahId,
    ayahStart: safeStart,
    ayahEnd: safeEnd,
    easinessFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    nextReviewDateKey: todayDateKey,
    lastReviewedAt: 0,
    lastGrade: 0 as HifzGrade,
    totalReviews: 0,
    masteryLevel: 'new',
  };
}

/**
 * Applies the SuperMemo-2 (SM-2) Spaced Repetition update tailored for Quran memorization.
 */
export function gradeHifzCardSM2(
  card: HifzCardRecord,
  grade: HifzGrade,
  todayDateKey: string
): HifzCardRecord {
  let easinessFactor = Number.isFinite(card.easinessFactor) ? card.easinessFactor : 2.5;
  let intervalDays = Number.isFinite(card.intervalDays) ? Math.max(0, card.intervalDays) : 0;
  let repetitions = Number.isFinite(card.repetitions) ? Math.max(0, Math.floor(card.repetitions)) : 0;

  // Guard against same-day / early duplicate grading exploiting interval promotion
  const alreadyReviewedToday =
    card.totalReviews > 0 &&
    card.lastReviewedAt > 0 &&
    card.nextReviewDateKey > todayDateKey &&
    grade >= 3;

  if (alreadyReviewedToday) {
    return {
      ...card,
      lastReviewedAt: Date.now(),
      lastGrade: grade,
    };
  }

  if (grade < 3) {
    repetitions = 0;
    // Lapsed card (grade === 0) stays due TODAY for immediate re-learning; grade 1-2 due tomorrow
    intervalDays = grade === 0 ? 0 : 1;
    // Bounded lapse EF penalty (-0.2 max) avoids SM-2 "ease hell" on a single forgotten ayah
    easinessFactor = Math.max(1.3, Number((easinessFactor - 0.2).toFixed(2)));
  } else {
    if (repetitions === 0) {
      intervalDays = grade === 5 ? 3 : 1;
    } else if (repetitions === 1) {
      intervalDays = grade === 5 ? 7 : grade === 4 ? 4 : 2;
    } else {
      const multiplier = grade === 5 ? easinessFactor * 1.15 : grade === 3 ? 1.25 : easinessFactor;
      intervalDays = Math.min(180, Math.max(2, Math.round(intervalDays * multiplier)));
    }
    repetitions += 1;
    const deltaEf = 0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02);
    easinessFactor = Math.max(1.3, Math.min(3.0, Number((easinessFactor + deltaEf).toFixed(2))));
  }

  const masteryLevel: HifzMasteryLevel =
    repetitions === 0
      ? 'learning'
      : intervalDays >= 21
        ? 'mature'
        : intervalDays >= 5
          ? 'young'
          : 'learning';

  return {
    ...card,
    easinessFactor,
    intervalDays,
    repetitions,
    nextReviewDateKey: addDaysToDateKey(todayDateKey, intervalDays),
    lastReviewedAt: Date.now(),
    lastGrade: grade,
    totalReviews: (Number.isFinite(card.totalReviews) ? card.totalReviews : 0) + 1,
    masteryLevel,
  };
}

export function computeHifzStats(
  cards: HifzCardRecord[],
  todayDateKey: string
): HifzStatsSummary {
  const juzMasteryPct = new Array<number>(30).fill(0);
  if (cards.length === 0) {
    return {
      totalCards: 0,
      dueTodayCount: 0,
      memorizedAyahsCount: 0,
      matureCardsCount: 0,
      averageRetentionPct: 100,
      juzMasteryPct,
    };
  }

  // Unique memorized ayahs per Surah (only cards reviewed & retained, not unreviewed 'new' or lapsed cards)
  const surahAyahSets = new Map<number, Set<number>>();
  let dueTodayCount = 0;
  let matureCardsCount = 0;
  let reviewedCardsCount = 0;
  let passedCardsCount = 0;

  for (const card of cards) {
    if (!card.nextReviewDateKey || card.nextReviewDateKey <= todayDateKey) {
      dueTodayCount += 1;
    }
    if (card.masteryLevel === 'mature') {
      matureCardsCount += 1;
    }
    if (card.totalReviews > 0) {
      reviewedCardsCount += 1;
      if (card.lastGrade >= 3) {
        passedCardsCount += 1;
      }
    }

    const isRetained = card.repetitions >= 1 || (card.totalReviews > 0 && card.lastGrade >= 3);
    if (!isRetained) continue;

    let set = surahAyahSets.get(card.surahId);
    if (!set) {
      set = new Set<number>();
      surahAyahSets.set(card.surahId, set);
    }
    const meta = ALL_SURAHS_META[card.surahId - 1];
    const maxAyah = meta ? meta.versesCount : Math.min(286, Math.max(1, card.ayahEnd));
    const safeStart = Math.max(1, Math.min(maxAyah, card.ayahStart));
    const safeEnd = Math.max(safeStart, Math.min(maxAyah, card.ayahEnd));
    for (let a = safeStart; a <= safeEnd; a++) {
      set.add(a);
    }
  }

  let memorizedAyahsCount = 0;
  const juzTotals = new Array<number>(30).fill(0);
  const juzDone = new Array<number>(30).fill(0);

  for (const meta of ALL_SURAHS_META) {
    const memorizedSet = surahAyahSets.get(meta.id);
    for (let a = 1; a <= meta.versesCount; a += 1) {
      const jIdx = getJuzIndexForAyah(meta.id, a);
      juzTotals[jIdx] += 1;
      if (memorizedSet?.has(a)) {
        memorizedAyahsCount += 1;
        juzDone[jIdx] += 1;
      }
    }
  }

  for (let j = 0; j < 30; j++) {
    juzMasteryPct[j] =
      juzTotals[j] > 0 ? Math.min(100, Math.round((juzDone[j] / juzTotals[j]) * 100)) : 0;
  }

  const averageRetentionPct =
    reviewedCardsCount === 0
      ? 0
      : Math.round((passedCardsCount / reviewedCardsCount) * 100);

  return {
    totalCards: cards.length,
    dueTodayCount,
    memorizedAyahsCount,
    matureCardsCount,
    averageRetentionPct,
    juzMasteryPct,
  };
}

/**
 * Deterministically determines which words in a verse are masked under a given HifzMaskMode.
 */
export function getVerseMaskedTokens(
  verseKey: string,
  uthmaniText: string,
  mode: HifzMaskMode
): Array<{ token: string; hidden: boolean; index: number }> {
  const words = uthmaniText.trim().split(/\s+/).filter(Boolean);
  if (mode === 'full') {
    return words.map((token, index) => ({ token, hidden: false, index }));
  }
  if (mode === 'blind') {
    return words.map((token, index) => ({ token, hidden: true, index }));
  }
  if (mode === 'first-word') {
    return words.map((token, index) => ({ token, hidden: index > 0, index }));
  }

  const ratio = mode === 'fade-35' ? 0.38 : 0.68;
  // Deterministic hash per word position + verseKey
  let seed = 0;
  for (let i = 0; i < verseKey.length; i++) {
    seed = (seed * 31 + verseKey.charCodeAt(i)) | 0;
  }

  return words.map((token, index) => {
    // Keep very first word visible in fade-35 as an anchor
    if (mode === 'fade-35' && index === 0 && words.length > 2) {
      return { token, hidden: false, index };
    }
    const h = Math.abs(Math.sin(seed + (index + 1) * 97.133) * 10000) % 1;
    return { token, hidden: h < ratio, index };
  });
}

/**
 * Generates an interactive fill-in-the-blank (Cloze) question from a Surah's verses.
 */
export function generateHifzClozeQuestion(
  verses: QuranVerse[],
  seedOffset = 0
): HifzClozeQuestion | null {
  const eligible = verses.filter((v) => v.textUthmani.trim().split(/\s+/).length >= 4);
  if (eligible.length === 0) return null;

  const targetVerse = eligible[Math.abs(seedOffset) % eligible.length];
  const words = targetVerse.textUthmani.trim().split(/\s+/).filter(Boolean);
  // Pick a meaningful word (length >= 3 letters without tashkeel)
  const candidateIndices = words
    .map((w, idx) => ({ w, idx, clean: normalizeArabicForSearch(w) }))
    .filter((item) => item.clean.length >= 3 && item.idx > 0);

  const chosen =
    candidateIndices.length > 0
      ? candidateIndices[(Math.abs(seedOffset * 7 + 3)) % candidateIndices.length]
      : { w: words[Math.min(1, words.length - 1)], idx: Math.min(1, words.length - 1) };

  const missingWord = chosen.w;
  const beforeText = words.slice(0, chosen.idx).join(' ');
  const afterText = words.slice(chosen.idx + 1).join(' ');

  // Collect distinct distractors from surrounding verses
  const distractorPool: string[] = [];
  const missingClean = normalizeArabicForSearch(missingWord);
  for (const v of verses) {
    for (const w of v.textUthmani.trim().split(/\s+/)) {
      const clean = normalizeArabicForSearch(w);
      if (
        clean.length >= 3 &&
        clean !== missingClean &&
        !distractorPool.some((d) => normalizeArabicForSearch(d) === clean)
      ) {
        distractorPool.push(w);
      }
      if (distractorPool.length >= 24) break;
    }
    if (distractorPool.length >= 24) break;
  }

  const fallbackPool = ['الْعَلِيمُ', 'الْحَكِيمُ', 'الْمُؤْمِنِينَ', 'رَبِّهِمْ', 'بِالْحَقِّ', 'عَظِيمٌ'];
  for (const fb of fallbackPool) {
    if (normalizeArabicForSearch(fb) !== missingClean) distractorPool.push(fb);
  }

  const pickedDistractors: string[] = [];
  for (let i = 0; i < distractorPool.length && pickedDistractors.length < 3; i++) {
    const idx = (Math.abs(seedOffset * 13 + i * 5)) % distractorPool.length;
    const cand = distractorPool[idx];
    if (cand && !pickedDistractors.includes(cand) && cand !== missingWord) {
      pickedDistractors.push(cand);
    }
  }

  const options = [missingWord, ...pickedDistractors.slice(0, 3)];
  // Deterministic shuffle
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.abs(seedOffset * 17 + i * 11) % (i + 1);
    [options[i], options[j]] = [options[j], options[i]];
  }

  return {
    verseKey: targetVerse.verseKey,
    ayahNumber: targetVerse.ayahNumber,
    beforeText,
    missingWord,
    afterText,
    options,
  };
}

export interface DynamicMutashabihMatch {
  sourceVerseKey: string;
  sourceAyahNumber: number;
  sourceText: string;
  sharedPhraseAr: string;
  parallels: Array<{
    verseKey: string;
    surahId: number;
    ayahNumber: number;
    uthmaniText: string;
  }>;
}

/**
 * Dynamically scans the entire 6,236 offline Quran index to discover authentic 4-word
 * verbal parallels (Mutashabihat) for the selected Surah across other Surahs!
 */
export function scanSurahMutashabihatOffline(
  surahId: number,
  surahVerses: QuranVerse[],
  allQuranVerses: QuranVerse[],
  maxResults = 12
): DynamicMutashabihMatch[] {
  if (!surahVerses.length || !allQuranVerses.length) return [];

  // Map 4-word normalized n-grams from target surah
  const phraseToSource = new Map<
    string,
    { verse: QuranVerse; rawPhrase: string }
  >();

  for (const v of surahVerses) {
    const rawWords = v.textUthmani.trim().split(/\s+/).filter(Boolean);
    if (rawWords.length < 4) continue;
    const normWords = rawWords.map((w) => normalizeArabicForSearch(w));

    // Check opening 4 words and closing 4 words (most critical for Hifz confusion!)
    const positions = [0, Math.max(0, rawWords.length - 4)];
    for (const startIdx of positions) {
      const sliceNorm = normWords.slice(startIdx, startIdx + 4).join(' ');
      if (sliceNorm.length < 13) continue;
      if (!phraseToSource.has(sliceNorm)) {
        phraseToSource.set(sliceNorm, {
          verse: v,
          rawPhrase: rawWords.slice(startIdx, startIdx + 4).join(' '),
        });
      }
    }
  }

  if (phraseToSource.size === 0) return [];

  const matchesMap = new Map<string, DynamicMutashabihMatch>();

  for (const other of allQuranVerses) {
    if (other.surahId === surahId) continue;
    const paddedNormText = ` ${normalizeArabicForSearch(other.textUthmani)} `;

    for (const [normPhrase, src] of phraseToSource) {
      if (paddedNormText.includes(` ${normPhrase} `)) {
        let entry = matchesMap.get(normPhrase);
        if (!entry) {
          if (matchesMap.size >= maxResults * 2) continue;
          entry = {
            sourceVerseKey: src.verse.verseKey,
            sourceAyahNumber: src.verse.ayahNumber,
            sourceText: src.verse.textUthmani,
            sharedPhraseAr: src.rawPhrase,
            parallels: [],
          };
          matchesMap.set(normPhrase, entry);
        }
        if (entry.parallels.length < 4) {
          entry.parallels.push({
            verseKey: other.verseKey,
            surahId: other.surahId,
            ayahNumber: other.ayahNumber,
            uthmaniText: other.textUthmani,
          });
        }
      }
    }
  }

  return Array.from(matchesMap.values())
    .filter((m) => m.parallels.length > 0)
    .sort((a, b) => a.sourceAyahNumber - b.sourceAyahNumber)
    .slice(0, maxResults);
}

export function getLocalizedMutashabihText(
  item: MutashabihPairItem,
  locale: AppLocale
): { theme: string; rule: string } {
  if (locale === 'fr') return { theme: item.themeFr, rule: item.ruleFr };
  if (locale === 'en') return { theme: item.themeEn, rule: item.ruleEn };
  return { theme: item.themeAr, rule: item.ruleAr };
}
