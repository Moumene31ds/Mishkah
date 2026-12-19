import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';
import { CIRCADIAN_PALETTES, type CircadianPalette } from '@/theme/glassTheme';
import {
  computePrayerSchedule,
  type PrayerSchedule,
} from '@/lib/prayerService';
import {
  DEFAULT_SETTINGS,
  getTodayDateKey,
  loadAppleUser,
  loadFavorites,
  loadKhatmah,
  loadPrayerLog,
  loadSettings,
  loadTasbihCount,
  loadTasbihDaily,
  saveAppleUser,
  saveFavorites,
  saveKhatmah,
  savePrayerLog,
  saveSettings,
  saveTasbihCount,
  saveTasbihDaily,
  type AppleUserInfo,
  type FivePrayerKey,
  type KhatmahBookmark,
  type MishkahSettings,
  type PrayerLogMap,
  type SavedLocation,
} from '@/lib/storage';
import { reschedulePrayerNotifications } from '@/lib/notifications';
import { hapticMilestone, hapticSelection, hapticSuccess } from '@/lib/haptics';

interface MishkahContextValue {
  ready: boolean;
  nowMs: number;
  settings: MishkahSettings;
  schedule: PrayerSchedule;
  palette: CircadianPalette;
  prayerLog: PrayerLogMap;
  todayLog: Partial<Record<FivePrayerKey, 'ontime' | 'late'>>;
  tasbihCount: number;
  dailyTasbih: number;
  khatmah: KhatmahBookmark;
  favorites: string[];
  appleUser: AppleUserInfo | null;
  standbyOpen: boolean;
  vaultLocked: boolean;
  mosqueQuietActive: boolean;
  updateSettings: (patch: Partial<MishkahSettings>) => Promise<void>;
  setLocationGps: () => Promise<{ ok: boolean; message: string }>;
  setLocationPreset: (loc: SavedLocation) => Promise<void>;
  togglePrayerLogged: (key: FivePrayerKey) => Promise<void>;
  incrementTasbih: () => void;
  resetTasbih: () => void;
  updateKhatmah: (bm: KhatmahBookmark) => void;
  toggleFavorite: (verseKey: string) => void;
  toggleMosqueQuiet: () => Promise<void>;
  setStandbyOpen: (open: boolean) => void;
  unlockVault: () => void;
  setAppleUserInfo: (user: AppleUserInfo | null) => Promise<void>;
  rescheduleAllNotifications: () => Promise<number>;
}

const MishkahContext = createContext<MishkahContextValue | null>(null);

export function MishkahProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [settings, setSettings] = useState<MishkahSettings>(DEFAULT_SETTINGS);
  const [prayerLog, setPrayerLog] = useState<PrayerLogMap>({});
  const [tasbihCount, setTasbihCount] = useState(0);
  const [tasbihDailyMap, setTasbihDailyMap] = useState<Record<string, number>>({});
  const [khatmah, setKhatmah] = useState<KhatmahBookmark>({
    surahId: 1,
    ayahNumber: 1,
    pageNumber: 1,
    updatedAt: Date.now(),
  });
  const [favorites, setFavorites] = useState<string[]>([]);
  const [appleUser, setAppleUser] = useState<AppleUserInfo | null>(null);
  const [standbyOpen, setStandbyOpen] = useState(false);
  const [vaultLocked, setVaultLocked] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Hydrate persisted state on launch
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [s, pl, tc, td, kh, fav, user] = await Promise.all([
        loadSettings(),
        loadPrayerLog(),
        loadTasbihCount(),
        loadTasbihDaily(),
        loadKhatmah(),
        loadFavorites(),
        loadAppleUser(),
      ]);
      if (cancelled) return;
      setSettings(s);
      setPrayerLog(pl);
      setTasbihCount(tc);
      setTasbihDailyMap(td);
      setKhatmah(kh);
      setFavorites(fav);
      setAppleUser(user);
      setVaultLocked(Boolean(s.biometricLockEnabled));
      setReady(true);

      if (s.notificationsEnabled) {
        void reschedulePrayerNotifications(s);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 1-second live ticking clock (paused cleanly while app is backgrounded)
  useEffect(() => {
    const id = setInterval(() => {
      if (AppState.currentState === 'active') {
        setNowMs(Date.now());
      }
    }, 1000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNowMs(Date.now());
      } else if (state === 'background' && settingsRef.current.biometricLockEnabled) {
        setVaultLocked(true);
      }
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);

  // Handle interactive notification actions (MARK_PRAYED / SNOOZE_5M / MOSQUE_QUIET)
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const actionId = response.actionIdentifier;
      const currentSettings = settingsRef.current;
      const snap = computePrayerSchedule({
        latitude: currentSettings.location.latitude,
        longitude: currentSettings.location.longitude,
        timeZone: currentSettings.location.timeZone,
        method: currentSettings.method,
        madhab: currentSettings.madhab,
        highLatitudeRule: currentSettings.highLatitudeRule,
        adjustments: currentSettings.adjustments,
        hijriOffsetDays: currentSettings.hijriOffsetDays,
      });

      if (actionId === 'MARK_PRAYED') {
        // Log the CURRENT prayer phase (already entered), NOT upcoming nextPrayer!
        const pk: FivePrayerKey =
          snap.phase === 'fajr' ||
          snap.phase === 'dhuhr' ||
          snap.phase === 'asr' ||
          snap.phase === 'maghrib' ||
          snap.phase === 'isha'
            ? snap.phase
            : 'isha';
        const today = getTodayDateKey();
        setPrayerLog((prev) => {
          const next = { ...prev, [today]: { ...(prev[today] ?? {}), [pk]: 'ontime' as const } };
          void savePrayerLog(next);
          return next;
        });
      } else if (actionId === 'MOSQUE_QUIET') {
        const until = Date.now() + 30 * 60_000;
        const next = { ...currentSettings, mosqueQuietUntilMs: until };
        setSettings(next);
        void saveSettings(next);
      } else if (actionId === 'SNOOZE_5M') {
        const content = response.notification.request.content;
        void Notifications.scheduleNotificationAsync({
          content: {
            title: content.title ?? 'مِشكاة',
            body: content.body ?? 'تذكير بالصلاة',
            sound: 'default',
            interruptionLevel: 'timeSensitive',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: 300,
          },
        }).catch(() => {});
      }
    });
    return () => sub.remove();
  }, []);

  // Recompute prayer schedule every minute boundary or when settings change
  const minuteBucket = Math.floor(nowMs / 60_000);
  const schedule = useMemo(
    () =>
      computePrayerSchedule({
        latitude: settings.location.latitude,
        longitude: settings.location.longitude,
        timeZone: settings.location.timeZone,
        method: settings.method,
        madhab: settings.madhab,
        highLatitudeRule: settings.highLatitudeRule,
        adjustments: settings.adjustments,
        hijriOffsetDays: settings.hijriOffsetDays,
        now: new Date(minuteBucket * 60_000),
      }),
    [
      minuteBucket,
      settings.location.latitude,
      settings.location.longitude,
      settings.location.timeZone,
      settings.method,
      settings.madhab,
      settings.highLatitudeRule,
      settings.adjustments,
      settings.hijriOffsetDays,
    ]
  );

  // Live remainingMs computed per second
  const liveSchedule = useMemo<PrayerSchedule>(
    () => ({
      ...schedule,
      now: new Date(nowMs),
      remainingMs: Math.max(0, schedule.nextTime.getTime() - nowMs),
    }),
    [schedule, nowMs]
  );

  const palette = CIRCADIAN_PALETTES[liveSchedule.phase];
  const todayKey = getTodayDateKey(new Date(nowMs));
  const todayLog = prayerLog[todayKey] ?? {};
  const dailyTasbih = tasbihDailyMap[todayKey] ?? 0;
  const mosqueQuietActive = settings.mosqueQuietUntilMs > nowMs;

  const updateSettings = useCallback(async (patch: Partial<MishkahSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  }, []);

  const setLocationPreset = useCallback(async (loc: SavedLocation) => {
    await hapticSuccess();
    setSettings((prev) => {
      const next: MishkahSettings = {
        ...prev,
        location: loc,
        method: loc.method ?? prev.method,
      };
      void saveSettings(next);
      if (next.notificationsEnabled) {
        void reschedulePrayerNotifications(next);
      }
      return next;
    });
  }, []);

  const setLocationGps = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return { ok: false, message: 'يرجى منح إذن الموقع الجغرافي لحساب المواقيت بدقة.' };
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const places = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      }).catch(() => []);
      const place = places[0];
      const cityName = place?.city || place?.subregion || place?.region || 'موقعي الحالي';
      const countryName = place?.country || '';
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const nextLoc: SavedLocation = {
        id: 'gps-current',
        cityAr: cityName,
        cityEn: cityName,
        countryAr: countryName,
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        timeZone: tz,
      };
      await setLocationPreset(nextLoc);
      return { ok: true, message: `تم تحديث الموقع إلى ${cityName} بنجاح ✓` };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'تعذر تحديد الموقع الجغرافي.',
      };
    }
  }, [setLocationPreset]);

  const togglePrayerLogged = useCallback(
    async (key: FivePrayerKey) => {
      await hapticSelection();
      const today = getTodayDateKey();
      setPrayerLog((prev) => {
        const day = { ...(prev[today] ?? {}) };
        if (day[key]) {
          delete day[key];
        } else {
          day[key] = 'ontime';
        }
        const next = { ...prev, [today]: day };
        void savePrayerLog(next);
        return next;
      });
    },
    []
  );

  const incrementTasbih = useCallback(() => {
    const today = getTodayDateKey();
    setTasbihCount((prev) => {
      const next = prev + 1;
      const target = settingsRef.current.tasbihTarget;
      if (target > 0 && next % target === 0) {
        void hapticMilestone();
      } else {
        void hapticSelection();
      }
      void saveTasbihCount(next);
      return next;
    });
    setTasbihDailyMap((prev) => {
      const next = { ...prev, [today]: (prev[today] ?? 0) + 1 };
      void saveTasbihDaily(next);
      return next;
    });
  }, []);

  const resetTasbih = useCallback(() => {
    void hapticSelection();
    setTasbihCount(0);
    void saveTasbihCount(0);
  }, []);

  const updateKhatmah = useCallback((bm: KhatmahBookmark) => {
    setKhatmah(bm);
    void saveKhatmah(bm);
  }, []);

  const toggleFavorite = useCallback((verseKey: string) => {
    void hapticSelection();
    setFavorites((prev) => {
      const next = prev.includes(verseKey)
        ? prev.filter((k) => k !== verseKey)
        : [verseKey, ...prev];
      void saveFavorites(next);
      return next;
    });
  }, []);

  const toggleMosqueQuiet = useCallback(async () => {
    await hapticSuccess();
    setSettings((prev) => {
      const active = prev.mosqueQuietUntilMs > Date.now();
      const next = {
        ...prev,
        mosqueQuietUntilMs: active ? 0 : Date.now() + 30 * 60_000,
      };
      void saveSettings(next);
      return next;
    });
  }, []);

  const setAppleUserInfo = useCallback(async (user: AppleUserInfo | null) => {
    setAppleUser(user);
    await saveAppleUser(user);
  }, []);

  const rescheduleAllNotifications = useCallback(async () => {
    return reschedulePrayerNotifications(settingsRef.current);
  }, []);

  const value: MishkahContextValue = {
    ready,
    nowMs,
    settings,
    schedule: liveSchedule,
    palette,
    prayerLog,
    todayLog,
    tasbihCount,
    dailyTasbih,
    khatmah,
    favorites,
    appleUser,
    standbyOpen,
    vaultLocked,
    mosqueQuietActive,
    updateSettings,
    setLocationGps,
    setLocationPreset,
    togglePrayerLogged,
    incrementTasbih,
    resetTasbih,
    updateKhatmah,
    toggleFavorite,
    toggleMosqueQuiet,
    setStandbyOpen,
    unlockVault: () => setVaultLocked(false),
    setAppleUserInfo,
    rescheduleAllNotifications,
  };

  return <MishkahContext.Provider value={value}>{children}</MishkahContext.Provider>;
}

export function useMishkah(): MishkahContextValue {
  const ctx = useContext(MishkahContext);
  if (!ctx) throw new Error('useMishkah must be used inside MishkahProvider');
  return ctx;
}
