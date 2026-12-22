import React from 'react';

export type TajweedRuleKind =
  | 'normal'
  | 'ghunnah'
  | 'qalqalah'
  | 'madd'
  | 'ikhfa';

export interface TajweedSegment {
  text: string;
  rule: TajweedRuleKind;
}

// Separate Quranic combining marks from pause/waqf signs (\u06D6-\u06DC) so waqf marks never break bare-Noon Ikhfa
const COMBINING_MARKS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06DF-\u06ED\u08F0-\u08F2]/;
const WAQF_MARKS_RE = /[\u06D6-\u06DC]/;
const QALQALAH_LETTERS = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
const SUKUN_CHARS = ['\u0652', '\u06E1']; // Standard sukun + Quranic jazm head-of-khah
const SHADDAH = '\u0651';
const MADDAH = '\u0653';
const DAGGER_ALIF = '\u0670';
const SMALL_HIGH_ROUNDED_ZERO = '\u06DF'; // Silent orthographic letter marker (e.g., قَالُوا۟, أُو۟لَٰٓئِكَ)
const SMALL_WAW_YA = ['\u06E5', '\u06E6']; // Madd Silah
const IQLAB_HIGH_MEEM = '\u06E2';
const SEQUENTIAL_TANWEEN_LOW_MEEM = '\u06ED';
const TANWEEN_CHARS = ['\u064B', '\u064C', '\u064D', '\u08F0', '\u08F1', '\u08F2'];
const HARAKAT_OR_CONSONANT_MARKS = [
  '\u064E', '\u064F', '\u0650', '\u0651', '\u0652', '\u06E1', SMALL_HIGH_ROUNDED_ZERO,
  ...TANWEEN_CHARS,
];
const IZHAR_THROAT_LETTERS = 'ءأإآؤئهعحغخ';

interface GraphemeCluster {
  base: string;
  marks: string;
  raw: string;
}

function splitArabicClusters(word: string): GraphemeCluster[] {
  const clusters: GraphemeCluster[] = [];
  for (const ch of word) {
    if ((COMBINING_MARKS_RE.test(ch) || WAQF_MARKS_RE.test(ch)) && clusters.length > 0) {
      const last = clusters[clusters.length - 1];
      // Keep waqf signs on raw text for rendering, but exclude from grammatical `marks` so bare Noon Ikhfa stays accurate
      if (!WAQF_MARKS_RE.test(ch)) {
        last.marks += ch;
      }
      last.raw += ch;
    } else {
      clusters.push({ base: ch, marks: '', raw: ch });
    }
  }
  return clusters;
}

function hasAnyChar(haystack: string, chars: string[]): boolean {
  for (const c of chars) {
    if (haystack.includes(c)) return true;
  }
  return false;
}

/**
 * Tokenizes a single Uthmani word into grapheme-safe segments (never splitting a base letter
 * from its harakat/shaddah/maddah) so Arabic cursive shaping & Safari WebKit ligatures stay 100% intact.
 */
export function tokenizeWordTajweed(
  word: string,
  nextWordFirstBase?: string
): TajweedSegment[] {
  if (!word) return [];
  const clusters = splitArabicClusters(word);
  if (clusters.length === 0) return [{ text: word, rule: 'normal' }];

  const rules: TajweedRuleKind[] = clusters.map((c, idx) => {
    const isLastLetter = idx === clusters.length - 1;
    const prevCluster = idx > 0 ? clusters[idx - 1] : null;
    const nextCluster = idx + 1 < clusters.length ? clusters[idx + 1] : null;
    const nextBase = nextCluster ? nextCluster.base : nextWordFirstBase;

    // Resolve lookahead past silent orthographic Alif/Ya carrier after Fathatan (e.g., عَلِيمًا حَكِيمًا, هُدًى)
    const isSilentCarrierAfterTanween =
      idx === clusters.length - 2 &&
      nextCluster !== null &&
      (nextCluster.base === 'ا' || nextCluster.base === 'ى') &&
      !hasAnyChar(nextCluster.marks, HARAKAT_OR_CONSONANT_MARKS);
    const effectiveNextBase = isSilentCarrierAfterTanween ? nextWordFirstBase : nextBase;

    // Detect if THIS cluster itself is a silent Tanween-carrier Alif/Ya (never Madd!)
    const isSelfSilentTanweenCarrier =
      isLastLetter &&
      (c.base === 'ا' || c.base === 'ى') &&
      prevCluster !== null &&
      hasAnyChar(prevCluster.marks, TANWEEN_CHARS) &&
      !c.marks.includes(MADDAH);

    // 1. Madd Obligatory / Elongated (Maddah sign ٓ, or unvoweled Madd letter / Dagger Alif / Small Waw-Ya before Hamza)
    if (c.marks.includes(MADDAH) || c.base === 'آ') {
      return 'madd';
    }
    const isSilentRoundedZero = c.marks.includes(SMALL_HIGH_ROUNDED_ZERO);
    const isUnvoweledMaddLetter =
      !isSilentRoundedZero &&
      !isSelfSilentTanweenCarrier &&
      (c.base === 'ا' || c.base === 'و' || c.base === 'ي' || c.base === 'ى') &&
      !hasAnyChar(c.marks, HARAKAT_OR_CONSONANT_MARKS);
    const hasSmallWawYa = hasAnyChar(c.marks, SMALL_WAW_YA);
    if (
      (c.marks.includes(DAGGER_ALIF) || isUnvoweledMaddLetter || hasSmallWawYa) &&
      (nextBase === 'ء' || nextBase === 'أ' || nextBase === 'إ' || nextBase === 'ئ' || nextBase === 'ؤ')
    ) {
      return 'madd';
    }
    // Natural 2-count Madd Silah (small waw/ya) highlighted cleanly, while avoiding false Madd on Dagger Alif in non-Hamza words
    if (hasSmallWawYa && !isSilentRoundedZero) {
      return 'madd';
    }

    // 2. Ghunnah (Noon or Meem Mushaddadah نّ / مّ)
    if ((c.base === 'ن' || c.base === 'م') && c.marks.includes(SHADDAH)) {
      return 'ghunnah';
    }

    // 2B. Meem Sakinah rules: Ikhfa Shafawi (م before ب) and Idgham Shafawi (م before م)
    if (
      c.base === 'م' &&
      c.marks.length === 0 &&
      (nextBase === 'ب' || nextBase === 'م') &&
      (!isLastLetter || Boolean(nextWordFirstBase))
    ) {
      return nextBase === 'م' ? 'ghunnah' : 'ikhfa';
    }

    // 3. Iqlab / Ikhfa / Idgham
    if (c.marks.includes(IQLAB_HIGH_MEEM) && (!isLastLetter || Boolean(effectiveNextBase))) {
      return 'ikhfa';
    }
    if (
      c.marks.includes(SEQUENTIAL_TANWEEN_LOW_MEEM) &&
      effectiveNextBase &&
      !IZHAR_THROAT_LETTERS.includes(effectiveNextBase)
    ) {
      return 'ikhfa';
    }
    if (c.base === 'ن' && c.marks.length === 0 && (!isLastLetter || Boolean(nextWordFirstBase))) {
      return 'ikhfa';
    }
    if (
      hasAnyChar(c.marks, TANWEEN_CHARS) &&
      effectiveNextBase &&
      !IZHAR_THROAT_LETTERS.includes(effectiveNextBase)
    ) {
      return 'ikhfa';
    }

    // 4. Qalqalah (ق ط ب ج د with explicit Sukun/Jazm)
    if (QALQALAH_LETTERS.has(c.base) && hasAnyChar(c.marks, SUKUN_CHARS)) {
      return 'qalqalah';
    }

    return 'normal';
  });

  // Protect Arabic Lam-Alif (لا) ligature from splitting across separate <span> elements in WebKit/Safari
  for (let i = 0; i < clusters.length - 1; i++) {
    if (
      clusters[i].base === 'ل' &&
      (clusters[i + 1].base === 'ا' || clusters[i + 1].base === 'أ' || clusters[i + 1].base === 'إ' || clusters[i + 1].base === 'آ') &&
      rules[i] === 'normal' &&
      rules[i + 1] === 'madd'
    ) {
      rules[i] = 'madd';
    }
  }

  // Merge adjacent identical rules into contiguous spans
  const merged: TajweedSegment[] = [];
  for (let i = 0; i < clusters.length; i++) {
    const rule = rules[i];
    const raw = clusters[i].raw;
    if (merged.length > 0 && merged[merged.length - 1].rule === rule) {
      merged[merged.length - 1].text += raw;
    } else {
      merged.push({ text: raw, rule });
    }
  }
  return merged;
}

const TAJWEED_COLOR_CLASSES: Record<Exclude<TajweedRuleKind, 'normal'>, string> = {
  ghunnah: 'text-emerald-300',
  qalqalah: 'text-sky-300',
  madd: 'text-rose-300',
  ikhfa: 'text-violet-300',
};

const MAX_TAJWEED_WORD_CACHE = 16384;
const tajweedWordNodeCache = new Map<string, React.ReactNode>();

export function renderTajweedWord(
  word: string,
  enabled: boolean,
  nextWord?: string
): React.ReactNode {
  if (!enabled || !word) return word;
  let nextFirstBase = '';
  if (nextWord) {
    for (const ch of nextWord) {
      if (!COMBINING_MARKS_RE.test(ch) && !WAQF_MARKS_RE.test(ch) && ch !== 'ٱ') {
        nextFirstBase = ch;
        break;
      }
    }
  }

  const cacheKey = nextFirstBase ? `${word}\u0001${nextFirstBase}` : word;
  const cached = tajweedWordNodeCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const segments = tokenizeWordTajweed(word, nextFirstBase || undefined);
  const rendered: React.ReactNode =
    segments.length === 1 && segments[0].rule === 'normal'
      ? word
      : segments.map((seg, i) =>
          seg.rule === 'normal'
            ? seg.text
            : React.createElement(
                'span',
                { key: i, className: TAJWEED_COLOR_CLASSES[seg.rule] },
                seg.text
              )
        );

  if (tajweedWordNodeCache.size >= MAX_TAJWEED_WORD_CACHE) {
    // Smooth FIFO eviction of oldest 25% instead of full .clear() cliff
    const evictCount = Math.floor(MAX_TAJWEED_WORD_CACHE * 0.25);
    let removed = 0;
    for (const k of tajweedWordNodeCache.keys()) {
      tajweedWordNodeCache.delete(k);
      removed += 1;
      if (removed >= evictCount) break;
    }
  }
  tajweedWordNodeCache.set(cacheKey, rendered);
  return rendered;
}

export const TAJWEED_LEGEND_ITEMS = [
  {
    id: 'ghunnah',
    dotClass: 'bg-emerald-300',
    textClass: 'text-emerald-200',
    ar: 'غنّة ومشدّد (نّ/مّ)',
    fr: 'Ghunnah (نّ/مّ)',
    en: 'Ghunnah (نّ/مّ)',
  },
  {
    id: 'qalqalah',
    dotClass: 'bg-sky-300',
    textClass: 'text-sky-200',
    ar: 'قلقلة (قطب جد)',
    fr: 'Qalqalah (قطب جد)',
    en: 'Qalqalah (قطب جد)',
  },
  {
    id: 'madd',
    dotClass: 'bg-rose-300',
    textClass: 'text-rose-200',
    ar: 'مدود (ٓ / ألف مدّية)',
    fr: 'Madd (Allongement)',
    en: 'Madd (Elongation)',
  },
  {
    id: 'ikhfa',
    dotClass: 'bg-violet-300',
    textClass: 'text-violet-200',
    ar: 'إخفاء وإدغام وإقلاب',
    fr: 'Ikhfâ / Idghâm / Iqlâb',
    en: 'Ikhfa / Idgham / Iqlab',
  },
] as const;

const wordTimingWindowsCache = new WeakMap<
  Array<{ textUthmani: string }>,
  Array<{ start: number; end: number }>
>();

/**
 * Computes cumulative normalized timeline intervals [start, end] in [0..1] for each word in an Ayah,
 * weighting Uthmani base letters, Madd elongations, Ghunnah holds, and final Waqf elongation
 * so live word-by-word highlighting tracks natural Quranic recitation cadence smoothly.
 */
export function computeAyahWordTimingWindows(
  words: Array<{ textUthmani: string }>
): Array<{ start: number; end: number }> {
  if (words.length === 0) return [];
  const cached = wordTimingWindowsCache.get(words);
  if (cached) return cached;

  const weights = words.map((w, idx) => {
    const clusters = splitArabicClusters(w.textUthmani);
    let score = Math.max(1.4, clusters.length * 1.0);
    for (const c of clusters) {
      if (c.marks.includes(MADDAH) || c.base === 'آ') score += 2.6;
      else if (c.marks.includes(DAGGER_ALIF) || 'اوي'.includes(c.base)) score += 0.75;
      if ((c.base === 'ن' || c.base === 'م') && c.marks.includes(SHADDAH)) score += 1.4;
    }
    // Reciters naturally elongate the final word (Madd 'Arid Lissukoon / Waqf)
    if (idx === words.length - 1) {
      score += 2.2;
    }
    return score;
  });

  const total = weights.reduce((acc, v) => acc + v, 0) || 1;
  let acc = 0;
  const windows = weights.map((w) => {
    const start = acc / total;
    acc += w;
    const end = acc / total;
    return { start, end };
  });
  wordTimingWindowsCache.set(words, windows);
  return windows;
}

export function findActiveRecitedWordIndex(
  windows: Array<{ start: number; end: number }>,
  progressRatio: number
): number {
  if (windows.length === 0) return -1;
  if (!Number.isFinite(progressRatio)) return 0;
  const clamped = Math.max(0, Math.min(0.9999, progressRatio));
  for (let i = 0; i < windows.length; i++) {
    if (clamped >= windows[i].start && clamped < windows[i].end) {
      return i;
    }
  }
  return windows.length - 1;
}
