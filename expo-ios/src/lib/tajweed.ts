export type TajweedRuleKind = 'normal' | 'ghunnah' | 'qalqalah' | 'madd' | 'ikhfa';

export interface TajweedSegment {
  text: string;
  rule: TajweedRuleKind;
}

const COMBINING_MARKS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08F0-\u08F2]/;
const QALQALAH_LETTERS = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
const SUKUN_CHARS = ['\u0652', '\u06E1'];
const SHADDAH = '\u0651';
const MADDAH = '\u0653';
const DAGGER_ALIF = '\u0670';
const IQLAB_HIGH_MEEM = '\u06E2';
const SEQUENTIAL_TANWEEN_LOW_MEEM = '\u06ED';
const TANWEEN_CHARS = ['\u064B', '\u064C', '\u064D', '\u08F0', '\u08F1', '\u08F2'];
const HARAKAT_OR_CONSONANT_MARKS = ['\u064E', '\u064F', '\u0650', '\u0651', '\u0652', '\u06E1', ...TANWEEN_CHARS];
const IZHAR_THROAT_LETTERS = 'ءأإآؤئهعحغخ';

interface GraphemeCluster {
  base: string;
  marks: string;
  raw: string;
}

function splitArabicClusters(word: string): GraphemeCluster[] {
  const clusters: GraphemeCluster[] = [];
  for (const ch of word) {
    if (COMBINING_MARKS_RE.test(ch) && clusters.length > 0) {
      const last = clusters[clusters.length - 1];
      last.marks += ch;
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

export function tokenizeWordTajweed(word: string, nextWordFirstBase?: string): TajweedSegment[] {
  if (!word) return [];
  const clusters = splitArabicClusters(word);
  if (clusters.length === 0) return [{ text: word, rule: 'normal' }];

  const rules: TajweedRuleKind[] = clusters.map((c, idx) => {
    const isLast = idx === clusters.length - 1;
    const nextCluster = idx + 1 < clusters.length ? clusters[idx + 1] : null;
    const nextBase = nextCluster ? nextCluster.base : nextWordFirstBase;

    const isSilentCarrierAfterTanween =
      idx === clusters.length - 2 &&
      nextCluster !== null &&
      (nextCluster.base === 'ا' || nextCluster.base === 'ى') &&
      !hasAnyChar(nextCluster.marks, HARAKAT_OR_CONSONANT_MARKS);
    const effectiveNextBase = isSilentCarrierAfterTanween ? nextWordFirstBase : nextBase;

    if (c.marks.includes(MADDAH) || c.base === 'آ' || c.marks.includes(DAGGER_ALIF)) {
      return 'madd';
    }
    const isUnvoweledMaddLetter =
      (c.base === 'ا' || c.base === 'و' || c.base === 'ي' || c.base === 'ى') &&
      !hasAnyChar(c.marks, HARAKAT_OR_CONSONANT_MARKS);
    if (
      isUnvoweledMaddLetter &&
      (nextBase === 'ء' || nextBase === 'أ' || nextBase === 'إ' || nextBase === 'ئ' || nextBase === 'ؤ')
    ) {
      return 'madd';
    }

    if ((c.base === 'ن' || c.base === 'م') && c.marks.includes(SHADDAH)) {
      return 'ghunnah';
    }

    if (QALQALAH_LETTERS.has(c.base) && hasAnyChar(c.marks, SUKUN_CHARS)) {
      return 'qalqalah';
    }

    if (c.marks.includes(IQLAB_HIGH_MEEM) || c.marks.includes(SEQUENTIAL_TANWEEN_LOW_MEEM)) {
      return 'ikhfa';
    }

    const isTanween = hasAnyChar(c.marks, TANWEEN_CHARS);
    const isNoonSakin =
      c.base === 'ن' &&
      (hasAnyChar(c.marks, SUKUN_CHARS) || !hasAnyChar(c.marks, HARAKAT_OR_CONSONANT_MARKS));

    if ((isTanween || isNoonSakin) && effectiveNextBase && !IZHAR_THROAT_LETTERS.includes(effectiveNextBase)) {
      if ('ينمو'.includes(effectiveNextBase)) return 'ghunnah';
      if (!'لر'.includes(effectiveNextBase) && !isLast) return 'ikhfa';
      if (isLast && nextWordFirstBase && !'لر'.includes(nextWordFirstBase)) return 'ikhfa';
    }

    return 'normal';
  });

  const merged: TajweedSegment[] = [];
  for (let i = 0; i < clusters.length; i += 1) {
    const rule = rules[i];
    const last = merged[merged.length - 1];
    if (last && last.rule === rule) {
      last.text += clusters[i].raw;
    } else {
      merged.push({ text: clusters[i].raw, rule });
    }
  }
  return merged;
}

export function tokenizeAyahTajweed(ayahText: string): TajweedSegment[] {
  const words = ayahText.split(/\s+/).filter(Boolean);
  const segments: TajweedSegment[] = [];
  for (let i = 0; i < words.length; i += 1) {
    const nextWord = words[i + 1];
    const nextFirst = nextWord ? nextWord[0] : undefined;
    const wordSegs = tokenizeWordTajweed(words[i], nextFirst);
    segments.push(...wordSegs);
    if (i < words.length - 1) {
      segments.push({ text: ' ', rule: 'normal' });
    }
  }
  return segments;
}
