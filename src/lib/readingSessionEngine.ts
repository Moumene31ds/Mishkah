export type MushafReadingTheme = 'glass' | 'sepia' | 'oled' | 'parchment';

export type ReadingLineHeightPreset = 'compact' | 'balanced' | 'spacious';

export interface ReadingSessionStats {
  sessionStartedMs: number;
  elapsedSec: number;
  versesRead: number;
  lettersRead: number;
  hasanatEstimate: number;
  pagesVisited: number[];
  dailyGoalVerses: number;
  todayVersesRead: number;
  streakDays: number;
  lastReadDateKey: string;
}

export interface ReadingPaceEstimate {
  wordsPerMinute: number;
  estimatedRemainingMinutes: number;
  remainingWords: number;
}

export interface DailyReadingProgress {
  dateKey: string;
  todayVersesRead: number;
  todayLettersRead: number;
  dailyGoalVerses: number;
  streakDays: number;
  lastReadDateKey: string;
}

const STORAGE_KEY = 'mishkah_reading_progress_v1';
const DEFAULT_DAILY_GOAL_VERSES = 30;

// Arabic diacritics (tashkeel), Quranic annotation marks, and superscript alef
const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
// Standard Arabic letters (including Hamza forms and Alef Wasla)
const ARABIC_LETTER_RE = /[\u0621-\u063A\u0641-\u064A\u0671]/g;

/**
 * Returns the CSS line-height multiplier for the selected reading preset.
 */
export function getLineHeightValue(preset: ReadingLineHeightPreset): number {
  switch (preset) {
    case 'compact':
      return 1.9;
    case 'spacious':
      return 2.75;
    case 'balanced':
    default:
      return 2.3;
  }
}

/**
 * Computes silky teleprompter scroll speed (pixels/second) clamped to [0.5x, 2.5x].
 */
export function computeTeleprompterPxPerSec(speedMultiplier: number): number {
  const safe = Number.isFinite(speedMultiplier) ? speedMultiplier : 1;
  const clamped = Math.min(2.5, Math.max(0.5, safe));
  return Math.round(22 * clamped);
}

/**
 * Counts only Arabic letters in a Quranic text string, excluding tashkeel, tatweel,
 * punctuation, digits, and whitespace.
 */
export function countArabicLetters(text: string): number {
  if (!text) return 0;
  const stripped = text.replace(ARABIC_DIACRITICS_RE, '');
  const matches = stripped.match(ARABIC_LETTER_RE);
  return matches ? matches.length : 0;
}

/**
 * Estimates minimumHasanāt based on the authentic hadith:
 * "من قرأ حرفاً من كتاب الله فله به حسنة، والحسنة بعشر أمثالها"
 */
export function computeHasanatFromText(text: string): number {
  return countArabicLetters(text) * 10;
}

/**
 * Estimates remaining reading time in minutes for a list of verse text strings.
 */
export function estimateReadingPace(
  remainingTextList: string[],
  wordsPerMinute = 110
): ReadingPaceEstimate {
  const safeWpm = Math.max(40, Number.isFinite(wordsPerMinute) ? wordsPerMinute : 110);
  let remainingWords = 0;
  for (const chunk of remainingTextList) {
    if (!chunk) continue;
    const words = chunk.trim().split(/\s+/).filter(Boolean);
    remainingWords += words.length;
  }
  if (remainingWords === 0) {
    return {
      wordsPerMinute: safeWpm,
      estimatedRemainingMinutes: 0,
      remainingWords: 0,
    };
  }
  return {
    wordsPerMinute: safeWpm,
    estimatedRemainingMinutes: Math.max(1, Math.ceil(remainingWords / safeWpm)),
    remainingWords,
  };
}

function getPreviousDateKey(dateKey: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(dt.getTime())) return null;
  dt.setUTCDate(dt.getUTCDate() - 1);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createDefaultProgress(todayKey: string, dailyGoalVerses = DEFAULT_DAILY_GOAL_VERSES): DailyReadingProgress {
  return {
    dateKey: todayKey,
    todayVersesRead: 0,
    todayLettersRead: 0,
    dailyGoalVerses: Math.max(5, dailyGoalVerses),
    streakDays: 0,
    lastReadDateKey: '',
  };
}

/**
 * Loads daily reading progress & streak safely from localStorage.
 */
export function loadDailyReadingProgress(todayKey: string): DailyReadingProgress {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return createDefaultProgress(todayKey);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress(todayKey);
    const parsed = JSON.parse(raw) as Partial<DailyReadingProgress>;
    const goal =
      typeof parsed.dailyGoalVerses === 'number' && parsed.dailyGoalVerses >= 5
        ? Math.round(parsed.dailyGoalVerses)
        : DEFAULT_DAILY_GOAL_VERSES;
    const prevKey = getPreviousDateKey(todayKey);
    const lastKey = typeof parsed.lastReadDateKey === 'string' ? parsed.lastReadDateKey : '';
    const isToday = parsed.dateKey === todayKey;
    const streakAlive = lastKey === todayKey || (prevKey !== null && lastKey === prevKey);

    return {
      dateKey: todayKey,
      todayVersesRead: isToday && typeof parsed.todayVersesRead === 'number' ? Math.max(0, parsed.todayVersesRead) : 0,
      todayLettersRead: isToday && typeof parsed.todayLettersRead === 'number' ? Math.max(0, parsed.todayLettersRead) : 0,
      dailyGoalVerses: goal,
      streakDays: streakAlive && typeof parsed.streakDays === 'number' ? Math.max(0, parsed.streakDays) : 0,
      lastReadDateKey: lastKey,
    };
  } catch {
    return createDefaultProgress(todayKey);
  }
}

/**
 * Records read verses/letters and updates daily streak safely.
 */
export function recordVersesReadProgress(
  todayKey: string,
  deltaVerses: number,
  deltaLetters: number,
  dailyGoalVerses?: number
): DailyReadingProgress {
  const current = loadDailyReadingProgress(todayKey);
  const safeVerses = Math.max(0, Math.round(Number.isFinite(deltaVerses) ? deltaVerses : 0));
  const safeLetters = Math.max(0, Math.round(Number.isFinite(deltaLetters) ? deltaLetters : 0));
  const nextGoal =
    typeof dailyGoalVerses === 'number' && dailyGoalVerses >= 5
      ? Math.round(dailyGoalVerses)
      : current.dailyGoalVerses;

  const prevKey = getPreviousDateKey(todayKey);
  let nextStreak = current.streakDays;
  let nextLastKey = current.lastReadDateKey;

  if (safeVerses > 0 || safeLetters > 0) {
    if (current.lastReadDateKey === todayKey) {
      nextStreak = Math.max(1, current.streakDays);
    } else if (prevKey !== null && current.lastReadDateKey === prevKey) {
      nextStreak = Math.max(1, current.streakDays + 1);
    } else {
      nextStreak = 1;
    }
    nextLastKey = todayKey;
  }

  const next: DailyReadingProgress = {
    dateKey: todayKey,
    todayVersesRead: current.todayVersesRead + safeVerses,
    todayLettersRead: current.todayLettersRead + safeLetters,
    dailyGoalVerses: nextGoal,
    streakDays: nextStreak,
    lastReadDateKey: nextLastKey,
  };

  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

/**
 * Formats seconds as compact MM:SS or H:MM:SS for the live reading session pill.
 */
export function formatSessionClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
