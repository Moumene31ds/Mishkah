import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { AppLocale } from './i18n';
import type {
  CalculationMethodId,
  HighLatitudeRuleId,
  MadhabId,
  PrayerMinuteAdjustments,
} from './prayerService';

export type FivePrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type PrayerLogMap = Record<string, Partial<Record<FivePrayerKey, 'ontime' | 'late'>>>;

export interface SavedLocation {
  id: string;
  cityAr: string;
  cityEn: string;
  countryAr: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  method?: CalculationMethodId;
}

export interface MishkahSettings {
  locale: AppLocale;
  location: SavedLocation;
  method: CalculationMethodId;
  madhab: MadhabId;
  highLatitudeRule: HighLatitudeRuleId;
  adjustments: PrayerMinuteAdjustments;
  hijriOffsetDays: number;
  reciterId: string;
  muezzinId: string;
  notificationsEnabled: boolean;
  preAlertMinutes: number;
  notifySunrise: boolean;
  notifyLastThird: boolean;
  notifyFridayKahf: boolean;
  notifyAdhkar: boolean;
  tajweedEnabled: boolean;
  quranFontSize: number;
  tasbihTarget: 33 | 99 | 100 | 0;
  tasbihTotalGoal: number;
  biometricLockEnabled: boolean;
  standbyTheme: 'red' | 'amber' | 'emerald';
  mosqueQuietUntilMs: number;
}

export const DEFAULT_SETTINGS: MishkahSettings = {
  locale: 'ar',
  location: {
    id: 'makkah',
    cityAr: 'مكة المكرمة',
    cityEn: 'Makkah',
    countryAr: 'المملكة العربية السعودية',
    latitude: 21.4225,
    longitude: 39.8262,
    timeZone: 'Asia/Riyadh',
    method: 'UmmAlQura',
  },
  method: 'UmmAlQura',
  madhab: 'shafi',
  highLatitudeRule: 'auto',
  adjustments: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  hijriOffsetDays: 0,
  reciterId: 'ar.alafasy',
  muezzinId: 'ali-mulla',
  notificationsEnabled: true,
  preAlertMinutes: 10,
  notifySunrise: false,
  notifyLastThird: true,
  notifyFridayKahf: true,
  notifyAdhkar: true,
  tajweedEnabled: true,
  quranFontSize: 28,
  tasbihTarget: 33,
  tasbihTotalGoal: 100,
  biometricLockEnabled: false,
  standbyTheme: 'red',
  mosqueQuietUntilMs: 0,
};

const KEYS = {
  settings: 'mishkah_ios_settings_v1',
  prayerLog: 'mishkah_ios_prayer_log_v1',
  tasbihCount: 'mishkah_ios_tasbih_count_v1',
  tasbihDaily: 'mishkah_ios_tasbih_daily_v1',
  khatmahBookmark: 'mishkah_ios_khatmah_v1',
  favorites: 'mishkah_ios_favorites_v1',
  athkarProgress: 'mishkah_ios_athkar_progress_v1',
  appleUser: 'mishkah_ios_apple_user_v1',
} as const;

export interface KhatmahBookmark {
  surahId: number;
  ayahNumber: number;
  pageNumber: number;
  updatedAt: number;
}

export interface AppleUserInfo {
  userId: string;
  email: string | null;
  fullName: string | null;
}

export async function loadJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export async function saveJson<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully
  }
}

export async function loadSettings(): Promise<MishkahSettings> {
  const saved = await loadJson<Partial<MishkahSettings>>(KEYS.settings, {});
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    location: { ...DEFAULT_SETTINGS.location, ...(saved.location ?? {}) },
    adjustments: { ...DEFAULT_SETTINGS.adjustments, ...(saved.adjustments ?? {}) },
  };
}

export const saveSettings = (settings: MishkahSettings) => saveJson(KEYS.settings, settings);
export const loadPrayerLog = () => loadJson<PrayerLogMap>(KEYS.prayerLog, {});
export const savePrayerLog = (log: PrayerLogMap) => saveJson(KEYS.prayerLog, log);
export const loadTasbihCount = () => loadJson<number>(KEYS.tasbihCount, 0);
export const saveTasbihCount = (count: number) => saveJson(KEYS.tasbihCount, count);
export const loadTasbihDaily = () => loadJson<Record<string, number>>(KEYS.tasbihDaily, {});
export const saveTasbihDaily = (daily: Record<string, number>) => saveJson(KEYS.tasbihDaily, daily);
export const loadKhatmah = () =>
  loadJson<KhatmahBookmark>(KEYS.khatmahBookmark, {
    surahId: 1,
    ayahNumber: 1,
    pageNumber: 1,
    updatedAt: Date.now(),
  });
export const saveKhatmah = (bm: KhatmahBookmark) => saveJson(KEYS.khatmahBookmark, bm);
export const loadFavorites = () => loadJson<string[]>(KEYS.favorites, []);
export const saveFavorites = (favs: string[]) => saveJson(KEYS.favorites, favs);

export async function loadAppleUser(): Promise<AppleUserInfo | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEYS.appleUser);
    return raw ? (JSON.parse(raw) as AppleUserInfo) : null;
  } catch {
    return null;
  }
}

export async function saveAppleUser(user: AppleUserInfo | null): Promise<void> {
  try {
    if (!user) {
      await SecureStore.deleteItemAsync(KEYS.appleUser);
    } else {
      await SecureStore.setItemAsync(KEYS.appleUser, JSON.stringify(user));
    }
  } catch {
    // SecureStore unavailable in web preview
  }
}

export async function exportFullBackupJson(): Promise<string> {
  const [settings, prayerLog, tasbihCount, tasbihDaily, khatmah, favorites] = await Promise.all([
    loadSettings(),
    loadPrayerLog(),
    loadTasbihCount(),
    loadTasbihDaily(),
    loadKhatmah(),
    loadFavorites(),
  ]);
  return JSON.stringify(
    {
      app: 'Mishkah iOS (Expo)',
      version: '7.4.0',
      exportedAt: new Date().toISOString(),
      settings,
      prayerLog,
      tasbihCount,
      tasbihDaily,
      khatmah,
      favorites,
    },
    null,
    2
  );
}

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
