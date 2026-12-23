import {
  formatClockAr,
  formatLocalizedHijriDate,
  generateMonthlyPrayerSchedule,
  getLocalizedPrayerName,
  HIJRI_MONTHS_AR,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import type { AppLocale } from '@/data/translations';
import { DEFAULT_STANDARD_MUEZZIN_ID, isFajrOnlyMuezzinId } from '@/data/muezzins';
import {
  getSetting,
  inferGoldenSpiritualHour,
  setSetting,
  type FivePrayerKey,
  type HabitLearningProfile,
} from '@/lib/offlineStore';
import {
  cancelNativePrayerAlarm,
  ensureNativeCustomToneChannel,
  scheduleNativeExactPrayerAlarm,
} from '@/lib/osFeaturesEngine';
import { syncIOSWebPushWindowIfSubscribed } from '@/lib/iosSafariEngine';
export {
  analyzeNotificationScheduleHealth,
  evaluateAlertDeliveryPolicy,
  type AlertDeliveryAction,
  type AlertDeliveryDecision,
  type AlertPolicyInput,
  type NotificationScheduleHealth,
  type ScheduleHealthConflict,
} from '@/lib/notificationIntelligence';

export type PrayerAlertSoundMode =
  | 'full_adhan'
  | 'short_takbir'
  | 'crystal_chime'
  | 'custom_ringtone'
  | 'vibrate_only'
  | 'silent';

export type NotificationToneId =
  | 'crystal_makkah'
  | 'noor_bell'
  | 'soft_dew'
  | 'takbir_short'
  | 'device_default'
  | 'custom_system_uri';

export interface NotificationToneMeta {
  id: NotificationToneId;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  descAr: string;
  descFr: string;
  descEn: string;
  previewUrl?: string;
  rawSound?: string;
}

export const NOTIFICATION_TONE_CATALOG: NotificationToneMeta[] = [
  {
    id: 'crystal_makkah',
    nameAr: 'رنين كريستال الحرم الهادئ',
    nameFr: 'Carillon Cristal du Haram',
    nameEn: 'Haram Crystal Chime',
    descAr: 'نغمة توافقية صافية متدرجة بالهدوء قبل الصلاة والتذكيرات.',
    descFr: 'Harmonie cristalline douce et progressive.',
    descEn: 'Pure ascending harmonic chime for peaceful preparation.',
    previewUrl: '/audio/tones/tone_crystal_makkah.wav',
    rawSound: 'tone_crystal_makkah.wav',
  },
  {
    id: 'noor_bell',
    nameAr: 'نبضة النور الدافئة (حجازي)',
    nameFr: 'Cloche Chaude de Lumière',
    nameEn: 'Warm Noor Hijazi Bell',
    descAr: 'جرس روحاني دافئ مستوحى من أبعاد مقام الحجاز.',
    descFr: 'Sonnerie spirituelle inspirée du maqâm Hijaz.',
    descEn: 'Warm resonant tone inspired by Hijazi intervals.',
    previewUrl: '/audio/tones/tone_noor_bell.wav',
    rawSound: 'tone_noor_bell.wav',
  },
  {
    id: 'soft_dew',
    nameAr: 'قطرات الندى الفجرية',
    nameFr: 'Gouttes de Rosée de l’Aube',
    nameEn: 'Dawn Dew Droplets',
    descAr: 'تنبيه ناعم خفيف جداً للأذكار والسحر دون إزعاج.',
    descFr: 'Gouttelettes délicates idéales pour l’aube et les Athkar.',
    descEn: 'Delicate water-droplet chime gentle enough for dawn.',
    previewUrl: '/audio/tones/tone_soft_dew.wav',
    rawSound: 'tone_soft_dew.wav',
  },
  {
    id: 'takbir_short',
    nameAr: 'تكبيرة الأذان المختصرة (١١ ث)',
    nameFr: 'Takbîr Court (11s)',
    nameEn: 'Short Takbir Call (11s)',
    descAr: 'تكبير مختصر بصوت رخيم دون الأذان الكامل.',
    descFr: 'Takbîr concis de 11 secondes.',
    descEn: 'Reverent 11-second Takbir call.',
    previewUrl: '/audio/adhan/takbir-short.mp3',
    rawSound: 'takbir_short.mp3',
  },
  {
    id: 'device_default',
    nameAr: 'نغمة الإشعارات الافتراضية للهاتف',
    nameFr: 'Sonnerie par défaut du téléphone',
    nameEn: 'Phone Default Notification Tone',
    descAr: 'يستخدم نغمة النظام الافتراضية المضبوطة في هاتفك.',
    descFr: 'Utilise la tonalité système de votre appareil.',
    descEn: 'Uses your device’s default system notification ringtone.',
    rawSound: 'device_default',
  },
  {
    id: 'custom_system_uri',
    nameAr: 'نغمة رنين مخصّصة من الهاتف 📱',
    nameFr: 'Sonnerie personnalisée du téléphone 📱',
    nameEn: 'Custom Phone Ringtone 📱',
    descAr: 'اختر أي نغمة رنين أو ملف صوتي محفوظ في جهازك الأندرويد.',
    descFr: 'Sélectionnez n’importe quelle sonnerie de votre téléphone Android.',
    descEn: 'Pick any ringtone or alarm sound stored on your Android phone.',
  },
];

export type VibrationProfileId =
  | 'adhan_cadence'
  | 'heartbeat_soft'
  | 'double_tap'
  | 'gentle_wave'
  | 'none';

export type SamsungEdgeStyle = 'eclipse' | 'prism' | 'crescent' | 'fireflies' | 'spotlight';
export type SamsungEdgeColorMode = 'circadian' | 'gold' | 'emerald' | 'cyan';
export type AlarmStreamMode = 'notification' | 'alarm_bypass_silent';
export type NotificationEscalationMode = 'instant' | 'gentle_ramp' | 'fajr_persistent';

export interface CustomSmartReminder {
  id: string;
  title: string;
  timeHHMM: string;
  daysOfWeek: number[];
  soundMode: 'crystal_chime' | 'vibrate_only' | 'silent';
  deepLinkUrl: string;
  enabled: boolean;
}

export interface NotificationLogEntry {
  id: string;
  ts: number;
  category: SmartAlertCategory;
  title: string;
  outcome: 'delivered' | 'prayed' | 'snoozed' | 'tested';
  prayerKey?: FivePrayerKey;
}

export type NotificationPresetProfileId =
  | 'balanced'
  | 'ramadan'
  | 'masjid_focus'
  | 'night_qiyam'
  | 'travel';

export interface SamsungAdvancedSettings {
  edgeLightingEnabled: boolean;
  edgeLightingStyle: SamsungEdgeStyle;
  edgeLightingColorMode: SamsungEdgeColorMode;
  nowBarLivePill: boolean;
  briefLockscreenStyle: boolean;
  galaxyWatchBridge: boolean;
  aodNightClockSync: boolean;
}

export interface IPhoneAdvancedSettings {
  dynamicIslandLiveAlerts: boolean;
  timeSensitivePrayers: boolean;
  scheduledSummarySecondary: boolean;
  threadGrouping: boolean;
  liveActivityAutoArm: boolean;
  appleWatchMirrorActions: boolean;
}

export interface PerPrayerAlertRule {
  enabled: boolean;
  mode: PrayerAlertSoundMode;
  customMuezzinId?: string;
  preAlertMinutes: 0 | 5 | 10 | 15 | 20 | 30;
  iqamaMinutes: 0 | 10 | 15 | 20 | 25;
  lastChanceRescueMinutes: 0 | 15 | 20;
}

export interface NotificationSettings {
  enabled: boolean;
  suhoorAlert: boolean;
  iftarAlert: boolean;
  athkarAlert: boolean;
  muezzinId: string;
  alertToneId: NotificationToneId;
  customRingtoneUri?: string;
  customRingtoneTitle?: string;

  // Advanced Smart Engine ("نبض مِشكاة") controls
  perPrayer: Record<FivePrayerKey, PerPrayerAlertRule>;
  fajrSpecialAdhan: boolean;
  fajrFadeInWake: boolean;
  suhoorMinutesBefore: 15 | 30 | 45;
  iftarMinutesBefore: 10 | 15;
  duhaAlert: boolean;
  sunriseShuruqAlert: boolean;
  witrNightAlert: boolean;
  mulkSleepAlert: boolean;
  jumuahOrchestrator: boolean;
  tahajjudAlert: boolean;
  tahajjudMode: 'last_third_start' | 'before_fajr_45' | 'before_fajr_30';
  fastingPreNightAlert: boolean;
  laylatAlQadrAlert: boolean;
  adaptiveHabitWird: boolean;
  quietHoursEnabled: boolean;
  quietStartHour: number;
  quietEndHour: number;
  quietAllowFajr: boolean;
  travelQasrAlert: boolean;
  flipToSilence: boolean;
  antiFatigueEnabled: boolean;
  autoPrayerDnd?: boolean;
  hijriOffsetDays?: number;

  // v6.2.0 Next-Gen Power Controls (Vibration Choreography, Alarm Stream, Snooze, Salawat)
  vibrationPattern: VibrationProfileId;
  alarmStreamMode: AlarmStreamMode;
  snoozeDefaultMinutes: 5 | 10 | 15;
  salawatHourlyAlert: boolean;
  fullScreenWakeModal: boolean;
  activePresetId?: NotificationPresetProfileId;
  customReminders?: CustomSmartReminder[];
  pauseNonObligatoryUntilMs?: number | null;
  escalationMode?: NotificationEscalationMode;
  afterPrayerAthkarAlert?: boolean;
  streakGuardianAlert?: boolean;
  samsung: SamsungAdvancedSettings;
  iphone: IPhoneAdvancedSettings;
}

export const DEFAULT_SAMSUNG_SETTINGS: SamsungAdvancedSettings = {
  edgeLightingEnabled: true,
  edgeLightingStyle: 'eclipse',
  edgeLightingColorMode: 'circadian',
  nowBarLivePill: true,
  briefLockscreenStyle: false,
  galaxyWatchBridge: true,
  aodNightClockSync: true,
};

export const DEFAULT_IPHONE_SETTINGS: IPhoneAdvancedSettings = {
  dynamicIslandLiveAlerts: true,
  timeSensitivePrayers: true,
  scheduledSummarySecondary: false,
  threadGrouping: true,
  liveActivityAutoArm: true,
  appleWatchMirrorActions: true,
};

export const DEFAULT_PER_PRAYER_RULES: Record<FivePrayerKey, PerPrayerAlertRule> = {
  fajr: { enabled: true, mode: 'full_adhan', preAlertMinutes: 15, iqamaMinutes: 20, lastChanceRescueMinutes: 15 },
  dhuhr: { enabled: true, mode: 'full_adhan', preAlertMinutes: 10, iqamaMinutes: 15, lastChanceRescueMinutes: 15 },
  asr: { enabled: true, mode: 'full_adhan', preAlertMinutes: 10, iqamaMinutes: 15, lastChanceRescueMinutes: 15 },
  maghrib: { enabled: true, mode: 'full_adhan', preAlertMinutes: 15, iqamaMinutes: 10, lastChanceRescueMinutes: 15 },
  isha: { enabled: true, mode: 'full_adhan', preAlertMinutes: 10, iqamaMinutes: 15, lastChanceRescueMinutes: 0 },
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  suhoorAlert: true,
  iftarAlert: true,
  athkarAlert: true,
  muezzinId: 'ali-mulla',
  alertToneId: 'crystal_makkah',
  customRingtoneUri: '',
  customRingtoneTitle: '',
  perPrayer: DEFAULT_PER_PRAYER_RULES,
  fajrSpecialAdhan: true,
  fajrFadeInWake: true,
  suhoorMinutesBefore: 30,
  iftarMinutesBefore: 15,
  duhaAlert: true,
  sunriseShuruqAlert: true,
  witrNightAlert: true,
  mulkSleepAlert: true,
  jumuahOrchestrator: true,
  tahajjudAlert: true,
  tahajjudMode: 'last_third_start',
  fastingPreNightAlert: true,
  laylatAlQadrAlert: true,
  adaptiveHabitWird: true,
  quietHoursEnabled: false,
  quietStartHour: 23,
  quietEndHour: 4,
  quietAllowFajr: true,
  travelQasrAlert: true,
  flipToSilence: true,
  antiFatigueEnabled: true,
  hijriOffsetDays: 0,
  vibrationPattern: 'adhan_cadence',
  alarmStreamMode: 'notification',
  snoozeDefaultMinutes: 5,
  salawatHourlyAlert: false,
  fullScreenWakeModal: true,
  activePresetId: 'balanced',
  customReminders: [],
  pauseNonObligatoryUntilMs: null,
  escalationMode: 'gentle_ramp',
  afterPrayerAthkarAlert: true,
  streakGuardianAlert: true,
  samsung: DEFAULT_SAMSUNG_SETTINGS,
  iphone: DEFAULT_IPHONE_SETTINGS,
};

export function mergeNotificationSettings(
  saved?: Partial<NotificationSettings> | null
): NotificationSettings {
  if (!saved) {
    return {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      perPrayer: { ...DEFAULT_PER_PRAYER_RULES },
      customReminders: [],
      pauseNonObligatoryUntilMs: null,
      escalationMode: 'gentle_ramp',
      samsung: { ...DEFAULT_SAMSUNG_SETTINGS },
      iphone: { ...DEFAULT_IPHONE_SETTINGS },
    };
  }
  const mergedPerPrayer: Record<FivePrayerKey, PerPrayerAlertRule> = {
    fajr: { ...DEFAULT_PER_PRAYER_RULES.fajr, ...(saved.perPrayer?.fajr || {}) },
    dhuhr: { ...DEFAULT_PER_PRAYER_RULES.dhuhr, ...(saved.perPrayer?.dhuhr || {}) },
    asr: { ...DEFAULT_PER_PRAYER_RULES.asr, ...(saved.perPrayer?.asr || {}) },
    maghrib: { ...DEFAULT_PER_PRAYER_RULES.maghrib, ...(saved.perPrayer?.maghrib || {}) },
    isha: { ...DEFAULT_PER_PRAYER_RULES.isha, ...(saved.perPrayer?.isha || {}) },
  };
  const savedGlobalIsFajrOnly = isFajrOnlyMuezzinId(saved.muezzinId);
  for (const pk of ['dhuhr', 'asr', 'maghrib', 'isha'] as FivePrayerKey[]) {
    if (isFajrOnlyMuezzinId(mergedPerPrayer[pk].customMuezzinId)) {
      mergedPerPrayer[pk].customMuezzinId = undefined;
    }
  }
  return {
    ...DEFAULT_NOTIFICATION_SETTINGS,
    ...saved,
    muezzinId: savedGlobalIsFajrOnly
      ? DEFAULT_STANDARD_MUEZZIN_ID
      : saved.muezzinId || DEFAULT_STANDARD_MUEZZIN_ID,
    fajrSpecialAdhan: savedGlobalIsFajrOnly
      ? true
      : (saved.fajrSpecialAdhan ?? DEFAULT_NOTIFICATION_SETTINGS.fajrSpecialAdhan),
    perPrayer: mergedPerPrayer,
    customReminders: Array.isArray(saved.customReminders) ? saved.customReminders : [],
    pauseNonObligatoryUntilMs:
      typeof saved.pauseNonObligatoryUntilMs === 'number'
        ? saved.pauseNonObligatoryUntilMs
        : null,
    escalationMode: saved.escalationMode || 'gentle_ramp',
    afterPrayerAthkarAlert: saved.afterPrayerAthkarAlert ?? true,
    streakGuardianAlert: saved.streakGuardianAlert ?? true,
    samsung: { ...DEFAULT_SAMSUNG_SETTINGS, ...(saved.samsung || {}) },
    iphone: { ...DEFAULT_IPHONE_SETTINGS, ...(saved.iphone || {}) },
  };
}

export function resolveVibrationPatternArray(pattern: VibrationProfileId): number[] {
  switch (pattern) {
    case 'heartbeat_soft':
      return [120, 90, 180, 320, 120, 90, 180];
    case 'double_tap':
      return [90, 80, 140];
    case 'gentle_wave':
      return [60, 120, 90, 120, 120];
    case 'none':
      return [];
    case 'adhan_cadence':
    default:
      return [180, 110, 180, 260, 280];
  }
}

export function applyNotificationPreset(
  presetId: NotificationPresetProfileId,
  current: NotificationSettings
): NotificationSettings {
  const base = mergeNotificationSettings(current);
  switch (presetId) {
    case 'ramadan':
      return {
        ...base,
        activePresetId: 'ramadan',
        suhoorAlert: true,
        suhoorMinutesBefore: 45,
        iftarAlert: true,
        iftarMinutesBefore: 15,
        tahajjudAlert: true,
        laylatAlQadrAlert: true,
        fajrSpecialAdhan: true,
        alarmStreamMode: 'alarm_bypass_silent',
        salawatHourlyAlert: true,
        perPrayer: {
          ...base.perPrayer,
          fajr: { ...base.perPrayer.fajr, enabled: true, mode: 'full_adhan', preAlertMinutes: 20 },
          maghrib: { ...base.perPrayer.maghrib, enabled: true, mode: 'full_adhan', preAlertMinutes: 15 },
        },
      };
    case 'masjid_focus':
      return {
        ...base,
        activePresetId: 'masjid_focus',
        autoPrayerDnd: true,
        flipToSilence: true,
        alarmStreamMode: 'notification',
        vibrationPattern: 'gentle_wave',
        perPrayer: {
          fajr: { ...base.perPrayer.fajr, mode: 'short_takbir', preAlertMinutes: 20 },
          dhuhr: { ...base.perPrayer.dhuhr, mode: 'vibrate_only', preAlertMinutes: 15 },
          asr: { ...base.perPrayer.asr, mode: 'vibrate_only', preAlertMinutes: 15 },
          maghrib: { ...base.perPrayer.maghrib, mode: 'vibrate_only', preAlertMinutes: 15 },
          isha: { ...base.perPrayer.isha, mode: 'vibrate_only', preAlertMinutes: 15 },
        },
      };
    case 'night_qiyam':
      return {
        ...base,
        activePresetId: 'night_qiyam',
        tahajjudAlert: true,
        tahajjudMode: 'last_third_start',
        witrNightAlert: true,
        mulkSleepAlert: true,
        fajrFadeInWake: true,
        fajrSpecialAdhan: true,
        alarmStreamMode: 'alarm_bypass_silent',
        quietHoursEnabled: true,
        quietAllowFajr: true,
      };
    case 'travel':
      return {
        ...base,
        activePresetId: 'travel',
        travelQasrAlert: true,
        salawatHourlyAlert: false,
        perPrayer: {
          ...base.perPrayer,
          dhuhr: { ...base.perPrayer.dhuhr, mode: 'short_takbir', lastChanceRescueMinutes: 20 },
          asr: { ...base.perPrayer.asr, mode: 'short_takbir', lastChanceRescueMinutes: 20 },
          maghrib: { ...base.perPrayer.maghrib, mode: 'short_takbir', lastChanceRescueMinutes: 20 },
          isha: { ...base.perPrayer.isha, mode: 'short_takbir', lastChanceRescueMinutes: 20 },
        },
      };
    case 'balanced':
    default:
      return {
        ...DEFAULT_NOTIFICATION_SETTINGS,
        enabled: base.enabled,
        muezzinId: base.muezzinId,
        alertToneId: base.alertToneId,
        customRingtoneUri: base.customRingtoneUri,
        customRingtoneTitle: base.customRingtoneTitle,
        samsung: base.samsung,
        iphone: base.iphone,
        activePresetId: 'balanced',
      };
  }
}

export type SmartAlertCategory =
  | 'adhan'
  | 'pre_adhan'
  | 'iqama'
  | 'rescue'
  | 'suhoor'
  | 'iftar_prep'
  | 'athkar'
  | 'shuruq'
  | 'duha'
  | 'witr'
  | 'mulk'
  | 'jumuah'
  | 'tahajjud'
  | 'fasting_intent'
  | 'qadr'
  | 'habit_wird'
  | 'salawat'
  | 'snooze'
  | 'custom';

export interface ScheduledSmartAlert {
  id: number;
  fireAt: Date;
  category: SmartAlertCategory;
  prayerKey?: FivePrayerKey;
  title: string;
  body: string;
  channelId: string;
  soundMode: PrayerAlertSoundMode | 'gentle_chime';
  actionTypeId?: 'PRAYER_ACTIONS' | 'FASTING_ACTIONS' | 'WIRD_ACTIONS';
  deepLinkUrl: string;
  dateKey: string;
  /** Unique dedup key across runtime ticks */
  eventKey: string;
}

export interface NotificationDiagnostics {
  platform: 'native-android' | 'native-ios' | 'web';
  permission: 'granted' | 'denied' | 'prompt' | 'unsupported';
  exactAlarm: 'granted' | 'denied' | 'prompt' | 'not_applicable';
  pendingCount: number;
  mosqueQuietActive: boolean;
}

const ADHAN_CHANNEL_PREFIX = 'mishkah_adhan_v2';
const TAKBIR_SHORT_CHANNEL_ID = 'mishkah_takbir_short_v2';
const PRE_ALERT_CHANNEL_ID = 'mishkah_pre_alert_v2';
const ATHKAR_CHANNEL_ID = 'mishkah_athkar_v2';
const SMART_SPIRITUAL_CHANNEL_ID = 'mishkah_smart_spiritual_v2';
const SILENT_CHANNEL_ID = 'mishkah_silent_v2';
const VIBRATE_CHANNEL_ID = 'mishkah_vibrate_v2';

const activeWebSnoozeTimers = new Set<ReturnType<typeof setTimeout>>();

function getHourInTimeZone(date: Date, timeZone?: string): number {
  if (!timeZone) return date.getHours();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const val = Number(parts.find((p) => p.type === 'hour')?.value ?? NaN);
    if (Number.isFinite(val)) return val % 24;
  } catch {
    // Fallback to local hour
  }
  return date.getHours();
}

function getMinuteInTimeZone(date: Date, timeZone?: string): number {
  if (!timeZone) return date.getMinutes();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      minute: '2-digit',
    }).formatToParts(date);
    const val = Number(parts.find((p) => p.type === 'minute')?.value ?? NaN);
    if (Number.isFinite(val)) return val % 60;
  } catch {
    // Fallback to local minute
  }
  return date.getMinutes();
}

function isWithinQuietHours(
  date: Date,
  settings: NotificationSettings,
  timeZone?: string
): boolean {
  if (!settings.quietHoursEnabled) return false;
  const h = getHourInTimeZone(date, timeZone);
  const start = settings.quietStartHour;
  const end = settings.quietEndHour;
  if (start === end) return false;
  if (start < end) return h >= start && h < end;
  return h >= start || h < end;
}

function getSafeMuezzinChannelIds(muezzinId: string) {
  const safeKey = muezzinId.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'ali_mulla';
  return {
    adhanChannelId: `${ADHAN_CHANNEL_PREFIX}_${safeKey}`,
    adhanSoundFile: `adhan_${safeKey}.mp3`,
    fajrChannelId: `${ADHAN_CHANNEL_PREFIX}_fajr`,
    fajrSoundFile: 'adhan_fajr.mp3',
  };
}

/**
 * Resolves the exact Adhan audio & notification channel for a given obligatory prayer.
 * Guarantees that the dedicated Fajr Adhan ("الصلاة خير من النوم" / adhan_fajr / malek-chebae)
 * is strictly restricted to Fajr prayer and can NEVER play for Dhuhr, Asr, Maghrib, or Isha.
 */
export function resolvePrayerAdhanSound(
  prayerKey: FivePrayerKey,
  settings: Pick<NotificationSettings, 'muezzinId' | 'fajrSpecialAdhan' | 'perPrayer'>
): {
  muezzinId: string;
  useFajrSpecial: boolean;
  channelId: string;
  rawSoundFile: string;
  rawSoundName: string;
} {
  const safeGlobalMuezzin = isFajrOnlyMuezzinId(settings.muezzinId)
    ? DEFAULT_STANDARD_MUEZZIN_ID
    : settings.muezzinId || DEFAULT_STANDARD_MUEZZIN_ID;
  const rawCustom = settings.perPrayer?.[prayerKey]?.customMuezzinId;

  if (prayerKey === 'fajr') {
    if (rawCustom && !isFajrOnlyMuezzinId(rawCustom)) {
      const ch = getSafeMuezzinChannelIds(rawCustom);
      return {
        muezzinId: rawCustom,
        useFajrSpecial: false,
        channelId: ch.adhanChannelId,
        rawSoundFile: ch.adhanSoundFile,
        rawSoundName: ch.adhanSoundFile.replace('.mp3', ''),
      };
    }
    if (settings.fajrSpecialAdhan || isFajrOnlyMuezzinId(rawCustom)) {
      const fajrCh = getSafeMuezzinChannelIds(safeGlobalMuezzin);
      return {
        muezzinId: 'malek-chebae',
        useFajrSpecial: true,
        channelId: fajrCh.fajrChannelId,
        rawSoundFile: 'adhan_fajr.mp3',
        rawSoundName: 'adhan_fajr',
      };
    }
    const ch = getSafeMuezzinChannelIds(safeGlobalMuezzin);
    return {
      muezzinId: safeGlobalMuezzin,
      useFajrSpecial: false,
      channelId: ch.adhanChannelId,
      rawSoundFile: ch.adhanSoundFile,
      rawSoundName: ch.adhanSoundFile.replace('.mp3', ''),
    };
  }

  // Non-Fajr prayers: NEVER use Fajr special Adhan or any fajrOnly muezzin
  const effectiveMuezzin =
    rawCustom && !isFajrOnlyMuezzinId(rawCustom) ? rawCustom : safeGlobalMuezzin;
  const ch = getSafeMuezzinChannelIds(effectiveMuezzin);
  return {
    muezzinId: effectiveMuezzin,
    useFajrSpecial: false,
    channelId: ch.adhanChannelId,
    rawSoundFile: ch.adhanSoundFile,
    rawSoundName: ch.adhanSoundFile.replace('.mp3', ''),
  };
}

export function resolveToneChannelAndSound(settings: Pick<NotificationSettings, 'alertToneId' | 'customRingtoneUri'>): {
  channelId: string;
  rawSoundFile?: string;
  nativeSoundSpec: string;
} {
  const toneId = settings.alertToneId || 'crystal_makkah';
  if (toneId === 'custom_system_uri' && settings.customRingtoneUri?.startsWith('content://')) {
    const hash = Math.abs(
      Array.from(settings.customRingtoneUri).reduce(
        (acc, ch) => ((acc * 31 + ch.charCodeAt(0)) | 0),
        0
      ) % 1000000
    );
    return {
      channelId: `mishkah_custom_tone_${hash}`,
      nativeSoundSpec: settings.customRingtoneUri,
    };
  }
  if (toneId === 'device_default') {
    return {
      channelId: `mishkah_custom_tone_${Math.abs('device_default'.split('').reduce((a, c) => ((a * 31 + c.charCodeAt(0)) | 0), 0) % 1000000)}`,
      nativeSoundSpec: 'device_default',
    };
  }
  if (toneId === 'takbir_short') {
    return {
      channelId: TAKBIR_SHORT_CHANNEL_ID,
      rawSoundFile: 'takbir_short.mp3',
      nativeSoundSpec: 'takbir_short',
    };
  }
  if (toneId === 'noor_bell') {
    return {
      channelId: 'mishkah_tone_noor_bell_v2',
      rawSoundFile: 'tone_noor_bell.wav',
      nativeSoundSpec: 'tone_noor_bell',
    };
  }
  if (toneId === 'soft_dew') {
    return {
      channelId: 'mishkah_tone_soft_dew_v2',
      rawSoundFile: 'tone_soft_dew.wav',
      nativeSoundSpec: 'tone_soft_dew',
    };
  }
  return {
    channelId: 'mishkah_tone_crystal_makkah_v2',
    rawSoundFile: 'tone_crystal_makkah.wav',
    nativeSoundSpec: 'tone_crystal_makkah',
  };
}

/**
 * Generates a unified, deduplicated multi-day timeline of intelligent Islamic alerts
 * (Rolling 7-Day Horizon, capped safely for OS scheduling quotas).
 * Strictly separates Adhan channels from Pre-Adhan / Suhoor / Iftar preparation chimes!
 */
export function buildSmartAlertTimeline(params: {
  schedule: PrayerScheduleSnapshot;
  settings: NotificationSettings;
  locale: AppLocale;
  habitProfile?: HabitLearningProfile;
  horizonDays?: number;
  nowMs?: number;
}): ScheduledSmartAlert[] {
  const { schedule, settings, locale, habitProfile } = params;
  const nowMs = params.nowMs ?? Date.now();
  const daysCount = Math.max(1, Math.min(14, params.horizonDays ?? 7));
  const tz = schedule.coordinates.timeZone;

  const customToneMeta = resolveToneChannelAndSound(settings);

  // Start 1 day prior so pre-Fajr (00:00–05:00) Tahajjud from yesterday night is still captured
  const rows = generateMonthlyPrayerSchedule(
    schedule.coordinates.latitude,
    schedule.coordinates.longitude,
    schedule.method,
    schedule.madhab,
    new Date(nowMs - 24 * 3600_000),
    {
      timeZone: tz,
      highLatitudeRule: schedule.highLatitudeRule,
      adjustments: schedule.adjustments,
      precisionConfig: schedule.precisionConfig,
      altitudeMeters: schedule.coordinates.altitudeMeters,
      hijriOffsetDays: settings.hijriOffsetDays ?? 0,
      days: daysCount + 1,
    }
  );

  const alerts: ScheduledSmartAlert[] = [];
  let seqId = 1000;
  const nextId = () => ++seqId;

  const isMosqueQuiet =
    Boolean(habitProfile?.mosqueQuietUntilMs && habitProfile.mosqueQuietUntilMs > nowMs);

  const goldenHour = habitProfile ? inferGoldenSpiritualHour(habitProfile) : 20;

  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const dayIdx = Math.max(0, rowIdx - 1);
    const row = rows[rowIdx];
    const nextRow = rows[rowIdx + 1];
    const hijriDay = row.hijriDay ?? schedule.hijri.day;
    const hijriMonth = row.hijriMonth ?? schedule.hijri.month;
    const hijriYear = row.hijriYear ?? schedule.hijri.year;
    const weekday = row.weekday ?? new Date(row.fajr).getDay();
    const hijriLine = formatLocalizedHijriDate(
      {
        year: hijriYear,
        month: hijriMonth,
        day: hijriDay,
        monthNameAr: HIJRI_MONTHS_AR[hijriMonth - 1] || '',
      },
      locale
    );

    const isForbiddenFastDay =
      (hijriMonth === 10 && hijriDay === 1) ||
      (hijriMonth === 12 && hijriDay >= 10 && hijriDay <= 13);

    const isArmedFastDay =
      !isForbiddenFastDay &&
      (hijriMonth === 9 ||
        habitProfile?.armedFastingDateKey === row.dateKey ||
        (hijriMonth === 12 && hijriDay === 9) ||
        (hijriMonth === 1 && (hijriDay === 9 || hijriDay === 10)));

    const prayerPairs: Array<{
      key: FivePrayerKey;
      timeMs: number;
      endMs: number;
    }> = [
      { key: 'fajr', timeMs: row.fajr, endMs: row.sunrise },
      { key: 'dhuhr', timeMs: row.dhuhr, endMs: row.asr },
      { key: 'asr', timeMs: row.asr, endMs: row.maghrib },
      { key: 'maghrib', timeMs: row.maghrib, endMs: row.isha },
      { key: 'isha', timeMs: row.isha, endMs: row.middleOfTheNight ?? row.isha + 3 * 3600_000 },
    ];

    for (const p of prayerPairs) {
      const rule = settings.perPrayer[p.key];
      if (!rule?.enabled) continue;
      const pName = getLocalizedPrayerName(p.key, locale);

      // 1. Pre-Adhan Preparation Chime (SEPARATE gentle channel — NEVER full Adhan!)
      // Only skip Fajr/Maghrib pre-alert on armed fasting days where dedicated Suhoor/Iftar alerts fire instead.
      const coveredByFastingPrep =
        isArmedFastDay &&
        ((p.key === 'fajr' && settings.suhoorAlert) ||
          (p.key === 'maghrib' && settings.iftarAlert));
      if (rule.preAlertMinutes > 0 && !coveredByFastingPrep) {
        const preMs = p.timeMs - rule.preAlertMinutes * 60_000;
        const preDate = new Date(preMs);
        if (preMs > nowMs && !isWithinQuietHours(preDate, settings, tz)) {
          alerts.push({
            id: nextId(),
            fireAt: preDate,
            category: 'pre_adhan',
            prayerKey: p.key,
            title:
              locale === 'fr'
                ? `${pName} dans ${rule.preAlertMinutes} min`
                : locale === 'en'
                  ? `${pName} in ${rule.preAlertMinutes} mins`
                  : `اقتربت صلاة ${pName} — بقي ${rule.preAlertMinutes} دقيقة`,
            body:
              locale === 'fr'
                ? 'Préparez vos ablutions en sérénité avant l’appel à la prière.'
                : locale === 'en'
                  ? 'A gentle moment to make Wudu and prepare your heart for prayer.'
                  : 'تهيأ بالوضوء والسكينة لاستقبال الصلاة في أول وقتها.',
            channelId: customToneMeta.channelId,
            soundMode: 'gentle_chime',
            deepLinkUrl: '/',
            dateKey: row.dateKey,
            eventKey: `${row.dateKey}-pre-${p.key}`,
          });
        }
      }

      // 2. Exact Prayer Adhan Alert
      const adhanDate = new Date(p.timeMs);
      const allowDuringQuiet = p.key === 'fajr' && settings.quietAllowFajr;
      if (p.timeMs > nowMs && (!isWithinQuietHours(adhanDate, settings, tz) || allowDuringQuiet)) {
        const resolvedAdhan = resolvePrayerAdhanSound(p.key, settings);
        const resolvedChannelId = isMosqueQuiet
          ? SILENT_CHANNEL_ID
          : rule.mode === 'silent'
            ? SILENT_CHANNEL_ID
            : rule.mode === 'vibrate_only'
              ? VIBRATE_CHANNEL_ID
              : rule.mode === 'crystal_chime' || rule.mode === 'custom_ringtone'
                ? customToneMeta.channelId
                : rule.mode === 'short_takbir'
                  ? TAKBIR_SHORT_CHANNEL_ID
                  : resolvedAdhan.channelId;

        alerts.push({
          id: nextId(),
          fireAt: adhanDate,
          category: 'adhan',
          prayerKey: p.key,
          title:
            locale === 'fr'
              ? `Heure de la prière ${pName} (${formatClockAr(adhanDate, tz)})`
              : locale === 'en'
                ? `Time for ${pName} Prayer (${formatClockAr(adhanDate, tz)})`
                : locale === 'tr'
                  ? `${pName} Ezanı Vakti (${formatClockAr(adhanDate, tz)})`
                  : locale === 'id'
                    ? `Waktunya Sholat ${pName} (${formatClockAr(adhanDate, tz)})`
                    : locale === 'ur'
                      ? `نمازِ ${pName} کا وقت ہو گیا (${formatClockAr(adhanDate, tz)})`
                      : `حان الآن موعد أذان ${pName} (${formatClockAr(adhanDate, tz)})`,
          body:
            p.key === 'fajr'
              ? locale === 'fr'
                ? `La prière est meilleure que le sommeil — ${hijriLine}`
                : locale === 'en'
                  ? `Prayer is better than sleep — ${hijriLine}`
                  : locale === 'tr'
                    ? `Namaz uykudan hayırlıdır — ${hijriLine}`
                    : locale === 'id'
                      ? `Sholat lebih baik daripada tidur — ${hijriLine}`
                      : locale === 'ur'
                        ? `نماز نیند سے بہتر ہے — ${hijriLine}`
                        : `الصلاة خير من النوم — ${hijriLine}`
              : locale === 'fr'
                ? `Hayya ‘alâ as-Salâh — ${hijriLine}`
                : locale === 'en'
                  ? `Hayya ‘ala as-Salah — ${hijriLine}`
                  : locale === 'tr'
                    ? `Haydi namaza, haydi kurtuluşa — ${hijriLine}`
                    : locale === 'id'
                      ? `Mari menunaikan sholat, mari menuju kemenangan — ${hijriLine}`
                      : locale === 'ur'
                        ? `آؤ نماز کی طرف، آؤ کامیابی کی طرف — ${hijriLine}`
                        : `حيّ على الصلاة، حيّ على الفلاح — ${hijriLine}`,
          channelId: resolvedChannelId,
          soundMode: isMosqueQuiet ? 'silent' : rule.mode,
          actionTypeId: 'PRAYER_ACTIONS',
          deepLinkUrl: `/?action=prayer-entered&prayer=${p.key}`,
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-adhan-${p.key}`,
        });
      }

      // 3. Iqama / Post-Adhan Reminder (only for days 0..1 to keep notification budget lean)
      if (rowIdx >= 1 && dayIdx <= 1 && rule.iqamaMinutes > 0) {
        const iqamaMs = p.timeMs + rule.iqamaMinutes * 60_000;
        const iqamaDate = new Date(iqamaMs);
        if (iqamaMs > nowMs && iqamaMs < p.endMs - 10 * 60_000 && !isWithinQuietHours(iqamaDate, settings, tz)) {
          alerts.push({
            id: nextId(),
            fireAt: iqamaDate,
            category: 'iqama',
            prayerKey: p.key,
            title:
              locale === 'fr'
                ? `Iqâmah de ${pName} — Dou‘a exaucée`
                : locale === 'en'
                  ? `${pName} Iqama Window — Answered Dua`
                  : `اقتربت إقامة صلاة ${pName} — الدعاء بين الأذان والإقامة لا يُرد`,
            body:
              locale === 'fr'
                ? 'Invoquez Allah entre l’Adhan et l’Iqâmah puis réciter les Athkar après la prière.'
                : locale === 'en'
                  ? 'Make a heartfelt Dua between Adhan and Iqama, then log your prayer.'
                  : 'اغتنم الدعاء الآن وتذكّر أذكار ما بعد الصلاة.',
            channelId: ATHKAR_CHANNEL_ID,
            soundMode: 'gentle_chime',
            actionTypeId: 'PRAYER_ACTIONS',
            deepLinkUrl: '/?sheet=khatmah',
            dateKey: row.dateKey,
            eventKey: `${row.dateKey}-iqama-${p.key}`,
          });
        }
      }

      // 4. Last-Chance Prayer Window Rescue Alert (before prayer window expires!)
      if (rowIdx >= 1 && dayIdx <= 2 && rule.lastChanceRescueMinutes > 0) {
        const rescueMs = p.endMs - rule.lastChanceRescueMinutes * 60_000;
        const rescueDate = new Date(rescueMs);
        if (
          rescueMs > nowMs &&
          rescueMs > p.timeMs + 20 * 60_000 &&
          !isWithinQuietHours(rescueDate, settings, tz)
        ) {
          alerts.push({
            id: nextId(),
            fireAt: rescueDate,
            category: 'rescue',
            prayerKey: p.key,
            title:
              locale === 'fr'
                ? `Rappel doux : ${rule.lastChanceRescueMinutes} min avant la fin de ${pName}`
                : locale === 'en'
                  ? `Gentle Rescue: ${rule.lastChanceRescueMinutes} mins left for ${pName}`
                  : `تدارك صلاة ${pName} — بقي ${rule.lastChanceRescueMinutes} دقيقة على خروج الوقت`,
            body:
              locale === 'fr'
                ? 'Si vous l’avez déjà accomplie, qu’Allah l’accepte ! Sinon, saisissez ce moment.'
                : locale === 'en'
                  ? 'If you already prayed, may Allah accept it! Otherwise, catch the window calmly.'
                  : 'إن كنت قد صليت فتقبّل الله منك، وإلا فبادر قبل خروج الوقت برفق.',
            channelId: SMART_SPIRITUAL_CHANNEL_ID,
            soundMode: 'gentle_chime',
            actionTypeId: 'PRAYER_ACTIONS',
            deepLinkUrl: `/?action=mark-prayed&prayer=${p.key}`,
            dateKey: row.dateKey,
            eventKey: `${row.dateKey}-rescue-${p.key}`,
          });
        }
      }
    }

    // 5. Suhoor Preparation Alert (ONLY on genuine fasting days — never year-round or on Eid!)
    if (settings.suhoorAlert && isArmedFastDay) {
      const suhoorMs = row.fajr - settings.suhoorMinutesBefore * 60_000;
      if (suhoorMs > nowMs) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(suhoorMs),
          category: 'suhoor',
          prayerKey: 'fajr',
          title:
            locale === 'fr'
              ? `Rappel Souhour — ${settings.suhoorMinutesBefore} min avant Fajr`
              : locale === 'en'
                ? `Suhoor Reminder — ${settings.suhoorMinutesBefore} mins before Fajr`
                : `تنبيه السحور — بقي ${settings.suhoorMinutesBefore} دقيقة على أذان الفجر`,
          body:
            locale === 'fr'
              ? 'Prenez le Souhour, car il renferme une bénédiction (son doux distinct de l’Adhan).'
              : locale === 'en'
                ? 'Take Suhoor for in it is blessing — gentle chime distinct from Fajr Adhan.'
                : 'تسحّروا فإن في السحور بركة — تنبيه تمهيدي لطيف قبل دخول الفجر.',
          channelId: PRE_ALERT_CHANNEL_ID,
          soundMode: 'gentle_chime',
          deepLinkUrl: '/?sheet=night',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-suhoor`,
        });
      }
    }

    // 6. Pre-Iftar / Maghrib Dua Alert (ONLY on genuine fasting days — never year-round or on Eid!)
    if (settings.iftarAlert && isArmedFastDay) {
      const iftarMs = row.maghrib - settings.iftarMinutesBefore * 60_000;
      if (iftarMs > nowMs) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(iftarMs),
          category: 'iftar_prep',
          prayerKey: 'maghrib',
          title:
            locale === 'fr'
              ? `Préparation Maghrib — ${settings.iftarMinutesBefore} min restantes`
              : locale === 'en'
                ? `Approaching Maghrib — ${settings.iftarMinutesBefore} mins left`
                : `اقترب أذان المغرب — بقي ${settings.iftarMinutesBefore} دقيقة (لم يدخل الوقت بعد)`,
          body:
            locale === 'fr'
              ? 'Moment précieux d’invocation avant la rupture du jeûne.'
              : locale === 'en'
                ? 'Precious moments of answered Dua before Sunset — wait for the actual Adhan.'
                : 'للصائم عند فطره دعوة لا تُرد — اغتنم الدعاء ريثما يصدح أذان المغرب.',
          channelId: PRE_ALERT_CHANNEL_ID,
          soundMode: 'gentle_chime',
          deepLinkUrl: '/',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-iftar-prep`,
        });
      }
    }

    // 7. Morning & Evening Athkar (days 0..3)
    if (settings.athkarAlert && rowIdx >= 1 && dayIdx <= 3) {
      const morningMs = row.sunrise + 15 * 60_000;
      if (morningMs > nowMs && !isWithinQuietHours(new Date(morningMs), settings, tz)) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(morningMs),
          category: 'athkar',
          title:
            locale === 'fr'
              ? 'Invocations du matin (Athkar)'
              : locale === 'en'
                ? 'Morning Athkar Sanctuary'
                : 'ورد أذكار الصباح',
          body:
            locale === 'fr'
              ? 'Asbahnâ wa asbaha al-Moulkou lillâh — quelques minutes de sérénité.'
              : locale === 'en'
                ? 'Asbahna wa asbaha al-Mulku lillah — shield your day in peace.'
                : 'أصبحنا وأصبح الملك لله — دقائق من الحصن والسكينة ليومك.',
          channelId: ATHKAR_CHANNEL_ID,
          soundMode: 'gentle_chime',
          actionTypeId: 'WIRD_ACTIONS',
          deepLinkUrl: '/?sheet=khatmah&athkar=morning',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-athkar-morning`,
        });
      }

      const eveningMs = row.asr + 30 * 60_000;
      if (eveningMs > nowMs && !isWithinQuietHours(new Date(eveningMs), settings, tz)) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(eveningMs),
          category: 'athkar',
          title:
            locale === 'fr'
              ? 'Invocations du soir (Athkar)'
              : locale === 'en'
                ? 'Evening Athkar Sanctuary'
                : 'ورد أذكار المساء',
          body:
            locale === 'fr'
              ? 'Amsaynâ wa amsâ al-Moulkou lillâh — apaisez votre cœur avant la nuit.'
              : locale === 'en'
                ? 'Amsayna wa amsa al-Mulku lillah — illuminate your evening with Dhikr.'
                : 'أمسينا وأمسى الملك لله — حصّن قلبك بالذكر قبل الغروب.',
          channelId: ATHKAR_CHANNEL_ID,
          soundMode: 'gentle_chime',
          actionTypeId: 'WIRD_ACTIONS',
          deepLinkUrl: '/?sheet=khatmah&athkar=evening',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-athkar-evening`,
        });
      }
    }

    // 8. Salat al-Duha & Sunrise Ishraq Alerts (days 0..2)
    if (settings.sunriseShuruqAlert && rowIdx >= 1 && dayIdx <= 2) {
      const ishraqMs = row.sunrise + 16 * 60_000;
      if (ishraqMs > nowMs && !isWithinQuietHours(new Date(ishraqMs), settings, tz)) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(ishraqMs),
          category: 'shuruq',
          title:
            locale === 'fr'
              ? 'Temps d’Al-Ichrâq — Récompense d’un Hajj & ‘Omra'
              : locale === 'en'
                ? 'Ishraq Window Open — Reward of Hajj & Umrah'
                : 'دخل وقت الإشراق — أجر حجة وعمرة تامة',
          body:
            locale === 'fr'
              ? 'Le soleil s’est élevé : deux rak‘at d’Ichrâq après le dhikr du Fajr illuminent votre matinée.'
              : locale === 'en'
                ? 'The sun has risen cleanly: two calm Rak‘ahs of Ishraq carry immense prophetic reward.'
                : 'ارتفعت الشمس قيد رمح — ركعتا الإشراق بعد ذكر الفجر تعدلان أجر حجة وعمرة تامة تامة.',
          channelId: ATHKAR_CHANNEL_ID,
          soundMode: 'gentle_chime',
          deepLinkUrl: '/?sheet=worship',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-shuruq`,
        });
      }
    }

    if (settings.duhaAlert && rowIdx >= 1 && dayIdx <= 2) {
      const duhaMs = row.sunrise + 35 * 60_000;
      if (duhaMs > nowMs && !isWithinQuietHours(new Date(duhaMs), settings, tz)) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(duhaMs),
          category: 'duha',
          title:
            locale === 'fr'
              ? 'Temps béni de Salat ad-Douhâ'
              : locale === 'en'
                ? 'Salat al-Duha Window Open'
                : 'دخول وقت صلاة الضحى (صلاة الأوابين)',
          body:
            locale === 'fr'
              ? 'Deux rak‘at de Douhâ équivalent à 360 aumônes pour vos articulations.'
              : locale === 'en'
                ? 'Two calm Rak‘ahs fulfill charity on behalf of all 360 joints.'
                : 'ركعتا الضحى تجزي عن ثلاثمائة وستين صدقة — دقائق من البركة.',
          channelId: ATHKAR_CHANNEL_ID,
          soundMode: 'gentle_chime',
          deepLinkUrl: '/?sheet=worship',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-duha`,
        });
      }
    }

    // 8c. Witr Night Seal & Surah Al-Mulk Sleep Protection (days 0..2)
    if (settings.witrNightAlert && dayIdx <= 2) {
      const witrMs = row.isha + 65 * 60_000;
      if (witrMs > nowMs && !isWithinQuietHours(new Date(witrMs), settings, tz)) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(witrMs),
          category: 'witr',
          title:
            locale === 'fr'
              ? 'Salat al-Witr — Sceau lumineux de votre journée'
              : locale === 'en'
                ? 'Salat al-Witr — Seal Your Night Prayer'
                : 'تذكير صلاة الوتر — مسك ختام يومك',
          body:
            locale === 'fr'
              ? '« Faites du Witr votre dernière prière de la nuit » — même par une seule rak‘ah.'
              : locale === 'en'
                ? '“Make Witr the final prayer of your night” — seal your day in tranquility.'
                : '«اجعلوا آخر صلاتكم بالليل وتراً» — ركعة خاشعة تختم بها صحيفتك قبل المنام.',
          channelId: SMART_SPIRITUAL_CHANNEL_ID,
          soundMode: 'gentle_chime',
          deepLinkUrl: '/?sheet=night',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-witr`,
        });
      }
    }

    if (settings.mulkSleepAlert && dayIdx <= 2) {
      const mulkMs = row.isha + 100 * 60_000;
      if (mulkMs > nowMs && !isWithinQuietHours(new Date(mulkMs), settings, tz)) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(mulkMs),
          category: 'mulk',
          title:
            locale === 'fr'
              ? 'Sourate Al-Mulk & Invocations du sommeil'
              : locale === 'en'
                ? 'Surah Al-Mulk — Nightly Shield Before Sleep'
                : 'سورة الملك المنجية وأذكار النوم',
          body:
            locale === 'fr'
              ? 'Trente versets qui intercèdent pour leur lecteur — appuyez pour lire Sourate Al-Mulk.'
              : locale === 'en'
                ? 'Thirty verses that intercede for their reciter — tap to open Surah Al-Mulk directly.'
                : 'ثلاثون آية شفعت لصاحبها حتى غُفر له — انقر لفتح سورة الملك مباشرة قبل المنام.',
          channelId: ATHKAR_CHANNEL_ID,
          soundMode: 'gentle_chime',
          actionTypeId: 'WIRD_ACTIONS',
          deepLinkUrl: '/?sheet=quran&surah=67',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-mulk`,
        });
      }
    }

    // 9. Dynamic Last-Third Tahajjud Smart Alarm (adapts automatically to night length!)
    if (settings.tahajjudAlert && dayIdx <= 3) {
      const targetFajr = nextRow ? nextRow.fajr : row.fajr + 24 * 3600_000;
      const tahajjudMs =
        settings.tahajjudMode === 'last_third_start'
          ? row.lastThird
          : settings.tahajjudMode === 'before_fajr_45'
            ? targetFajr - 45 * 60_000
            : targetFajr - 30 * 60_000;
      if (tahajjudMs > nowMs) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(tahajjudMs),
          category: 'tahajjud',
          title:
            locale === 'fr'
              ? 'Dernier tiers de la nuit — Temps du Tahajjoud'
              : locale === 'en'
                ? 'Last Third of Night — Sacred Tahajjud'
                : 'دخل الثلث الأخير من الليل — وقت السحر والقيام',
          body:
            locale === 'fr'
              ? 'L’heure bénie où Allah exauce les invocations et pardonne aux repentants.'
              : locale === 'en'
                ? 'The tranquil window of divine descent, Witr, and answered supplication.'
                : 'ساعة التنزّل الإلهي والاستغفار — ركعتان في سكون السحر تنيران قلبك.',
          channelId: SMART_SPIRITUAL_CHANNEL_ID,
          soundMode: 'gentle_chime',
          deepLinkUrl: '/?sheet=night',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-tahajjud`,
        });
      }
    }

    // 10. Jumu'ah Orchestrator (Friday Surat Al-Kahf + Hour of Response 45m before Maghrib!)
    if (settings.jumuahOrchestrator && weekday === 5) {
      const kahfMs = row.sunrise + 90 * 60_000;
      if (kahfMs > nowMs) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(kahfMs),
          category: 'jumuah',
          title:
            locale === 'fr'
              ? 'Vendredi béni — Sourate Al-Kahf & Salawât'
              : locale === 'en'
                ? 'Blessed Jumu‘ah — Surah Al-Kahf & Salawat'
                : 'جمعة مباركة — نور سورة الكهف والصلاة على النبي ﷺ',
          body:
            locale === 'fr'
              ? 'Lire Sourate Al-Kahf le vendredi illumine jusqu’au vendredi suivant.'
              : locale === 'en'
                ? 'Reciting Surah Al-Kahf radiates spiritual light between the two Fridays.'
                : 'من قرأ سورة الكهف يوم الجمعة أضاء له من النور ما بين الجمعتين.',
          channelId: SMART_SPIRITUAL_CHANNEL_ID,
          soundMode: 'gentle_chime',
          actionTypeId: 'WIRD_ACTIONS',
          deepLinkUrl: '/?sheet=quran&surah=18',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-jumuah-kahf`,
        });
      }

      const responseHourMs = row.maghrib - 45 * 60_000;
      if (responseHourMs > nowMs) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(responseHourMs),
          category: 'jumuah',
          title:
            locale === 'fr'
              ? 'Heure d’exaucement du vendredi (45 min avant Maghrib)'
              : locale === 'en'
                ? 'Friday Hour of Answered Dua (45m before Maghrib)'
                : 'ساعة الاستجابة يوم الجمعة — آخر ساعة قبل المغرب',
          body:
            locale === 'fr'
              ? 'Une heure bénie où aucune invocation sincère n’est rejetée — levez les mains.'
              : locale === 'en'
                ? 'The final blessed hour of Friday when sincere supplications are answered.'
                : 'في يوم الجمعة ساعة لا يوافقها عبد مسلم يدعو الله إلا استجاب له — ألحّ بالدعاء الآن.',
          channelId: SMART_SPIRITUAL_CHANNEL_ID,
          soundMode: 'gentle_chime',
          deepLinkUrl: '/?sheet=khatmah&athkar=duas',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-jumuah-response`,
        });
      }
    }

    // 11. Pre-Night Fasting Intention Reminder (21:00 night before Mon/Thu, White Days, Arafah, Ashura)
    if (settings.fastingPreNightAlert && nextRow && dayIdx <= 4) {
      const tmrWeekday = nextRow.weekday ?? new Date(nextRow.fajr).getDay();
      const tmrHMonth = nextRow.hijriMonth ?? 0;
      const tmrHDay = nextRow.hijriDay ?? 0;
      const reasons: string[] = [];
      if (tmrHMonth !== 9 && !(tmrHMonth === 10 && tmrHDay === 1) && !(tmrHMonth === 12 && tmrHDay >= 10 && tmrHDay <= 13)) {
        if (tmrHMonth === 12 && tmrHDay === 9) reasons.push(locale === 'ar' ? 'يوم عرفة' : 'Arafah');
        if (tmrHMonth === 1 && (tmrHDay === 9 || tmrHDay === 10)) reasons.push(locale === 'ar' ? 'عاشوراء / تاسوعاء' : 'Ashura');
        if (tmrHDay >= 13 && tmrHDay <= 15) reasons.push(locale === 'ar' ? 'الأيام البيض' : locale === 'fr' ? 'Jours Blancs' : 'White Days');
        if (tmrWeekday === 1) reasons.push(locale === 'ar' ? 'سنة الإثنين' : locale === 'fr' ? 'Lundi' : 'Monday Sunnah');
        if (tmrWeekday === 4) reasons.push(locale === 'ar' ? 'سنة الخميس' : locale === 'fr' ? 'Jeudi' : 'Thursday Sunnah');
      }

      if (reasons.length > 0) {
        const eveningIntention = new Date(row.isha + 45 * 60_000);
        if (eveningIntention.getTime() > nowMs && !isWithinQuietHours(eveningIntention, settings, tz)) {
          alerts.push({
            id: nextId(),
            fireAt: eveningIntention,
            category: 'fasting_intent',
            title:
              locale === 'fr'
                ? `Jeûne recommandé demain : ${reasons.join(' · ')}`
                : locale === 'en'
                  ? `Blessed Fast Tomorrow: ${reasons.join(' · ')}`
                  : `تذكير تبييت نية الصيام لغدٍ: ${reasons.join(' • ')}`,
            body:
              locale === 'fr'
                ? 'Appuyez pour activer automatiquement les rappels Souhour & Iftar de demain.'
                : locale === 'en'
                  ? 'Tap to arm tomorrow’s gentle Suhoor & Iftar alerts in one click.'
                  : 'انقر لتفعيل تنبيهي السحور والإفطار لغدٍ تلقائياً بضغطة واحدة.',
            channelId: SMART_SPIRITUAL_CHANNEL_ID,
            soundMode: 'gentle_chime',
            actionTypeId: 'FASTING_ACTIONS',
            deepLinkUrl: '/?action=arm-fasting',
            dateKey: nextRow.dateKey,
            eventKey: `${nextRow.dateKey}-fasting-intent`,
          });
        }
      }
    }

    // 12. Laylat al-Qadr Odd Nights Alert right at Maghrib (20->21, 22->23, 24->25, 26->27, 28->29 Ramadan)
    if (settings.laylatAlQadrAlert && hijriMonth === 9 && hijriDay >= 20 && hijriDay <= 28 && hijriDay % 2 === 0) {
      const oddNightNum = hijriDay + 1;
      const qadrStartMs = row.maghrib + 5 * 60_000;
      if (qadrStartMs > nowMs) {
        alerts.push({
          id: nextId(),
          fireAt: new Date(qadrStartMs),
          category: 'qadr',
          title:
            locale === 'fr'
              ? `Nuit impaire ${oddNightNum} de Ramadan — Cherchez Al-Qadr`
              : locale === 'en'
                ? `Odd Night ${oddNightNum} of Ramadan — Seek Laylat al-Qadr`
                : `بدأت الآن ليلة ${oddNightNum} الوترية — تحرّ ليلة القدر`,
          body:
            locale === 'fr'
              ? 'Allâhoumma innaka ‘Afouwwoun touhibbou l-‘afwa fa‘fou ‘annî.'
              : locale === 'en'
                ? 'Allahumma innaka Afuwwun tuhibbul-afwa fa‘fu anni — a night better than 1,000 months.'
                : 'اللهم إنك عفو تحب العفو فاعف عنا — ليلة خير من ألف شهر.',
          channelId: SMART_SPIRITUAL_CHANNEL_ID,
          soundMode: 'gentle_chime',
          deepLinkUrl: '/?sheet=night',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-qadr-${oddNightNum}`,
        });
      }
    }

    // 13. On-Device Habit-Adaptive Quran Wird Reminder (scheduled in target city's timezone at learned golden hour :15!)
    if (settings.adaptiveHabitWird && rowIdx >= 1 && dayIdx <= 2) {
      const dhuhrDate = new Date(row.dhuhr);
      const dhuhrHour = getHourInTimeZone(dhuhrDate, tz);
      const dhuhrMin = getMinuteInTimeZone(dhuhrDate, tz);
      const baseDay = new Date(
        row.dhuhr + (goldenHour - dhuhrHour) * 3600_000 + (15 - dhuhrMin) * 60_000
      );
      if (baseDay.getTime() > nowMs && !isWithinQuietHours(baseDay, settings, tz)) {
        const ignoredCount = habitProfile?.ignoredCounts?.habit_wird ?? 0;
        const gentleBody =
          settings.antiFatigueEnabled && ignoredCount >= 3
            ? locale === 'fr'
              ? 'Souhaitez-vous déplacer votre rappel Coran à un moment plus calme ?'
              : locale === 'ar' || locale === 'ur'
                ? 'لاحظنا انشغالك في هذا الوقت — افتح الإعدادات متى شئت لتعديله برفق.'
                : locale === 'tr'
                  ? 'Kur’an hatırlatıcınızı daha sakin bir saate taşımak ister misiniz?'
                  : locale === 'id'
                    ? 'Ingin memindahkan pengingat Al-Qur’an ke waktu yang lebih tenang?'
                    : 'Would you like to shift your Quran reminder to a calmer hour? Zero pressure.'
            : locale === 'fr'
              ? 'Votre créneau habituel de sérénité est arrivé — lisez quelques pages de votre Khatmah.'
              : locale === 'ar' || locale === 'ur'
                ? 'حان وقتك المعتاد للسكينة مع كتاب الله — دقائق قليلة تُتم بها وردك اليومي.'
                : locale === 'tr'
                  ? 'Her zamanki huzur vaktiniz geldi — günlük Kur’an virdinize devam edin.'
                  : locale === 'id'
                    ? 'Waktu tenang kebiasaan Anda telah tiba — lanjutkan wirid Al-Qur’an Anda.'
                    : 'Your personalized calm hour has arrived — continue your Quran Wird smoothly.';

        alerts.push({
          id: nextId(),
          fireAt: baseDay,
          category: 'habit_wird',
          title:
            locale === 'fr'
              ? 'Votre rendez-vous quotidien avec le Coran'
              : locale === 'en'
                ? 'Your Golden Hour Quran Wird'
                : 'ساعة الخشوع الذهبية — وردك القرآني اليومي',
          body: gentleBody,
          channelId: ATHKAR_CHANNEL_ID,
          soundMode: 'gentle_chime',
          actionTypeId: 'WIRD_ACTIONS',
          deepLinkUrl: '/?sheet=quran',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-habit-wird`,
        });
      }
    }

    // 13b. Post-Prayer Athkar Reminder (12m after each obligatory prayer, days 0..1)
    if (settings.afterPrayerAthkarAlert !== false && dayIdx <= 1) {
      const prayerPairs: Array<{ key: FivePrayerKey; ms: number }> = [
        { key: 'fajr', ms: row.fajr },
        { key: 'dhuhr', ms: row.dhuhr },
        { key: 'asr', ms: row.asr },
        { key: 'maghrib', ms: row.maghrib },
        { key: 'isha', ms: row.isha },
      ];
      for (const pair of prayerPairs) {
        if (!settings.perPrayer[pair.key]?.enabled) continue;
        const postMs = pair.ms + 12 * 60_000;
        if (postMs <= nowMs) continue;
        if (isWithinQuietHours(new Date(postMs), settings, tz)) continue;
        const pName = getLocalizedPrayerName(pair.key, locale);
        alerts.push({
          id: nextId(),
          fireAt: new Date(postMs),
          category: 'athkar',
          prayerKey: pair.key,
          title:
            locale === 'fr'
              ? `Athkar après ${pName}`
              : locale === 'en'
                ? `Post-Prayer Athkar — ${pName}`
                : `أذكار ما بعد صلاة ${pName}`,
          body:
            locale === 'fr'
              ? 'Quelques instants de tasbîh et d’istighfâr pour sceller votre prière.'
              : locale === 'en'
                ? 'Seal your prayer with authentic prophetic remembrance and Tasbih.'
                : 'أستغفر الله (٣ مرات) — اختم صلاتك بالأذكار النبوية المباركة.',
          channelId: ATHKAR_CHANNEL_ID,
          soundMode: 'gentle_chime',
          actionTypeId: 'WIRD_ACTIONS',
          deepLinkUrl: '/?sheet=khatmah&athkar=afterPrayer',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-after-athkar-${pair.key}`,
        });
      }
    }

    // 13c. Reading Streak Guardian Alert (20:30 local time, days 0..2)
    if (settings.streakGuardianAlert !== false && dayIdx <= 2) {
      const ishaDate = new Date(row.isha);
      const ishaHour = getHourInTimeZone(ishaDate, tz);
      const ishaMin = getMinuteInTimeZone(ishaDate, tz);
      const guardMs =
        row.isha + (20 - ishaHour) * 3600_000 + (30 - ishaMin) * 60_000;
      const guardDate = new Date(guardMs);
      if (guardMs > nowMs && !isWithinQuietHours(guardDate, settings, tz)) {
        alerts.push({
          id: nextId(),
          fireAt: guardDate,
          category: 'habit_wird',
          title:
            locale === 'fr'
              ? 'Protégez votre série de lecture du Coran'
              : locale === 'en'
                ? 'Quran Streak Guardian — Keep Your Flame Alive'
                : 'حارس سلسلة القراءة — حافظ على نور وردك اليوم',
          body:
            locale === 'fr'
              ? 'Cinq minutes avant le sommeil suffisent pour préserver votre régularité.'
              : locale === 'en'
                ? 'Just a few verses tonight will preserve your daily Quran reading streak.'
                : 'دقائق يسيرة من التلاوة الآن تحافظ على سلسلة قراءتك اليومية المباركة.',
          channelId: SMART_SPIRITUAL_CHANNEL_ID,
          soundMode: 'gentle_chime',
          actionTypeId: 'WIRD_ACTIONS',
          deepLinkUrl: '/?sheet=quran',
          dateKey: row.dateKey,
          eventKey: `${row.dateKey}-streak-guardian`,
        });
      }
    }

    // 14. Salawat upon the Prophet ﷺ Daytime Micro-Pulses (every ~2.5h between Sunrise & Maghrib)
    if (settings.salawatHourlyAlert && rowIdx >= 1 && dayIdx <= 1) {
      const span = Math.max(4 * 3600_000, row.maghrib - row.sunrise);
      const slots = [0.22, 0.52, 0.82];
      slots.forEach((ratio, slotIdx) => {
        const salawatMs = row.sunrise + Math.round(span * ratio);
        const salawatDate = new Date(salawatMs);
        if (salawatMs > nowMs && !isWithinQuietHours(salawatDate, settings, tz)) {
          alerts.push({
            id: nextId(),
            fireAt: salawatDate,
            category: 'salawat',
            title:
              locale === 'fr'
                ? 'Rappel béni : Salawât sur le Prophète ﷺ'
                : locale === 'en'
                  ? 'Blessed Pause: Send Salawat upon the Prophet ﷺ'
                  : 'نفحة نور: صلِّ على الحبيب المصطفى ﷺ',
            body:
              locale === 'fr'
                ? 'Allâhoumma salli wa sallim ‘alâ Nabiyyinâ Mouhammad ﷺ.'
                : locale === 'en'
                  ? 'Allahumma salli wa sallim ‘ala Nabiyyina Muhammad ﷺ — tenfold mercy in return.'
                  : 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ ﷺ (من صلّى عليّ صلاةً صلّى الله عليه بها عشراً).',
            channelId: ATHKAR_CHANNEL_ID,
            soundMode: 'gentle_chime',
            deepLinkUrl: '/?sheet=worship',
            dateKey: row.dateKey,
            eventKey: `${row.dateKey}-salawat-${slotIdx}`,
          });
        }
      });
    }

    // 15. User-defined Custom Recurring Reminders (honoring weekdays & quiet hours)
    if (Array.isArray(settings.customReminders) && settings.customReminders.length > 0 && rowIdx >= 1 && dayIdx <= 3) {
      const dhuhrDate = new Date(row.dhuhr);
      const dhuhrHour = getHourInTimeZone(dhuhrDate, tz);
      const dhuhrMin = getMinuteInTimeZone(dhuhrDate, tz);
      for (const rem of settings.customReminders) {
        if (!rem.enabled || !rem.title.trim()) continue;
        if (Array.isArray(rem.daysOfWeek) && rem.daysOfWeek.length > 0 && !rem.daysOfWeek.includes(weekday)) {
          continue;
        }
        const match = /^(\d{1,2}):(\d{2})$/.exec(rem.timeHHMM || '');
        if (!match) continue;
        const targetH = Math.min(23, Math.max(0, Number.parseInt(match[1], 10)));
        const targetM = Math.min(59, Math.max(0, Number.parseInt(match[2], 10)));
        const fireMs =
          row.dhuhr +
          (targetH - dhuhrHour) * 3600_000 +
          (targetM - dhuhrMin) * 60_000;
        const fireDate = new Date(fireMs);
        if (fireMs > nowMs && !isWithinQuietHours(fireDate, settings, tz)) {
          alerts.push({
            id: nextId(),
            fireAt: fireDate,
            category: 'custom',
            title: rem.title.trim(),
            body:
              locale === 'fr'
                ? 'Rappel spirituel personnalisé — Mishkah Pulse.'
                : locale === 'en'
                  ? 'Your custom spiritual reminder — Mishkah Pulse.'
                  : 'تذكيرك الروحاني المخصّص — نبض مِشكاة الذكي.',
            channelId:
              rem.soundMode === 'silent'
                ? SILENT_CHANNEL_ID
                : rem.soundMode === 'vibrate_only'
                  ? VIBRATE_CHANNEL_ID
                  : customToneMeta.channelId,
            soundMode:
              rem.soundMode === 'silent'
                ? 'silent'
                : rem.soundMode === 'vibrate_only'
                  ? 'vibrate_only'
                  : 'gentle_chime',
            deepLinkUrl: rem.deepLinkUrl || '/',
            dateKey: row.dateKey,
            eventKey: `${row.dateKey}-custom-${rem.id}`,
          });
        }
      }
    }
  }

  // Respect temporary "Pause Non-Obligatory Alerts" window while NEVER silencing obligatory Adhans
  const pauseUntilMs = settings.pauseNonObligatoryUntilMs;
  const filteredAlerts =
    typeof pauseUntilMs === 'number' && pauseUntilMs > nowMs
      ? alerts.filter((a) => a.category === 'adhan' || a.fireAt.getTime() >= pauseUntilMs)
      : alerts;

  // Priority-partitioned cap (max 60 slots): guarantee ALL 7-day obligatory Adhans + Suhoor/Iftar/Tahajjud/Qadr/Jumuah
  // before filling remaining slots chronologically with secondary reminders.
  const sorted = filteredAlerts.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
  const obligatory = sorted.filter((a) => a.category === 'adhan');
  const highPriority = sorted.filter(
    (a) =>
      a.category === 'suhoor' ||
      a.category === 'iftar_prep' ||
      a.category === 'tahajjud' ||
      a.category === 'qadr' ||
      a.category === 'jumuah'
  );
  const secondary = sorted.filter(
    (a) =>
      a.category !== 'adhan' &&
      a.category !== 'suhoor' &&
      a.category !== 'iftar_prep' &&
      a.category !== 'tahajjud' &&
      a.category !== 'qadr' &&
      a.category !== 'jumuah'
  );
  const selected = [
    ...obligatory.slice(0, 40),
    ...highPriority,
    ...secondary,
  ].slice(0, 60);
  return selected.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}

/**
 * Schedules rolling multi-day OS-level notifications on Capacitor Android/iOS with 5 isolated channels,
 * interactive lockscreen actions, and Android 12-16 exact alarm diagnostics.
 * On Web, arms permission and returns the exact real-time schedule consumed by Mishkah Smart Runtime.
 */
export async function requestAndSchedulePrayerNotifications(
  schedule: PrayerScheduleSnapshot,
  rawSettings: NotificationSettings,
  locale: AppLocale = 'ar',
  habitProfile?: HabitLearningProfile
): Promise<{
  platform: 'native' | 'web';
  granted: boolean;
  exactAlarmState?: 'granted' | 'denied' | 'prompt';
  scheduledCount: number;
  timeline: ScheduledSmartAlert[];
  messageAr: string;
}> {
  const settings = mergeNotificationSettings(rawSettings);

  if (!settings.enabled) {
    await cancelAllScheduledNotifications();
    return {
      platform: 'web',
      granted: true,
      scheduledCount: 0,
      timeline: [],
      messageAr:
        locale === 'fr'
          ? 'Système d’alertes intelligentes désactivé.'
          : locale === 'en'
            ? 'Smart spiritual alerts disabled.'
            : 'تم إيقاف نظام التنبيهات الذكية والأذان.',
    };
  }

  const timeline = buildSmartAlertTimeline({
    schedule,
    settings,
    locale,
    habitProfile,
    horizonDays: 7,
  });

  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') {
        return {
          platform: 'native',
          granted: false,
          scheduledCount: 0,
          timeline,
          messageAr:
            locale === 'fr'
              ? 'Veuillez autoriser les notifications dans les réglages de l’appareil.'
              : locale === 'en'
                ? 'Please enable notification permissions in device settings for Adhan alerts.'
                : 'يرجى السماح بصلاحية الإشعارات في إعدادات الجهاز لتفعيل الأذان والتنبيهات.',
        };
      }

      // Check Android 12–16 Exact Alarm permission status
      let exactAlarmState: 'granted' | 'denied' | 'prompt' = 'granted';
      try {
        const exactRes = await LocalNotifications.checkExactNotificationSetting();
        if (exactRes.exact_alarm === 'denied' || exactRes.exact_alarm === 'prompt') {
          exactAlarmState = exactRes.exact_alarm;
        }
      } catch {
        // iOS or older Android
      }

      const { adhanChannelId, adhanSoundFile, fajrChannelId, fajrSoundFile } =
        getSafeMuezzinChannelIds(settings.muezzinId);
      const customToneMeta = resolveToneChannelAndSound(settings);
      let nativeToneChannelOverride: string | null = null;
      if (
        Capacitor.getPlatform() === 'android' &&
        (settings.alertToneId === 'custom_system_uri' || settings.alertToneId === 'device_default')
      ) {
        nativeToneChannelOverride = ensureNativeCustomToneChannel(
          'mishkah_custom_tone',
          locale === 'ar' ? 'نغمة رنين مِشكاة المخصّصة' : 'Mishkah Custom Ringtone',
          customToneMeta.nativeSoundSpec,
          5
        );
      }

      // Register strictly isolated Android notification channels (including per-prayer custom Muezzins & custom tones!)
      try {
        await LocalNotifications.createChannel({
          id: adhanChannelId,
          name: locale === 'ar' ? 'أذان الصلوات الخمس' : 'Obligatory Prayer Adhan',
          description:
            locale === 'ar'
              ? 'نداء الأذان بصوت المؤذن المختار عند دخول وقت الصلاة بدقة'
              : 'Muezzin Adhan call at exact astronomical prayer entry',
          importance: 5,
          sound: adhanSoundFile,
          vibration: true,
          visibility: 1,
        });

        // Also register channels for any per-prayer custom Muezzins
        const uniquePerPrayerMuezzins = new Set<string>();
        for (const pk of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) {
          const cm = settings.perPrayer[pk]?.customMuezzinId;
          if (cm && cm !== settings.muezzinId) uniquePerPrayerMuezzins.add(cm);
        }
        for (const cmId of uniquePerPrayerMuezzins) {
          const cmCh = getSafeMuezzinChannelIds(cmId);
          await LocalNotifications.createChannel({
            id: cmCh.adhanChannelId,
            name: locale === 'ar' ? `أذان مخصص (${cmId})` : `Custom Prayer Adhan (${cmId})`,
            importance: 5,
            sound: cmCh.adhanSoundFile,
            vibration: true,
            visibility: 1,
          });
        }

        if (customToneMeta.rawSoundFile) {
          await LocalNotifications.createChannel({
            id: customToneMeta.channelId,
            name: locale === 'ar' ? 'نغمة الرنين والتمهيد المختارة' : 'Selected Notification Tone',
            importance: 4,
            sound: customToneMeta.rawSoundFile,
            vibration: true,
            visibility: 1,
          });
        }

        await LocalNotifications.createChannel({
          id: fajrChannelId,
          name: locale === 'ar' ? 'أذان الفجر الصادق' : 'Fajr Adhan',
          description:
            locale === 'ar'
              ? 'أذان الفجر المخصوص (الصلاة خير من النوم)'
              : 'Dedicated Fajr Adhan call',
          importance: 5,
          sound: fajrSoundFile,
          vibration: true,
          visibility: 1,
        });

        await LocalNotifications.createChannel({
          id: TAKBIR_SHORT_CHANNEL_ID,
          name: locale === 'ar' ? 'تكبيرات الأذان المختصرة' : 'Short Takbir Prayer Call',
          description:
            locale === 'ar'
              ? 'تكبير مختصر لطيف (١١ ثانية) عند دخول وقت الصلاة بدلاً من الأذان الكامل'
              : 'Concise 11-second Takbir call at prayer entry',
          importance: 5,
          sound: 'takbir_short.mp3',
          vibration: true,
          visibility: 1,
        });

        await LocalNotifications.createChannel({
          id: PRE_ALERT_CHANNEL_ID,
          name: locale === 'ar' ? 'تمهيد الصلاة والسحور والإفطار (بدون أذان)' : 'Pre-Adhan, Suhoor & Iftar Prep',
          description:
            locale === 'ar'
              ? 'تنبيه لطيف قبل الصلاة والسحور والإفطار دون تشغيل ملف الأذان'
              : 'Gentle preparation reminder distinct from Adhan audio',
          importance: 4,
          vibration: true,
          visibility: 1,
        });

        await LocalNotifications.createChannel({
          id: ATHKAR_CHANNEL_ID,
          name: locale === 'ar' ? 'الأذكار والورد القرآني والضحى' : 'Athkar, Quran Wird & Duha',
          description:
            locale === 'ar'
              ? 'تذكيرات هادئة لأذكار الصباح والمساء ووردك اليومي'
              : 'Calm reminders for daily Athkar and adaptive Quran Wird',
          importance: 3,
          vibration: true,
        });

        await LocalNotifications.createChannel({
          id: SMART_SPIRITUAL_CHANNEL_ID,
          name: locale === 'ar' ? 'نبض مِشكاة (الجمعة، التهجد، الصيام، التدارك)' : 'Mishkah Smart Spiritual Alerts',
          description:
            locale === 'ar'
              ? 'ساعة الاستجابة والثلث الأخير وتبييت نية الصيام وتدارك الصلاة'
              : 'Jumuah Hour of Response, Tahajjud, Fasting Intention, and Rescue alerts',
          importance: 4,
          vibration: true,
          visibility: 1,
        });

        await LocalNotifications.createChannel({
          id: SILENT_CHANNEL_ID,
          name: locale === 'ar' ? 'التنبيهات الصامتة ووضع المسجد' : 'Silent & Mosque Quiet Alerts',
          description:
            locale === 'ar'
              ? 'تنبيهات صامتة بدون صوت أو اهتزاز أثناء وضع المسجد أو التخصيص الصامت'
              : 'Silent visual-only notifications for Mosque Quiet Mode',
          importance: 2,
          vibration: false,
          visibility: 1,
        });

        await LocalNotifications.createChannel({
          id: VIBRATE_CHANNEL_ID,
          name: locale === 'ar' ? 'تنبيهات بالاهتزاز فقط' : 'Vibrate-Only Prayer Alerts',
          description:
            locale === 'ar'
              ? 'اهتزاز لطيف بدون صوت عند دخول وقت الصلاة'
              : 'Gentle vibration-only prayer entry reminder',
          importance: 3,
          vibration: true,
          visibility: 1,
        });
      } catch {
        // createChannel is Android-only
      }

      // Register Interactive Action Buttons on Lockscreen (Samsung, Android & iPhone)
      try {
        const snoozeMins = settings.snoozeDefaultMinutes || 5;
        await LocalNotifications.registerActionTypes({
          types: [
            {
              id: 'PRAYER_ACTIONS',
              actions: [
                {
                  id: 'mark_prayed',
                  title: locale === 'fr' ? 'Priée ✓' : locale === 'en' ? 'Prayed ✓' : 'صليتُ ✓',
                },
                {
                  id: 'snooze_prayer',
                  title:
                    locale === 'fr'
                      ? `Rappel +${snoozeMins}m`
                      : locale === 'en'
                        ? `Snooze ${snoozeMins}m`
                        : `غفوة ${snoozeMins}د`,
                },
                {
                  id: 'open_athkar',
                  title: locale === 'fr' ? 'Athkar' : locale === 'en' ? 'Athkar' : 'أذكار بعد الصلاة',
                },
                {
                  id: 'mosque_quiet_25m',
                  title: locale === 'fr' ? 'Mosquée 25m' : locale === 'en' ? 'Quiet 25m' : 'وضع المسجد ٢٥د',
                },
              ],
            },
            {
              id: 'FASTING_ACTIONS',
              actions: [
                {
                  id: 'arm_fasting',
                  title:
                    locale === 'fr'
                      ? 'Jeûner demain ✓'
                      : locale === 'en'
                        ? 'Fast Tomorrow ✓'
                        : 'سأصوم غداً (فعّل السحور) ✓',
                },
              ],
            },
            {
              id: 'WIRD_ACTIONS',
              actions: [
                {
                  id: 'open_quran',
                  title:
                    locale === 'fr'
                      ? 'Ouvrir le Coran'
                      : locale === 'en'
                        ? 'Open Quran'
                        : 'قراءة الورد الآن',
                },
              ],
            },
          ],
        });
      } catch {
        // Ignore if unsupported
      }

      // Preserve active snooze/test alerts (id >= 95000) when refreshing the rolling schedule
      const pending = await LocalNotifications.getPending();
      const toCancel = pending.notifications.filter((n) => n.id < 95000);
      if (toCancel.length > 0) {
        await LocalNotifications.cancel({ notifications: toCancel });
      }

      const platformName = Capacitor.getPlatform();
      const isIos = platformName === 'ios';
      const isAndroid = platformName === 'android';
      const allowExact = exactAlarmState === 'granted';
      const isMosqueQuietActive = Boolean(
        habitProfile?.mosqueQuietUntilMs && habitProfile.mosqueQuietUntilMs > Date.now()
      );

      // Arm native exact alarms FIRST (Android AlarmManager + iOS UNCalendar/TimeInterval bridge)
      // Track Android-armed eventKeys so LocalNotifications doesn't fire a duplicate overlapping Adhan!
      const androidNativeAlarmKeys = new Set<string>();
      if (isAndroid || isIos) {
        const five: FivePrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
        for (const pk of five) {
          const nextAdhanForPrayer = timeline.find(
            (a) =>
              a.category === 'adhan' &&
              a.prayerKey === pk &&
              (a.soundMode === 'full_adhan' ||
                a.soundMode === 'short_takbir' ||
                a.soundMode === 'crystal_chime' ||
                a.soundMode === 'custom_ringtone') &&
              a.fireAt.getTime() > Date.now()
          );
          if (nextAdhanForPrayer && !isMosqueQuietActive) {
            const resolvedAdhan = resolvePrayerAdhanSound(pk, settings);
            const exactSound =
              nextAdhanForPrayer.soundMode === 'short_takbir'
                ? 'takbir_short'
                : nextAdhanForPrayer.soundMode === 'crystal_chime' ||
                    nextAdhanForPrayer.soundMode === 'custom_ringtone'
                  ? customToneMeta.nativeSoundSpec
                  : resolvedAdhan.rawSoundName;
            const armed = scheduleNativeExactPrayerAlarm(pk, nextAdhanForPrayer.fireAt.getTime(), {
              soundRaw: exactSound,
              title: nextAdhanForPrayer.title,
              body: nextAdhanForPrayer.body,
              autoDnd: Boolean(settings.autoPrayerDnd),
              useAlarmStream: settings.alarmStreamMode === 'alarm_bypass_silent',
              vibrationPattern: settings.vibrationPattern,
              galaxyWatchBridge: settings.samsung.galaxyWatchBridge,
              snoozeMinutes: settings.snoozeDefaultMinutes,
              fullScreenWake: settings.fullScreenWakeModal,
            });
            if (armed && (isAndroid || isIos)) {
              androidNativeAlarmKeys.add(nextAdhanForPrayer.eventKey);
            }
          } else {
            cancelNativePrayerAlarm(pk);
          }
        }
      }

      const payload = timeline
        .filter((item) => !androidNativeAlarmKeys.has(item.eventKey))
        .map((item) => {
          const isCriticalExact =
            item.category === 'adhan' || item.category === 'suhoor' || item.category === 'tahajjud';
          const isTimeSensitive =
            item.category === 'adhan' ||
            item.category === 'pre_adhan' ||
            item.category === 'iqama' ||
            item.category === 'suhoor' ||
            item.category === 'iftar_prep' ||
            item.category === 'tahajjud' ||
            item.category === 'rescue' ||
            item.category === 'jumuah' ||
            item.category === 'qadr' ||
            item.category === 'custom';
          const isSecondarySummary =
            item.category === 'athkar' ||
            item.category === 'duha' ||
            item.category === 'shuruq' ||
            item.category === 'salawat' ||
            item.category === 'habit_wird';
          const isSilent =
            isMosqueQuietActive || item.soundMode === 'silent' || item.soundMode === 'vibrate_only';
          const iosInterruption = isIos
            ? isCriticalExact && settings.iphone.timeSensitivePrayers
              ? ('timeSensitive' as const)
              : isSecondarySummary && settings.iphone.scheduledSummarySecondary
                ? ('passive' as const)
                : ('active' as const)
            : undefined;
          const threadGroup =
            item.category === 'adhan' || item.category === 'pre_adhan' || item.category === 'iqama'
              ? 'mishkah-prayers'
              : item.category === 'suhoor' || item.category === 'iftar_prep' || item.category === 'fasting_intent'
                ? 'mishkah-fasting'
                : 'mishkah-athkar';
          const briefTitle =
            settings.samsung.briefLockscreenStyle && item.title.length > 42
              ? `${item.title.slice(0, 40)}…`
              : item.title;

          return {
            id: item.id,
            title: briefTitle,
            body: item.body,
            // Schedule all alerts with exact timing when permitted so notifications arrive on the exact minute/second.
            schedule: { at: item.fireAt, allowWhileIdle: isTimeSensitive },
            isExactNotification: allowExact,
            channelId:
              item.channelId === customToneMeta.channelId && nativeToneChannelOverride
                ? nativeToneChannelOverride
                : item.channelId,
            actionTypeId: item.actionTypeId,
            ...(isIos && iosInterruption ? { interruptionLevel: iosInterruption } : {}),
            ...(settings.iphone.threadGrouping ? { group: threadGroup, threadIdentifier: threadGroup } : {}),
            extra: {
              url: item.deepLinkUrl,
              deepLinkUrl: item.deepLinkUrl,
              category: item.category,
              prayerKey: item.prayerKey,
              dateKey: item.dateKey,
            },
            ...(isIos && !isSilent
              ? {
                  sound:
                    item.category !== 'adhan'
                      ? customToneMeta.rawSoundFile || 'default'
                      : item.soundMode === 'short_takbir'
                        ? 'takbir-short.mp3'
                        : item.soundMode === 'crystal_chime' || item.soundMode === 'custom_ringtone'
                          ? customToneMeta.rawSoundFile || 'default'
                          : item.prayerKey
                            ? resolvePrayerAdhanSound(item.prayerKey, settings).rawSoundFile
                            : 'default',
                }
              : {}),
          };
        });

      if (payload.length > 0) {
        await LocalNotifications.schedule({ notifications: payload });
      }

      const exactHint =
        exactAlarmState !== 'granted'
          ? locale === 'fr'
            ? ' (Activez « Alarmes exactes » pour une précision à la seconde).'
            : locale === 'ar' || locale === 'ur'
              ? ' (يُنصح بتفعيل «المنبّه الدقيق Exact Alarm» أدناه لمنع تأخير الأذان).'
              : locale === 'tr'
                ? ' (Sıfır gecikmeli ezan için Android ayarlarından Tam Alarmları etkinleştirin).'
                : locale === 'id'
                  ? ' (Aktifkan Alarm Akurat di pengaturan Android agar azan tepat waktu).'
                  : ' (Enable Exact Alarms in Android settings for zero-delay Adhan).'
          : '';

      return {
        platform: 'native',
        granted: true,
        exactAlarmState,
        scheduledCount: payload.length,
        timeline,
        messageAr:
          locale === 'fr'
            ? `${payload.length} alertes intelligentes programmées sur 7 jours (canaux séparés).${exactHint}`
            : locale === 'en'
              ? `Scheduled ${payload.length} smart alerts across the next 7 days (isolated channels).${exactHint}`
              : `تمت جدولة ${payload.length} تنبيهاً ذكياً للأيام الـ ٧ القادمة بقنوات صوتية منفصلة بدقة فلكية.${exactHint}`,
      };
    }
  } catch {
    // Fall through cleanly to Web Notifications
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') {
      return {
        platform: 'web',
        granted: false,
        scheduledCount: 0,
        timeline,
        messageAr:
          locale === 'fr'
            ? 'Permission de notification refusée par le navigateur.'
            : locale === 'en'
              ? 'Browser notification permission was not granted.'
              : 'لم يتم منح إذن الإشعارات في المتصفح — تعمل التنبيهات داخل التطبيق فقط.',
      };
    }

    const next24hCount = timeline.filter(
      (a) => a.fireAt.getTime() <= Date.now() + 24 * 3600_000
    ).length;

    const upcoming48hPushPayload = timeline
      .filter((a) => a.fireAt.getTime() > Date.now() && a.fireAt.getTime() <= Date.now() + 48 * 3600_000)
      .slice(0, 32)
      .map((a) => ({
        id: a.eventKey,
        fireAtEpochMs: a.fireAt.getTime(),
        title: a.title,
        body: a.body,
        category: a.category,
        prayerKey: a.prayerKey,
        url: a.deepLinkUrl,
      }));
    void syncIOSWebPushWindowIfSubscribed(upcoming48hPushPayload, locale);

    return {
      platform: 'web',
      granted: true,
      scheduledCount: timeline.length,
      timeline,
      messageAr:
        locale === 'fr'
          ? `Moteur d’alertes Web armé (${next24hCount} alertes dans les 24h · ${timeline.length} sur 7 jours).`
          : locale === 'en'
            ? `Smart Web Alert Engine armed (${next24hCount} alerts in next 24h · ${timeline.length} across 7 days).`
            : `تم تفعيل محرك التنبيهات الذكي على المتصفح (${next24hCount} تنبيهاً خلال ٢٤ ساعة و${timeline.length} لـ ٧ أيام).`,
    };
  }

  return {
    platform: 'web',
    granted: false,
    scheduledCount: timeline.length,
    timeline,
    messageAr:
      locale === 'fr'
        ? 'Alertes intégrées actives (API Notification navigateur non disponible).'
        : locale === 'en'
          ? 'In-app smart alerts active (browser Notification API unavailable).'
          : 'التنبيهات الذكية داخل التطبيق نشطة (المتصفح لا يدعم واجهة الإشعارات الخارجية).',
  };
}

/**
 * Dispatches an immediate real OS/Browser Web Notification (preferring Service Worker showNotification
 * with rich interactive action buttons when registered, falling back cleanly to window.Notification).
 */
export async function dispatchLiveWebNotification(
  alert: Pick<ScheduledSmartAlert, 'title' | 'body' | 'category' | 'prayerKey' | 'deepLinkUrl' | 'eventKey'>,
  locale: AppLocale = 'ar',
  vibrationPattern: VibrationProfileId = 'adhan_cadence'
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const actions =
    alert.category === 'adhan' || alert.category === 'rescue' || alert.category === 'snooze'
      ? [
          { action: 'mark_prayed', title: locale === 'fr' ? 'Priée ✓' : locale === 'en' ? 'Prayed ✓' : 'صليتُ ✓' },
          { action: 'snooze_5m', title: locale === 'fr' ? 'Rappel +5m' : locale === 'en' ? 'Snooze 5m' : 'غفوة ٥د' },
          { action: 'open_athkar', title: locale === 'fr' ? 'Athkar' : locale === 'en' ? 'Athkar' : 'الأذكار' },
        ]
      : alert.category === 'fasting_intent'
        ? [
            {
              action: 'arm_fasting',
              title: locale === 'fr' ? 'Jeûner demain ✓' : locale === 'en' ? 'Fast Tomorrow ✓' : 'سأصوم غداً ✓',
            },
          ]
        : [];

  const vibrateArr = resolveVibrationPatternArray(vibrationPattern);

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        const opts: NotificationOptions & {
          actions?: Array<{ action: string; title: string }>;
          vibrate?: number[];
          renotify?: boolean;
        } = {
          body: alert.body,
          icon: '/icons/mishkah-icon-192.png',
          badge: '/icons/mishkah-icon-192.png',
          tag: alert.eventKey,
          renotify: true,
          ...(vibrateArr.length > 0 ? { vibrate: vibrateArr } : {}),
          data: {
            url: alert.deepLinkUrl,
            category: alert.category,
            prayerKey: alert.prayerKey,
          },
          ...(actions.length > 0 ? { actions } : {}),
        };
        await reg.showNotification(alert.title, opts);
        return true;
      }
    }
    new Notification(alert.title, {
      body: alert.body,
      icon: '/icons/mishkah-icon-192.png',
      tag: alert.eventKey,
    });
    return true;
  } catch {
    return false;
  }
}

export async function scheduleSnoozeAlert(params: {
  title: string;
  body: string;
  prayerKey?: FivePrayerKey;
  minutes?: number;
  locale?: AppLocale;
  vibrationPattern?: VibrationProfileId;
}): Promise<boolean> {
  const mins = Math.max(1, Math.min(30, params.minutes ?? 5));
  const fireAt = new Date(Date.now() + mins * 60_000);
  const loc = params.locale || 'ar';
  const snoozeTitle =
    loc === 'fr'
      ? `Rappel (${mins}m) : ${params.title}`
      : loc === 'en'
        ? `Snooze (${mins}m): ${params.title}`
        : `تذكير بعد غفوة (${mins} د): ${params.title}`;

  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      let allowExact = false;
      try {
        const ex = await LocalNotifications.checkExactNotificationSetting();
        allowExact = ex.exact_alarm === 'granted';
      } catch {
        allowExact = false;
      }
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 95000 + Math.floor(Math.random() * 4000),
            title: snoozeTitle,
            body: params.body,
            schedule: { at: fireAt, allowWhileIdle: true },
            isExactNotification: allowExact,
            channelId: SMART_SPIRITUAL_CHANNEL_ID,
            actionTypeId: 'PRAYER_ACTIONS',
            extra: {
              category: 'snooze',
              prayerKey: params.prayerKey,
              url: params.prayerKey ? `/?action=mark-prayed&prayer=${params.prayerKey}` : '/',
            },
          },
        ],
      });
      return true;
    }
  } catch {
    // Web fallback below
  }

  if (typeof window !== 'undefined') {
    const timer = globalThis.setTimeout(() => {
      activeWebSnoozeTimers.delete(timer);
      void dispatchLiveWebNotification(
        {
          title: snoozeTitle,
          body: params.body,
          category: 'snooze',
          prayerKey: params.prayerKey,
          deepLinkUrl: '/',
          eventKey: `snooze-${Date.now()}`,
        },
        loc,
        params.vibrationPattern || 'double_tap'
      );
      window.dispatchEvent(
        new CustomEvent('mishkah-snooze-fired', {
          detail: { title: snoozeTitle, body: params.body, prayerKey: params.prayerKey },
        })
      );
    }, mins * 60_000);
    activeWebSnoozeTimers.add(timer);
    return true;
  }
  return false;
}

/**
 * Fires a 5-second diagnostic test notification on Android/iOS or Web to verify sound & OS delivery.
 */
export async function sendTestSmartNotification(
  muezzinId: string,
  locale: AppLocale = 'ar',
  useAdhanChannel = false,
  toneSettings?: Pick<NotificationSettings, 'alertToneId' | 'customRingtoneUri'>
): Promise<{ ok: boolean; message: string }> {
  const title =
    locale === 'fr'
      ? 'Test réussi — Pouls de Mishkah ✓'
      : locale === 'en'
        ? 'Test Verified — Mishkah Smart Pulse ✓'
        : 'نجح الاختبار — نظام نبض مِشكاة الذكي ✓';
  const body =
    locale === 'fr'
      ? 'Vos alertes d’Adhan et de sérénité sont prêtes avec précision astronomique.'
      : locale === 'en'
        ? 'Your Adhan and spiritual alerts are properly configured and ready.'
        : 'قنوات الأذان والتنبيهات الذكية تعمل بكفاءة وجاهزة لصلواتك القادمة.';

  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        const req = await LocalNotifications.requestPermissions();
        if (req.display !== 'granted') {
          return {
            ok: false,
            message:
              locale === 'fr'
                ? 'Veuillez autoriser les notifications dans les paramètres Android.'
                : locale === 'en'
                  ? 'Please grant notification permission in Android settings.'
                  : 'يرجى منح إذن الإشعارات أولاً ليتمكن النظام من عرض التنبيه التجريبي.',
          };
        }
      }
      const safeMuezzinId = isFajrOnlyMuezzinId(muezzinId)
        ? DEFAULT_STANDARD_MUEZZIN_ID
        : muezzinId;
      const { adhanChannelId, adhanSoundFile } = getSafeMuezzinChannelIds(safeMuezzinId);
      const toneMeta = resolveToneChannelAndSound(
        toneSettings || { alertToneId: 'crystal_makkah', customRingtoneUri: '' }
      );
      let resolvedTestToneChannel = toneMeta.channelId;
      if (
        !useAdhanChannel &&
        Capacitor.getPlatform() === 'android' &&
        (toneSettings?.alertToneId === 'custom_system_uri' ||
          toneSettings?.alertToneId === 'device_default')
      ) {
        resolvedTestToneChannel =
          ensureNativeCustomToneChannel(
            'mishkah_custom_tone',
            locale === 'ar' ? 'نغمة رنين مِشكاة المخصّصة' : 'Mishkah Custom Ringtone',
            toneMeta.nativeSoundSpec,
            5
          ) || toneMeta.channelId;
      }
      try {
        await LocalNotifications.createChannel({
          id: adhanChannelId,
          name: locale === 'ar' ? 'أذان الصلوات الخمس' : 'Obligatory Prayer Adhan',
          importance: 5,
          sound: adhanSoundFile,
          vibration: true,
          visibility: 1,
        });
        if (toneMeta.rawSoundFile) {
          await LocalNotifications.createChannel({
            id: toneMeta.channelId,
            name: locale === 'ar' ? 'نغمة الرنين المختارة' : 'Selected Notification Tone',
            importance: 4,
            sound: toneMeta.rawSoundFile,
            vibration: true,
            visibility: 1,
          });
        }
      } catch {
        // Ignore on iOS
      }
      let allowExact = false;
      try {
        const ex = await LocalNotifications.checkExactNotificationSetting();
        allowExact = ex.exact_alarm === 'granted';
      } catch {
        allowExact = false;
      }
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 99901,
            title,
            body,
            schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true },
            isExactNotification: allowExact,
            channelId: useAdhanChannel ? adhanChannelId : resolvedTestToneChannel,
          },
        ],
      });
      void appendNotificationHistoryLog({
        id: `test-${Date.now()}`,
        ts: Date.now(),
        category: useAdhanChannel ? 'adhan' : 'pre_adhan',
        title,
        outcome: 'tested',
      });
      return {
        ok: true,
        message:
          locale === 'fr'
            ? 'Notification test programmée dans 5 secondes (verrouillez l’écran pour vérifier).'
            : locale === 'en'
              ? 'Test alert scheduled in 5 seconds (lock your screen to verify delivery).'
              : 'تم إرسال تنبيه تجريبي سيصل خلال ٥ ثوانٍ — يمكنك قفل الشاشة للتحقق من وصوله.',
      };
    }
  } catch {
    // Fallback to web
  }

  const fired = await dispatchLiveWebNotification(
    {
      title,
      body,
      category: 'pre_adhan',
      deepLinkUrl: '/',
      eventKey: `test-${Date.now()}`,
    },
    locale
  );
  if (fired) {
    void appendNotificationHistoryLog({
      id: `test-${Date.now()}`,
      ts: Date.now(),
      category: useAdhanChannel ? 'adhan' : 'pre_adhan',
      title,
      outcome: 'tested',
    });
  }
  return {
    ok: fired,
    message: fired
      ? locale === 'fr'
        ? 'Notification navigateur envoyée à l’instant ✓'
        : locale === 'en'
          ? 'Browser test notification dispatched now ✓'
          : 'تم إرسال إشعار المتصفح التجريبي بنجاح ✓'
      : locale === 'fr'
        ? 'Activez d’abord la permission de notification.'
        : locale === 'en'
          ? 'Grant browser notification permission first.'
          : 'يرجى منح إذن الإشعارات أولاً لتجربة التنبيه الخارجي.',
  };
}

const NOTIFICATION_LOG_KEY = 'mishkah_notification_log_v1';

export async function getNotificationHistoryLog(): Promise<NotificationLogEntry[]> {
  try {
    const items = await getSetting<NotificationLogEntry[]>(NOTIFICATION_LOG_KEY, []);
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export async function appendNotificationHistoryLog(entry: NotificationLogEntry): Promise<NotificationLogEntry[]> {
  try {
    const current = await getNotificationHistoryLog();
    const updated = [entry, ...current].slice(0, 50);
    await setSetting(NOTIFICATION_LOG_KEY, updated);
    return updated;
  } catch {
    return [entry];
  }
}

export async function clearNotificationHistoryLog(): Promise<void> {
  try {
    await setSetting(NOTIFICATION_LOG_KEY, []);
  } catch {
    // Ignore storage errors
  }
}

export interface NotificationReliabilityCheck {
  id: string;
  ok: boolean;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  weight: number;
}

export function computeNotificationReliabilityScore(params: {
  settings: NotificationSettings;
  diagnostics: NotificationDiagnostics | null;
  batteryUnrestricted?: boolean;
  exactAlarmsReady?: boolean;
  isAndroidNative?: boolean;
}): {
  score: number;
  grade: 'ultra' | 'strong' | 'fair' | 'needs_action';
  checks: NotificationReliabilityCheck[];
} {
  const { settings, diagnostics, batteryUnrestricted = true, exactAlarmsReady = true, isAndroidNative = false } = params;
  const activePrayersCount = (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as FivePrayerKey[]).filter(
    (k) => settings.perPrayer[k]?.enabled
  ).length;
  const permOk = diagnostics?.permission === 'granted';
  const checks: NotificationReliabilityCheck[] = [
    {
      id: 'armed',
      ok: settings.enabled,
      labelAr: 'تفعيل محرك نبض مِشكاة',
      labelFr: 'Moteur Pouls activé',
      labelEn: 'Pulse engine armed',
      weight: 25,
    },
    {
      id: 'permission',
      ok: permOk,
      labelAr: 'إذن الإشعارات في النظام',
      labelFr: 'Permission système accordée',
      labelEn: 'OS notification permission',
      weight: 25,
    },
    {
      id: 'prayers',
      ok: activePrayersCount >= 5,
      labelAr: `الصلوات المفعّلة (${activePrayersCount}/5)`,
      labelFr: `Prières actives (${activePrayersCount}/5)`,
      labelEn: `Active prayers (${activePrayersCount}/5)`,
      weight: 20,
    },
    {
      id: 'exact',
      ok: isAndroidNative ? exactAlarmsReady : true,
      labelAr: 'دقة المنبّه الزمني',
      labelFr: 'Alarme exacte active',
      labelEn: 'Exact alarm precision',
      weight: 15,
    },
    {
      id: 'battery',
      ok: isAndroidNative ? batteryUnrestricted : true,
      labelAr: 'استثناء قيود البطارية',
      labelFr: 'Batterie sans restriction',
      labelEn: 'Battery unrestricted',
      weight: 15,
    },
  ];
  const score = checks.reduce((sum, c) => sum + (c.ok ? c.weight : 0), 0);
  const grade =
    score >= 95 ? 'ultra' : score >= 75 ? 'strong' : score >= 50 ? 'fair' : 'needs_action';
  return { score, grade, checks };
}

export async function simulateSmartAlertPreview(
  category: 'adhan' | 'pre_adhan' | 'iqama' | 'rescue' | 'tahajjud',
  settings: NotificationSettings,
  locale: AppLocale = 'ar'
): Promise<{ ok: boolean; message: string }> {
  const labels: Record<typeof category, { titleAr: string; titleFr: string; titleEn: string; bodyAr: string; bodyFr: string; bodyEn: string }> = {
    adhan: {
      titleAr: 'محاكاة: حان الآن موعد أذان الفجر',
      titleFr: 'Simulation : Heure du Fajr',
      titleEn: 'Preview: Time for Fajr Adhan',
      bodyAr: 'الصلاة خير من النوم — هكذا سيظهر تنبيه الأذان مع الاهتزاز والصوت.',
      bodyFr: 'La prière est meilleure que le sommeil.',
      bodyEn: 'Prayer is better than sleep — preview of your Adhan channel.',
    },
    pre_adhan: {
      titleAr: 'محاكاة: اقتربت صلاة الظهر — بقي ١٠ دقائق',
      titleFr: 'Simulation : Dhuhr dans 10 min',
      titleEn: 'Preview: Dhuhr in 10 mins',
      bodyAr: 'تهيأ بالوضوء والسكينة بنغمة هادئة منفصلة عن الأذان.',
      bodyFr: 'Préparez vos ablutions en sérénité.',
      bodyEn: 'Gentle Wudu reminder on its isolated chime channel.',
    },
    iqama: {
      titleAr: 'محاكاة: اقتربت الإقامة — الدعاء لا يُرد',
      titleFr: 'Simulation : Iqâmah proche',
      titleEn: 'Preview: Iqama Window',
      bodyAr: 'اغتنم الدعاء بين الأذان والإقامة وتذكّر أذكار ما بعد الصلاة.',
      bodyFr: 'Invoquez Allah entre l’Adhan et l’Iqâmah.',
      bodyEn: 'Make heartfelt Dua between Adhan and Iqama.',
    },
    rescue: {
      titleAr: 'محاكاة: تدارك صلاة العصر — بقي ١٥ دقيقة',
      titleFr: 'Simulation : Rappel doux Asr (15 min)',
      titleEn: 'Preview: Gentle Asr Rescue (15m left)',
      bodyAr: 'إن كنت قد صليت فتقبّل الله منك، وإلا فبادر قبل خروج الوقت برفق.',
      bodyFr: 'Rappel bienveillant avant la fin de la fenêtre de prière.',
      bodyEn: 'Catch the prayer window calmly before it closes.',
    },
    tahajjud: {
      titleAr: 'محاكاة: دخل الثلث الأخير من الليل',
      titleFr: 'Simulation : Dernier tiers de la nuit',
      titleEn: 'Preview: Last Third of Night',
      bodyAr: 'ساعة السحر والقيام والاستغفار — ركعتان في سكون الليل.',
      bodyFr: 'Temps béni du Tahajjoud et des invocations.',
      bodyEn: 'Sacred window for Tahajjud, Witr, and answered Dua.',
    },
  };

  const meta = labels[category];
  const title = locale === 'fr' ? meta.titleFr : locale === 'en' ? meta.titleEn : meta.titleAr;
  const body = locale === 'fr' ? meta.bodyFr : locale === 'en' ? meta.bodyEn : meta.bodyAr;

  try {
    const pattern = resolveVibrationPatternArray(settings.vibrationPattern);
    if (pattern.length > 0 && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration API
  }

  const fired = await dispatchLiveWebNotification(
    {
      title,
      body,
      category,
      deepLinkUrl: '/',
      eventKey: `sim-${category}-${Date.now()}`,
    },
    locale
  );

  await appendNotificationHistoryLog({
    id: `sim-${Date.now()}`,
    ts: Date.now(),
    category,
    title,
    outcome: 'tested',
  });

  return {
    ok: true,
    message: fired
      ? locale === 'fr'
        ? 'Simulation envoyée avec vibration et journalisée ✓'
        : locale === 'en'
          ? 'Preview alert fired with haptics & logged ✓'
          : 'تمت محاكاة التنبيه وإرساله وتسجيله في السجل ✓'
      : locale === 'fr'
        ? 'Simulation enregistrée (autorisez les notifications pour la bannière OS).'
        : locale === 'en'
          ? 'Preview logged (grant OS notification permission to see system banner).'
          : 'تمت محاكاة النبض وتسجيله في السجل (امنح إذن الإشعارات لعرض بانر النظام).',
  };
}

export async function getNotificationDiagnostics(
  mosqueQuietUntilMs?: number
): Promise<NotificationDiagnostics> {
  const mosqueQuietActive = Boolean(mosqueQuietUntilMs && mosqueQuietUntilMs > Date.now());
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const perm = await LocalNotifications.checkPermissions();
      const pending = await LocalNotifications.getPending();
      let exactAlarm: NotificationDiagnostics['exactAlarm'] = 'not_applicable';
      if (Capacitor.getPlatform() === 'android') {
        try {
          const ex = await LocalNotifications.checkExactNotificationSetting();
          exactAlarm =
            ex.exact_alarm === 'granted'
              ? 'granted'
              : ex.exact_alarm === 'denied'
                ? 'denied'
                : 'prompt';
        } catch {
          exactAlarm = 'prompt';
        }
      }
      return {
        platform: Capacitor.getPlatform() === 'ios' ? 'native-ios' : 'native-android',
        permission:
          perm.display === 'granted'
            ? 'granted'
            : perm.display === 'denied'
              ? 'denied'
              : 'prompt',
        exactAlarm,
        pendingCount: pending.notifications.length,
        mosqueQuietActive,
      };
    }
  } catch {
    // Web runtime
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      platform: 'web',
      permission: 'unsupported',
      exactAlarm: 'not_applicable',
      pendingCount: 0,
      mosqueQuietActive,
    };
  }

  return {
    platform: 'web',
    permission:
      Notification.permission === 'granted'
        ? 'granted'
        : Notification.permission === 'denied'
          ? 'denied'
          : 'prompt',
    exactAlarm: 'not_applicable',
    pendingCount: 0,
    mosqueQuietActive,
  };
}

export async function requestAndroidExactAlarmSettings(): Promise<boolean> {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.getPlatform() !== 'android') return false;
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const res = await LocalNotifications.changeExactNotificationSetting();
    return res.exact_alarm === 'granted';
  } catch {
    return false;
  }
}

/**
 * Registers Flip-to-Silence listener: turning the phone face-down while Adhan plays
 * automatically silences audio calmly.
 */
export function registerFlipToSilence(onFlipFaceDown: () => void): () => void {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
    return () => {};
  }
  let wasFaceUp = false;
  let fired = false;

  const onOrient = (ev: DeviceOrientationEvent) => {
    if (typeof ev.beta !== 'number') return;
    const absBeta = Math.abs(ev.beta);
    if (absBeta < 65) {
      wasFaceUp = true;
      fired = false;
    } else if (!fired && wasFaceUp && absBeta > 152) {
      fired = true;
      onFlipFaceDown();
    }
  };

  window.addEventListener('deviceorientation', onOrient, { passive: true });
  return () => window.removeEventListener('deviceorientation', onOrient);
}

export async function cancelAllScheduledNotifications() {
  for (const t of activeWebSnoozeTimers) {
    globalThis.clearTimeout(t);
  }
  activeWebSnoozeTimers.clear();
  try {
    const five: FivePrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
    for (const pk of five) {
      cancelNativePrayerAlarm(pk);
    }
    const { Capacitor } = await import('@capacitor/core');
    if (Capacitor.isNativePlatform()) {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({ notifications: pending.notifications });
      }
    }
  } catch {
    // No-op on web
  }
}
