import Dexie, { type Table } from 'dexie';
import {
  ALL_SURAHS_META,
  QuranVerse,
  QuranWord,
  SEEDED_VERSES,
  SurahMeta,
} from '@/data/quranSeed';
import { SEEDED_ATHKAR, ThikrItem } from '@/data/athkar';
import type { DailyPrayerCacheRow } from '@/lib/prayerEngine';
import { APP_VERSION } from '@/lib/appVersion';

export interface CachedTadabburEntry {
  cacheKey: string; // e.g., "1:2" or "1:2:w3"
  verseKey: string;
  wordText?: string;
  root: string;
  morphologyAr: string;
  meaningAr: string;
  tafsirMuyassar: string;
  ibnKathirSummary: string;
  asbabAlNuzul: string;
  spiritualReflection: string;
  source: 'ai' | 'offline';
  updatedAt: number;
}

export interface AthkarProgressRecord {
  id: string;
  count: number;
  dateKey?: string;
  updatedAt: number;
}

export interface KhatmahPlanState {
  id: 'active';
  titleAr: string;
  totalPages: number;
  currentPage: number;
  completedPages?: number;
  totalDays: number;
  startDateIso: string;
  missedDaysCount: number;
  lastReadDateIso: string;
  completedLogDates: string[];
}

export interface AppSettingRecord {
  key: string;
  value: unknown;
}

export type BackdropScrimTone = 'auto' | 'dark' | 'light' | 'emerald' | 'gold' | 'indigo';
export type BackdropAnimatedOverlay = 'none' | 'stars' | 'gold-dust' | 'aurora' | 'light-rays';
export type BackdropColorPreset =
  | 'original'
  | 'golden-hour'
  | 'emerald-noor'
  | 'royal-indigo'
  | 'warm-parchment'
  | 'noir-sacred'
  | 'crystal-dawn';

export interface SavedBackdropLook {
  id: string;
  name: string;
  createdAt: number;
  presetId?: string;
  dim: number;
  blur: number;
  atmosphereMix: number;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  vignette: number;
  scrimTone: BackdropScrimTone;
  colorPreset: BackdropColorPreset;
  animatedOverlay: BackdropAnimatedOverlay;
  parallaxStrength: number;
  kenBurns: boolean;
}

export interface CustomBackgroundConfig {
  mode: 'circadian' | 'preset' | 'image';
  presetId?: string;
  imageDataUrl: string | null;
  /** True when the untouched, uncompressed original file bytes are stored as a binary Blob in IndexedDB */
  hasOriginalBlob?: boolean;
  originalWidth?: number;
  originalHeight?: number;
  originalByteSize?: number;
  originalMimeType?: string;
  originalFileName?: string;
  aspect: number; // width / height
  dim: number; // 0 .. 0.78
  blur: number; // 0 .. 1.0
  atmosphereMix: number; // 0 .. 0.85
  /** Advanced v7.6 Backdrop Studio Controls */
  brightness?: number; // 0.45 .. 1.55 (default 1)
  contrast?: number; // 0.6 .. 1.45 (default 1)
  saturation?: number; // 0 .. 1.75 (default 1)
  warmth?: number; // -1 .. 1 (cool .. warm gold)
  vignette?: number; // 0 .. 0.85
  scrimTone?: BackdropScrimTone;
  colorPreset?: BackdropColorPreset;
  fitMode?: 'smart' | 'cover' | 'contain';
  autoAdaptScreen?: boolean;
  focalX?: number; // 0 .. 100
  focalY?: number; // 0 .. 100
  parallaxStrength?: number; // 0 .. 1
  kenBurns?: boolean;
  animatedOverlay?: BackdropAnimatedOverlay;
  /** Automatic Sacred Day/Night Pair switching synced with Theme Mode */
  autoDayNightPair?: boolean;
  pairedLightPresetId?: string;
  pairedDarkPresetId?: string;
  /** Automatic Sacred Sites Slideshow */
  slideshowEnabled?: boolean;
  slideshowIntervalSec?: number; // 30 .. 600
  slideshowPresetIds?: string[];
  /** Saved favorites & custom graded looks */
  favoritePresetIds?: string[];
  savedLooks?: SavedBackdropLook[];
}

export interface SavedTadabburRecord {
  id: string; // e.g. "1:1" or "1:1:w2" or "note-<ts>"
  verseKey: string;
  wordText?: string;
  root: string;
  meaningAr: string;
  tafsirMuyassar: string;
  asbabAlNuzul: string;
  personalNoteAr?: string;
  savedAt: number;
}

export interface CustomThikr {
  id: string;
  label: string;
  target: number;
  createdAt: number;
}

export interface WorshipDayLog {
  dateKey: string; // YYYY-MM-DD
  completedIds: string[];
  tasbihTotal: number;
  updatedAt: number;
}

export interface QadaFastingState {
  remainingDays: number;
  completedDays: number;
  historyDates: string[];
}

export const DEFAULT_CUSTOM_BG_CONFIG: CustomBackgroundConfig = {
  mode: 'circadian',
  imageDataUrl: null,
  aspect: 16 / 9,
  dim: 0.26,
  blur: 0.12,
  atmosphereMix: 0.35,
  brightness: 1,
  contrast: 1,
  saturation: 1,
  warmth: 0,
  vignette: 0.18,
  scrimTone: 'auto',
  colorPreset: 'original',
  fitMode: 'smart',
  autoAdaptScreen: true,
  focalX: 50,
  focalY: 50,
  parallaxStrength: 0.35,
  kenBurns: false,
  animatedOverlay: 'none',
  autoDayNightPair: false,
  pairedLightPresetId: 'kaaba-day',
  pairedDarkPresetId: 'kaaba-night',
  slideshowEnabled: false,
  slideshowIntervalSec: 120,
  slideshowPresetIds: ['kaaba-night', 'nabawi-night', 'aqsa-night', 'sheikh-zayed-night'],
  favoritePresetIds: [],
  savedLooks: [],
};

class MishkahOfflineDB extends Dexie {
  surahs!: Table<SurahMeta, number>;
  verses!: Table<QuranVerse, string>;
  tafsir!: Table<CachedTadabburEntry, string>;
  athkarItems!: Table<ThikrItem, string>;
  athkarProgress!: Table<AthkarProgressRecord, string>;
  prayerSchedules!: Table<DailyPrayerCacheRow, string>;
  khatmahPlan!: Table<KhatmahPlanState, string>;
  settings!: Table<AppSettingRecord, string>;
  savedTadabbur!: Table<SavedTadabburRecord, string>;
  customAdhkar!: Table<CustomThikr, string>;
  worshipLogs!: Table<WorshipDayLog, string>;

  constructor() {
    super('MishkahSpiritualDB');
    this.version(1).stores({
      surahs: 'id, nameArabic, juzStart',
      verses: 'verseKey, surahId, ayahNumber, pageNumber, juzNumber',
      tafsir: 'cacheKey, verseKey, updatedAt',
      athkarItems: 'id, category',
      athkarProgress: 'id, updatedAt',
      prayerSchedules: 'dateKey, method, madhab',
      khatmahPlan: 'id',
      settings: 'key',
    });
    this.version(2).stores({
      surahs: 'id, nameArabic, juzStart',
      verses: 'verseKey, surahId, ayahNumber, pageNumber, juzNumber',
      tafsir: 'cacheKey, verseKey, updatedAt',
      athkarItems: 'id, category',
      athkarProgress: 'id, updatedAt',
      prayerSchedules: 'dateKey, method, madhab',
      khatmahPlan: 'id',
      settings: 'key',
      savedTadabbur: 'id, verseKey, savedAt',
      customAdhkar: 'id, createdAt',
      worshipLogs: 'dateKey, updatedAt',
    });
  }
}

export const db = typeof window !== 'undefined' ? new MishkahOfflineDB() : null;

const SEED_STAMP_KEY = 'mishkah_seed_stamp_v642';
const MAX_SETTINGS_MEMORY_CACHE = 64;
const settingsMemoryCache = new Map<string, unknown>();

function setSettingsMemoryCacheBounded(key: string, value: unknown): void {
  if (settingsMemoryCache.has(key)) {
    settingsMemoryCache.delete(key);
  }
  settingsMemoryCache.set(key, value);
  while (settingsMemoryCache.size > MAX_SETTINGS_MEMORY_CACHE) {
    const oldest = settingsMemoryCache.values();
    const firstKey = settingsMemoryCache.keys().next().value;
    if (firstKey === undefined || !oldest) break;
    settingsMemoryCache.delete(firstKey);
  }
}
let bootstrapPromise: Promise<void> | null = null;

export async function bootstrapOfflineStore(): Promise<void> {
  if (!db) return;
  if (bootstrapPromise) return bootstrapPromise;

  bootstrapPromise = (async () => {
    try {
      const stampRow = await db.settings.get(SEED_STAMP_KEY);
      if (stampRow?.value === 1) {
        return;
      }

      const [existingSurahs, existingVerses, plan] = await Promise.all([
        db.surahs.count(),
        db.verses.count(),
        db.khatmahPlan.get('active'),
      ]);

      const seedOps: Promise<unknown>[] = [db.athkarItems.bulkPut(SEEDED_ATHKAR)];

      if (existingSurahs < ALL_SURAHS_META.length) {
        seedOps.push(db.surahs.bulkPut(ALL_SURAHS_META));
      }

      if (existingVerses === 0) {
        const seededList = Object.values(SEEDED_VERSES).flat();
        seedOps.push(db.verses.bulkPut(seededList));
      }

      if (!plan) {
        const todayIso = getTodayDateKey();
        seedOps.push(
          db.khatmahPlan.put({
            id: 'active',
            titleAr: 'ختمة السكينة والرمضانية',
            totalPages: 604,
            currentPage: 1,
            completedPages: 0,
            totalDays: 30,
            startDateIso: todayIso,
            missedDaysCount: 0,
            lastReadDateIso: todayIso,
            completedLogDates: [],
          })
        );
      }

      await Promise.all(seedOps);
      await db.settings.put({ key: SEED_STAMP_KEY, value: 1 });
      settingsMemoryCache.set(SEED_STAMP_KEY, 1);
    } catch {
      // Reset cached promise so a transient IDB failure can retry later
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  if (settingsMemoryCache.has(key)) {
    return settingsMemoryCache.get(key) as T;
  }
  if (!db) return fallback;
  try {
    const row = await db.settings.get(key);
    if (row) {
      setSettingsMemoryCacheBounded(key, row.value);
      return row.value as T;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Reads multiple settings in a single IndexedDB `bulkGet` transaction (with RAM cache hits),
 * eliminating sequential IDB round-trips on cold boot and sheet opening.
 */
export async function getSettingsBatch<T extends Record<string, unknown>>(
  defaults: T
): Promise<T> {
  const keys = Object.keys(defaults);
  const result = { ...defaults } as Record<string, unknown>;
  if (!db || keys.length === 0) return result as T;

  const missingKeys: string[] = [];
  for (const k of keys) {
    if (settingsMemoryCache.has(k)) {
      result[k] = settingsMemoryCache.get(k);
    } else {
      missingKeys.push(k);
    }
  }

  if (missingKeys.length === 0) {
    return result as T;
  }

  try {
    const rows = await db.settings.bulkGet(missingKeys);
    for (let i = 0; i < missingKeys.length; i++) {
      const row = rows[i];
      if (row) {
        settingsMemoryCache.set(missingKeys[i], row.value);
        result[missingKeys[i]] = row.value;
      }
    }
  } catch {
    // Fallback to defaults on private browsing / IDB error
  }

  return result as T;
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  if (!db) {
    settingsMemoryCache.set(key, value);
    return;
  }
  try {
    await db.settings.put({ key, value });
    settingsMemoryCache.set(key, value);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

async function updateSettingAtomic<T>(
  key: string,
  fallback: T,
  updater: (current: T) => T
): Promise<T> {
  if (!db) {
    const cur = settingsMemoryCache.has(key) ? (settingsMemoryCache.get(key) as T) : fallback;
    const next = updater(cur);
    settingsMemoryCache.set(key, next);
    return next;
  }
  const database = db;
  try {
    return await database.transaction('rw', database.settings, async () => {
      const row = await database.settings.get(key);
      const cur = row ? (row.value as T) : fallback;
      const next = updater(cur);
      await database.settings.put({ key, value: next });
      settingsMemoryCache.set(key, next);
      return next;
    });
  } catch {
    const cur = await getSetting<T>(key, fallback);
    const next = updater(cur);
    await setSetting(key, next);
    return next;
  }
}

export async function deleteSetting(key: string): Promise<void> {
  settingsMemoryCache.delete(key);
  if (!db) return;
  try {
    await db.settings.delete(key);
  } catch {
    // Ignore storage errors gracefully
  }
}

/**
 * Cryptographically clears sensitive user vault records & private secrets
 * on explicit emergency wipe or self-destruct threshold trigger.
 */
export async function emergencyWipeSensitiveVault(): Promise<void> {
  settingsMemoryCache.clear();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem('mishkah_custom_gemini_key');
      window.localStorage.removeItem('mishkah_pin_enabled_hint');
      window.localStorage.removeItem('mishkah_decoy_session_hint');
      window.localStorage.removeItem('mishkah_local_majlis_rooms_v1');
      window.localStorage.removeItem('mishkah_local_uid_v1');
    } catch {
      // Ignore storage access failures
    }
  }
  if (!db) return;
  try {
    await db.savedTadabbur.clear();
    await Promise.all([
      db.settings.delete('aiChatHistory'),
      db.settings.delete('zakatState'),
      db.settings.delete('sadaqahLedger'),
      db.settings.delete('mishkah_sealed_gemini_key_v1'),
      db.settings.delete('mishkah_vault_device_wrap_k1'),
      db.settings.delete('securityConfig'),
      db.settings.delete('securityAuditLog'),
    ]);
  } catch {
    // Best-effort clear
  }
}

export async function getAllSurahsMeta(): Promise<SurahMeta[]> {
  if (!db) return ALL_SURAHS_META;
  try {
    await bootstrapOfflineStore();
    const rows = await db.surahs.orderBy('id').toArray();
    return rows.length > 0 ? rows : ALL_SURAHS_META;
  } catch {
    return ALL_SURAHS_META;
  }
}

export async function getCachedVerseCount(): Promise<number> {
  if (!db) return 0;
  try {
    return await db.verses.count();
  } catch {
    return 0;
  }
}

interface QuranComWordApi {
  id: number;
  position: number;
  text_uthmani?: string;
  text?: string;
  char_type_name?: string;
  translation?: { text?: string };
}

interface QuranComVerseApi {
  verse_key: string;
  verse_number: number;
  text_uthmani: string;
  page_number: number;
  juz_number: number;
  words?: QuranComWordApi[];
}

type CompactAyahTuple = [number, number, string, number, number, number, 0 | 1];
interface CompactSurahBundle {
  id: number;
  ayahs: CompactAyahTuple[];
}

interface BundledQuranIndex {
  bySurah: Map<number, QuranVerse[]>;
  byPage: Map<number, QuranVerse[]>;
  byJuz: Map<number, QuranVerse[]>;
  byKey: Map<string, QuranVerse>;
  allVerses: QuranVerse[];
  sajdaVerses: QuranVerse[];
  /** Built lazily on first full-text search to keep initial Mushaf startup instant */
  normalizedTexts: string[] | null;
}

export interface QuranSearchHit {
  verseKey: string;
  surahId: number;
  ayahNumber: number;
  pageNumber: number;
  juzNumber: number;
  globalNumber: number;
  textUthmani: string;
}

export interface LastReadPosition {
  surahId: number;
  ayahNumber: number;
  pageNumber: number;
  juzNumber: number;
  updatedAt: number;
}

export type QuranBookmarkTag = 'wird' | 'hifdh' | 'tadabbur' | 'dua';

export interface QuranBookmarkRecord {
  verseKey: string;
  surahId: number;
  ayahNumber: number;
  pageNumber: number;
  juzNumber: number;
  globalNumber?: number;
  textUthmani: string;
  tag?: QuranBookmarkTag;
  savedAt: number;
}

export function normalizeArabicForSearch(input: string): string {
  return input
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0671\u0622\u0623\u0625]/g, 'ا')
    .replace(/\u0649/g, 'ي')
    .replace(/\u0629/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

let bundledQuranSyncCache: BundledQuranIndex | null = null;
let bundledQuranPromise: Promise<BundledQuranIndex | null> | null = null;
let bundledTafsirPromise: Promise<string[] | null> | null = null;

const SEEDED_VERSES_BY_KEY: Map<string, QuranVerse> = (() => {
  const map = new Map<string, QuranVerse>();
  for (const list of Object.values(SEEDED_VERSES)) {
    for (const v of list) {
      map.set(v.verseKey, v);
    }
  }
  return map;
})();

class QuranVerseEntry implements QuranVerse {
  verseKey: string;
  surahId: number;
  ayahNumber: number;
  globalNumber: number;
  textUthmani: string;
  pageNumber: number;
  juzNumber: number;
  hizbQuarter: number;
  isSajda: boolean;
  tafsirMuyassar?: string;
  asbabNuzul?: string;
  private _words: QuranWord[] | null;

  constructor(surahId: number, tuple: CompactAyahTuple, seeded?: QuranVerse) {
    const [globalNumber, ayahNumber, textUthmani, pageNumber, juzNumber, hizbQuarter, sajdaFlag] = tuple;
    this.verseKey = `${surahId}:${ayahNumber}`;
    this.surahId = surahId;
    this.ayahNumber = ayahNumber;
    this.globalNumber = globalNumber;
    this.textUthmani = seeded?.textUthmani || textUthmani;
    this.pageNumber = pageNumber;
    this.juzNumber = juzNumber;
    this.hizbQuarter = hizbQuarter;
    this.isSajda = sajdaFlag === 1;
    this.tafsirMuyassar = seeded?.tafsirMuyassar;
    this.asbabNuzul = seeded?.asbabNuzul;
    this._words = seeded?.words && seeded.words.length > 0 ? seeded.words : null;
  }

  get words(): QuranWord[] {
    if (!this._words) {
      this._words = this.textUthmani
        .split(/\s+/)
        .filter(Boolean)
        .map((token, idx) => ({
          id: idx + 1,
          position: idx + 1,
          textUthmani: token,
        }));
    }
    return this._words;
  }

  set words(next: QuranWord[]) {
    this._words = next;
  }
}

function buildVerseFromTuple(surahId: number, tuple: CompactAyahTuple): QuranVerse {
  const seeded = SEEDED_VERSES_BY_KEY.get(`${surahId}:${tuple[1]}`);
  return new QuranVerseEntry(surahId, tuple, seeded);
}

export function getBundledQuranIndexSync(): BundledQuranIndex | null {
  return bundledQuranSyncCache;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.setTimeout(resolve, 0);
    } else {
      resolve();
    }
  });
}

export async function prewarmOfflineDatabase(): Promise<boolean> {
  if (typeof window === 'undefined' || !db) return false;
  try {
    if (!db.isOpen()) {
      await db.open();
    }
    return true;
  } catch {
    return false;
  }
}

export async function prewarmTafsirData(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  let activePromise = bundledTafsirPromise;
  try {
    if (!activePromise) {
      activePromise = fetch('/data/tafsir-muyassar.json', { cache: 'force-cache' })
        .then((res) => (res.ok ? (res.json() as Promise<string[]>) : null))
        .catch(() => null);
      bundledTafsirPromise = activePromise;
    }
    const list = await activePromise;
    if (!list) {
      if (bundledTafsirPromise === activePromise) bundledTafsirPromise = null;
      return false;
    }
    return true;
  } catch {
    if (bundledTafsirPromise === activePromise) bundledTafsirPromise = null;
    return false;
  }
}

export function prewarmNavigationData(): void {
  if (typeof window === 'undefined') return;
  void getBundledQuranIndex();
}

export async function getBundledQuranIndex(): Promise<BundledQuranIndex | null> {
  if (typeof window === 'undefined') return null;
  if (bundledQuranSyncCache) return bundledQuranSyncCache;
  if (bundledQuranPromise) return bundledQuranPromise;

  const myPromise = (async () => {
    try {
      const res = await fetch('/data/quran-uthmani.json', { cache: 'force-cache' });
      if (!res.ok) return null;
      const surahs = (await res.json()) as CompactSurahBundle[];
      const bySurah = new Map<number, QuranVerse[]>();
      const byPage = new Map<number, QuranVerse[]>();
      const byJuz = new Map<number, QuranVerse[]>();
      const byKey = new Map<string, QuranVerse>();
      const allVerses: QuranVerse[] = [];
      const sajdaVerses: QuranVerse[] = [];

      let processedSurahs = 0;
      for (const s of surahs) {
        const sList: QuranVerse[] = [];
        for (const tuple of s.ayahs) {
          const v = buildVerseFromTuple(s.id, tuple);
          sList.push(v);
          allVerses.push(v);
          if (v.isSajda) sajdaVerses.push(v);
          byKey.set(v.verseKey, v);

          const pArr = byPage.get(v.pageNumber);
          if (pArr) pArr.push(v);
          else byPage.set(v.pageNumber, [v]);

          const jArr = byJuz.get(v.juzNumber);
          if (jArr) jArr.push(v);
          else byJuz.set(v.juzNumber, [v]);
        }
        bySurah.set(s.id, sList);
        processedSurahs += 1;
        // Yield periodically so 60 FPS animations and boot progress stay silky smooth
        if (processedSurahs % 18 === 0) {
          await yieldToMainThread();
        }
      }

      const built: BundledQuranIndex = {
        bySurah,
        byPage,
        byJuz,
        byKey,
        allVerses,
        sajdaVerses,
        normalizedTexts: null,
      };
      bundledQuranSyncCache = built;
      return built;
    } catch {
      return null;
    }
  })();

  bundledQuranPromise = myPromise;
  const resolved = await myPromise;
  if (!resolved && bundledQuranPromise === myPromise) {
    bundledQuranPromise = null;
  }
  return resolved;
}

export async function getOfflineTafsirByVerseKey(verseKey: string): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const index = await getBundledQuranIndex();
  const verse = index?.byKey.get(verseKey);
  if (!verse?.globalNumber) return null;

  let activePromise = bundledTafsirPromise;
  if (!activePromise) {
    activePromise = fetch('/data/tafsir-muyassar.json', { cache: 'force-cache' })
      .then((res) => (res.ok ? (res.json() as Promise<string[]>) : null))
      .catch(() => null);
    bundledTafsirPromise = activePromise;
  }
  const list = await activePromise;
  if (!list) {
    if (bundledTafsirPromise === activePromise) bundledTafsirPromise = null;
    return null;
  }
  return list[verse.globalNumber - 1] || null;
}

/**
 * Resolves 100% offline Tafsir Al-Muyassar entries for an array of verses (Surah, Page, or Juz)
 * directly from the bundled local dataset in a single pass.
 */
export async function getOfflineTafsirMapForVerses(
  verses: QuranVerse[]
): Promise<Record<string, string>> {
  if (typeof window === 'undefined' || verses.length === 0) return {};
  let activePromise = bundledTafsirPromise;
  if (!activePromise) {
    activePromise = fetch('/data/tafsir-muyassar.json', { cache: 'force-cache' })
      .then((res) => (res.ok ? (res.json() as Promise<string[]>) : null))
      .catch(() => null);
    bundledTafsirPromise = activePromise;
  }
  const [list, index] = await Promise.all([activePromise, getBundledQuranIndex()]);
  if (!list) {
    if (bundledTafsirPromise === activePromise) bundledTafsirPromise = null;
    return {};
  }
  const out: Record<string, string> = {};
  for (const v of verses) {
    const globalNum = v.globalNumber ?? index?.byKey.get(v.verseKey)?.globalNumber;
    if (globalNum && list[globalNum - 1]) {
      out[v.verseKey] = list[globalNum - 1];
    } else if (v.tafsirMuyassar) {
      out[v.verseKey] = v.tafsirMuyassar;
    }
  }
  return out;
}

export async function getPageVersesOffline(pageNumber: number): Promise<QuranVerse[]> {
  const index = await getBundledQuranIndex();
  if (index) {
    return index.byPage.get(pageNumber) || [];
  }
  if (db) {
    const list = await db.verses.where('pageNumber').equals(pageNumber).toArray();
    return list.sort((a, b) => a.surahId - b.surahId || a.ayahNumber - b.ayahNumber);
  }
  return [];
}

export async function getJuzVersesOffline(juzNumber: number): Promise<QuranVerse[]> {
  const index = await getBundledQuranIndex();
  if (index) {
    return index.byJuz.get(juzNumber) || [];
  }
  if (db) {
    const list = await db.verses.where('juzNumber').equals(juzNumber).toArray();
    return list.sort((a, b) => a.surahId - b.surahId || a.ayahNumber - b.ayahNumber);
  }
  return [];
}

export async function getSajdaVersesOffline(): Promise<QuranVerse[]> {
  const index = await getBundledQuranIndex();
  return index ? index.sajdaVerses : [];
}

export async function searchQuranFullText(
  rawQuery: string,
  limit = 40
): Promise<QuranSearchHit[]> {
  const normQuery = normalizeArabicForSearch(rawQuery);
  if (normQuery.length < 2) return [];
  const index = await getBundledQuranIndex();
  if (!index) return [];

  if (!index.normalizedTexts) {
    index.normalizedTexts = index.allVerses.map((v) =>
      normalizeArabicForSearch(v.textUthmani)
    );
  }

  const hits: QuranSearchHit[] = [];
  for (let i = 0; i < index.allVerses.length; i++) {
    if (index.normalizedTexts[i].includes(normQuery)) {
      const v = index.allVerses[i];
      hits.push({
        verseKey: v.verseKey,
        surahId: v.surahId,
        ayahNumber: v.ayahNumber,
        pageNumber: v.pageNumber,
        juzNumber: v.juzNumber,
        globalNumber: v.globalNumber || 1,
        textUthmani: v.textUthmani,
      });
      if (hits.length >= limit) break;
    }
  }
  return hits;
}

const plainSurahsVerifiedCache = new Set<number>();

export async function getSurahVersesOfflineFirst(surahId: number): Promise<{
  verses: QuranVerse[];
  source: 'bundled' | 'indexeddb' | 'quran-api' | 'seed-fallback';
}> {
  // 1. Complete verified 114-Surah local Uthmani bundle (instant & 100% offline — avoid redundant IndexedDB IPC)
  const index = bundledQuranSyncCache ?? (await getBundledQuranIndex());
  const bundled = index?.bySurah.get(surahId);
  if (bundled && bundled.length > 0) {
    if (db && !plainSurahsVerifiedCache.has(surahId)) {
      const cached = await db.verses
        .where('surahId')
        .equals(surahId)
        .toArray()
        .catch(() => [] as QuranVerse[]);

      if (cached.length > 0 && cached.some((cv) => cv.words.some((w) => w.meaningEn || w.root))) {
        const cachedByKey = new Map(cached.map((x) => [x.verseKey, x]));
        const merged = bundled.map((bv) => {
          const cv = cachedByKey.get(bv.verseKey);
          return cv && cv.words.some((w) => w.meaningEn || w.root)
            ? {
                ...bv,
                words: cv.words,
                tafsirMuyassar: cv.tafsirMuyassar || bv.tafsirMuyassar,
                asbabNuzul: cv.asbabNuzul || bv.asbabNuzul,
              }
            : bv;
        });
        return { verses: merged, source: 'bundled' };
      }
      plainSurahsVerifiedCache.add(surahId);
    }
    return { verses: bundled, source: 'bundled' };
  }

  await bootstrapOfflineStore();

  if (db) {
    try {
      const cached = await db.verses
        .where('surahId')
        .equals(surahId)
        .sortBy('ayahNumber');
      const expectedCount = ALL_SURAHS_META.find((s) => s.id === surahId)?.versesCount ?? 0;
      if (cached.length > 0 && cached.length >= expectedCount) {
        return { verses: cached, source: 'indexeddb' };
      }
    } catch {
      // Continue to network fetch
    }
  }

  // Compute global Ayah offset for surahId so API fallbacks always populate globalNumber
  const surahGlobalOffset = ALL_SURAHS_META.filter((s) => s.id < surahId).reduce(
    (sum, s) => sum + s.versesCount,
    0
  );

  // Try Quran.com v4 API with word-by-word Uthmani fields
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const url = `https://api.quran.com/api/v4/verses/by_chapter/${surahId}?language=ar&words=true&word_fields=text_uthmani,translation&fields=text_uthmani,verse_key,page_number,juz_number&per_page=300`;
      const res = await fetch(url, { cache: 'force-cache' });
      if (res.ok) {
        const json = (await res.json()) as { verses?: QuranComVerseApi[] };
        if (Array.isArray(json.verses) && json.verses.length > 0) {
          const parsed: QuranVerse[] = json.verses.map((v) => {
            const words: QuranWord[] = (v.words || [])
              .filter((w) => w.char_type_name !== 'end')
              .map((w, idx) => ({
                id: w.id || idx + 1,
                position: w.position || idx + 1,
                textUthmani: w.text_uthmani || w.text || '',
                meaningEn: w.translation?.text,
              }));

            const fallbackWords: QuranWord[] =
              words.length > 0
                ? words
                : v.text_uthmani.split(/\s+/).map((token, idx) => ({
                    id: idx + 1,
                    position: idx + 1,
                    textUthmani: token,
                  }));

            return {
              verseKey: v.verse_key,
              surahId,
              ayahNumber: v.verse_number,
              globalNumber: surahGlobalOffset + v.verse_number,
              textUthmani: v.text_uthmani,
              pageNumber: v.page_number || 1,
              juzNumber: v.juz_number || 1,
              words: fallbackWords,
            };
          });

          if (db) {
            await db.verses.bulkPut(parsed);
          }
          return { verses: parsed, source: 'quran-api' };
        }
      }
    } catch {
      // Fallback to AlQuran.cloud single Surah endpoint
    }

    try {
      const fallbackRes = await fetch(
        `https://api.alquran.cloud/v1/surah/${surahId}/quran-uthmani`
      );
      if (fallbackRes.ok) {
        const json = (await fallbackRes.json()) as {
          data?: {
            ayahs?: Array<{
              number?: number;
              numberInSurah: number;
              text: string;
              page: number;
              juz: number;
            }>;
          };
        };
        const ayahs = json.data?.ayahs || [];
        if (ayahs.length > 0) {
          const parsed: QuranVerse[] = ayahs.map((a) => ({
            verseKey: `${surahId}:${a.numberInSurah}`,
            surahId,
            ayahNumber: a.numberInSurah,
            globalNumber: a.number || surahGlobalOffset + a.numberInSurah,
            textUthmani: a.text,
            pageNumber: a.page || 1,
            juzNumber: a.juz || 1,
            words: a.text.split(/\s+/).map((token, idx) => ({
              id: idx + 1,
              position: idx + 1,
              textUthmani: token,
            })),
          }));
          if (db) await db.verses.bulkPut(parsed);
          return { verses: parsed, source: 'quran-api' };
        }
      }
    } catch {
      // Continue to seeded offline fallback
    }
  }

  const seeded = SEEDED_VERSES[surahId] || [];
  return { verses: seeded, source: 'seed-fallback' };
}

/**
 * Hydrates and persists all 114 Surahs (6,236 verses) into IndexedDB directly from the
 * bundled local Uthmani dataset first (zero network required), falling back to remote API only if missing.
 */
export async function downloadAllQuranOffline(
  onProgress?: (pct: number, labelAr: string) => void
): Promise<{ totalVerses: number; ok: boolean }> {
  if (!db) return { totalVerses: 0, ok: false };
  await bootstrapOfflineStore();

  try {
    onProgress?.(10, 'جاري قراءة نسخة المصحف الشريف المدمجة...');
    const index = await getBundledQuranIndex();
    if (index && index.allVerses.length >= 6236) {
      let savedCount = 0;
      const chunkSize = 12;
      for (let s = 1; s <= 114; s += chunkSize) {
        const batch: QuranVerse[] = [];
        for (let k = s; k < Math.min(115, s + chunkSize); k++) {
          const list = index.bySurah.get(k);
          if (list) {
            for (const v of list) {
              // Strip internal lazy _words cache property before persisting to IndexedDB
              const clean: QuranVerse = {
                verseKey: v.verseKey,
                surahId: v.surahId,
                ayahNumber: v.ayahNumber,
                globalNumber: v.globalNumber,
                textUthmani: v.textUthmani,
                pageNumber: v.pageNumber,
                juzNumber: v.juzNumber,
                isSajda: v.isSajda,
                tafsirMuyassar: v.tafsirMuyassar,
                asbabNuzul: v.asbabNuzul,
                words: v.words,
              };
              batch.push(clean);
            }
          }
        }
        await db.verses.bulkPut(batch);
        savedCount += batch.length;
        const pct = Math.round(15 + (Math.min(114, s + chunkSize - 1) / 114) * 85);
        onProgress?.(pct, `تم تثبيت ${savedCount} من ٦٬٢٣٦ آية محليًا`);
        await new Promise((r) => setTimeout(r, 0));
      }
      return { totalVerses: savedCount, ok: true };
    }

    onProgress?.(10, 'جاري الاتصال بمستودع المصحف الموثق...');
    const res = await fetch('https://api.alquran.cloud/v1/quran/quran-uthmani');
    if (!res.ok) throw new Error('Quran full endpoint unavailable');

    onProgress?.(35, 'جاري تنزيل السور الـ ١١٤ بالرسم العثماني...');
    const json = (await res.json()) as {
      data?: {
        surahs?: Array<{
          number: number;
          ayahs: Array<{
            numberInSurah: number;
            text: string;
            page: number;
            juz: number;
          }>;
        }>;
      };
    };

    const surahs = json.data?.surahs || [];
    if (surahs.length === 0) throw new Error('Empty surah payload');

    let totalVerses = 0;
    for (let i = 0; i < surahs.length; i++) {
      const s = surahs[i];
      const existing = await db.verses.where('surahId').equals(s.number).toArray();
      const seeded = SEEDED_VERSES[s.number];

      const versesToSave: QuranVerse[] = s.ayahs.map((a) => {
        const key = `${s.number}:${a.numberInSurah}`;
        const richSeed = seeded?.find((sv) => sv.verseKey === key);
        const existingRich = existing.find((ev) => ev.verseKey === key);
        if (richSeed) return richSeed;
        if (existingRich && existingRich.words.some((w) => w.meaningEn || w.root)) {
          return existingRich;
        }
        return {
          verseKey: key,
          surahId: s.number,
          ayahNumber: a.numberInSurah,
          textUthmani: a.text,
          pageNumber: a.page || 1,
          juzNumber: a.juz || 1,
          words: a.text.split(/\s+/).map((token, idx) => ({
            id: idx + 1,
            position: idx + 1,
            textUthmani: token,
          })),
        };
      });

      await db.verses.bulkPut(versesToSave);
      totalVerses += versesToSave.length;

      if (i % 8 === 0 || i === surahs.length - 1) {
        const pct = Math.round(40 + ((i + 1) / surahs.length) * 60);
        onProgress?.(pct, `تم حفظ ${i + 1} من ١١٤ سورة محليًا`);
      }
    }

    return { totalVerses, ok: true };
  } catch {
    return { totalVerses: await getCachedVerseCount(), ok: false };
  }
}

export async function getCachedTadabbur(cacheKey: string): Promise<CachedTadabburEntry | null> {
  if (!db) return null;
  try {
    return (await db.tafsir.get(cacheKey)) ?? null;
  } catch {
    return null;
  }
}

export async function saveCachedTadabbur(entry: CachedTadabburEntry): Promise<void> {
  if (!db) return;
  try {
    await db.tafsir.put(entry);
  } catch {
    // Ignore quota error
  }
}

export async function saveMonthlyPrayerCache(rows: DailyPrayerCacheRow[]): Promise<void> {
  if (!db) return;
  try {
    await db.prayerSchedules.bulkPut(rows);
  } catch {
    // Ignore
  }
}

export async function getCachedPrayerScheduleCount(): Promise<number> {
  if (!db) return 0;
  try {
    return await db.prayerSchedules.count();
  } catch {
    return 0;
  }
}

export async function getKhatmahPlan(): Promise<KhatmahPlanState> {
  const todayIso = getTodayDateKey();
  const fallback: KhatmahPlanState = {
    id: 'active',
    titleAr: 'ختمة السكينة والرمضانية',
    totalPages: 604,
    currentPage: 1,
    totalDays: 30,
    startDateIso: todayIso,
    missedDaysCount: 0,
    lastReadDateIso: todayIso,
    completedLogDates: [],
  };
  if (!db) return fallback;
  try {
    await bootstrapOfflineStore();
    return (await db.khatmahPlan.get('active')) ?? fallback;
  } catch {
    return fallback;
  }
}

export async function saveKhatmahPlan(plan: KhatmahPlanState): Promise<void> {
  if (!db) return;
  try {
    await db.khatmahPlan.put(plan);
  } catch {
    // Ignore
  }
}

export async function getAthkarWithProgress(): Promise<
  Array<ThikrItem & { currentCount: number }>
> {
  const fallback = SEEDED_ATHKAR.map((item) => ({ ...item, currentCount: 0 }));
  try {
    await bootstrapOfflineStore();
    if (!db) return fallback;
    const todayKey = getTodayDateKey();
    const items = await db.athkarItems.toArray();
    const progress = await db.athkarProgress.toArray();
    const map = new Map(
      progress
        .filter((p) => p.dateKey === todayKey)
        .map((p) => [p.id, p.count])
    );
    const source = items.length > 0 ? items : SEEDED_ATHKAR;
    return source.map((item) => ({
      ...item,
      currentCount: map.get(item.id) ?? 0,
    }));
  } catch {
    return fallback;
  }
}

export async function updateThikrProgress(id: string, count: number): Promise<void> {
  if (!db) return;
  try {
    await db.athkarProgress.put({
      id,
      count,
      dateKey: getTodayDateKey(),
      updatedAt: Date.now(),
    });
  } catch {
    // Ignore
  }
}

export async function resetAllAthkarProgress(): Promise<void> {
  if (!db) return;
  try {
    await db.athkarProgress.clear();
  } catch {
    // Ignore
  }
}

export async function resetCategoryAthkarProgress(itemIds: string[]): Promise<void> {
  if (!db || itemIds.length === 0) return;
  try {
    await db.athkarProgress.bulkDelete(itemIds);
  } catch {
    // Ignore
  }
}

// ============================================================
// Custom Background Studio, Saved Tadabbur, Sunnah & Qada Logs
// ============================================================

const CUSTOM_BG_BLOB_KEY = 'customBackgroundBlob';

export async function getCustomBackgroundConfig(): Promise<CustomBackgroundConfig> {
  return getSetting<CustomBackgroundConfig>('customBackground', DEFAULT_CUSTOM_BG_CONFIG);
}

export async function saveCustomBackgroundConfig(
  config: CustomBackgroundConfig
): Promise<void> {
  await setSetting('customBackground', config);
}

/**
 * Stores the exact, untouched original image Blob in IndexedDB with ZERO compression,
 * ZERO canvas re-encoding, and ZERO base64 overhead.
 */
export async function saveCustomBackgroundBlob(blob: Blob): Promise<boolean> {
  if (!db) return false;
  try {
    await db.settings.put({ key: CUSTOM_BG_BLOB_KEY, value: blob });
    return true;
  } catch {
    return false;
  }
}

export async function getCustomBackgroundBlob(): Promise<Blob | null> {
  if (!db) return null;
  try {
    const row = await db.settings.get(CUSTOM_BG_BLOB_KEY);
    if (row && row.value instanceof Blob) {
      return row.value;
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearCustomBackgroundBlob(): Promise<void> {
  if (!db) return;
  try {
    await db.settings.delete(CUSTOM_BG_BLOB_KEY);
  } catch {
    // Ignore storage cleanup error
  }
}

export async function getSavedTadabburs(): Promise<SavedTadabburRecord[]> {
  if (!db) return [];
  try {
    return await db.savedTadabbur.orderBy('savedAt').reverse().toArray();
  } catch {
    return [];
  }
}

export async function saveTadabburBookmark(
  record: SavedTadabburRecord
): Promise<void> {
  if (!db) return;
  try {
    await db.savedTadabbur.put(record);
  } catch {
    // Ignore
  }
}

export async function deleteTadabburBookmark(id: string): Promise<void> {
  if (!db) return;
  try {
    await db.savedTadabbur.delete(id);
  } catch {
    // Ignore
  }
}

export async function getCustomAdhkar(): Promise<CustomThikr[]> {
  if (!db) return [];
  try {
    return await db.customAdhkar.orderBy('createdAt').toArray();
  } catch {
    return [];
  }
}

export async function addCustomThikr(label: string, target: number): Promise<CustomThikr> {
  const entry: CustomThikr = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: label.trim().slice(0, 80),
    target: Math.max(1, Math.min(10000, Math.round(target))),
    createdAt: Date.now(),
  };
  if (db) {
    try {
      await db.customAdhkar.put(entry);
    } catch {
      // Ignore
    }
  }
  return entry;
}

export async function deleteCustomThikr(id: string): Promise<void> {
  if (!db) return;
  try {
    await db.customAdhkar.delete(id);
  } catch {
    // Ignore
  }
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function getWorshipDayLog(dateKey = getTodayDateKey()): Promise<WorshipDayLog> {
  const fallback: WorshipDayLog = {
    dateKey,
    completedIds: [],
    tasbihTotal: 0,
    updatedAt: Date.now(),
  };
  if (!db) return fallback;
  try {
    return (await db.worshipLogs.get(dateKey)) ?? fallback;
  } catch {
    return fallback;
  }
}

export async function toggleSunnahForDay(
  sunnahId: string,
  dateKey = getTodayDateKey()
): Promise<WorshipDayLog> {
  const fallback: WorshipDayLog = {
    dateKey,
    completedIds: [sunnahId],
    tasbihTotal: 0,
    updatedAt: Date.now(),
  };
  if (!db) return fallback;
  try {
    const database = db;
    return await database.transaction('rw', database.worshipLogs, async () => {
      const current = (await database.worshipLogs.get(dateKey)) ?? {
        dateKey,
        completedIds: [],
        tasbihTotal: 0,
        updatedAt: Date.now(),
      };
      const exists = current.completedIds.includes(sunnahId);
      const next: WorshipDayLog = {
        ...current,
        completedIds: exists
          ? current.completedIds.filter((id) => id !== sunnahId)
          : [...current.completedIds, sunnahId],
        updatedAt: Date.now(),
      };
      await database.worshipLogs.put(next);
      return next;
    });
  } catch {
    return fallback;
  }
}

export async function incrementDailyTasbihLog(
  dateKey = getTodayDateKey(),
  delta = 1
): Promise<number> {
  const safeDelta = Math.max(1, Math.floor(delta));
  if (!db) return safeDelta;
  try {
    const database = db;
    return await database.transaction('rw', database.worshipLogs, async () => {
      const current = (await database.worshipLogs.get(dateKey)) ?? {
        dateKey,
        completedIds: [],
        tasbihTotal: 0,
        updatedAt: Date.now(),
      };
      const next: WorshipDayLog = {
        ...current,
        tasbihTotal: current.tasbihTotal + safeDelta,
        updatedAt: Date.now(),
      };
      await database.worshipLogs.put(next);
      return next.tasbihTotal;
    });
  } catch {
    return safeDelta;
  }
}

export async function getRecentWorshipLogs(limitDays = 14): Promise<WorshipDayLog[]> {
  if (!db) return [];
  try {
    return await db.worshipLogs.orderBy('dateKey').reverse().limit(limitDays).toArray();
  } catch {
    return [];
  }
}

export interface QadaSalahState {
  fajr: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
  witr: number;
  completedTotal: number;
}

export async function getQadaSalahState(): Promise<QadaSalahState> {
  return getSetting<QadaSalahState>('qadaSalah', {
    fajr: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
    witr: 0,
    completedTotal: 0,
  });
}

export async function saveQadaSalahState(state: QadaSalahState): Promise<void> {
  await setSetting('qadaSalah', state);
}

export interface ExcuseModeState {
  active: boolean;
  activeSinceDateKey?: string;
  dates: string[]; // YYYY-MM-DD dates covered by menstrual/postpartum excuse (preserves streak!)
}

export async function getExcuseModeState(): Promise<ExcuseModeState> {
  const saved = await getSetting<ExcuseModeState>('excuseMode', {
    active: false,
    dates: [],
  });
  if (!saved.active) return saved;

  // Backfill any intermediate days since activeSinceDateKey up to today (capped at 15 days max excuse span)
  const todayKey = getTodayDateKey();
  const startKey = saved.activeSinceDateKey || saved.dates[saved.dates.length - 1] || todayKey;
  const dateSet = new Set(saved.dates);
  const startParts = startKey.split('-').map(Number);
  if (startParts.length === 3 && startParts.every(Number.isFinite)) {
    const startDate = new Date(startParts[0], startParts[1] - 1, startParts[2], 12, 0, 0);
    const nowNoon = new Date();
    nowNoon.setHours(12, 0, 0, 0);
    const spanDays = Math.round((nowNoon.getTime() - startDate.getTime()) / 86_400_000);
    if (spanDays > 15) {
      // Auto-expire excuse mode safely after 15 days maximum Fiqh window
      const expired: ExcuseModeState = {
        active: false,
        activeSinceDateKey: undefined,
        dates: Array.from(dateSet).slice(-120),
      };
      void setSetting('excuseMode', expired);
      return expired;
    }
    for (let d = 0; d <= Math.max(0, spanDays); d++) {
      const cur = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + d, 12, 0, 0);
      const k = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(
        cur.getDate()
      ).padStart(2, '0')}`;
      dateSet.add(k);
    }
  } else {
    dateSet.add(todayKey);
  }
  const updatedDates = Array.from(dateSet).sort().slice(-120);
  if (updatedDates.length !== saved.dates.length || saved.activeSinceDateKey !== startKey) {
    const synced: ExcuseModeState = {
      active: true,
      activeSinceDateKey: startKey,
      dates: updatedDates,
    };
    void setSetting('excuseMode', synced);
    return synced;
  }
  return saved;
}

export async function saveExcuseModeState(state: ExcuseModeState): Promise<void> {
  await setSetting('excuseMode', state);
}

export async function getQadaFastingState(): Promise<QadaFastingState> {
  return getSetting<QadaFastingState>('qadaFasting', {
    remainingDays: 0,
    completedDays: 0,
    historyDates: [],
  });
}

export async function saveQadaFastingState(state: QadaFastingState): Promise<void> {
  await setSetting('qadaFasting', state);
}

export async function getLastReadPosition(): Promise<LastReadPosition | null> {
  return getSetting<LastReadPosition | null>('quranLastRead', null);
}

export async function saveLastReadPosition(pos: LastReadPosition): Promise<void> {
  await setSetting('quranLastRead', pos);
}

export async function getQuranBookmarks(): Promise<QuranBookmarkRecord[]> {
  return getSetting<QuranBookmarkRecord[]>('quranBookmarks', []);
}

export async function toggleQuranBookmark(
  verse: QuranVerse,
  tag: QuranBookmarkTag = 'wird'
): Promise<{ bookmarks: QuranBookmarkRecord[]; added: boolean }> {
  let added = false;
  const bookmarks = await updateSettingAtomic<QuranBookmarkRecord[]>(
    'quranBookmarks',
    [],
    (current) => {
      const list = Array.isArray(current) ? current : [];
      const exists = list.some((b) => b.verseKey === verse.verseKey);
      added = !exists;
      return exists
        ? list.filter((b) => b.verseKey !== verse.verseKey)
        : [
            {
              verseKey: verse.verseKey,
              surahId: verse.surahId,
              ayahNumber: verse.ayahNumber,
              pageNumber: verse.pageNumber,
              juzNumber: verse.juzNumber,
              globalNumber: verse.globalNumber,
              textUthmani: verse.textUthmani,
              tag,
              savedAt: Date.now(),
            },
            ...list,
          ].slice(0, 120);
    }
  );
  return { bookmarks, added };
}

export async function updateQuranBookmarkTag(
  verseKey: string,
  tag: QuranBookmarkTag
): Promise<QuranBookmarkRecord[]> {
  return updateSettingAtomic<QuranBookmarkRecord[]>('quranBookmarks', [], (current) =>
    (Array.isArray(current) ? current : []).map((b) =>
      b.verseKey === verseKey ? { ...b, tag } : b
    )
  );
}

export const QURAN_OFFLINE_AUDIO_CACHE = 'mishkah-offline-quran-audio-v1';

export async function isSurahAudioCachedOffline(
  verses: QuranVerse[],
  bitrate: number,
  reciterId: string
): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window) || verses.length === 0) {
    return false;
  }
  try {
    const valid = verses.filter((v) => typeof v.globalNumber === 'number' && v.globalNumber > 0);
    if (valid.length === 0) return false;
    const cache = await window.caches.open(QURAN_OFFLINE_AUDIO_CACHE);
    const keys = await cache.keys();
    const cachedUrls = new Set(keys.map((k) => k.url));
    for (const v of valid) {
      const expectedUrl = `https://cdn.islamic.network/quran/audio/${bitrate}/${reciterId}/${v.globalNumber}.mp3`;
      if (!cachedUrls.has(expectedUrl)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function downloadSurahAudioOffline(params: {
  verses: QuranVerse[];
  bitrate: number;
  reciterId: string;
  signal?: AbortSignal;
  onProgress?: (completed: number, total: number) => void;
}): Promise<{ ok: boolean; cachedAyahs: number }> {
  if (typeof window === 'undefined' || !('caches' in window) || params.verses.length === 0) {
    return { ok: false, cachedAyahs: 0 };
  }
  let completed = 0;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
    const cache = await window.caches.open(QURAN_OFFLINE_AUDIO_CACHE);
    const valid = params.verses.filter((v) => typeof v.globalNumber === 'number' && v.globalNumber > 0);
    const total = valid.length;
    if (total === 0) return { ok: false, cachedAyahs: 0 };

    const concurrency = 4;
    for (let i = 0; i < total; i += concurrency) {
      if (params.signal?.aborted) {
        return { ok: false, cachedAyahs: completed };
      }
      const slice = valid.slice(i, i + concurrency);
      await Promise.all(
        slice.map(async (v) => {
          if (params.signal?.aborted) return;
          const url = `https://cdn.islamic.network/quran/audio/${params.bitrate}/${params.reciterId}/${v.globalNumber}.mp3`;
          const existing = await cache.match(url);
          if (!existing) {
            const res = await fetch(url, {
              mode: 'cors',
              credentials: 'omit',
              signal: params.signal,
            });
            if (!res.ok) throw new Error('Audio fetch failed');
            await cache.put(url, res);
          }
          completed += 1;
          params.onProgress?.(completed, total);
        })
      );
    }
    return { ok: !params.signal?.aborted, cachedAyahs: completed };
  } catch {
    return { ok: false, cachedAyahs: completed };
  }
}

/**
 * Downloads all 37 Surahs of Juz 'Amma (Juz 30: Surahs 78..114, 564 ayahs) for 100% offline playback.
 */
export async function downloadJuzAmmaAudioOffline(params: {
  bitrate: number;
  reciterId: string;
  signal?: AbortSignal;
  onProgress?: (completed: number, total: number, currentSurahAr: string) => void;
}): Promise<{ ok: boolean; cachedAyahs: number }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { ok: false, cachedAyahs: 0 };
  }
  let completed = 0;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
    const index = await getBundledQuranIndex();
    if (!index) return { ok: false, cachedAyahs: 0 };
    const juzVerses = index.byJuz.get(30) || [];
    const valid = juzVerses.filter((v) => typeof v.globalNumber === 'number' && v.globalNumber > 0);
    const total = valid.length;
    if (total === 0) return { ok: false, cachedAyahs: 0 };

    const cache = await window.caches.open(QURAN_OFFLINE_AUDIO_CACHE);
    const concurrency = 5;
    for (let i = 0; i < total; i += concurrency) {
      if (params.signal?.aborted) {
        return { ok: false, cachedAyahs: completed };
      }
      const slice = valid.slice(i, i + concurrency);
      const surahMeta = ALL_SURAHS_META[(slice[0]?.surahId ?? 78) - 1];
      const surahAr = surahMeta ? surahMeta.nameArabic : '';
      await Promise.all(
        slice.map(async (v) => {
          if (params.signal?.aborted) return;
          const url = `https://cdn.islamic.network/quran/audio/${params.bitrate}/${params.reciterId}/${v.globalNumber}.mp3`;
          const existing = await cache.match(url);
          if (!existing) {
            const res = await fetch(url, {
              mode: 'cors',
              credentials: 'omit',
              signal: params.signal,
            });
            if (!res.ok) throw new Error('Juz Amma audio fetch failed');
            await cache.put(url, res);
          }
          completed += 1;
          params.onProgress?.(completed, total, surahAr);
        })
      );
    }
    return { ok: !params.signal?.aborted, cachedAyahs: completed };
  } catch {
    return { ok: false, cachedAyahs: completed };
  }
}

export async function getOfflineQuranAudioStats(
  reciterId?: string
): Promise<{ totalCachedFiles: number; reciterCachedFiles: number }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { totalCachedFiles: 0, reciterCachedFiles: 0 };
  }
  try {
    const cache = await window.caches.open(QURAN_OFFLINE_AUDIO_CACHE);
    const keys = await cache.keys();
    const reciterCachedFiles = reciterId
      ? keys.filter((k) => k.url.includes(`/${reciterId}/`)).length
      : keys.length;
    return { totalCachedFiles: keys.length, reciterCachedFiles };
  } catch {
    return { totalCachedFiles: 0, reciterCachedFiles: 0 };
  }
}

export async function clearOfflineQuranAudioCache(): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window)) return false;
  try {
    return await window.caches.delete(QURAN_OFFLINE_AUDIO_CACHE);
  } catch {
    return false;
  }
}

export interface ZakatCalculatorState {
  currency: 'USD' | 'EUR' | 'SAR' | 'DZD' | 'MAD' | 'EGP';
  nisabBasis: 'gold' | 'silver';
  goldPricePerGram: number;
  silverPricePerGram: number;
  cashSavings: number;
  goldGrams: number;
  silverGrams: number;
  investments: number;
  debts: number;
}

export const DEFAULT_ZAKAT_STATE: ZakatCalculatorState = {
  currency: 'EUR',
  nisabBasis: 'gold',
  goldPricePerGram: 84,
  silverPricePerGram: 1.05,
  cashSavings: 0,
  goldGrams: 0,
  silverGrams: 0,
  investments: 0,
  debts: 0,
};

export async function getZakatState(): Promise<ZakatCalculatorState> {
  return getSetting<ZakatCalculatorState>('zakatState', DEFAULT_ZAKAT_STATE);
}

export async function saveZakatState(state: ZakatCalculatorState): Promise<void> {
  await setSetting('zakatState', state);
}

export async function getSurahTranslationOfflineFirst(
  surahId: number,
  locale: 'fr' | 'en'
): Promise<Record<number, string>> {
  const edition = locale === 'fr' ? 'fr.hamidullah' : 'en.sahih';
  const cacheKey = `quran_tr_${edition}_${surahId}`;
  const cached = await getSetting<Record<number, string> | null>(cacheKey, null);
  if (cached && Object.keys(cached).length > 0) {
    return cached;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {};
  }

  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(
      `https://api.alquran.cloud/v1/surah/${surahId}/${edition}`,
      { signal: controller.signal }
    );
    if (!res.ok) return {};

    const json = (await res.json()) as {
      data?: { ayahs?: Array<{ numberInSurah?: number; text?: string }> };
    };
    const ayahs = json?.data?.ayahs;
    if (!Array.isArray(ayahs) || ayahs.length === 0) return {};

    const map: Record<number, string> = {};
    for (const item of ayahs) {
      if (typeof item.numberInSurah === 'number' && typeof item.text === 'string') {
        map[item.numberInSurah] = item.text;
      }
    }
    if (Object.keys(map).length > 0) {
      await setSetting(cacheKey, map);
    }
    return map;
  } catch {
    return {};
  } finally {
    globalThis.clearTimeout(timer);
  }
}

// ============================================================
// 5-Prayer Consistency Tracker, Habit Learning, & Full Backup
// ============================================================

export type PrayerCompletionState = 'none' | 'ontime' | 'jamaah' | 'qada';
export type FivePrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface DailyPrayerLogRecord {
  dateKey: string; // YYYY-MM-DD
  prayers: Record<FivePrayerKey, PrayerCompletionState>;
  updatedAt: number;
}

export interface HabitLearningProfile {
  /** Histogram [0..23] counting when the user opens Quran/Athkar/Worship */
  activeHourWeights: number[];
  /** Number of consecutive dismissed/ignored reminders per category for Anti-Fatigue backoff */
  ignoredCounts: Record<string, number>;
  /** Home coordinates used to detect > 80km travel (Qasr radius) */
  homeCoords?: { latitude: number; longitude: number; cityAr: string };
  /** One-night fasting arm date (YYYY-MM-DD) when user taps "سأصوم غداً" */
  armedFastingDateKey?: string;
  /** Temporary Mosque Quiet Mode expiry timestamp (ms) */
  mosqueQuietUntilMs?: number;
}

export const DEFAULT_HABIT_PROFILE: HabitLearningProfile = {
  activeHourWeights: new Array(24).fill(0),
  ignoredCounts: {},
};

export async function getDailyPrayerLog(
  dateKey = getTodayDateKey()
): Promise<DailyPrayerLogRecord> {
  const map = await getSetting<Record<string, DailyPrayerLogRecord>>('prayerTrackerLogs', {});
  return (
    map[dateKey] ?? {
      dateKey,
      prayers: {
        fajr: 'none',
        dhuhr: 'none',
        asr: 'none',
        maghrib: 'none',
        isha: 'none',
      },
      updatedAt: Date.now(),
    }
  );
}

export async function setPrayerLogStatus(
  prayerKey: FivePrayerKey,
  status: PrayerCompletionState,
  dateKey = getTodayDateKey()
): Promise<DailyPrayerLogRecord> {
  let updatedRecord: DailyPrayerLogRecord = {
    dateKey,
    prayers: {
      fajr: 'none',
      dhuhr: 'none',
      asr: 'none',
      maghrib: 'none',
      isha: 'none',
      [prayerKey]: status,
    },
    updatedAt: Date.now(),
  };
  await updateSettingAtomic<Record<string, DailyPrayerLogRecord>>(
    'prayerTrackerLogs',
    {},
    (map) => {
      const safeMap = map && typeof map === 'object' ? map : {};
      const existing = safeMap[dateKey] ?? {
        dateKey,
        prayers: {
          fajr: 'none',
          dhuhr: 'none',
          asr: 'none',
          maghrib: 'none',
          isha: 'none',
        },
        updatedAt: Date.now(),
      };
      updatedRecord = {
        ...existing,
        prayers: {
          ...existing.prayers,
          [prayerKey]: status,
        },
        updatedAt: Date.now(),
      };
      const keys = Object.keys(safeMap).sort().slice(-89);
      const pruned: Record<string, DailyPrayerLogRecord> = {};
      for (const k of keys) pruned[k] = safeMap[k];
      pruned[dateKey] = updatedRecord;
      return pruned;
    }
  );
  return updatedRecord;
}

export async function getRecentPrayerTrackerLogs(days = 7): Promise<DailyPrayerLogRecord[]> {
  const map = await getSetting<Record<string, DailyPrayerLogRecord>>('prayerTrackerLogs', {});
  const keys = Object.keys(map).sort().slice(-days);
  return keys.map((k) => map[k]);
}

export async function getHabitLearningProfile(): Promise<HabitLearningProfile> {
  const saved = await getSetting<Partial<HabitLearningProfile> | null>('habitProfile', null);
  const weights =
    Array.isArray(saved?.activeHourWeights) && saved.activeHourWeights.length === 24
      ? saved.activeHourWeights
      : new Array(24).fill(0);
  return {
    ...DEFAULT_HABIT_PROFILE,
    ...(saved || {}),
    activeHourWeights: weights,
    ignoredCounts: saved?.ignoredCounts ?? {},
  };
}

// Batched habit activity recorder: coalesces rapid Tasbih/Athkar taps (33-100x) into a single IDB write!
const pendingActivityHourIncrements = new Map<number, number>();
let pendingActivityFlushTimer: ReturnType<typeof setTimeout> | null = null;

async function flushSpiritualActivityHours(): Promise<void> {
  if (pendingActivityFlushTimer !== null) {
    clearTimeout(pendingActivityFlushTimer);
    pendingActivityFlushTimer = null;
  }
  if (pendingActivityHourIncrements.size === 0) return;
  const snapshot = Array.from(pendingActivityHourIncrements.entries());
  pendingActivityHourIncrements.clear();

  await updateSettingAtomic<HabitLearningProfile>(
    'habitProfile',
    DEFAULT_HABIT_PROFILE,
    (saved) => {
      const weights =
        Array.isArray(saved?.activeHourWeights) && saved.activeHourWeights.length === 24
          ? [...saved.activeHourWeights]
          : new Array(24).fill(0);
      for (const [h, inc] of snapshot) {
        weights[h] = Math.min(200, (weights[h] || 0) + inc);
      }
      return {
        ...DEFAULT_HABIT_PROFILE,
        ...(saved || {}),
        activeHourWeights: weights,
        ignoredCounts: saved?.ignoredCounts ?? {},
      };
    }
  );
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    void flushSpiritualActivityHours();
  });
}

export async function recordSpiritualActivityHour(hour = new Date().getHours()): Promise<void> {
  const safeH = Math.max(0, Math.min(23, Math.floor(hour)));
  pendingActivityHourIncrements.set(safeH, (pendingActivityHourIncrements.get(safeH) || 0) + 1);
  if (pendingActivityFlushTimer === null) {
    pendingActivityFlushTimer = setTimeout(() => {
      void flushSpiritualActivityHours();
    }, 2500);
  }
}

export function inferGoldenSpiritualHour(profile: HabitLearningProfile): number {
  let bestHour = 20; // Default 8 PM calm evening window
  let bestWeight = 0;
  for (let h = 5; h <= 22; h++) {
    if ((profile.activeHourWeights[h] || 0) > bestWeight) {
      bestWeight = profile.activeHourWeights[h];
      bestHour = h;
    }
  }
  return bestWeight >= 2 ? bestHour : 20;
}

export async function updateHabitProfile(
  patch: Partial<HabitLearningProfile>
): Promise<HabitLearningProfile> {
  return updateSettingAtomic<HabitLearningProfile>(
    'habitProfile',
    DEFAULT_HABIT_PROFILE,
    (saved) => {
      const current: HabitLearningProfile = {
        ...DEFAULT_HABIT_PROFILE,
        ...(saved || {}),
        activeHourWeights:
          Array.isArray(saved?.activeHourWeights) && saved.activeHourWeights.length === 24
            ? saved.activeHourWeights
            : new Array(24).fill(0),
        ignoredCounts: saved?.ignoredCounts ?? {},
      };
      return {
        ...current,
        ...patch,
        ignoredCounts: patch.ignoredCounts ?? current.ignoredCounts,
        activeHourWeights: patch.activeHourWeights ?? current.activeHourWeights,
      };
    }
  );
}

export interface MishkahBackupPayload {
  version: 2;
  exportedAt: string;
  settings: AppSettingRecord[];
  khatmahPlan: KhatmahPlanState | null;
  savedTadabbur: SavedTadabburRecord[];
  customAdhkar: CustomThikr[];
  worshipLogs: WorshipDayLog[];
  athkarProgress: AthkarProgressRecord[];
}

export async function exportMishkahBackup(): Promise<string> {
  if (!db) return '{}';
  await bootstrapOfflineStore();
  // Exclude multi-MB wallpaper blobs at the IndexedDB query level to prevent mobile OOM spikes!
  const [settings, khatmahPlan, savedTadabbur, customAdhkar, worshipLogs, athkarProgress] =
    await Promise.all([
      db.settings.where('key').notEqual(CUSTOM_BG_BLOB_KEY).toArray(),
      db.khatmahPlan.get('active'),
      db.savedTadabbur.toArray(),
      db.customAdhkar.toArray(),
      db.worshipLogs.toArray(),
      db.athkarProgress.toArray(),
    ]);

  // Exclude binary original image Blobs and cryptographic PIN hashes from JSON backups
  const safeSettings = settings
    .filter((entry) => entry.key !== CUSTOM_BG_BLOB_KEY && entry.key !== 'securityConfig')
    .map((entry) => {
      if (entry.key === 'customBackground' && entry.value && typeof entry.value === 'object') {
        const cfg = entry.value as CustomBackgroundConfig;
        if (cfg.mode === 'image') {
          return { key: entry.key, value: DEFAULT_CUSTOM_BG_CONFIG };
        }
      }
      return entry;
    });

  const payload: MishkahBackupPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: safeSettings,
    khatmahPlan: khatmahPlan ?? null,
    savedTadabbur,
    customAdhkar,
    worshipLogs,
    athkarProgress,
  };
  return JSON.stringify(payload, null, 2);
}

const DANGEROUS_BACKUP_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_BACKUP_SETTING_KEYS = new Set([
  'appLocale',
  'glassMode',
  'tasbihCount',
  'muezzinId',
  'calcMethod',
  'madhab',
  'highLatitudeRule',
  'prayerAdjustments',
  'hijriOffsetDays',
  'autoSyncMethod',
  'location',
  'notificationSettings',
  'isFajrAdhan',
  'preAdhanAlert',
  'ambientMix',
  'habitProfile',
  'qadaFasting',
  'qadaSalah',
  'excuseMode',
  'quranLastRead',
  'quranBookmarks',
  'quranFontSize',
  'quranReciterId',
  'quranTajweedColors',
  'quranInlineTafsir',
  'zakatState',
  'prayerTrackerLogs',
  'customBackground',
  'mushafTheme',
  'osFeaturesConfig',
  'adhanVolume',
  'majlisLastSession',
  'hifzDeck',
  'sadaqahLedger',
  'manasikState',
  'hadithBookmarks',
  'ambientScene',
  'aiChatHistory',
  'prayerPrecisionConfig',
  'dailyTasbihGoal',
  'dailyAyahReflect',
  'highContrastGlass',
]);

function sanitizeJsonValue<T>(val: T, depth = 0): T {
  if (depth > 12 || val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.slice(0, 600).map((item) => sanitizeJsonValue(item, depth + 1)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (DANGEROUS_BACKUP_KEYS.has(k)) continue;
    out[k] = sanitizeJsonValue(v, depth + 1);
  }
  return out as T;
}

export async function importMishkahBackup(
  jsonText: string
): Promise<{ ok: boolean; restoredCount: number }> {
  if (!db) return { ok: false, restoredCount: 0 };
  if (typeof jsonText !== 'string' || jsonText.length > 8_000_000) {
    return { ok: false, restoredCount: 0 };
  }
  try {
    const rawParsed = JSON.parse(jsonText) as Partial<MishkahBackupPayload>;
    const parsed = sanitizeJsonValue(rawParsed);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 2) {
      return { ok: false, restoredCount: 0 };
    }
    const database = db;
    const safeSettings = Array.isArray(parsed.settings)
      ? parsed.settings
          .filter(
            (row): row is AppSettingRecord =>
              Boolean(row) &&
              typeof row === 'object' &&
              typeof row.key === 'string' &&
              (ALLOWED_BACKUP_SETTING_KEYS.has(row.key) || row.key.startsWith('quran_tr_'))
          )
          .slice(0, 200)
      : [];
    const validTadabbur = Array.isArray(parsed.savedTadabbur)
      ? parsed.savedTadabbur
          .filter((r) => r && typeof r.id === 'string' && typeof r.meaningAr === 'string')
          .slice(0, 300)
      : [];
    const validCustomAdhkar = Array.isArray(parsed.customAdhkar)
      ? parsed.customAdhkar
          .filter((r) => r && typeof r.id === 'string' && typeof r.label === 'string')
          .slice(0, 100)
      : [];
    const validWorshipLogs = Array.isArray(parsed.worshipLogs)
      ? parsed.worshipLogs
          .filter((r) => r && typeof r.dateKey === 'string' && Array.isArray(r.completedIds))
          .slice(0, 400)
      : [];
    const validAthkarProgress = Array.isArray(parsed.athkarProgress)
      ? parsed.athkarProgress
          .filter((r) => r && typeof r.id === 'string' && typeof r.count === 'number')
          .slice(0, 200)
      : [];

    let count = 0;
    await database.transaction(
      'rw',
      [
        database.settings,
        database.khatmahPlan,
        database.savedTadabbur,
        database.customAdhkar,
        database.worshipLogs,
        database.athkarProgress,
      ],
      async () => {
        if (safeSettings.length > 0) {
          await database.settings.bulkPut(safeSettings);
          count += safeSettings.length;
        }
        if (
          parsed.khatmahPlan &&
          typeof parsed.khatmahPlan === 'object' &&
          parsed.khatmahPlan.id === 'active' &&
          typeof parsed.khatmahPlan.currentPage === 'number'
        ) {
          await database.khatmahPlan.put({
            ...parsed.khatmahPlan,
            totalPages: 604,
            currentPage: Math.max(1, Math.min(604, Math.round(parsed.khatmahPlan.currentPage))),
            totalDays: Math.max(1, Math.min(365, Math.round(parsed.khatmahPlan.totalDays || 30))),
          });
          count += 1;
        }
        if (validTadabbur.length > 0) {
          await database.savedTadabbur.bulkPut(validTadabbur);
          count += validTadabbur.length;
        }
        if (validCustomAdhkar.length > 0) {
          await database.customAdhkar.bulkPut(validCustomAdhkar);
          count += validCustomAdhkar.length;
        }
        if (validWorshipLogs.length > 0) {
          await database.worshipLogs.bulkPut(validWorshipLogs);
          count += validWorshipLogs.length;
        }
        if (validAthkarProgress.length > 0) {
          await database.athkarProgress.bulkPut(validAthkarProgress);
          count += validAthkarProgress.length;
        }
      }
    );

    if (safeSettings.length > 0) {
      settingsMemoryCache.clear();
      for (const s of safeSettings) {
        settingsMemoryCache.set(s.key, s.value);
      }
      const localeRow = safeSettings.find((s) => s.key === 'appLocale');
      const locVal = localeRow?.value;
      if (
        locVal === 'ar' ||
        locVal === 'fr' ||
        locVal === 'en' ||
        locVal === 'tr' ||
        locVal === 'id' ||
        locVal === 'ur'
      ) {
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem('mishkah_app_locale', locVal);
          } catch {
            // Ignore storage restrictions
          }
          window.dispatchEvent(
            new CustomEvent('mishkah-locale-restored', { detail: { locale: locVal } })
          );
        }
      }
    }
    return { ok: true, restoredCount: count };
  } catch {
    return { ok: false, restoredCount: 0 };
  }
}

export interface OfflineStorageDiagnostics {
  versesCount: number;
  tafsirCachedCount: number;
  prayerDaysCached: number;
  journalEntriesCount: number;
  worshipDaysCount: number;
  usageBytes: number | null;
  quotaBytes: number | null;
}

export async function getOfflineStorageDiagnostics(): Promise<OfflineStorageDiagnostics> {
  let versesCount = 0;
  let tafsirCachedCount = 0;
  let prayerDaysCached = 0;
  let journalEntriesCount = 0;
  let worshipDaysCount = 0;

  if (db) {
    try {
      [versesCount, tafsirCachedCount, prayerDaysCached, journalEntriesCount, worshipDaysCount] =
        await Promise.all([
          db.verses.count(),
          db.tafsir.count(),
          db.prayerSchedules.count(),
          db.savedTadabbur.count(),
          db.worshipLogs.count(),
        ]);
    } catch {
      // Ignore count failures
    }
  }

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      usageBytes = typeof est.usage === 'number' ? est.usage : null;
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
    } catch {
      // Ignore
    }
  }

  return {
    versesCount,
    tafsirCachedCount,
    prayerDaysCached,
    journalEntriesCount,
    worshipDaysCount,
    usageBytes,
    quotaBytes,
  };
}

/**
 * Safely trims stale transient caches (old tafsir cache entries > 120, expired SW caches)
 * WITHOUT touching user Khatmah, Bookmarks, Zakat, Journal, or Custom Wallpaper!
 */
export async function optimizeOfflineCaches(): Promise<{ clearedItems: number }> {
  let clearedItems = 0;
  if (db) {
    try {
      const tafsirEntries = await db.tafsir.orderBy('updatedAt').toArray();
      if (tafsirEntries.length > 120) {
        const staleKeys = tafsirEntries
          .slice(0, tafsirEntries.length - 120)
          .map((t) => t.cacheKey);
        await db.tafsir.bulkDelete(staleKeys);
        clearedItems += staleKeys.length;
      }
    } catch {
      // Ignore
    }
  }

  if (typeof caches !== 'undefined') {
    try {
      const names = await caches.keys();
      const activeSwPrefix = `mishkah-v${APP_VERSION}`;
      for (const name of names) {
        if (
          !name.includes(activeSwPrefix) &&
          name !== 'mishkah-static-media-v1' &&
          name !== QURAN_OFFLINE_AUDIO_CACHE
        ) {
          await caches.delete(name);
          clearedItems += 1;
        }
      }
    } catch {
      // Ignore
    }
  }

  return { clearedItems };
}

// ---------------------------------------------------------------------------
// Mishkah v6.0.0 — Hifz Deck, Sadaqah Ledger, Manasik State & AI Chat History
// ---------------------------------------------------------------------------

export interface StoredHifzCard {
  id: string;
  surahId: number;
  ayahStart: number;
  ayahEnd: number;
  easinessFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewDateKey: string;
  lastReviewedAt: number;
  lastGrade: 0 | 3 | 4 | 5;
  totalReviews: number;
  masteryLevel: 'new' | 'learning' | 'young' | 'mature';
}

export async function getHifzDeck(): Promise<StoredHifzCard[]> {
  const saved = await getSetting<StoredHifzCard[]>('hifzDeck', []);
  return Array.isArray(saved) ? saved : [];
}

export async function saveHifzDeck(cards: StoredHifzCard[]): Promise<void> {
  await setSetting('hifzDeck', cards.slice(0, 500));
}

export async function upsertHifzCard(card: StoredHifzCard): Promise<StoredHifzCard[]> {
  return updateSettingAtomic<StoredHifzCard[]>('hifzDeck', [], (current) => {
    const list = Array.isArray(current) ? current : [];
    const idx = list.findIndex((c) => c.id === card.id);
    const next = idx >= 0 ? list.map((c, i) => (i === idx ? card : c)) : [card, ...list];
    return next.slice(0, 500);
  });
}

export async function removeHifzCard(id: string): Promise<StoredHifzCard[]> {
  return updateSettingAtomic<StoredHifzCard[]>('hifzDeck', [], (current) =>
    (Array.isArray(current) ? current : []).filter((c) => c.id !== id)
  );
}

export type SadaqahCategory =
  | 'water_food'
  | 'orphan_family'
  | 'mosque_waqf'
  | 'knowledge'
  | 'kindness';

export interface SadaqahEntry {
  id: string;
  dateKey: string;
  category: SadaqahCategory;
  amount: number;
  isNonMonetary?: boolean;
  intentionNote: string;
  createdAt: number;
}

export interface SadaqahLedgerState {
  currency: 'EUR' | 'USD' | 'SAR' | 'DZD' | 'MAD' | 'EGP';
  monthlyGoal: number;
  entries: SadaqahEntry[];
}

export const DEFAULT_SADAQAH_LEDGER: SadaqahLedgerState = {
  currency: 'EUR',
  monthlyGoal: 100,
  entries: [],
};

export async function getSadaqahLedger(): Promise<SadaqahLedgerState> {
  const saved = await getSetting<Partial<SadaqahLedgerState>>(
    'sadaqahLedger',
    DEFAULT_SADAQAH_LEDGER
  );
  return {
    currency: saved?.currency || 'EUR',
    monthlyGoal:
      typeof saved?.monthlyGoal === 'number' && saved.monthlyGoal >= 0
        ? saved.monthlyGoal
        : 100,
    entries: Array.isArray(saved?.entries) ? saved.entries : [],
  };
}

export async function saveSadaqahLedger(next: SadaqahLedgerState): Promise<void> {
  await setSetting('sadaqahLedger', {
    ...next,
    entries: next.entries.slice(0, 400),
  });
}

export interface ManasikLiveState {
  activeRite: 'umrah' | 'hajj';
  tawafCircuits: number; // 0..7
  saiLaps: number; // 0..7
  talbiyahCount: number;
  completedStepIds: string[];
  updatedAt: number;
}

export const DEFAULT_MANASIK_STATE: ManasikLiveState = {
  activeRite: 'umrah',
  tawafCircuits: 0,
  saiLaps: 0,
  talbiyahCount: 0,
  completedStepIds: [],
  updatedAt: 0,
};

export async function getManasikState(): Promise<ManasikLiveState> {
  const saved = await getSetting<Partial<ManasikLiveState>>(
    'manasikState',
    DEFAULT_MANASIK_STATE
  );
  return {
    activeRite: saved?.activeRite === 'hajj' ? 'hajj' : 'umrah',
    tawafCircuits: Math.max(0, Math.min(7, Number(saved?.tawafCircuits) || 0)),
    saiLaps: Math.max(0, Math.min(7, Number(saved?.saiLaps) || 0)),
    talbiyahCount: Math.max(0, Number(saved?.talbiyahCount) || 0),
    completedStepIds: Array.isArray(saved?.completedStepIds)
      ? saved.completedStepIds
      : [],
    updatedAt: Number(saved?.updatedAt) || 0,
  };
}

export async function saveManasikState(next: ManasikLiveState): Promise<void> {
  await setSetting('manasikState', next);
}

export async function getHadithBookmarks(): Promise<string[]> {
  const saved = await getSetting<string[]>('hadithBookmarks', []);
  return Array.isArray(saved) ? saved : [];
}

export async function toggleHadithBookmark(hadithId: string): Promise<string[]> {
  const current = await getHadithBookmarks();
  const exists = current.includes(hadithId);
  const next = exists ? current.filter((id) => id !== hadithId) : [hadithId, ...current];
  await setSetting('hadithBookmarks', next.slice(0, 200));
  return next;
}

export interface AIChatTurnRecord {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  quranicReference?: string;
  actionableStep?: string;
  source?: 'ai' | 'offline';
  createdAt: number;
}

export async function getAIChatHistory(): Promise<AIChatTurnRecord[]> {
  const saved = await getSetting<AIChatTurnRecord[]>('aiChatHistory', []);
  return Array.isArray(saved) ? saved : [];
}

export async function saveAIChatHistory(turns: AIChatTurnRecord[]): Promise<void> {
  await setSetting('aiChatHistory', turns.slice(-40));
}
