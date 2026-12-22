'use client';

/**
 * Mishkah v7.1 — Offline-First Persistence & Astronomical Cosmic Almanac Engine
 */

import { safeToHijri } from '@/lib/prayerEngine';

export interface WirdTaskItem {
  id: string;
  labelAr: string;
  labelEn: string;
  slot: 'fajr' | 'day' | 'evening' | 'night';
}

export interface WirdState {
  tasks: WirdTaskItem[];
  completionsByDate: Record<string, string[]>; // YYYY-MM-DD -> task IDs
  streakDays: number;
}

export interface ChallengeProgressMap {
  [challengeId: string]: {
    startedAt: string;
    checkedDates: string[];
  };
}

export interface AcademyProfile {
  xp: number;
  bestStreak: number;
  totalAnswered: number;
  totalCorrect: number;
  masteredLessons: string[];
}

export interface MuhasabahEntry {
  id: string;
  dateKey: string;
  createdAt: number;
  mood: 1 | 2 | 3 | 4 | 5;
  khushu: 1 | 2 | 3 | 4 | 5;
  blessings: string[];
  reflection: string;
}

export interface PersonalDuaEntry {
  id: string;
  text: string;
  category: string;
  createdAt: number;
  status: 'praying' | 'answered';
  answeredAt?: number;
  gratitudeNote?: string;
}

export interface CosmicAlmanacInfo {
  lunarAgeDays: number;
  illuminationPct: number;
  phaseRatio: number; // 0..1 (0=New, 0.5=Full)
  phaseNameAr: string;
  phaseNameFr: string;
  phaseNameEn: string;
  isWaxing: boolean;
  daysToFullMoon: number;
  daysToNewMoon: number;
  hijriDayEstimate: number;
  isWhiteDay: boolean;
  isSunnahFastingDay: boolean;
  sunnahFastingLabelAr: string;
  sunnahFastingLabelEn: string;
  isFriday: boolean;
}

const KEYS = {
  wird: 'mishkah_v7_wird_state',
  challenges: 'mishkah_v7_challenges',
  academy: 'mishkah_v7_academy',
  journal: 'mishkah_v7_muhasabah',
  duas: 'mishkah_v7_dua_diary',
  favDuas: 'mishkah_v7_fav_duas',
} as const;

export const DEFAULT_WIRD_TASKS: WirdTaskItem[] = [
  { id: 'w-fajr-adhkar', labelAr: 'أذكار الصباح بعد الفجر', labelEn: 'Morning Adhkar after Fajr', slot: 'fajr' },
  { id: 'w-duha', labelAr: 'ركعتا صلاة الضحى', labelEn: '2 Rak’ahs of Duha', slot: 'day' },
  { id: 'w-quran', labelAr: 'ورد القرآن اليومي (4 صفحات فأكثر)', labelEn: 'Daily Quran Wird (4+ pages)', slot: 'day' },
  { id: 'w-salawat', labelAr: 'الصلاة على النبي ﷺ (100 مرة)', labelEn: 'Salawat upon the Prophet ﷺ (100×)', slot: 'day' },
  { id: 'w-evening-adhkar', labelAr: 'أذكار المساء قبل المغرب', labelEn: 'Evening Adhkar', slot: 'evening' },
  { id: 'w-mulk', labelAr: 'قراءة سورة الملك قبل النوم', labelEn: 'Recite Surah Al-Mulk before sleep', slot: 'night' },
  { id: 'w-witr', labelAr: 'صلاة الوتر والاستغفار بالأسحار', labelEn: 'Witr prayer & Istighfar', slot: 'night' },
];

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || parsed === undefined) return fallback;
    if (Array.isArray(fallback)) {
      return (Array.isArray(parsed) ? parsed : fallback) as T;
    }
    if (isPlainObject(fallback)) {
      if (!isPlainObject(parsed)) return fallback;
      return { ...fallback, ...parsed } as T;
    }
    if (typeof parsed !== typeof fallback) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota error
  }
}

export function loadWirdState(): WirdState {
  const raw = readJson<WirdState>(KEYS.wird, {
    tasks: DEFAULT_WIRD_TASKS,
    completionsByDate: {},
    streakDays: 0,
  });
  return {
    tasks: Array.isArray(raw.tasks) && raw.tasks.length > 0 ? raw.tasks : DEFAULT_WIRD_TASKS,
    completionsByDate: isPlainObject(raw.completionsByDate) ? raw.completionsByDate : {},
    streakDays: typeof raw.streakDays === 'number' && Number.isFinite(raw.streakDays) ? Math.max(0, Math.floor(raw.streakDays)) : 0,
  };
}

export function saveWirdState(state: WirdState): WirdState {
  const safeTasks = Array.isArray(state.tasks) && state.tasks.length > 0 ? state.tasks : DEFAULT_WIRD_TASKS;
  const safeCompletions = isPlainObject(state.completionsByDate) ? state.completionsByDate : {};
  // Compute current streak (up to 10 years = 3650 days)
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 3650; i += 1) {
    const k = getTodayKey(cursor);
    const done = Array.isArray(safeCompletions[k]) ? safeCompletions[k] : [];
    if (done.length >= Math.max(1, Math.ceil(safeTasks.length * 0.5))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  // Prune completionsByDate to the most recent 365 days to prevent unbounded localStorage growth
  const prunedCompletions: Record<string, string[]> = {};
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 365);
  const cutoffKey = getTodayKey(cutoff);
  for (const [dateKey, list] of Object.entries(safeCompletions)) {
    if (dateKey >= cutoffKey && Array.isArray(list)) {
      prunedCompletions[dateKey] = list;
    }
  }
  const next: WirdState = {
    tasks: safeTasks,
    completionsByDate: prunedCompletions,
    streakDays: streak,
  };
  writeJson(KEYS.wird, next);
  return next;
}

export function loadChallengeProgress(): ChallengeProgressMap {
  const raw = readJson<ChallengeProgressMap>(KEYS.challenges, {});
  const out: ChallengeProgressMap = {};
  for (const [k, v] of Object.entries(raw)) {
    if (isPlainObject(v) && Array.isArray(v.checkedDates)) {
      out[k] = {
        startedAt: typeof v.startedAt === 'string' ? v.startedAt : getTodayKey(),
        checkedDates: v.checkedDates.filter((d): d is string => typeof d === 'string'),
      };
    }
  }
  return out;
}

export function saveChallengeProgress(map: ChallengeProgressMap): void {
  writeJson(KEYS.challenges, map);
}

export function loadAcademyProfile(): AcademyProfile {
  const raw = readJson<AcademyProfile>(KEYS.academy, {
    xp: 0,
    bestStreak: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    masteredLessons: [],
  });
  return {
    xp: typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? Math.max(0, raw.xp) : 0,
    bestStreak: typeof raw.bestStreak === 'number' && Number.isFinite(raw.bestStreak) ? Math.max(0, raw.bestStreak) : 0,
    totalAnswered: typeof raw.totalAnswered === 'number' && Number.isFinite(raw.totalAnswered) ? Math.max(0, raw.totalAnswered) : 0,
    totalCorrect: typeof raw.totalCorrect === 'number' && Number.isFinite(raw.totalCorrect) ? Math.max(0, raw.totalCorrect) : 0,
    masteredLessons: Array.isArray(raw.masteredLessons)
      ? raw.masteredLessons.filter((id): id is string => typeof id === 'string')
      : [],
  };
}

export function saveAcademyProfile(profile: AcademyProfile): void {
  writeJson(KEYS.academy, profile);
}

export function getAcademyRank(xp: number): { ar: string; en: string; nextXp: number; level: number } {
  if (xp >= 1200) return { ar: 'إمام مِشكاة', en: 'Mishkah Master', nextXp: 2000, level: 5 };
  if (xp >= 700) return { ar: 'حافظ متقن', en: 'Accomplished Scholar', nextXp: 1200, level: 4 };
  if (xp >= 350) return { ar: 'قارئ متميز', en: 'Distinguished Reader', nextXp: 700, level: 3 };
  if (xp >= 120) return { ar: 'طالب علم مجتهد', en: 'Dedicated Seeker', nextXp: 350, level: 2 };
  return { ar: 'مبتدئ في النور', en: 'Seeker of Light', nextXp: 120, level: 1 };
}

export function loadMuhasabahEntries(): MuhasabahEntry[] {
  return readJson<MuhasabahEntry[]>(KEYS.journal, []);
}

export function saveMuhasabahEntries(entries: MuhasabahEntry[]): void {
  writeJson(KEYS.journal, entries.slice(0, 180));
}

export function loadPersonalDuas(): PersonalDuaEntry[] {
  return readJson<PersonalDuaEntry[]>(KEYS.duas, []);
}

export function savePersonalDuas(duas: PersonalDuaEntry[]): void {
  writeJson(KEYS.duas, duas.slice(0, 200));
}

export function loadFavoriteDuaIds(): string[] {
  return readJson<string[]>(KEYS.favDuas, []);
}

export function saveFavoriteDuaIds(ids: string[]): void {
  writeJson(KEYS.favDuas, ids);
}

/**
 * Astronomical Synodic Moon Phase & Spiritual Almanac Calculator
 * Uses verified reference New Moon epoch (2000-01-06 18:14 UTC) & synodic month 29.53058867d.
 */
export function getCosmicAlmanac(now = new Date()): CosmicAlmanacInfo {
  const safeNow = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
  const SYNODIC_MONTH = 29.53058867;
  const EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
  const diffDays = (safeNow.getTime() - EPOCH_MS) / 86400000;
  const lunarAgeDays = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const phaseRatio = lunarAgeDays / SYNODIC_MONTH;
  const illuminationPct = Math.round(((1 - Math.cos(phaseRatio * 2 * Math.PI)) / 2) * 100);
  const isWaxing = phaseRatio < 0.5;

  let phaseNameAr = 'محاق (هلال جديد)';
  let phaseNameFr = 'Nouvelle Lune';
  let phaseNameEn = 'New Moon';

  if (phaseRatio < 0.03 || phaseRatio >= 0.97) {
    phaseNameAr = 'محاق — ولادة الهلال';
    phaseNameFr = 'Nouvelle Lune';
    phaseNameEn = 'New Moon';
  } else if (phaseRatio < 0.22) {
    phaseNameAr = 'هلال متزايد';
    phaseNameFr = 'Premier Croissant';
    phaseNameEn = 'Waxing Crescent';
  } else if (phaseRatio < 0.28) {
    phaseNameAr = 'تربيع أول';
    phaseNameFr = 'Premier Quartier';
    phaseNameEn = 'First Quarter';
  } else if (phaseRatio < 0.47) {
    phaseNameAr = 'أحدب متزايد';
    phaseNameFr = 'Gibbeuse Croissante';
    phaseNameEn = 'Waxing Gibbous';
  } else if (phaseRatio < 0.53) {
    phaseNameAr = 'بدر مكتمل ✨';
    phaseNameFr = 'Pleine Lune';
    phaseNameEn = 'Full Moon';
  } else if (phaseRatio < 0.72) {
    phaseNameAr = 'أحدب متناقص';
    phaseNameFr = 'Gibbeuse Décroissante';
    phaseNameEn = 'Waning Gibbous';
  } else if (phaseRatio < 0.78) {
    phaseNameAr = 'تربيع أخير';
    phaseNameFr = 'Dernier Quartier';
    phaseNameEn = 'Last Quarter';
  } else {
    phaseNameAr = 'هلال متناقص';
    phaseNameFr = 'Dernier Croissant';
    phaseNameEn = 'Waning Crescent';
  }

  const fullMoonAge = SYNODIC_MONTH / 2;
  const daysToFullMoon =
    lunarAgeDays <= fullMoonAge
      ? Math.ceil(fullMoonAge - lunarAgeDays)
      : Math.ceil(SYNODIC_MONTH - lunarAgeDays + fullMoonAge);
  const daysToNewMoon = Math.max(1, Math.ceil(SYNODIC_MONTH - lunarAgeDays));

  // Use accurate Hijri conversion (safeToHijri) to honor Islamic calendar rules
  const hijri = safeToHijri(
    safeNow.getFullYear(),
    safeNow.getMonth() + 1,
    safeNow.getDate()
  );
  const hijriDayEstimate = Math.min(30, Math.max(1, hijri.hd || Math.floor(lunarAgeDays) + 1));
  const isEidAlFitr = hijri.hm === 10 && hijri.hd === 1;
  const isEidAlAdhaOrTashreeq = hijri.hm === 12 && hijri.hd >= 10 && hijri.hd <= 13;
  const isForbiddenFastingDay = isEidAlFitr || isEidAlAdhaOrTashreeq;
  const isRamadan = hijri.hm === 9;

  // 13th of Dhul-Hijjah is Tashreeq (forbidden to fast), and Ramadan is obligatory (not voluntary Sunnah)
  const isWhiteDay =
    !isForbiddenFastingDay &&
    !isRamadan &&
    hijriDayEstimate >= 13 &&
    hijriDayEstimate <= 15;

  const dow = safeNow.getDay(); // 0=Sun, 1=Mon, 4=Thu, 5=Fri
  const isMonOrThu = dow === 1 || dow === 4;
  const isSunnahFastingDay = !isForbiddenFastingDay && !isRamadan && (isWhiteDay || isMonOrThu);

  let sunnahFastingLabelAr: string;
  let sunnahFastingLabelEn: string;
  if (isForbiddenFastingDay) {
    sunnahFastingLabelAr = isEidAlFitr
      ? 'يوم عيد الفطر المبارك — يُحرّم صيامه وتُشرع فيه الفرحة والذكر'
      : 'أيام عيد الأضحى والتشريق — أيام أكل وشرب وذكر لله ويُنهى عن صيامها';
    sunnahFastingLabelEn = isEidAlFitr
      ? 'Eid al-Fitr — Fasting is prohibited on this day of celebration'
      : 'Eid al-Adha / Days of Tashreeq — Fasting is prohibited on these blessed days';
  } else if (isRamadan) {
    sunnahFastingLabelAr = 'شهر رمضان المبارك — صيام الفريضة';
    sunnahFastingLabelEn = 'Blessed Month of Ramadan — Obligatory Fast';
  } else if (isWhiteDay) {
    sunnahFastingLabelAr = 'اليوم من الأيام البيض المباركة (١٣–١٥ هجري)';
    sunnahFastingLabelEn = 'Today is one of the blessed White Days (13–15 Hijri)';
  } else if (dow === 1) {
    sunnahFastingLabelAr = 'اليوم الاثنين — تُعرض فيه الأعمال ويُسنّ صيامه';
    sunnahFastingLabelEn = 'Monday Sunnah Fasting — Deeds are presented';
  } else if (dow === 4) {
    sunnahFastingLabelAr = 'اليوم الخميس — تُعرض فيه الأعمال ويُسنّ صيامه';
    sunnahFastingLabelEn = 'Thursday Sunnah Fasting — Deeds are presented';
  } else {
    sunnahFastingLabelAr = 'أقرب صيام سنة: الاثنين أو الخميس أو الأيام البيض';
    sunnahFastingLabelEn = 'Upcoming Sunnah Fast: Monday, Thursday, or White Days';
  }

  return {
    lunarAgeDays,
    illuminationPct,
    phaseRatio,
    phaseNameAr,
    phaseNameFr,
    phaseNameEn,
    isWaxing,
    daysToFullMoon,
    daysToNewMoon,
    hijriDayEstimate,
    isWhiteDay,
    isSunnahFastingDay,
    sunnahFastingLabelAr,
    sunnahFastingLabelEn,
    isFriday: dow === 5,
  };
}

export interface WeeklyWrappedStats {
  wirdCompletedCount: number;
  wirdStreak: number;
  journalCount: number;
  avgKhushu: number;
  answeredDuasCount: number;
  totalDuasCount: number;
  academyXp: number;
  academyRankAr: string;
  academyRankEn: string;
  masteredTajweedCount: number;
  activeChallengeDays: number;
  personaAr: string;
  personaEn: string;
}

export function computeWeeklyWrapped(): WeeklyWrappedStats {
  const wird = loadWirdState();
  const challenges = loadChallengeProgress();
  const academy = loadAcademyProfile();
  const journal = loadMuhasabahEntries();
  const duas = loadPersonalDuas();

  // Last 7 days keys
  const last7Keys = new Set<string>();
  const cur = new Date();
  for (let i = 0; i < 7; i += 1) {
    last7Keys.add(getTodayKey(cur));
    cur.setDate(cur.getDate() - 1);
  }

  let wirdCompletedCount = 0;
  last7Keys.forEach((k) => {
    wirdCompletedCount += (wird.completionsByDate[k] || []).length;
  });

  const recentJournal = journal.filter((e) => last7Keys.has(e.dateKey));
  const avgKhushu =
    recentJournal.length > 0
      ? Number(
          (
            recentJournal.reduce((sum, e) => sum + e.khushu, 0) /
            recentJournal.length
          ).toFixed(1)
        )
      : 0;

  const answeredDuasCount = duas.filter((d) => d.status === 'answered').length;
  const activeChallengeDays = Object.values(challenges).reduce(
    (sum, c) => sum + (Array.isArray(c?.checkedDates) ? c.checkedDates.length : 0),
    0
  );
  const rank = getAcademyRank(academy.xp);

  let personaAr = 'صاحب الهمّة النورانية';
  let personaEn = 'Seeker of Radiant Purpose';
  if (wirdCompletedCount >= 28) {
    personaAr = 'نجم الثبات والوِرد اليومي';
    personaEn = 'Beacon of Daily Steadfastness';
  } else if (academy.xp >= 350) {
    personaAr = 'فارس العلم والتجويد';
    personaEn = 'Champion of Sacred Knowledge';
  } else if (recentJournal.length >= 3) {
    personaAr = 'قلبٌ خاشع متدبّر';
    personaEn = 'Reflective & Mindful Heart';
  } else if (answeredDuasCount > 0) {
    personaAr = 'مُلحّ في الدعاء ومُجاب الرجاء';
    personaEn = 'Steadfast in Supplication';
  }

  return {
    wirdCompletedCount,
    wirdStreak: wird.streakDays,
    journalCount: recentJournal.length,
    avgKhushu,
    answeredDuasCount,
    totalDuasCount: duas.length,
    academyXp: academy.xp,
    academyRankAr: rank.ar,
    academyRankEn: rank.en,
    masteredTajweedCount: academy.masteredLessons.length,
    activeChallengeDays,
    personaAr,
    personaEn,
  };
}
