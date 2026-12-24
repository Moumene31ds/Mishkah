'use client';

import {
  computePrayerSnapshot,
  formatClockAr,
  type CalculationMethodId,
  type HighLatitudeRuleId,
  type MadhabId,
  type PrayerMinuteAdjustments,
  type PrayerPrecisionConfig,
} from '@/lib/prayerEngine';
import {
  RAMADAN_CARD_TEMPLATES,
  RAMADAN_DAILY_CHECKLIST_ITEMS,
  RAMADAN_SPIRITUAL_RANKS,
  type RamadanFastingPhaseId,
  type RamadanSadaqahCategoryId,
  type RamadanThemeId,
} from '@/data/ramadanData';

export type RamadanThemePreset = RamadanThemeId;
export type RamadanEffectsIntensity = 'full' | 'calm' | 'minimal';
export type RamadanHubTab =
  | 'today'
  | 'imsakiyah'
  | 'khatmah'
  | 'taraweeh'
  | 'qadr'
  | 'challenges'
  | 'itikaf'
  | 'tasbih'
  | 'journal'
  | 'analytics'
  | 'duas'
  | 'zakat'
  | 'eid'
  | 'cards';

export type RamadanReflectionMood = 'serene' | 'grateful' | 'striving' | 'hopeful';

export interface RamadanDayReflection {
  mood: RamadanReflectionMood;
  gratitude: string;
  duaList: string;
  lesson: string;
}

export interface RamadanFamilyMember {
  id: string;
  name: string;
  role: 'parent' | 'spouse' | 'child' | 'other';
  fastedDays: number[];
  juzCompleted: number;
  stars: number;
}

export interface RamadanSadaqahEntry {
  id: string;
  day: number;
  category: RamadanSadaqahCategoryId;
  amount: number;
  note: string;
  secret: boolean;
}

export interface RamadanDayLog {
  completedItems: string[];
  taraweehRakahs: number;
  taraweehAtMosque: boolean;
  qiyamRakahs: number;
  witrRakahs: number;
  sadaqahNote?: string;
}

export interface RamadanKhatmahState {
  targetCount: 1 | 2 | 3;
  completedJuz: number[]; // 1..30
  extraPagesRead: number;
}

export interface RamadanZakatFitrState {
  membersCount: number;
  currencyCode: string;
  unitAmount: number;
  paid: boolean;
}

export interface RamadanMissedFastsState {
  missedDays: number;
  madeUpDays: number;
  fidyahDays: number;
}

export interface RamadanEditionState {
  themePreset: RamadanThemePreset;
  effectsIntensity: RamadanEffectsIntensity;
  imsakOffsetMinutes: number; // default 10 min before Fajr
  imsakiyahStartDateIso: string; // YYYY-MM-DD
  dayLogs: Record<number, RamadanDayLog>; // 1..30
  khatmah: RamadanKhatmahState;
  taraweehTarget: 8 | 11 | 20;
  qadrCounterTotal: number;
  qadrCounterTarget: 33 | 100 | 300 | 1000;
  qadrOddNightsDone: number[]; // e.g., [21, 23, 25, 27, 29]
  favDuaIds: string[];
  zakatFitr: RamadanZakatFitrState;
  missedFasts: RamadanMissedFastsState;
  sadaqahDays: number[]; // 1..30
  lastTenChecklistDone: string[];
  // v7.13.0 Ultra Extensions
  hydrationByDay: Record<number, number>; // 0..12 cups
  reflectionsByDay: Record<number, RamadanDayReflection>;
  familyMembers: RamadanFamilyMember[];
  sadaqahLedger: RamadanSadaqahEntry[];
  shawwalFastedDays: number[]; // 1..6
  eidChecklistDone: string[];
  preIftarAlertMinutes: 5 | 10 | 15 | 30;
  iftarAudioMode: 'cannon_dua' | 'soft_chime' | 'silent';
  // v7.14.0 Massive Ramadan Mega Edition Extensions
  completedChallengeDays: number[]; // 1..30
  itikafCompletedBlocks: string[];
  itikafFocusMinutesTotal: number;
  tasbihCountsByPreset: Record<string, number>;
  tasbihActivePresetId: string;
  suhoorAlertEnabled: boolean;
}

export interface ImsakiyahDayRow {
  day: number;
  dateIso: string;
  weekdayLabel: string;
  imsakTime: string;
  fajrTime: string;
  sunriseTime: string;
  dhuhrTime: string;
  asrTime: string;
  maghribTime: string;
  ishaTime: string;
  fastingDurationMinutes: number;
  fastingDurationLabel: string;
  isOddLastTen: boolean;
}

export interface RamadanComputedStats {
  daysFasted: number;
  suhoorDays: number;
  sadaqahDaysCount: number;
  totalChecklistPoints: number;
  completedJuzCount: number;
  totalTaraweehRakahs: number;
  taraweehNights: number;
  qadrCounterTotal: number;
  completedChallengesCount: number;
  totalRamadanTasbih: number;
  itikafFocusMinutesTotal: number;
  unlockedBadgeIds: string[];
}

const STORAGE_KEY_RAMADAN_STATE = 'mishkah_ramadan_edition_v1';
const STORAGE_KEY_ADMIN_PREVIEW = 'mishkah_admin_ramadan_preview';

const CHECKLIST_POINTS_MAP = new Map(
  RAMADAN_DAILY_CHECKLIST_ITEMS.map((item) => [item.id, item.points])
);

function todayIsoLocal(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_RAMADAN_STATE: RamadanEditionState = {
  themePreset: 'royal-gold',
  effectsIntensity: 'full',
  imsakOffsetMinutes: 10,
  imsakiyahStartDateIso: '',
  dayLogs: {},
  khatmah: {
    targetCount: 1,
    completedJuz: [],
    extraPagesRead: 0,
  },
  taraweehTarget: 11,
  qadrCounterTotal: 0,
  qadrCounterTarget: 100,
  qadrOddNightsDone: [],
  favDuaIds: [],
  zakatFitr: {
    membersCount: 4,
    currencyCode: 'DZD',
    unitAmount: 170,
    paid: false,
  },
  missedFasts: {
    missedDays: 0,
    madeUpDays: 0,
    fidyahDays: 0,
  },
  sadaqahDays: [],
  lastTenChecklistDone: [],
  hydrationByDay: {},
  reflectionsByDay: {},
  familyMembers: [],
  sadaqahLedger: [],
  shawwalFastedDays: [],
  eidChecklistDone: [],
  preIftarAlertMinutes: 15,
  iftarAudioMode: 'soft_chime',
  completedChallengeDays: [],
  itikafCompletedBlocks: [],
  itikafFocusMinutesTotal: 0,
  tasbihCountsByPreset: {},
  tasbihActivePresetId: 'qadr_dua',
  suhoorAlertEnabled: true,
};

/**
 * Pure activation gate for the Massive Ramadan Edition.
 * Remains strictly DORMANT (false) when ramadanModeOverride is 'auto' or 'force_off',
 * unless an authenticated admin explicitly enables local preview mode.
 */
export function isRamadanEditionEnabled(
  ramadanModeOverride: 'auto' | 'force_on' | 'force_off' | undefined,
  isAdminUser: boolean,
  adminPreviewEnabled: boolean
): boolean {
  return ramadanModeOverride === 'force_on' || (Boolean(isAdminUser) && Boolean(adminPreviewEnabled));
}

export function getAdminRamadanPreview(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY_ADMIN_PREVIEW) === '1';
  } catch {
    return false;
  }
}

export function setAdminRamadanPreview(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(STORAGE_KEY_ADMIN_PREVIEW, '1');
    } else {
      window.localStorage.removeItem(STORAGE_KEY_ADMIN_PREVIEW);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function sanitizeRamadanState(parsed: unknown): RamadanEditionState | null {
  if (!isPlainObject(parsed)) return null;

  const themePreset: RamadanThemePreset =
    parsed.themePreset === 'emerald-lantern' ||
    parsed.themePreset === 'laylatul-qadr' ||
    parsed.themePreset === 'makkah-marble' ||
    parsed.themePreset === 'andalus-sapphire' ||
    parsed.themePreset === 'madinah-noor' ||
    parsed.themePreset === 'aqsa-amber' ||
    parsed.themePreset === 'fajr-velvet' ||
    parsed.themePreset === 'royal-gold'
      ? parsed.themePreset
      : 'royal-gold';
  const effectsIntensity: RamadanEffectsIntensity =
    parsed.effectsIntensity === 'calm' ||
    parsed.effectsIntensity === 'minimal' ||
    parsed.effectsIntensity === 'full'
      ? parsed.effectsIntensity
      : 'full';
  const taraweehTarget: 8 | 11 | 20 =
    parsed.taraweehTarget === 8 || parsed.taraweehTarget === 20
      ? parsed.taraweehTarget
      : 11;
  const qadrCounterTarget: 33 | 100 | 300 | 1000 =
    parsed.qadrCounterTarget === 33 ||
    parsed.qadrCounterTarget === 300 ||
    parsed.qadrCounterTarget === 1000
      ? parsed.qadrCounterTarget
      : 100;
  const preIftarAlertMinutes: 5 | 10 | 15 | 30 =
    parsed.preIftarAlertMinutes === 5 ||
    parsed.preIftarAlertMinutes === 10 ||
    parsed.preIftarAlertMinutes === 30
      ? parsed.preIftarAlertMinutes
      : 15;
  const iftarAudioMode: 'cannon_dua' | 'soft_chime' | 'silent' =
    parsed.iftarAudioMode === 'cannon_dua' || parsed.iftarAudioMode === 'silent'
      ? parsed.iftarAudioMode
      : 'soft_chime';

  const khatmahRaw = isPlainObject(parsed.khatmah) ? parsed.khatmah : {};
  const targetCount: 1 | 2 | 3 =
    khatmahRaw.targetCount === 2 || khatmahRaw.targetCount === 3 ? khatmahRaw.targetCount : 1;

  const zakatRaw = isPlainObject(parsed.zakatFitr) ? parsed.zakatFitr : {};
  const missedRaw = isPlainObject(parsed.missedFasts) ? parsed.missedFasts : {};

  // Sanitize hydrationByDay
  const hydrationByDay: Record<number, number> = {};
  if (isPlainObject(parsed.hydrationByDay)) {
    for (const [k, v] of Object.entries(parsed.hydrationByDay)) {
      const day = Number(k);
      const cups = Math.max(0, Math.min(12, Math.round(Number(v) || 0)));
      if (Number.isInteger(day) && day >= 1 && day <= 30 && cups > 0) {
        hydrationByDay[day] = cups;
      }
    }
  }

  // Sanitize reflectionsByDay
  const reflectionsByDay: Record<number, RamadanDayReflection> = {};
  if (isPlainObject(parsed.reflectionsByDay)) {
    for (const [k, v] of Object.entries(parsed.reflectionsByDay)) {
      const day = Number(k);
      if (Number.isInteger(day) && day >= 1 && day <= 30 && isPlainObject(v)) {
        const mood: RamadanReflectionMood =
          v.mood === 'grateful' || v.mood === 'striving' || v.mood === 'hopeful'
            ? v.mood
            : 'serene';
        reflectionsByDay[day] = {
          mood,
          gratitude: typeof v.gratitude === 'string' ? v.gratitude.slice(0, 600) : '',
          duaList: typeof v.duaList === 'string' ? v.duaList.slice(0, 800) : '',
          lesson: typeof v.lesson === 'string' ? v.lesson.slice(0, 800) : '',
        };
      }
    }
  }

  // Sanitize familyMembers
  const familyMembers: RamadanFamilyMember[] = Array.isArray(parsed.familyMembers)
    ? parsed.familyMembers
        .filter((m): m is Record<string, unknown> => isPlainObject(m) && typeof m.id === 'string' && typeof m.name === 'string')
        .slice(0, 30)
        .map((m) => ({
          id: String(m.id).slice(0, 48),
          name: String(m.name).trim().slice(0, 40),
          role:
            m.role === 'parent' || m.role === 'spouse' || m.role === 'child'
              ? m.role
              : 'other',
          fastedDays: Array.isArray(m.fastedDays)
            ? Array.from(
                new Set(
                  m.fastedDays
                    .map((n) => Number(n))
                    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 30)
                )
              ).sort((a, b) => a - b)
            : [],
          juzCompleted: Math.max(0, Math.min(30, Math.round(Number(m.juzCompleted) || 0))),
          stars: Math.max(0, Math.min(999, Math.round(Number(m.stars) || 0))),
        }))
    : [];

  // Sanitize sadaqahLedger
  const validCats = new Set(['iftar', 'poor', 'mosque', 'family', 'waqf', 'other']);
  const sadaqahLedger: RamadanSadaqahEntry[] = Array.isArray(parsed.sadaqahLedger)
    ? parsed.sadaqahLedger
        .filter((e): e is Record<string, unknown> => isPlainObject(e) && typeof e.id === 'string')
        .slice(0, 200)
        .map((e) => ({
          id: String(e.id).slice(0, 48),
          day: Math.max(1, Math.min(30, Math.round(Number(e.day) || 1))),
          category: (validCats.has(String(e.category)) ? String(e.category) : 'other') as RamadanSadaqahCategoryId,
          amount: Math.max(0, Math.round((Number(e.amount) || 0) * 100) / 100),
          note: typeof e.note === 'string' ? e.note.slice(0, 140) : '',
          secret: Boolean(e.secret),
        }))
    : [];

  // Sanitize v7.14.0 tasbihCountsByPreset
  const tasbihCountsByPreset: Record<string, number> = {};
  if (isPlainObject(parsed.tasbihCountsByPreset)) {
    for (const [k, v] of Object.entries(parsed.tasbihCountsByPreset)) {
      const count = Math.max(0, Math.min(100_000, Math.round(Number(v) || 0)));
      if (k && k.length <= 40 && count > 0) {
        tasbihCountsByPreset[k] = count;
      }
    }
  }

  return {
    themePreset,
    effectsIntensity,
    imsakOffsetMinutes: Math.max(
      5,
      Math.min(20, Number(parsed.imsakOffsetMinutes) || DEFAULT_RAMADAN_STATE.imsakOffsetMinutes)
    ),
    imsakiyahStartDateIso:
      typeof parsed.imsakiyahStartDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.imsakiyahStartDateIso)
        ? parsed.imsakiyahStartDateIso
        : todayIsoLocal(),
    dayLogs: isPlainObject(parsed.dayLogs) ? (parsed.dayLogs as Record<number, RamadanDayLog>) : {},
    khatmah: {
      targetCount,
      completedJuz: Array.isArray(khatmahRaw.completedJuz)
        ? Array.from(
            new Set(
              khatmahRaw.completedJuz
                .map((n) => Number(n))
                .filter((n) => Number.isInteger(n) && n >= 1 && n <= 30)
            )
          ).sort((a, b) => a - b)
        : [],
      extraPagesRead: Math.max(0, Math.min(604 * targetCount, Number(khatmahRaw.extraPagesRead) || 0)),
    },
    taraweehTarget,
    qadrCounterTotal: Math.max(0, Number(parsed.qadrCounterTotal) || 0),
    qadrCounterTarget,
    qadrOddNightsDone: Array.isArray(parsed.qadrOddNightsDone)
      ? parsed.qadrOddNightsDone
          .map((n) => Number(n))
          .filter((n) => [21, 23, 25, 27, 29].includes(n))
      : [],
    favDuaIds: Array.isArray(parsed.favDuaIds)
      ? parsed.favDuaIds.filter((id): id is string => typeof id === 'string')
      : [],
    zakatFitr: {
      membersCount: Math.max(1, Math.min(50, Number(zakatRaw.membersCount) || 4)),
      currencyCode:
        typeof zakatRaw.currencyCode === 'string' && zakatRaw.currencyCode.length <= 6
          ? zakatRaw.currencyCode
          : 'DZD',
      unitAmount: Math.max(0, Number(zakatRaw.unitAmount) || 0),
      paid: Boolean(zakatRaw.paid),
    },
    missedFasts: {
      missedDays: Math.max(0, Math.min(60, Number(missedRaw.missedDays) || 0)),
      madeUpDays: Math.max(0, Math.min(60, Number(missedRaw.madeUpDays) || 0)),
      fidyahDays: Math.max(0, Math.min(60, Number(missedRaw.fidyahDays) || 0)),
    },
    sadaqahDays: Array.isArray(parsed.sadaqahDays)
      ? Array.from(
          new Set(
            parsed.sadaqahDays
              .map((n) => Number(n))
              .filter((n) => Number.isInteger(n) && n >= 1 && n <= 30)
          )
        ).sort((a, b) => a - b)
      : [],
    lastTenChecklistDone: Array.isArray(parsed.lastTenChecklistDone)
      ? parsed.lastTenChecklistDone.filter((id): id is string => typeof id === 'string')
      : [],
    hydrationByDay,
    reflectionsByDay,
    familyMembers,
    sadaqahLedger,
    shawwalFastedDays: Array.isArray(parsed.shawwalFastedDays)
      ? Array.from(
          new Set(
            parsed.shawwalFastedDays
              .map((n) => Number(n))
              .filter((n) => Number.isInteger(n) && n >= 1 && n <= 6)
          )
        ).sort((a, b) => a - b)
      : [],
    eidChecklistDone: Array.isArray(parsed.eidChecklistDone)
      ? Array.from(new Set(parsed.eidChecklistDone.filter((id): id is string => typeof id === 'string')))
      : [],
    preIftarAlertMinutes,
    iftarAudioMode,
    completedChallengeDays: Array.isArray(parsed.completedChallengeDays)
      ? Array.from(
          new Set(
            parsed.completedChallengeDays
              .map((n) => Number(n))
              .filter((n) => Number.isInteger(n) && n >= 1 && n <= 30)
          )
        ).sort((a, b) => a - b)
      : [],
    itikafCompletedBlocks: Array.isArray(parsed.itikafCompletedBlocks)
      ? Array.from(
          new Set(parsed.itikafCompletedBlocks.filter((id): id is string => typeof id === 'string' && id.length <= 48))
        )
      : [],
    itikafFocusMinutesTotal: Math.max(0, Math.min(10_000, Math.round(Number(parsed.itikafFocusMinutesTotal) || 0))),
    tasbihCountsByPreset,
    tasbihActivePresetId:
      typeof parsed.tasbihActivePresetId === 'string' && parsed.tasbihActivePresetId.length <= 40
        ? parsed.tasbihActivePresetId
        : 'qadr_dua',
    suhoorAlertEnabled:
      typeof parsed.suhoorAlertEnabled === 'boolean' ? parsed.suhoorAlertEnabled : true,
  };
}

export function loadRamadanState(): RamadanEditionState {
  if (typeof window === 'undefined') {
    return {
      ...DEFAULT_RAMADAN_STATE,
      imsakiyahStartDateIso: todayIsoLocal(),
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_RAMADAN_STATE);
    if (!raw) {
      return {
        ...DEFAULT_RAMADAN_STATE,
        imsakiyahStartDateIso: todayIsoLocal(),
      };
    }
    const sanitized = sanitizeRamadanState(JSON.parse(raw));
    if (!sanitized) {
      return {
        ...DEFAULT_RAMADAN_STATE,
        imsakiyahStartDateIso: todayIsoLocal(),
      };
    }
    return sanitized;
  } catch {
    return {
      ...DEFAULT_RAMADAN_STATE,
      imsakiyahStartDateIso: todayIsoLocal(),
    };
  }
}

export function saveRamadanState(state: RamadanEditionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_RAMADAN_STATE, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function computeZakatFitrTotal(membersCount: number, unitAmount: number): number {
  const safeMembers = Math.max(0, Number.isFinite(membersCount) ? membersCount : 0);
  const safeUnit = Math.max(0, Number.isFinite(unitAmount) ? unitAmount : 0);
  return Math.round(safeMembers * safeUnit * 100) / 100;
}

export function computeRamadanStats(state: RamadanEditionState): RamadanComputedStats {
  let daysFasted = 0;
  let suhoorDays = 0;
  let totalChecklistPoints = 0;
  let totalTaraweehRakahs = 0;
  let taraweehNights = 0;
  const sadaqahSet = new Set<number>(state.sadaqahDays || []);

  for (let day = 1; day <= 30; day += 1) {
    const log = state.dayLogs?.[day];
    if (!log) continue;
    const completed = Array.isArray(log.completedItems) ? log.completedItems : [];
    if (completed.includes('fasting')) daysFasted += 1;
    if (completed.includes('suhoor')) suhoorDays += 1;
    if (completed.includes('sadaqah')) sadaqahSet.add(day);
    for (const id of completed) {
      totalChecklistPoints += CHECKLIST_POINTS_MAP.get(id) ?? 0;
    }
    const rakahs = Math.max(0, Number(log.taraweehRakahs) || 0);
    if (rakahs > 0) {
      totalTaraweehRakahs += rakahs;
      taraweehNights += 1;
    }
  }

  const completedJuzCount = Array.isArray(state.khatmah?.completedJuz)
    ? state.khatmah.completedJuz.length
    : 0;
  const sadaqahDaysCount = sadaqahSet.size;
  const qadrCounterTotal = Math.max(0, Number(state.qadrCounterTotal) || 0);

  const unlockedBadgeIds: string[] = [];
  if (daysFasted >= 1) unlockedBadgeIds.push('first_fast');
  if (suhoorDays >= 5) unlockedBadgeIds.push('suhoor_keeper');
  if (completedJuzCount >= 7) unlockedBadgeIds.push('quran_7');
  if (completedJuzCount >= 30) unlockedBadgeIds.push('khatmah_master');
  if (totalTaraweehRakahs >= 40) unlockedBadgeIds.push('taraweeh_knight');
  if (qadrCounterTotal >= 100) unlockedBadgeIds.push('qadr_seeker');
  if (sadaqahDaysCount >= 5) unlockedBadgeIds.push('sadaqah_giver');
  if (totalChecklistPoints >= 500) unlockedBadgeIds.push('ramadan_champion');

  // New v7.13.0 badges
  let longestStreak = 0;
  let running = 0;
  for (let day = 1; day <= 30; day += 1) {
    const completed = state.dayLogs?.[day]?.completedItems ?? [];
    if (Array.isArray(completed) && completed.includes('fasting')) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }
  if (longestStreak >= 7) unlockedBadgeIds.push('streak_7');

  const hydrationGoalDays = Object.values(state.hydrationByDay || {}).filter(
    (cups) => Number(cups) >= 8
  ).length;
  if (hydrationGoalDays >= 5) unlockedBadgeIds.push('hydration_master');

  const writtenReflectionsCount = Object.values(state.reflectionsByDay || {}).filter(
    (r) => r && (r.gratitude.trim() || r.duaList.trim() || r.lesson.trim())
  ).length;
  if (writtenReflectionsCount >= 5) unlockedBadgeIds.push('reflection_scribe');

  if ((state.shawwalFastedDays || []).length >= 6) unlockedBadgeIds.push('shawwal_planner');

  // v7.14.0 badges
  const completedChallengesCount = Array.isArray(state.completedChallengeDays)
    ? state.completedChallengeDays.length
    : 0;
  if (completedChallengesCount >= 10) unlockedBadgeIds.push('challenge_hero');

  const itikafFocusMinutesTotal = Math.max(0, Number(state.itikafFocusMinutesTotal) || 0);
  const itikafBlocksDone = Array.isArray(state.itikafCompletedBlocks)
    ? state.itikafCompletedBlocks.length
    : 0;
  if (itikafBlocksDone >= 4 || itikafFocusMinutesTotal >= 30) {
    unlockedBadgeIds.push('itikaf_guardian');
  }

  const totalRamadanTasbih = Object.values(state.tasbihCountsByPreset || {}).reduce(
    (sum, n) => sum + Math.max(0, Number(n) || 0),
    0
  );
  if (totalRamadanTasbih >= 500) unlockedBadgeIds.push('tasbih_crescent');

  return {
    daysFasted,
    suhoorDays,
    sadaqahDaysCount,
    totalChecklistPoints,
    completedJuzCount,
    totalTaraweehRakahs,
    taraweehNights,
    qadrCounterTotal,
    completedChallengesCount,
    totalRamadanTasbih,
    itikafFocusMinutesTotal,
    unlockedBadgeIds,
  };
}

export function computeRamadanImsakiyah30Days(params: {
  startDate: Date;
  latitude: number;
  longitude: number;
  altitudeMeters?: number | null;
  cityAr: string;
  timeZone?: string;
  method: CalculationMethodId;
  madhab: MadhabId;
  highLatitudeRule: HighLatitudeRuleId;
  adjustments?: Partial<PrayerMinuteAdjustments>;
  precisionConfig?: Partial<PrayerPrecisionConfig>;
  imsakOffsetMinutes?: number;
  locale?: string;
}): ImsakiyahDayRow[] {
  const rows: ImsakiyahDayRow[] = [];
  const offsetMin = Math.max(5, Math.min(20, params.imsakOffsetMinutes ?? 10));
  const loc = params.locale === 'fr' ? 'fr-FR' : params.locale === 'en' ? 'en-US' : 'ar';

  const baseYear = params.startDate.getFullYear();
  const baseMonth = params.startDate.getMonth();
  const baseDay = params.startDate.getDate();

  for (let i = 0; i < 30; i += 1) {
    const dayDate = new Date(baseYear, baseMonth, baseDay + i, 12, 0, 0, 0);
    const snap = computePrayerSnapshot({
      now: dayDate,
      latitude: params.latitude,
      longitude: params.longitude,
      altitudeMeters: params.altitudeMeters,
      cityAr: params.cityAr,
      timeZone: params.timeZone,
      method: params.method,
      madhab: params.madhab,
      highLatitudeRule: params.highLatitudeRule,
      adjustments: params.adjustments,
      precisionConfig: params.precisionConfig,
      customFastingActive: true,
    });

    const imsakDate = new Date(snap.prayers.fajr.getTime() - offsetMin * 60_000);
    const fastingMs = Math.max(0, snap.prayers.maghrib.getTime() - snap.prayers.fajr.getTime());
    const fastingDurationMinutes = Math.round(fastingMs / 60_000);
    const hrs = Math.floor(fastingDurationMinutes / 60);
    const mins = fastingDurationMinutes % 60;
    const dayNumber = i + 1;

    let weekdayLabel = '';
    try {
      weekdayLabel = new Intl.DateTimeFormat(loc, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(dayDate);
    } catch {
      weekdayLabel = todayIsoLocal(dayDate);
    }

    rows.push({
      day: dayNumber,
      dateIso: todayIsoLocal(dayDate),
      weekdayLabel,
      imsakTime: formatClockAr(imsakDate, params.timeZone, false),
      fajrTime: formatClockAr(snap.prayers.fajr, params.timeZone, false),
      sunriseTime: formatClockAr(snap.prayers.sunrise, params.timeZone, false),
      dhuhrTime: formatClockAr(snap.prayers.dhuhr, params.timeZone, false),
      asrTime: formatClockAr(snap.prayers.asr, params.timeZone, false),
      maghribTime: formatClockAr(snap.prayers.maghrib, params.timeZone, false),
      ishaTime: formatClockAr(snap.prayers.isha, params.timeZone, false),
      fastingDurationMinutes,
      fastingDurationLabel: `${hrs}h ${String(mins).padStart(2, '0')}m`,
      isOddLastTen: dayNumber >= 21 && dayNumber % 2 === 1,
    });
  }

  return rows;
}

export function renderRamadanGreetingCardDataUrl(options: {
  templateId: string;
  greetingAr: string;
  subtitle: string;
  senderName: string;
  recipientName: string;
  aspectRatio?: 'square' | 'story';
}): string | null {
  if (typeof document === 'undefined') return null;
  const template =
    RAMADAN_CARD_TEMPLATES.find((t) => t.id === options.templateId) ?? RAMADAN_CARD_TEMPLATES[0];

  const isStory = options.aspectRatio === 'story';
  const width = 1080;
  const height = isStory ? 1920 : 1080;
  const yOffset = isStory ? 330 : 0;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background rich gradient
  const grad = ctx.createRadialGradient(width * 0.5, height * 0.25, 40, width * 0.5, height * 0.5, height * 0.85);
  grad.addColorStop(0, template.bgMid);
  grad.addColorStop(0.55, template.bgStart);
  grad.addColorStop(1, template.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric Islamic rosette watermark
  ctx.save();
  ctx.translate(width / 2, height * 0.52);
  ctx.strokeStyle = `${template.accent}18`;
  ctx.lineWidth = 2;
  const rosetteR = isStory ? 390 : 320;
  for (let i = 0; i < 12; i += 1) {
    ctx.rotate(Math.PI / 6);
    ctx.strokeRect(-rosetteR * 0.5, -rosetteR * 0.5, rosetteR, rosetteR);
  }
  ctx.restore();

  // Subtle decorative stars
  ctx.save();
  const starCount = isStory ? 64 : 42;
  for (let i = 0; i < starCount; i += 1) {
    const x = ((i * 197 + 73) % (width - 120)) + 60;
    const y = ((i * 131 + 41) % Math.round(height * 0.68)) + 40;
    const r = (i % 3) + 1.2;
    ctx.fillStyle = i % 4 === 0 ? template.accent : 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Double geometric golden border
  ctx.strokeStyle = template.accent;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, width - 96, height - 96);
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  ctx.strokeRect(66, 66, width - 132, height - 132);
  ctx.globalAlpha = 1;

  // Corner diamonds
  const corners: Array<[number, number]> = [
    [48, 48],
    [width - 48, 48],
    [48, height - 48],
    [width - 48, height - 48],
  ];
  for (const [cx, cy] of corners) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = template.accent;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.restore();
  }

  // Soft glow halo behind crescent
  const haloY = 270 + yOffset;
  const halo = ctx.createRadialGradient(width / 2, haloY, 20, width / 2, haloY, 210);
  halo.addColorStop(0, `${template.accent}44`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(width / 2, haloY, 210, 0, Math.PI * 2);
  ctx.fill();

  // Crescent Moon
  ctx.save();
  ctx.fillStyle = template.accent;
  ctx.beginPath();
  ctx.arc(width / 2, haloY, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = template.bgMid;
  ctx.beginPath();
  ctx.arc(width / 2 + 28, haloY - 20, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Side hanging lantern silhouettes
  const drawLantern = (lx: number, ly: number, scale: number) => {
    ctx.save();
    ctx.strokeStyle = `${template.accent}88`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, 48);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.translate(lx, ly);
    ctx.scale(scale, scale);
    ctx.fillStyle = template.accent;
    ctx.beginPath();
    ctx.moveTo(-18, 12);
    ctx.quadraticCurveTo(0, -12, 18, 12);
    ctx.lineTo(24, 56);
    ctx.lineTo(-24, 56);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff9db';
    ctx.globalAlpha = 0.78;
    ctx.fillRect(-10, 20, 20, 28);
    ctx.restore();
  };
  drawLantern(190, 155 + (isStory ? 120 : 0), 1.05);
  drawLantern(width - 190, 175 + (isStory ? 140 : 0), 0.92);

  // Typography
  ctx.textAlign = 'center';
  ctx.direction = 'rtl';

  // Recipient line
  const recipient = options.recipientName.trim();
  if (recipient) {
    ctx.fillStyle = template.accent;
    ctx.font = '700 34px Cairo, Amiri, sans-serif';
    ctx.fillText(`إلى: ${recipient}`, width / 2, 460 + yOffset);
  }

  // Main Arabic Greeting (word-wrapped)
  ctx.fillStyle = template.textColor;
  ctx.font = '700 58px Amiri, Cairo, serif';
  const words = (options.greetingAr || 'رمضان كريم').trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > width - 200) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineHeight = 84;
  const startY = (recipient ? 560 : 535) + yOffset;
  lines.slice(0, 4).forEach((line, idx) => {
    ctx.fillText(line, width / 2, startY + idx * lineHeight);
  });

  // Subtitle / Dua
  if (options.subtitle.trim()) {
    ctx.fillStyle = `${template.textColor}cc`;
    ctx.font = '600 30px Cairo, sans-serif';
    ctx.fillText(options.subtitle.trim(), width / 2, 825 + yOffset);
  }

  // Divider line
  const footerBase = height - 195;
  ctx.strokeStyle = `${template.accent}66`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width * 0.3, footerBase);
  ctx.lineTo(width * 0.7, footerBase);
  ctx.stroke();

  // Sender & Brand footer
  const sender = options.senderName.trim();
  ctx.fillStyle = template.accent;
  ctx.font = '700 30px Cairo, sans-serif';
  ctx.fillText(sender ? `مع أطيب الدعوات — ${sender}` : 'مع أطيب الدعوات والبركات', width / 2, footerBase + 53);

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 22px Cairo, sans-serif';
  ctx.fillText('مِشكاة • رفيقك الروحي', width / 2, footerBase + 105);

  return canvas.toDataURL('image/png');
}

// ============================================================================
// v7.13.0 Ultra Ramadan Pure Engines
// ============================================================================

export interface FastingJourneyPhaseResult {
  phaseId: RamadanFastingPhaseId;
  progressPct: number;
  elapsedMinutes: number;
  totalMinutes: number;
  minutesToMaghrib: number;
  isGoldenPreIftarWindow: boolean;
}

export function computeFastingJourneyPhase(params: {
  isFastingWindow: boolean;
  fajrMs: number;
  maghribMs: number;
  nowMs: number;
}): FastingJourneyPhaseResult {
  const { isFastingWindow, fajrMs, maghribMs, nowMs } = params;
  const totalMinutes = Math.max(1, Math.round((maghribMs - fajrMs) / 60_000));

  if (isFastingWindow) {
    const elapsedMs = Math.max(0, nowMs - fajrMs);
    const elapsedMinutes = Math.min(totalMinutes, Math.round(elapsedMs / 60_000));
    const minutesToMaghrib = Math.max(0, Math.round((maghribMs - nowMs) / 60_000));
    const progressPct = Math.max(0, Math.min(100, Math.round((elapsedMinutes / totalMinutes) * 100)));
    const isGoldenPreIftarWindow = minutesToMaghrib <= 60;

    let phaseId: RamadanFastingPhaseId = 'morning';
    if (isGoldenPreIftarWindow) {
      phaseId = 'golden_pre_iftar';
    } else if (progressPct >= 30) {
      phaseId = 'midday_clarity';
    }

    return {
      phaseId,
      progressPct,
      elapsedMinutes,
      totalMinutes,
      minutesToMaghrib,
      isGoldenPreIftarWindow,
    };
  }

  // Outside fasting window: distinguish iftar gratitude, night qiyam, or suhoor
  const msSinceMaghrib = nowMs - maghribMs;
  const msToFajr = fajrMs > nowMs ? fajrMs - nowMs : fajrMs + 86_400_000 - nowMs;
  const minutesToFajr = Math.round(msToFajr / 60_000);

  let phaseId: RamadanFastingPhaseId = 'night_qiyam';
  if (msSinceMaghrib >= 0 && msSinceMaghrib <= 60 * 60_000) {
    phaseId = 'iftar_gratitude';
  } else if (minutesToFajr <= 90) {
    phaseId = 'suhoor';
  }

  return {
    phaseId,
    progressPct: 100,
    elapsedMinutes: totalMinutes,
    totalMinutes,
    minutesToMaghrib: 0,
    isGoldenPreIftarWindow: false,
  };
}

export interface KhatmahPacingPlan {
  totalTargetPages: number;
  pagesRead: number;
  pagesRemaining: number;
  percentComplete: number;
  daysRemaining: number;
  pagesPerDayNeeded: number;
  pagesPerPrayerNeeded: number;
  expectedPagesByToday: number;
  deltaPages: number;
  status: 'ahead' | 'on_track' | 'behind';
  projectedCompletionDay: number;
}

export function computeKhatmahPacingPlan(
  khatmah: RamadanKhatmahState,
  currentRamadanDay: number
): KhatmahPacingPlan {
  const safeDay = Math.max(1, Math.min(30, Math.round(currentRamadanDay || 1)));
  const totalTargetPages = 604 * Math.max(1, khatmah.targetCount || 1);
  const juzPages = Math.round(((khatmah.completedJuz?.length || 0) / 30) * 604);
  const pagesRead = Math.min(totalTargetPages, Math.max(0, juzPages + (khatmah.extraPagesRead || 0)));
  const pagesRemaining = Math.max(0, totalTargetPages - pagesRead);
  const percentComplete = Math.max(0, Math.min(100, Math.round((pagesRead / totalTargetPages) * 100)));
  const daysRemaining = Math.max(1, 30 - safeDay + 1);
  const pagesPerDayNeeded = pagesRemaining === 0 ? 0 : Math.ceil(pagesRemaining / daysRemaining);
  const pagesPerPrayerNeeded = pagesRemaining === 0 ? 0 : Math.ceil(pagesPerDayNeeded / 5);
  const expectedPagesByToday = Math.round((totalTargetPages / 30) * safeDay);
  const deltaPages = pagesRead - expectedPagesByToday;

  const status: 'ahead' | 'on_track' | 'behind' =
    deltaPages >= 10 ? 'ahead' : deltaPages <= -15 ? 'behind' : 'on_track';

  const pacePerDay = pagesRead > 0 ? pagesRead / safeDay : totalTargetPages / 30;
  const projectedCompletionDay =
    pagesRemaining === 0
      ? safeDay
      : Math.min(60, Math.max(safeDay, Math.ceil(totalTargetPages / Math.max(1, pacePerDay))));

  return {
    totalTargetPages,
    pagesRead,
    pagesRemaining,
    percentComplete,
    daysRemaining,
    pagesPerDayNeeded,
    pagesPerPrayerNeeded,
    expectedPagesByToday,
    deltaPages,
    status,
    projectedCompletionDay,
  };
}

export interface RamadanHeatmapCell {
  day: number;
  checklistCount: number;
  points: number;
  level: 0 | 1 | 2 | 3 | 4;
  fasted: boolean;
  taraweehRakahs: number;
  hydrationCups: number;
  hasReflection: boolean;
}

export interface RamadanAnalyticsResult {
  currentFastingStreak: number;
  longestFastingStreak: number;
  heatmap: RamadanHeatmapCell[];
  categoryScores: {
    fasting: number;
    quran: number;
    qiyam: number;
    sadaqah: number;
    adhkar: number;
    suhoor: number;
  };
  rank: {
    level: number;
    emoji: string;
    titleAr: string;
    titleFr: string;
    titleEn: string;
    nextRankPoints: number | null;
    progressPct: number;
  };
  totalHydrationCups: number;
  totalReflections: number;
  totalSadaqahAmount: number;
}

export function computeRamadanAnalytics(state: RamadanEditionState): RamadanAnalyticsResult {
  const heatmap: RamadanHeatmapCell[] = [];
  let longestFastingStreak = 0;
  let runningStreak = 0;
  let lastFastedStreak = 0;

  let quranDays = 0;
  let adhkarDays = 0;
  let fastingDays = 0;
  let suhoorDays = 0;
  let qiyamDays = 0;
  const sadaqahSet = new Set<number>(state.sadaqahDays || []);
  let totalPoints = 0;

  for (let day = 1; day <= 30; day += 1) {
    const log = state.dayLogs?.[day];
    const items = Array.isArray(log?.completedItems) ? log.completedItems : [];
    const fasted = items.includes('fasting');
    const taraweehRakahs = Math.max(0, Number(log?.taraweehRakahs) || 0);
    const hydrationCups = Math.max(0, Number(state.hydrationByDay?.[day]) || 0);
    const refl = state.reflectionsByDay?.[day];
    const hasReflection = Boolean(
      refl && (refl.gratitude.trim() || refl.duaList.trim() || refl.lesson.trim())
    );

    let dayPoints = 0;
    for (const id of items) {
      dayPoints += CHECKLIST_POINTS_MAP.get(id) ?? 0;
    }
    totalPoints += dayPoints;

    if (fasted) {
      fastingDays += 1;
      runningStreak += 1;
      if (runningStreak > longestFastingStreak) longestFastingStreak = runningStreak;
      lastFastedStreak = runningStreak;
    } else {
      runningStreak = 0;
    }

    if (items.includes('suhoor')) suhoorDays += 1;
    if (items.includes('quran_juz')) quranDays += 1;
    if (items.includes('adhkar')) adhkarDays += 1;
    if (items.includes('sadaqah')) sadaqahSet.add(day);
    if (taraweehRakahs > 0 || items.includes('taraweeh') || items.includes('qiyam_witr')) {
      qiyamDays += 1;
    }

    const level: 0 | 1 | 2 | 3 | 4 =
      items.length === 0
        ? 0
        : items.length <= 2
          ? 1
          : items.length <= 4
            ? 2
            : items.length <= 6
              ? 3
              : 4;

    heatmap.push({
      day,
      checklistCount: items.length,
      points: dayPoints,
      level,
      fasted,
      taraweehRakahs,
      hydrationCups,
      hasReflection,
    });
  }

  // Add bonus XP from juz, challenges, itikaf, tasbih, qadr dhikr
  const challengeCount = Array.isArray(state.completedChallengeDays)
    ? state.completedChallengeDays.length
    : 0;
  const crescentTasbihTotal = Object.values(state.tasbihCountsByPreset || {}).reduce(
    (sum, n) => sum + Math.max(0, Number(n) || 0),
    0
  );
  const totalXP =
    totalPoints +
    (state.khatmah?.completedJuz?.length || 0) * 15 +
    challengeCount * 40 +
    Math.min(400, Math.floor((state.itikafFocusMinutesTotal || 0) / 15) * 20) +
    Math.min(400, Math.floor(crescentTasbihTotal / 33) * 10) +
    Math.min(500, Math.floor((state.qadrCounterTotal || 0) / 10) * 5);

  let currentRank = RAMADAN_SPIRITUAL_RANKS[0];
  let nextRankPoints: number | null = null;
  for (let i = 0; i < RAMADAN_SPIRITUAL_RANKS.length; i += 1) {
    if (totalXP >= RAMADAN_SPIRITUAL_RANKS[i].minPoints) {
      currentRank = RAMADAN_SPIRITUAL_RANKS[i];
      nextRankPoints = RAMADAN_SPIRITUAL_RANKS[i + 1]?.minPoints ?? null;
    }
  }
  const rankProgressPct =
    nextRankPoints === null
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((totalXP - currentRank.minPoints) /
                Math.max(1, nextRankPoints - currentRank.minPoints)) *
                100
            )
          )
        );

  const totalHydrationCups = Object.values(state.hydrationByDay || {}).reduce(
    (sum, v) => sum + (Number(v) || 0),
    0
  );
  const totalReflections = Object.values(state.reflectionsByDay || {}).filter(
    (r) => r && (r.gratitude.trim() || r.duaList.trim() || r.lesson.trim())
  ).length;
  const totalSadaqahAmount = Math.round(
    (state.sadaqahLedger || []).reduce((sum, e) => sum + (Number(e.amount) || 0), 0) * 100
  ) / 100;

  return {
    currentFastingStreak: lastFastedStreak,
    longestFastingStreak,
    heatmap,
    categoryScores: {
      fasting: Math.min(100, Math.round((fastingDays / 30) * 100)),
      quran: Math.min(100, Math.round((Math.max(quranDays, state.khatmah?.completedJuz?.length || 0) / 30) * 100)),
      qiyam: Math.min(100, Math.round((qiyamDays / 30) * 100)),
      sadaqah: Math.min(100, Math.round((sadaqahSet.size / 30) * 100)),
      adhkar: Math.min(100, Math.round((adhkarDays / 30) * 100)),
      suhoor: Math.min(100, Math.round((suhoorDays / 30) * 100)),
    },
    rank: {
      level: currentRank.level,
      emoji: currentRank.emoji,
      titleAr: currentRank.titleAr,
      titleFr: currentRank.titleFr,
      titleEn: currentRank.titleEn,
      nextRankPoints,
      progressPct: rankProgressPct,
    },
    totalHydrationCups,
    totalReflections,
    totalSadaqahAmount,
  };
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function generateImsakiyahCsv(rows: ImsakiyahDayRow[], cityAr: string): string {
  const header = ['City', 'Day', 'Date', 'Weekday', 'Imsak', 'Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Iftar (Maghrib)', 'Isha', 'Fasting Duration', 'Odd Last 10'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [
        escapeCsvCell(cityAr),
        r.day,
        r.dateIso,
        escapeCsvCell(r.weekdayLabel),
        escapeCsvCell(r.imsakTime),
        escapeCsvCell(r.fajrTime),
        escapeCsvCell(r.sunriseTime),
        escapeCsvCell(r.dhuhrTime),
        escapeCsvCell(r.asrTime),
        escapeCsvCell(r.maghribTime),
        escapeCsvCell(r.ishaTime),
        escapeCsvCell(r.fastingDurationLabel),
        r.isOddLastTen ? 'Yes' : 'No',
      ].join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

function parseHhMm(label: string): { h: number; m: number } {
  const match = String(label || '').match(/(\d{1,2}):(\d{2})/);
  if (!match) return { h: 5, m: 0 };
  return {
    h: Math.max(0, Math.min(23, Number(match[1]))),
    m: Math.max(0, Math.min(59, Number(match[2]))),
  };
}

function toIcsDateTime(dateIso: string, hhmm: string): string {
  const cleanDate = dateIso.replace(/-/g, '');
  const { h, m } = parseHhMm(hhmm);
  return `${cleanDate}T${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}00`;
}

export function generateImsakiyahIcs(rows: ImsakiyahDayRow[], cityAr: string): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mishkah//Ramadan Imsakiyah//AR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:Mishkah Ramadan Imsakiyah - ${cityAr}`,
  ];

  for (const r of rows) {
    const imsakStamp = toIcsDateTime(r.dateIso, r.imsakTime);
    const iftarStamp = toIcsDateTime(r.dateIso, r.maghribTime);
    lines.push(
      'BEGIN:VEVENT',
      `UID:mishkah-ramadan-imsak-${r.dateIso}-d${r.day}@mishkah.app`,
      `DTSTART:${imsakStamp}`,
      `DTEND:${imsakStamp}`,
      `SUMMARY:🌙 إمساك يوم ${r.day} رمضان (${r.imsakTime})`,
      `DESCRIPTION:وقت الإمساك في ${cityAr} • الفجر: ${r.fajrTime}`,
      'END:VEVENT',
      'BEGIN:VEVENT',
      `UID:mishkah-ramadan-iftar-${r.dateIso}-d${r.day}@mishkah.app`,
      `DTSTART:${iftarStamp}`,
      `DTEND:${iftarStamp}`,
      `SUMMARY:🌴 إفطار يوم ${r.day} رمضان (${r.maghribTime})`,
      `DESCRIPTION:وقت الإفطار والمغرب في ${cityAr} • مدة الصيام: ${r.fastingDurationLabel}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function renderImsakiyahPosterDataUrl(
  rows: ImsakiyahDayRow[],
  cityAr: string,
  themePreset: RamadanThemePreset
): string | null {
  if (typeof document === 'undefined' || !rows.length) return null;

  const palettes: Record<RamadanThemePreset, { bg1: string; bg2: string; accent: string; rowAlt: string }> = {
    'royal-gold': { bg1: '#1c1306', bg2: '#0b0803', accent: '#fbbf24', rowAlt: 'rgba(251,191,36,0.08)' },
    'emerald-lantern': { bg1: '#05221a', bg2: '#02110c', accent: '#34d399', rowAlt: 'rgba(52,211,153,0.08)' },
    'laylatul-qadr': { bg1: '#110b2e', bg2: '#060414', accent: '#c4b5fd', rowAlt: 'rgba(196,181,253,0.09)' },
    'makkah-marble': { bg1: '#1d1914', bg2: '#0d0b09', accent: '#fde68a', rowAlt: 'rgba(253,230,138,0.08)' },
    'andalus-sapphire': { bg1: '#071b34', bg2: '#030c18', accent: '#38bdf8', rowAlt: 'rgba(56,189,248,0.09)' },
    'madinah-noor': { bg1: '#05221e', bg2: '#021210', accent: '#2dd4bf', rowAlt: 'rgba(45,212,191,0.08)' },
    'aqsa-amber': { bg1: '#211405', bg2: '#0d0802', accent: '#f59e0b', rowAlt: 'rgba(245,158,11,0.09)' },
    'fajr-velvet': { bg1: '#1d0d27', bg2: '#0b0410', accent: '#f472b6', rowAlt: 'rgba(244,114,182,0.09)' },
  };
  const p = palettes[themePreset] ?? palettes['royal-gold'];

  const width = 1200;
  const height = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, p.bg1);
  grad.addColorStop(1, p.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  ctx.textAlign = 'center';
  ctx.direction = 'rtl';
  ctx.fillStyle = p.accent;
  ctx.font = '700 46px Amiri, Cairo, serif';
  ctx.fillText(`إمساكية رمضان المبارك — ${cityAr}`, width / 2, 108);

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '600 22px Cairo, sans-serif';
  ctx.fillText('مِشكاة • حساب فلكي دقيق لـ 30 يوماً', width / 2, 148);

  // Table header
  const colX = [1080, 960, 820, 690, 560, 425, 290, 140];
  const headers = ['اليوم', 'التاريخ', 'الإمساك', 'الفجر', 'الظهر', 'العصر', 'المغرب', 'الصيام'];
  const headerY = 205;
  ctx.fillStyle = `${p.accent}28`;
  ctx.fillRect(58, headerY - 30, width - 116, 44);
  ctx.fillStyle = p.accent;
  ctx.font = '700 20px Cairo, sans-serif';
  headers.forEach((h, i) => ctx.fillText(h, colX[i], headerY));

  const rowH = 42;
  rows.slice(0, 30).forEach((r, idx) => {
    const y = headerY + 42 + idx * rowH;
    if (r.isOddLastTen) {
      ctx.fillStyle = `${p.accent}22`;
      ctx.fillRect(58, y - 27, width - 116, rowH);
    } else if (idx % 2 === 1) {
      ctx.fillStyle = p.rowAlt;
      ctx.fillRect(58, y - 27, width - 116, rowH);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = r.isOddLastTen ? '700 18px Cairo, sans-serif' : '500 18px Cairo, sans-serif';
    const cells = [
      `${r.day}${r.isOddLastTen ? ' ★' : ''}`,
      r.dateIso.slice(5),
      r.imsakTime,
      r.fajrTime,
      r.dhuhrTime,
      r.asrTime,
      r.maghribTime,
      r.fastingDurationLabel,
    ];
    cells.forEach((val, ci) => {
      ctx.fillStyle = ci === 2 || ci === 6 ? p.accent : 'rgba(255,255,255,0.9)';
      ctx.fillText(val, colX[ci], y);
    });
  });

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 18px Cairo, sans-serif';
  ctx.fillText('★ الليالي الوترية من العشر الأواخر (تحرّوا ليلة القدر) • mishkah.app', width / 2, 1540);

  return canvas.toDataURL('image/png');
}

export function exportRamadanStateJson(state: RamadanEditionState): string {
  return JSON.stringify(
    {
      format: 'mishkah-ramadan-backup',
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2
  );
}

export function parseRamadanStateJson(raw: string): RamadanEditionState | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    const candidate =
      parsed.format === 'mishkah-ramadan-backup' && isPlainObject(parsed.state)
        ? parsed.state
        : parsed;
    return sanitizeRamadanState(candidate);
  } catch {
    return null;
  }
}

// ============================================================================
// v7.14.0 Night Thirds Radar & 9:16 Ramadan Story Card Canvas Generator
// ============================================================================

export interface RamadanNightThirdsResult {
  nightDurationMinutes: number;
  firstThirdEndMs: number;
  midnightMs: number;
  lastThirdStartMs: number;
  isNightNow: boolean;
  isLastThirdNow: boolean;
  nightProgressPct: number;
}

/**
 * Computes Islamic night boundaries (First Third, Midnight, Last Third)
 * strictly between Maghrib and the next Fajr.
 */
export function computeRamadanNightThirds(params: {
  maghribMs: number;
  nextFajrMs: number;
  nowMs: number;
}): RamadanNightThirdsResult {
  const dayMs = 24 * 60 * 60 * 1000;
  const start = Number.isFinite(params.maghribMs) ? params.maghribMs : params.nowMs;
  let end = Number.isFinite(params.nextFajrMs) ? params.nextFajrMs : start + 10 * 60 * 60 * 1000;

  while (end <= start) {
    end += dayMs;
  }
  const durationMs = end - start;
  const firstThirdEndMs = Math.round(start + durationMs / 3);
  const midnightMs = Math.round(start + durationMs / 2);
  const lastThirdStartMs = Math.round(start + (durationMs * 2) / 3);

  const isNightNow = params.nowMs >= start && params.nowMs < end;
  const isLastThirdNow = params.nowMs >= lastThirdStartMs && params.nowMs < end;
  const nightProgressPct = isNightNow
    ? Math.max(0, Math.min(100, Math.round(((params.nowMs - start) / durationMs) * 100)))
    : params.nowMs >= end
      ? 100
      : 0;

  return {
    nightDurationMinutes: Math.round(durationMs / 60_000),
    firstThirdEndMs,
    midnightMs,
    lastThirdStartMs,
    isNightNow,
    isLastThirdNow,
    nightProgressPct,
  };
}

export function renderRamadanStoryCardDataUrl(options: {
  themePreset: RamadanThemePreset;
  userName?: string;
  cityAr: string;
  ramadanDay: number;
  stats: RamadanComputedStats;
  rankTitleAr: string;
  rankEmoji: string;
  fastingStreak: number;
}): string | null {
  if (typeof document === 'undefined') return null;

  const palettes: Record<RamadanThemePreset, { top: string; mid: string; bot: string; accent: string }> = {
    'royal-gold': { top: '#251908', mid: '#120d05', bot: '#060402', accent: '#fbbf24' },
    'emerald-lantern': { top: '#062c21', mid: '#031712', bot: '#010b08', accent: '#34d399' },
    'laylatul-qadr': { top: '#1d1247', mid: '#0d0924', bot: '#050310', accent: '#c4b5fd' },
    'makkah-marble': { top: '#27221b', mid: '#14110e', bot: '#080706', accent: '#fde68a' },
    'andalus-sapphire': { top: '#082545', mid: '#041428', bot: '#020912', accent: '#38bdf8' },
    'madinah-noor': { top: '#07302a', mid: '#031b18', bot: '#010c0a', accent: '#2dd4bf' },
    'aqsa-amber': { top: '#2e1a05', mid: '#180d03', bot: '#0a0501', accent: '#f59e0b' },
    'fajr-velvet': { top: '#2a1236', mid: '#14081b', bot: '#08030b', accent: '#f472b6' },
  };
  const pal = palettes[options.themePreset] ?? palettes['royal-gold'];

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.55, pal.mid);
  grad.addColorStop(1, pal.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, 340, 20, W / 2, 340, 460);
  glow.addColorStop(0, `${pal.accent}44`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 900);

  ctx.strokeStyle = `${pal.accent}99`;
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.strokeStyle = `${pal.accent}33`;
  ctx.lineWidth = 2;
  ctx.strokeRect(66, 66, W - 132, H - 132);

  ctx.save();
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.arc(W / 2, 290, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.top;
  ctx.beginPath();
  ctx.arc(W / 2 + 34, 270, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.direction = 'rtl';

  ctx.fillStyle = pal.accent;
  ctx.font = '700 66px Amiri, Cairo, serif';
  ctx.fillText('إنجازي الرمضاني', W / 2, 490);

  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '600 32px Cairo, sans-serif';
  const subtitle = options.userName
    ? `${options.userName} • اليوم ${options.ramadanDay} رمضان • ${options.cityAr}`
    : `اليوم ${options.ramadanDay} من رمضان المبارك • ${options.cityAr}`;
  ctx.fillText(subtitle, W / 2, 555);

  ctx.fillStyle = `${pal.accent}24`;
  ctx.fillRect(W / 2 - 260, 620, 520, 96);
  ctx.strokeStyle = `${pal.accent}88`;
  ctx.lineWidth = 2;
  ctx.strokeRect(W / 2 - 260, 620, 520, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 38px Cairo, sans-serif';
  ctx.fillText(`${options.rankEmoji}  الرتبة: ${options.rankTitleAr}`, W / 2, 682);

  const cells = [
    { label: 'أيام الصيام', value: `${options.stats.daysFasted} / 30` },
    { label: 'أجزاء الختمة', value: `${options.stats.completedJuzCount} / 30` },
    { label: 'ركعات التراويح', value: `${options.stats.totalTaraweehRakahs}` },
    { label: 'التحديات المنجزة', value: `${options.stats.completedChallengesCount} / 30` },
    { label: 'سلسلة الثبات', value: `${options.fastingStreak} أيام` },
    { label: 'مسبحة الهلال', value: `${options.stats.totalRamadanTasbih}` },
  ];

  const cardW = 430;
  const cardH = 220;
  const startY = 810;
  const gapX = 56;
  const gapY = 44;

  cells.forEach((cell, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = W / 2 - cardW - gapX / 2 + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = `${pal.accent}44`;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cardW, cardH);

    ctx.fillStyle = pal.accent;
    ctx.font = '700 62px Cairo, sans-serif';
    ctx.fillText(cell.value, x + cardW / 2, y + 108);

    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '600 28px Cairo, sans-serif';
    ctx.fillText(cell.label, x + cardW / 2, y + 168);
  });

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '600 30px Amiri, serif';
  ctx.fillText('«تَقَبَّلَ اللَّهُ مِنَّا وَمِنْكُمْ صَالِحَ الْأَعْمَالِ»', W / 2, 1710);

  ctx.fillStyle = pal.accent;
  ctx.font = '700 26px Cairo, sans-serif';
  ctx.fillText('مِشكاة • رفيقك الروحي', W / 2, 1795);

  return canvas.toDataURL('image/png');
}
