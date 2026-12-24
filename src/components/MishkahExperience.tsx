'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, LazyMotion, MotionConfig, m } from 'framer-motion';
import { LiveClockProvider } from '@/lib/liveClock';
import { runThemeTransition } from '@/lib/motionSystem';
import {
  Activity,
  BatteryCharging,
  Bell,
  BellOff,
  BellRing,
  BookHeart,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cloud,
  Columns2,
  Compass,
  Contrast,
  Copy,
  Crosshair,
  Crown,
  Download,
  Eye,
  HeartHandshake,
  ImagePlus,
  Languages,
  Loader2,
  Lock,
  MapPin,
  Maximize2,
  Megaphone,
  Mic,
  Minimize2,
  Moon,
  MoonStar,
  Pause,
  Plane,
  Play,
  RotateCcw,
  Scale,
  Search,
  Share,
  ShieldCheck,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Sun,
  Timer,
  Users,
  Volume2,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import {
  LiquidGlassProvider,
  useLiquidGlass,
} from '@/components/LiquidGlassProvider';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { FluidHorizonLens } from '@/components/FluidHorizonLens';
import { HeaderToolsControl } from '@/components/HeaderToolsControl';
import { ModernBottomDock, type DockTabId } from '@/components/ModernBottomDock';
import type { EdgeLightingEventPayload } from '@/components/SamsungEdgeLightingOverlay';
import type { AdhanWakeEvent } from '@/components/AdhanWakeOverlay';
import { isFajrOnlyMuezzinId, MUEZZINS } from '@/data/muezzins';
import { getSacredTemplateById } from '@/data/sacredBackdrops';
import {
  useFoldableState,
  type FoldableModePreference,
} from '@/lib/foldableEngine';
import { useScreenIntelligence } from '@/lib/screenIntelligenceEngine';
import type {
  CloudUserProfileDoc,
  MishkahGoogleUser,
} from '@/lib/googleAuthEngine';
import {
  appendSecurityAuditEvent,
  applyAndroidScreenSecurity,
  clearClipboardNow,
  copyWithClipboardAutoWipe,
  DEFAULT_SECURITY_CONFIG,
  executeEmergencyVaultWipe,
  getSecurityConfig,
  saveSecurityConfig,
  type MishkahSecurityConfig,
} from '@/lib/securityEngine';
import {
  consumeNativeDeepLinkPayload,
  consumeNativeIOSWidgetActions,
  DEFAULT_OS_CONFIG,
  getOSConfig,
  pushLivePrayerStateToOS,
  saveOSConfig,
  setNativePrayerDnd,
  syncAppIconBadge,
  syncDynamicThemeColor,
  syncNativeAppLanguage,
  updateNativeDynamicShortcuts,
  type MishkahOSConfig,
  type NativeDeepLinkPayload,
} from '@/lib/osFeaturesEngine';

function readCachedGoogleUserFast(): MishkahGoogleUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem('mishkah_cached_google_user_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MishkahGoogleUser;
    return parsed?.uid ? parsed : null;
  } catch {
    return null;
  }
}

function InlineGoogleMarkIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.04c1.66 0 3.16.57 4.34 1.69l3.25-3.25C17.61 1.64 15.05.5 12 .5 7.31.5 3.26 3.19 1.29 7.11l3.78 2.93C5.96 7.14 8.73 5.04 12 5.04z"
      />
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.74-2.4 3.59l3.71 2.88c2.17-2 3.71-4.95 3.71-8.71z"
      />
      <path
        fill="#FBBC05"
        d="M5.07 14.04A7.01 7.01 0 0 1 4.7 12c0-.71.13-1.4.37-2.04L1.29 7.03A11.49 11.49 0 0 0 .5 12c0 1.86.45 3.62 1.29 5.17l3.28-3.13z"
      />
      <path
        fill="#34A853"
        d="M12 23.5c3.1 0 5.71-1.03 7.61-2.79l-3.71-2.88c-1.03.69-2.35 1.1-3.9 1.1-3.27 0-6.04-2.1-6.93-4.98l-3.78 2.93C3.26 20.81 7.31 23.5 12 23.5z"
      />
    </svg>
  );
}

// Lazy-loaded heavy modules & modals with explicit prewarm loaders for 0ms instant navigation!
const loadLiquidGlassCanvas = () =>
  import('@/components/LiquidGlassCanvas').then((m) => m.LiquidGlassCanvas);
const loadSamsungEdgeLightingOverlay = () =>
  import('@/components/SamsungEdgeLightingOverlay').then((m) => m.SamsungEdgeLightingOverlay);
const loadAdhanWakeOverlay = () =>
  import('@/components/AdhanWakeOverlay').then((m) => m.AdhanWakeOverlay);
const loadMuezzinModal = () =>
  import('@/components/MuezzinModal').then((m) => m.MuezzinModal);
const loadSmartQuranSheet = () =>
  import('@/components/SmartQuranSheet').then((m) => m.SmartQuranSheet);
const loadARQiblaCompass = () =>
  import('@/components/ARQiblaCompass').then((m) => m.ARQiblaCompass);
const loadBackdropCustomizerModal = () =>
  import('@/components/BackdropCustomizerModal').then((m) => m.BackdropCustomizerModal);
const loadWorshipCompanionModal = () =>
  import('@/components/WorshipCompanionModal').then((m) => m.WorshipCompanionModal);
const loadNightAndHijriModal = () =>
  import('@/components/NightAndHijriModal').then((m) => m.NightAndHijriModal);
const loadLocationManagerModal = () =>
  import('@/components/LocationManagerModal').then((m) => m.LocationManagerModal);
const loadSmartNotificationsModal = () =>
  import('@/components/SmartNotificationsModal').then((m) => m.SmartNotificationsModal);
const loadSecurityVaultModal = () =>
  import('@/components/SecurityVaultModal').then((m) => m.SecurityVaultModal);
const loadPinLockOverlay = () =>
  import('@/components/PinLockOverlay').then((m) => m.PinLockOverlay);
const loadIOSSafariCompanionModal = () =>
  import('@/components/IOSSafariCompanionModal').then((m) => m.IOSSafariCompanionModal);
const loadIOSDynamicIslandBar = () =>
  import('@/components/IOSDynamicIslandBar').then((m) => m.IOSDynamicIslandBar);
const loadIOSStandByOverlay = () =>
  import('@/components/IOSStandByOverlay').then((m) => m.IOSStandByOverlay);
const loadSunnahAndManasikModal = () =>
  import('@/components/SunnahAndManasikModal').then((m) => m.SunnahAndManasikModal);
const loadInsightsAndLegacyModal = () =>
  import('@/components/InsightsAndLegacyModal').then((m) => m.InsightsAndLegacyModal);
const loadSpotlightModal = () =>
  import('@/components/SpotlightModal').then((m) => m.SpotlightModal);
const loadGoogleAccountModal = () =>
  import('@/components/GoogleAccountModal').then((m) => m.GoogleAccountModal);
const loadLiveUpdateModal = () =>
  import('@/components/LiveUpdateModal').then((m) => m.LiveUpdateModal);
const loadAdminCommandCenterModal = () =>
  import('@/components/AdminCommandCenterModal').then((m) => m.AdminCommandCenterModal);
const loadSakinahSanctuaryModal = () =>
  import('@/components/SakinahSanctuaryModal').then((m) => m.SakinahSanctuaryModal);
const loadDuaWirdAcademyModal = () =>
  import('@/components/DuaWirdAcademyModal').then((m) => m.DuaWirdAcademyModal);
const loadStudioJournalCosmicModal = () =>
  import('@/components/StudioJournalCosmicModal').then((m) => m.StudioJournalCosmicModal);

const LiquidGlassCanvas = dynamic(loadLiquidGlassCanvas, { ssr: false });
const SamsungEdgeLightingOverlay = dynamic(loadSamsungEdgeLightingOverlay, { ssr: false });
const AdhanWakeOverlay = dynamic(loadAdhanWakeOverlay, { ssr: false });
const MuezzinModal = dynamic(loadMuezzinModal, { ssr: false });
const SmartQuranSheet = dynamic(loadSmartQuranSheet, { ssr: false });
const ARQiblaCompass = dynamic(loadARQiblaCompass, { ssr: false });
const BackdropCustomizerModal = dynamic(loadBackdropCustomizerModal, { ssr: false });
const WorshipCompanionModal = dynamic(loadWorshipCompanionModal, { ssr: false });
const NightAndHijriModal = dynamic(loadNightAndHijriModal, { ssr: false });
const LocationManagerModal = dynamic(loadLocationManagerModal, { ssr: false });
const SmartNotificationsModal = dynamic(loadSmartNotificationsModal, { ssr: false });
const SecurityVaultModal = dynamic(loadSecurityVaultModal, { ssr: false });
const PinLockOverlay = dynamic(loadPinLockOverlay, { ssr: false });
const IOSSafariCompanionModal = dynamic(loadIOSSafariCompanionModal, { ssr: false });
const IOSDynamicIslandBar = dynamic(loadIOSDynamicIslandBar, { ssr: false });
const IOSStandByOverlay = dynamic(loadIOSStandByOverlay, { ssr: false });
const SunnahAndManasikModal = dynamic(loadSunnahAndManasikModal, { ssr: false });
const InsightsAndLegacyModal = dynamic(loadInsightsAndLegacyModal, { ssr: false });
const SpotlightModal = dynamic(loadSpotlightModal, { ssr: false });
const GoogleAccountModal = dynamic(loadGoogleAccountModal, { ssr: false });
const LiveUpdateModal = dynamic(loadLiveUpdateModal, { ssr: false });
const AdminCommandCenterModal = dynamic(loadAdminCommandCenterModal, { ssr: false });
const SakinahSanctuaryModal = dynamic(loadSakinahSanctuaryModal, { ssr: false });
const DuaWirdAcademyModal = dynamic(loadDuaWirdAcademyModal, { ssr: false });
const StudioJournalCosmicModal = dynamic(loadStudioJournalCosmicModal, { ssr: false });
const MaintenanceGateOverlay = dynamic(
  () => import('@/components/MaintenanceGateOverlay').then((m) => m.MaintenanceGateOverlay),
  { ssr: false }
);
const MishkahTVShell = dynamic(
  () => import('@/components/tv/MishkahTVShell').then((m) => m.MishkahTVShell),
  { ssr: false }
);
const GlobalBroadcastOverlay = dynamic(
  () => import('@/components/GlobalBroadcastOverlay').then((m) => m.GlobalBroadcastOverlay),
  { ssr: false }
);
const FirstRunOnboardingOverlay = dynamic(
  () => import('@/components/FirstRunOnboardingOverlay').then((m) => m.FirstRunOnboardingOverlay),
  { ssr: false }
);
const RamadanEffectsOverlay = dynamic(
  () => import('@/components/RamadanEffectsOverlay').then((m) => m.RamadanEffectsOverlay),
  { ssr: false }
);
const RamadanHomeBanner = dynamic(
  () => import('@/components/RamadanHomeBanner').then((m) => m.RamadanHomeBanner),
  { ssr: false }
);
const RamadanMegaHubModal = dynamic(
  () => import('@/components/RamadanMegaHubModal').then((m) => m.RamadanMegaHubModal),
  { ssr: false }
);
const RamadanIftarMomentOverlay = dynamic(
  () =>
    import('@/components/ramadan/RamadanIftarMomentOverlay').then(
      (m) => m.RamadanIftarMomentOverlay
    ),
  { ssr: false }
);
import {
  DEFAULT_RAMADAN_STATE,
  getAdminRamadanPreview,
  isRamadanEditionEnabled,
  loadRamadanState,
  saveRamadanState,
  setAdminRamadanPreview,
  type RamadanEditionState,
  type RamadanHubTab,
} from '@/lib/ramadanEngine';
import { getNativePlatform } from '@/lib/nativeBridge';
import {
  DEFAULT_GLOBAL_ADMIN_CONFIG_LITE as DEFAULT_GLOBAL_ADMIN_CONFIG,
  evaluateMaintenanceStateLite as evaluateMaintenanceState,
  isRootAdminEmailLite as isRootAdminEmail,
  type GlobalAdminConfig,
} from '@/lib/adminConfigLite';
import { APP_VERSION } from '@/lib/appVersion';
import { liveUpdateEngine, type LiveUpdateState } from '@/lib/liveUpdateEngine';
import {
  detectIOSSafariEnvironment,
  initIOSSafariEnhancements,
  shouldPromptIOSSafariInstallBanner,
  snoozeIOSSafariInstallBanner,
} from '@/lib/iosSafariEngine';
import {
  CALCULATION_METHODS,
  computePrayerSnapshot,
  DEFAULT_PRAYER_ADJUSTMENTS,
  DEFAULT_PRECISION_CONFIG,
  formatClockAr,
  formatCountdown,
  formatLocalizedHijriDate,
  generateMonthlyPrayerSchedule,
  getLocalizedOccasion,
  getLocalizedPrayerName,
  HIJRI_MONTHS_AR,
  refreshSnapshotTick,
  type CalculationMethodId,
  type HighLatitudeRuleId,
  type MadhabId,
  type PrayerMinuteAdjustments,
  type PrayerPhase,
  type PrayerPrecisionConfig,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import {
  acquireHighPrecisionLocation,
  computeDistanceToKaabaKm,
  DEFAULT_LOCATION_RECORD,
  haversineKm,
  inferInitialLocationFromBrowserTimezone,
  inferRegionalProfile,
  trySilentGrantedGpsUpgrade,
  WORLD_CITIES,
  type GeoLocationRecord,
} from '@/lib/locationEngine';
import { getLocalizedMuezzin, QURAN_RECITERS } from '@/data/muezzins';
import { ALL_SURAHS_META } from '@/data/quranSeed';
import { getLocalizedLocationDisplay } from '@/data/worldCitiesI18n';
import type { AppLocale } from '@/data/translations';
import type { ThikrCategory } from '@/data/athkar';
import { formatLocalizedNumber, I18nProvider, useI18n } from '@/lib/i18n';
import {
  addCustomThikr,
  bootstrapOfflineStore,
  DEFAULT_HABIT_PROFILE,
  DEFAULT_ZAKAT_STATE,
  deleteTadabburBookmark,
  getBundledQuranIndex,
  getCachedPrayerScheduleCount,
  getCustomAdhkar,
  getDailyPrayerLog,
  getHabitLearningProfile,
  getKhatmahPlan,
  getLastReadPosition,
  getQuranBookmarks,
  getSavedTadabburs,
  getSetting,
  getSettingsBatch,
  getTodayDateKey,
  getWorshipDayLog,
  incrementDailyTasbihLog,
  recordSpiritualActivityHour,
  saveMonthlyPrayerCache,
  saveZakatState,
  setPrayerLogStatus,
  setSetting,
  updateHabitProfile,
  type CustomThikr,
  type DailyPrayerLogRecord,
  type FivePrayerKey,
  type HabitLearningProfile,
  type PrayerCompletionState,
} from '@/lib/offlineStore';
import {
  audioEngine,
  type AmbientSceneId,
  type TasbihSoundMode,
} from '@/lib/audioEngine';
import type { SunnahManasikTab } from '@/components/SunnahAndManasikModal';
import type { InsightsLegacyTab } from '@/components/InsightsAndLegacyModal';
import type { SakinahTab } from '@/components/SakinahSanctuaryModal';
import type { DuaWirdAcademyTab } from '@/components/DuaWirdAcademyModal';
import type { StudioJournalCosmicTab } from '@/components/StudioJournalCosmicModal';
import type { SpotlightActionTarget } from '@/components/SpotlightModal';
import {
  buildSmartAlertTimeline,
  DEFAULT_NOTIFICATION_SETTINGS,
  dispatchLiveWebNotification,
  mergeNotificationSettings,
  registerFlipToSilence,
  requestAndSchedulePrayerNotifications,
  resolvePrayerAdhanSound,
  resolveVibrationPatternArray,
  scheduleSnoozeAlert,
  type NotificationSettings,
  type SamsungEdgeColorMode,
  type SamsungEdgeStyle,
  type ScheduledSmartAlert,
} from '@/lib/notifications';
import {
  acquireScreenWakeLock,
  initNativeShell,
  isCapacitorNative,
  minimizeOrExitNativeApp,
  registerAndroidBackHandler,
  releaseScreenWakeLock,
} from '@/lib/nativeBridge';

type ActiveSheet =
  | 'none'
  | 'muezzin'
  | 'alerts'
  | 'quran'
  | 'hifz'
  | 'khatmah'
  | 'ai'
  | 'qibla'
  | 'backdrop'
  | 'worship'
  | 'night'
  | 'location'
  | 'security'
  | 'ios'
  | 'standby'
  | 'sunnah_manasik'
  | 'insights_legacy'
  | 'spotlight'
  | 'google'
  | 'updates'
  | 'admin'
  | 'sakinah_sanctuary'
  | 'dua_wird_academy'
  | 'studio_journal_cosmic'
  | 'ramadan';

const PHASE_DAILY_REFLECTIONS: Record<
  PrayerPhase,
  {
    surahId: number;
    ayahRef: string;
    arabicText: string;
    refAr: string;
    refFr: string;
    refEn: string;
    noteAr: string;
    noteFr: string;
    noteEn: string;
  }
> = {
  fajr: {
    surahId: 17,
    ayahRef: '17:78',
    arabicText: 'إِنَّ قُرْآنَ الْفَجْرِ كَانَ مَشْهُودًا',
    refAr: 'الإسراء · ٧٨',
    refFr: 'Al-Isrâ · 78',
    refEn: 'Al-Isra · 78',
    noteAr: 'قراءة الفجر تشهدها ملائكة الليل والنهار — افتح يومك بآيات من كتاب الله.',
    noteFr: 'La récitation de l’aube est attestée par les anges — commencez le jour dans la lumière.',
    noteEn: 'Dawn recitation is witnessed by the angels — open your day in Quranic light.',
  },
  dhuhr: {
    surahId: 13,
    ayahRef: '13:28',
    arabicText: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    refAr: 'الرعد · ٢٨',
    refFr: 'Ar-Ra‘d · 28',
    refEn: 'Ar-Ra‘d · 28',
    noteAr: 'وقفة الظهر في زحام النهار تعيد للقلب سكينته وتجدد النية.',
    noteFr: 'À la mi-journée, le rappel d’Allah apaise le cœur au cœur du tumulte.',
    noteEn: 'Midday remembrance restores tranquility to the heart amid daily work.',
  },
  asr: {
    surahId: 2,
    ayahRef: '2:238',
    arabicText: 'حَافِظُوا عَلَى الصَّلَوَاتِ وَالصَّلَاةِ الْوُسْطَىٰ وَقُومُوا لِلَّهِ قَانِتِينَ',
    refAr: 'البقرة · ٢٣٨',
    refFr: 'Al-Baqarah · 238',
    refEn: 'Al-Baqarah · 238',
    noteAr: 'أصغِ لأذكار المساء عند العصر واختم نهارك بالمحافظة والخشوع.',
    noteFr: 'Préservez la prière médiane (‘Asr) et entrez dans les invocations du soir.',
    noteEn: 'Guard the middle prayer (Asr) and enter the evening with mindful devotion.',
  },
  maghrib: {
    surahId: 94,
    ayahRef: '94:5',
    arabicText: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    refAr: 'الشرح · ٥–٦',
    refFr: 'Ash-Sharh · 5–6',
    refEn: 'Ash-Sharh · 5–6',
    noteAr: 'عند غروب الشمس، أذِن بالحمد والشكر واستبشر باليسر والفرج القريب.',
    noteFr: 'Au coucher du soleil, accueillez le soir avec gratitude : chaque épreuve s’accompagne d’aisance.',
    noteEn: 'At sunset, welcome the evening with gratitude — ease surely accompanies every hardship.',
  },
  isha: {
    surahId: 2,
    ayahRef: '2:286',
    arabicText: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    refAr: 'البقرة · ٢٨٦',
    refFr: 'Al-Baqarah · 286',
    refEn: 'Al-Baqarah · 286',
    noteAr: 'قبل النوم: آية الكرسي وخواتيم البقرة حصن وكفاية وسكينة ليلك.',
    noteFr: 'Avant le sommeil : les derniers versets d’Al-Baqarah suffisent pour apaiser la nuit.',
    noteEn: 'Before sleep, Ayat al-Kursi and the closing verses of Al-Baqarah guard your night.',
  },
  tahajjud: {
    surahId: 73,
    ayahRef: '73:20',
    arabicText: 'فَاقْرَءُوا مَا تَيَسَّرَ مِنَ الْقُرْآنِ',
    refAr: 'المزمل · ٢٠',
    refFr: 'Al-Muzzammil · 20',
    refEn: 'Al-Muzzammil · 20',
    noteAr: 'الثلث الأخير وقت الصفاء الخالص — ركعتان ومناجاة صادقة لا تُرد بإذن الله.',
    noteFr: 'Dernier tiers de la nuit : un moment d’intimité pure et d’invocations exaucées.',
    noteEn: 'The final third of the night is sacred stillness — turn to Allah in quiet prayer.',
  },
};

function getTomorrowLocalDateKey(baseDate: Date = new Date()): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + 1, 12, 0, 0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function MishkahWorkspace() {
  const { locale, dir, setLocale, t } = useI18n();
  const isAr = locale === 'ar' || locale === 'ur';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const {
    glassMode,
    toggleGlassMode,
    liteMode,
    toggleLiteMode,
    focusMode,
    toggleFocusMode,
    gpuProfile,
    setAtmosphere,
    backgroundConfig,
    updateBackgroundConfig,
  } = useLiquidGlass();

  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date('2026-03-15T12:00:00Z'));
  const [khushuMinutes, setKhushuMinutes] = useState<number>(15);
  const [khushuRemainingSec, setKhushuRemainingSec] = useState(15 * 60);
  const [khushuRunning, setKhushuRunning] = useState(false);
  const [khushuDoneMsg, setKhushuDoneMsg] = useState(false);
  const [location, setLocation] = useState<GeoLocationRecord>(DEFAULT_LOCATION_RECORD);
  const [isLocatingQuick, setIsLocatingQuick] = useState(false);
  const [method, setMethod] = useState<CalculationMethodId>('UmmAlQura');
  const [madhab, setMadhab] = useState<MadhabId>('shafi');
  const [highLatitudeRule, setHighLatitudeRule] = useState<HighLatitudeRuleId>('auto');
  const [prayerAdjustments, setPrayerAdjustments] = useState<PrayerMinuteAdjustments>(
    DEFAULT_PRAYER_ADJUSTMENTS
  );
  const [precisionConfig, setPrecisionConfig] = useState<PrayerPrecisionConfig>(
    DEFAULT_PRECISION_CONFIG
  );
  const [gpsPrecisionPromptDismissed, setGpsPrecisionPromptDismissed] = useState(false);
  const [hijriOffsetDays, setHijriOffsetDays] = useState<number>(0);
  const [autoSyncMethod, setAutoSyncMethod] = useState<boolean>(true);
  const [phaseOverride, setPhaseOverride] = useState<PrayerPhase | null>(null);
  const [tasbihCount, setTasbihCount] = useState(0);
  const [dailyTasbihTotal, setDailyTasbihTotal] = useState(0);
  const [showIOSInstallBanner, setShowIOSInstallBanner] = useState(false);
  const [isIOSDevice, setIsIOSDevice] = useState(false);
  const [showIslandOverride, setShowIslandOverride] = useState<boolean | null>(null);
  const [iosStudioInitialTab, setIosStudioInitialTab] = useState<
    'install' | 'alerts' | 'widgets' | 'automation' | 'hardware'
  >('install');
  const [customAdhkar, setCustomAdhkar] = useState<CustomThikr[]>([]);
  const [selectedMuezzinId, setSelectedMuezzinId] = useState('ali-mulla');
  const [isFajrAdhan, setIsFajrAdhan] = useState(false);
  const [preAdhanAlert, setPreAdhanAlert] = useState(true);
  const [ambientPlaying, setAmbientPlaying] = useState(false);
  const [audioOverlay, setAudioOverlay] = useState(() => ({
    isAdhanPlaying: false,
    isQuranPlaying: false,
    activeQuranVerseKey: null as string | null,
    activeSurahLabel: null as string | null,
    quranProgress: 0,
    sleepTimerMode: 'off' as 'off' | 15 | 30 | 45 | 'end-of-surah',
    sleepTimerRemainingSec: null as number | null,
    currentMuezzinId: 'ali-mulla',
  }));
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>('none');
  const [visitedSheets, setVisitedSheets] = useState<Set<string>>(() => new Set());
  const lastQuranTabRef = useRef<'quran' | 'hifz' | 'khatmah' | 'ai'>('quran');
  const [tasbihFluidState, setTasbihFluidState] = useState<{ progress: number; active: boolean }>({
    progress: 0,
    active: false,
  });
  const handleTasbihProgressChange = useCallback((progress: number, active: boolean) => {
    setTasbihFluidState((prev) =>
      prev.progress === progress && prev.active === active ? prev : { progress, active }
    );
  }, []);
  const [sunnahInitialTab, setSunnahInitialTab] = useState<SunnahManasikTab>('hadith');
  const [insightsInitialTab, setInsightsInitialTab] = useState<InsightsLegacyTab>('analytics');
  const [sakinahInitialTab, setSakinahInitialTab] = useState<SakinahTab>('mixer');
  const [duaAcademyInitialTab, setDuaAcademyInitialTab] = useState<DuaWirdAcademyTab>('duas');
  const [studioCosmicInitialTab, setStudioCosmicInitialTab] = useState<StudioJournalCosmicTab>('studio');
  const [studioSeedText, setStudioSeedText] = useState<string | undefined>(undefined);
  const [studioSeedSource, setStudioSeedSource] = useState<string | undefined>(undefined);
  const parentSheetRef = useRef<ActiveSheet>('none');
  const [selectedJuzForMushaf, setSelectedJuzForMushaf] = useState<number | null>(null);
  const [initialSurahId, setInitialSurahId] = useState<number | null>(null);
  const [initialAyahNumber, setInitialAyahNumber] = useState<number | null>(null);
  const [worshipInitialTab, setWorshipInitialTab] = useState<'sunnah' | 'qada' | 'zakat' | 'journal' | 'asma' | undefined>(undefined);
  const [initialAthkarCategory, setInitialAthkarCategory] = useState<ThikrCategory | null>(null);
  const [cachedDaysCount, setCachedDaysCount] = useState(0);
  const [todayPrayerLog, setTodayPrayerLog] = useState<DailyPrayerLogRecord>(() => ({
    dateKey: '',
    prayers: { fajr: 'none', dhuhr: 'none', asr: 'none', maghrib: 'none', isha: 'none' },
    updatedAt: 0,
  }));
  const [adhanSanctuaryPrayer, setAdhanSanctuaryPrayer] = useState<FivePrayerKey | null>(null);
  const [adhanSanctuaryDismissed, setAdhanSanctuaryDismissed] = useState(false);
  const [externalPhraseSelection, setExternalPhraseSelection] = useState<{
    label: string;
    seq: number;
  } | null>(null);

  // Smart Notifications («نبض مِشكاة») & Habit Learning state
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(
    DEFAULT_NOTIFICATION_SETTINGS
  );
  const [habitProfile, setHabitProfile] = useState<HabitLearningProfile>(DEFAULT_HABIT_PROFILE);
  const [liveAlertBanner, setLiveAlertBanner] = useState<ScheduledSmartAlert | null>(null);
  const [travelBanner, setTravelBanner] = useState<{
    distanceKm: number;
    homeCity: string;
    currentCity: string;
  } | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  // High-Security Vault, Privacy Shield & Modern Android/iOS OS Capabilities state
  const [securityConfig, setSecurityConfig] = useState<MishkahSecurityConfig>(
    DEFAULT_SECURITY_CONFIG
  );
  const [osConfig, setOsConfig] = useState<MishkahOSConfig>(DEFAULT_OS_CONFIG);
  const foldable = useFoldableState();
  const screenIntel = useScreenIntelligence();
  const [googleUser, setGoogleUser] = useState<MishkahGoogleUser | null>(null);
  const [isAdminUser, setIsAdminUser] = useState<boolean>(false);
  const [globalAdminConfig, setGlobalAdminConfig] = useState<GlobalAdminConfig>(
    DEFAULT_GLOBAL_ADMIN_CONFIG
  );
  const [broadcastSessionKey, setBroadcastSessionKey] = useState(0);
  const [offlineBypassAccepted, setOfflineBypassAccepted] = useState(false);
  const [lastCloudSyncMs, setLastCloudSyncMs] = useState<number | null>(null);
  const [edgeLightingEvent, setEdgeLightingEvent] = useState<EdgeLightingEventPayload | null>(
    null
  );
  const [adhanWakeEvent, setAdhanWakeEvent] = useState<AdhanWakeEvent | null>(null);
  const [edgePreviewOverride, setEdgePreviewOverride] = useState<{
    style?: SamsungEdgeStyle;
    colorMode?: SamsungEdgeColorMode;
  } | null>(null);
  const edgeTimerRef = useRef<number | null>(null);
  const [appLocked, setAppLocked] = useState<boolean>(false);
  const [isDecoySession, setIsDecoySession] = useState(false);
  const [windowPrivacyVeil, setWindowPrivacyVeil] = useState(false);
  const [clipboardClearSec, setClipboardClearSec] = useState(0);
  const [dailyAyahCollapsed, setDailyAyahCollapsed] = useState(true);
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [showFirstRunOnboarding, setShowFirstRunOnboarding] = useState(false);
  const [onboardingReplayMode, setOnboardingReplayMode] = useState(false);

  useEffect(() => {
    const cachedUser = readCachedGoogleUserFast();
    if (cachedUser) {
      setGoogleUser(cachedUser);
      setIsAdminUser(isRootAdminEmail(cachedUser.email));
    }
    let onboardingDoneLocal = false;
    try {
      if (window.localStorage.getItem('mishkah_pin_enabled_hint') === '1') {
        setAppLocked(true);
      }
      const saved = window.localStorage.getItem('mishkah_theme_mode');
      if (saved === 'light' || saved === 'dark') {
        setThemeMode(saved);
        document.documentElement.setAttribute('data-theme', saved);
        document.documentElement.classList.toggle('mishkah-light', saved === 'light');
        document.documentElement.style.colorScheme = saved;
      }
      onboardingDoneLocal = window.localStorage.getItem('mishkah_onboarding_completed_v1') === '1';
      if (!onboardingDoneLocal) {
        setShowFirstRunOnboarding(true);
      }
    } catch {
      // Ignore storage errors
    }

    if (!onboardingDoneLocal) {
      void getSetting<boolean>('onboardingCompletedV1', false).then((doneInDb) => {
        if (doneInDb) {
          setShowFirstRunOnboarding(false);
          try {
            window.localStorage.setItem('mishkah_onboarding_completed_v1', '1');
          } catch {
            // Ignore storage errors
          }
        }
      });
    }
  }, []);

  const handleSelectThemeMode = useCallback((next: 'dark' | 'light') => {
    const apply = () => {
      setThemeMode(next);
      try {
        window.localStorage.setItem('mishkah_theme_mode', next);
        document.documentElement.setAttribute('data-theme', next);
        document.documentElement.classList.toggle('mishkah-light', next === 'light');
        document.documentElement.style.colorScheme = next;
        const metaThemes = document.querySelectorAll('meta[name="theme-color"]');
        metaThemes.forEach((metaTheme, idx) => {
          metaTheme.setAttribute('content', next === 'light' ? '#eef2f7' : '#05070e');
          if (idx === 0) metaTheme.removeAttribute('media');
        });
      } catch {
        // Ignore storage errors
      }
    };
    runThemeTransition(apply);
  }, []);

  const handleToggleThemeMode = useCallback(() => {
    handleSelectThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  }, [themeMode, handleSelectThemeMode]);
  const [liveUpdateState, setLiveUpdateState] = useState<LiveUpdateState>(() =>
    liveUpdateEngine.getState()
  );
  const hasLiveUpdateBadge =
    liveUpdateState.phase === 'available' ||
    liveUpdateState.phase === 'ready' ||
    liveUpdateState.swUpdateReady;
  const hiddenAtMsRef = useRef<number | null>(null);
  const lastActivityMsRef = useRef<number>(Date.now());
  const pinBootAppliedRef = useRef(false);

  const firedAlertKeysRef = useRef<Set<string>>(new Set());
  const baseSnapshotRef = useRef<{ sig: string; snapshot: PrayerScheduleSnapshot } | null>(null);
  const scheduleRef = useRef<PrayerScheduleSnapshot | null>(null);
  const dndRestoreTimerRef = useRef<number | null>(null);
  const activeSheetRef = useRef<ActiveSheet>('none');
  useEffect(() => {
    activeSheetRef.current = activeSheet;
  }, [activeSheet]);
  const pendingTasbihDeltaRef = useRef<number>(0);
  const latestTasbihValueRef = useRef<number>(0);
  const tasbihFlushTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const engageAutoPrayerDnd = useCallback(() => {
    if (!notifSettings.autoPrayerDnd) return;
    if (setNativePrayerDnd(true)) {
      if (dndRestoreTimerRef.current !== null) {
        window.clearTimeout(dndRestoreTimerRef.current);
      }
      dndRestoreTimerRef.current = window.setTimeout(() => {
        dndRestoreTimerRef.current = null;
        setNativePrayerDnd(false);
      }, 12 * 60_000);
    }
  }, [notifSettings.autoPrayerDnd]);

  const releaseAutoPrayerDnd = useCallback(() => {
    if (dndRestoreTimerRef.current !== null) {
      window.clearTimeout(dndRestoreTimerRef.current);
      dndRestoreTimerRef.current = null;
    }
    setNativePrayerDnd(false);
  }, []);

  useEffect(() => {
    return () => {
      if (dndRestoreTimerRef.current !== null) {
        window.clearTimeout(dndRestoreTimerRef.current);
        setNativePrayerDnd(false);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setActionToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setActionToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  }, []);

  const handleCompleteFirstRunOnboarding = useCallback(
    (result: { mode: 'google' | 'guest' }) => {
      setShowFirstRunOnboarding(false);
      try {
        window.localStorage.setItem('mishkah_onboarding_completed_v1', '1');
      } catch {
        // Ignore storage errors
      }
      void setSetting('onboardingCompletedV1', true);
      showToast(
        result.mode === 'google'
          ? L(
              'أهلاً بك في مِشكاة — تم ربط حسابك وتفعيل تجربتك بنجاح ✨',
              'Bienvenue dans Mishkah — compte lié avec succès ✨',
              'Welcome to Mishkah — account linked successfully ✨'
            )
          : L(
              'أهلاً بك في مِشكاة — يمكنك ربط حسابك لاحقاً في أي وقت ✨',
              'Bienvenue dans Mishkah — mode invité activé ✨',
              'Welcome to Mishkah — guest mode active ✨'
            )
      );
    },
    [showToast, L]
  );

  const persistNotifSettings = useCallback((next: NotificationSettings) => {
    setNotifSettings(next);
    if (next.muezzinId) {
      setSelectedMuezzinId(next.muezzinId);
      void setSetting('muezzinId', next.muezzinId);
    }
    setIsFajrAdhan(next.fajrSpecialAdhan);
    const anyPreAlert = (Object.keys(next.perPrayer) as FivePrayerKey[]).some(
      (pk) => (next.perPrayer[pk]?.preAlertMinutes ?? 0) > 0
    );
    setPreAdhanAlert(anyPreAlert);
    void setSetting('notificationSettings', next);
    void setSetting('isFajrAdhan', next.fajrSpecialAdhan);
    void setSetting('preAdhanAlert', anyPreAlert);
  }, []);

  const persistSecurityConfig = useCallback((next: MishkahSecurityConfig) => {
    setSecurityConfig(next);
    void saveSecurityConfig(next);
  }, []);

  const handleToggleHighContrast = useCallback(() => {
    setSecurityConfig((prev) => {
      const next = { ...prev, highContrastGlass: !prev.highContrastGlass };
      void saveSecurityConfig(next);
      return next;
    });
  }, []);

  const handleOpenBackdropSheet = useCallback(() => setActiveSheet('backdrop'), []);
  const handleOpenNightSheet = useCallback(() => setActiveSheet('night'), []);
  const handleOpenSecuritySheet = useCallback(() => setActiveSheet('security'), []);
  const handleOpenUpdatesSheet = useCallback(() => setActiveSheet('updates'), []);
  const handlePreloadUpdates = useCallback(() => void loadLiveUpdateModal(), []);
  const handleOpenIosStudioSheet = useCallback(() => {
    setIosStudioInitialTab(detectIOSSafariEnvironment().isStandalone ? 'alerts' : 'install');
    setActiveSheet('ios');
  }, []);

  const persistOSConfig = useCallback((next: MishkahOSConfig) => {
    setOsConfig(next);
    void saveOSConfig(next);
  }, []);

  const triggerEdgeLighting = useCallback(
    (
      payload: Omit<EdgeLightingEventPayload, 'id'>,
      override?: { style?: SamsungEdgeStyle; colorMode?: SamsungEdgeColorMode }
    ) => {
      if (!override && !notifSettings.samsung?.edgeLightingEnabled) return;
      if (typeof window === 'undefined') return;
      if (edgeTimerRef.current) {
        window.clearTimeout(edgeTimerRef.current);
      }
      setEdgePreviewOverride(override ?? null);
      setEdgeLightingEvent({ ...payload, id: String(Date.now()) });
      const activeStyle = override?.style ?? notifSettings.samsung?.edgeLightingStyle ?? 'eclipse';
      const durationMs = activeStyle === 'spotlight' ? 4200 : 5400;
      edgeTimerRef.current = window.setTimeout(() => {
        setEdgeLightingEvent(null);
        setEdgePreviewOverride(null);
        edgeTimerRef.current = null;
      }, durationMs);
    },
    [notifSettings.samsung?.edgeLightingEnabled, notifSettings.samsung?.edgeLightingStyle]
  );

  useEffect(() => {
    return () => {
      if (edgeTimerRef.current && typeof window !== 'undefined') {
        window.clearTimeout(edgeTimerRef.current);
      }
    };
  }, []);

  const hydrateAllSettings = useCallback(async () => {
    try {
      // Seed offline store in background without blocking critical boot UI hydration
      void bootstrapOfflineStore();

      // Single-batch parallel read: 1 IndexedDB bulkGet for all settings + parallel table lookups
      const [
        fastSecurity,
        batchSettings,
        savedCustomAdhkar,
        todayWorshipLog,
        pLogToday,
        savedHabit,
        savedOS,
        days,
      ] = await Promise.all([
        getSecurityConfig(),
        getSettingsBatch({
          tasbihCount: 0 as number,
          tasbihSoundMode: null as TasbihSoundMode | null,
          muezzinId: 'ali-mulla' as string,
          adhanVolume: 0.85 as number,
          calcMethod: null as CalculationMethodId | null,
          madhab: 'shafi' as MadhabId,
          highLatitudeRule: 'auto' as HighLatitudeRuleId,
          prayerAdjustments: DEFAULT_PRAYER_ADJUSTMENTS as PrayerMinuteAdjustments,
          prayerPrecisionConfig: DEFAULT_PRECISION_CONFIG as PrayerPrecisionConfig,
          hijriOffsetDays: 0 as number,
          autoSyncMethod: true as boolean,
          location: null as Partial<GeoLocationRecord> | null,
          notificationSettings: null as Partial<NotificationSettings> | null,
          isFajrAdhan: false as boolean,
          preAdhanAlert: true as boolean,
          ambientMix: null as { breeze: number; drone: number } | null,
          ambientScene: 'haramain' as AmbientSceneId,
          iosShowIslandCapsule: null as boolean | null,
        }),
        getCustomAdhkar(),
        getWorshipDayLog(),
        getDailyPrayerLog(),
        getHabitLearningProfile(),
        getOSConfig(),
        getCachedPrayerScheduleCount(),
      ]);

      setSecurityConfig(fastSecurity);
      applyAndroidScreenSecurity(fastSecurity.androidFlagSecure);
      if (
        !pinBootAppliedRef.current &&
        fastSecurity.pinEnabled &&
        fastSecurity.pinHashB64 &&
        fastSecurity.pinSaltB64
      ) {
        pinBootAppliedRef.current = true;
        setAppLocked(true);
      } else if (!pinBootAppliedRef.current) {
        pinBootAppliedRef.current = true;
        setAppLocked(false);
      }

      const {
        tasbihCount: savedTasbih,
        tasbihSoundMode: savedTasbihSound,
        muezzinId: savedMuezzin,
        adhanVolume: savedAdhanVol,
        calcMethod: savedMethodRaw,
        madhab: savedMadhab,
        highLatitudeRule: savedHighLat,
        prayerAdjustments: savedAdj,
        prayerPrecisionConfig: savedPrecision,
        hijriOffsetDays: savedHijriOffset,
        autoSyncMethod: savedAutoSync,
        location: savedLoc,
        notificationSettings: savedNotif,
        isFajrAdhan: savedFajrAdhan,
        preAdhanAlert: savedPreAdhan,
        ambientMix: savedAmbientMix,
        ambientScene: savedAmbientScene,
        iosShowIslandCapsule: savedIslandCapsule,
      } = batchSettings;

      setTasbihCount(savedTasbih);
      latestTasbihValueRef.current = savedTasbih;
      if (savedTasbihSound === 'olive_wood' || savedTasbihSound === 'aqiq_stone' || savedTasbihSound === 'silent') {
        audioEngine.setTasbihSoundMode(savedTasbihSound);
      }
      if (typeof savedIslandCapsule === 'boolean') {
        setShowIslandOverride(savedIslandCapsule);
      }
      setSelectedMuezzinId(savedMuezzin);
      audioEngine.setAdhanVolume(savedAdhanVol);
      setMadhab(savedMadhab);
      setHighLatitudeRule(savedHighLat);
      setPrayerAdjustments({ ...DEFAULT_PRAYER_ADJUSTMENTS, ...savedAdj });
      setPrecisionConfig({ ...DEFAULT_PRECISION_CONFIG, ...(savedPrecision || {}) });
      setHijriOffsetDays(savedHijriOffset);
      setAutoSyncMethod(savedAutoSync);

      const mergedNotif = mergeNotificationSettings({
        ...(savedNotif || {}),
        fajrSpecialAdhan: savedNotif?.fajrSpecialAdhan ?? savedFajrAdhan,
        muezzinId: savedNotif?.muezzinId || savedMuezzin,
        hijriOffsetDays: savedHijriOffset,
      });
      setIsFajrAdhan(mergedNotif.fajrSpecialAdhan);
      const anyPreAlert = (Object.keys(mergedNotif.perPrayer) as FivePrayerKey[]).some(
        (pk) => (mergedNotif.perPrayer[pk]?.preAlertMinutes ?? 0) > 0
      );
      setPreAdhanAlert(savedNotif ? anyPreAlert : savedPreAdhan);
      setNotifSettings(mergedNotif);
      setHabitProfile(savedHabit);
      setOsConfig(savedOS);
      setTodayPrayerLog(pLogToday);

      if (savedAmbientMix) {
        audioEngine.setAmbientMix(savedAmbientMix);
      }
      audioEngine.setAmbientScene(savedAmbientScene || 'haramain', false);

      if (
        savedLoc &&
        typeof savedLoc.latitude === 'number' &&
        typeof savedLoc.longitude === 'number'
      ) {
        const profile = inferRegionalProfile(savedLoc.latitude, savedLoc.longitude);
        const resolvedMethod =
          savedMethodRaw || savedLoc.recommendedMethod || profile.recommendedMethod;
        setMethod(resolvedMethod);
        setLocation({
          cityAr: savedLoc.cityAr || profile.cityAr,
          countryAr: savedLoc.countryAr || profile.countryAr,
          cityFr: savedLoc.cityFr || profile.cityFr,
          countryFr: savedLoc.countryFr || profile.countryFr,
          cityEn: savedLoc.cityEn || profile.cityEn,
          countryEn: savedLoc.countryEn || profile.countryEn,
          latitude: savedLoc.latitude,
          longitude: savedLoc.longitude,
          altitudeMeters: savedLoc.altitudeMeters ?? profile.altitudeMeters,
          accuracyMeters: savedLoc.accuracyMeters ?? null,
          timeZone: savedLoc.timeZone || profile.timeZone,
          recommendedMethod: savedLoc.recommendedMethod || profile.recommendedMethod,
          highLatRule: savedLoc.highLatRule || profile.highLatRule,
          source: savedLoc.source || 'preset',
          updatedAt: savedLoc.updatedAt || Date.now(),
        });
      } else {
        // First-time boot: infer user's country & official Ministry method immediately from IANA Timezone
        const tzLoc = inferInitialLocationFromBrowserTimezone();
        setLocation(tzLoc);
        setMethod(savedMethodRaw || tzLoc.recommendedMethod);

        // If geolocation permission is already granted, silently lock onto exact satellite coordinates
        void trySilentGrantedGpsUpgrade().then((gpsLoc) => {
          if (!gpsLoc) return;
          setLocation(gpsLoc);
          void setSetting('location', gpsLoc);
          if (savedAutoSync && !savedMethodRaw) {
            setMethod(gpsLoc.recommendedMethod);
            void setSetting('calcMethod', gpsLoc.recommendedMethod);
          }
        });
      }
      setCustomAdhkar(savedCustomAdhkar);
      setDailyTasbihTotal(todayWorshipLog.tasbihTotal);
      setCachedDaysCount(days);

      // Defer optional Gemini API key decryption off the critical first-paint path
      if (typeof window !== 'undefined') {
        const runKeyHydrate = () => {
          void import('@/lib/aiCompanion').then((m) => m.hydrateCustomGeminiApiKey());
        };
        const idleWin = window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        };
        if (typeof idleWin.requestIdleCallback === 'function') {
          idleWin.requestIdleCallback(runKeyHydrate, { timeout: 2500 });
        } else {
          window.setTimeout(runKeyHydrate, 1200);
        }
      }
    } finally {
      pinBootAppliedRef.current = true;
    }
  }, []);

  // Track visited views so Keep-Alive sheets stay cached in DOM with 0ms instant re-open
  useEffect(() => {
    if (activeSheet === 'none') return;
    if (
      activeSheet === 'quran' ||
      activeSheet === 'hifz' ||
      activeSheet === 'khatmah' ||
      activeSheet === 'ai'
    ) {
      lastQuranTabRef.current = activeSheet;
    }
    const key =
      activeSheet === 'quran' ||
      activeSheet === 'hifz' ||
      activeSheet === 'khatmah' ||
      activeSheet === 'ai'
        ? 'quran_hub'
        : activeSheet;
    // Heavy/sensitive sheets unmount cleanly on close instead of staying in DOM
    if (key === 'admin' || key === 'security') return;
    setVisitedSheets((prev) => {
      const next = new Set(prev);
      next.delete(key);
      next.add(key);
      while (next.size > 2) {
        const oldest = next.values().next().value;
        if (oldest !== undefined) next.delete(oldest);
      }
      return next;
    });
  }, [activeSheet]);

  // Global Ctrl+K Spotlight & Ctrl+Shift+L Instant Panic Lock shortcuts
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveSheet((prev) => (prev === 'spotlight' ? 'none' : 'spotlight'));
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        if (isAdminUser) {
          e.preventDefault();
          setActiveSheet((prev) => (prev === 'admin' ? 'none' : 'admin'));
          return;
        }
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        if (securityConfig.pinEnabled && securityConfig.pinHashB64 && securityConfig.pinSaltB64) {
          e.preventDefault();
          parentSheetRef.current = 'none';
          setActiveSheet('none');
          setIsDecoySession(false);
          setAppLocked(true);
          void appendSecurityAuditEvent('panic_locked', 'Keyboard shortcut Ctrl+Shift+L');
        }
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [isAdminUser, securityConfig.pinEnabled, securityConfig.pinHashB64, securityConfig.pinSaltB64]);

  const handleExecuteSpotlight = useCallback((target: SpotlightActionTarget) => {
    switch (target.kind) {
      case 'surah':
        setInitialSurahId(target.surahId);
        setInitialAyahNumber(
          'ayahNumber' in target && typeof (target as { ayahNumber?: number }).ayahNumber === 'number'
            ? (target as { ayahNumber?: number }).ayahNumber ?? null
            : null
        );
        setActiveSheet('quran');
        break;
      case 'hifz':
        if (target.surahId) setInitialSurahId(target.surahId);
        setInitialAyahNumber(null);
        setActiveSheet('hifz');
        break;
      case 'ai':
        setActiveSheet('ai');
        break;
      case 'hadith':
      case 'ruqyah':
      case 'fiqh':
      case 'manasik':
        setSunnahInitialTab(target.kind);
        setActiveSheet('sunnah_manasik');
        break;
      case 'analytics':
      case 'seerah':
      case 'mirath':
      case 'sadaqah':
        setInsightsInitialTab(target.kind);
        setActiveSheet('insights_legacy');
        break;
      case 'zakat':
      case 'asma':
        setWorshipInitialTab(target.kind);
        setActiveSheet('worship');
        break;
      case 'athkar' as never:
        if ('category' in target && typeof (target as { category?: ThikrCategory }).category === 'string') {
          setInitialAthkarCategory((target as { category?: ThikrCategory }).category || 'morning');
        }
        setActiveSheet('khatmah');
        break;
      case 'qibla':
        setActiveSheet('qibla');
        break;
      case 'standby':
        setActiveSheet('standby');
        break;
      case 'updates':
        if (isCapacitorNative()) {
          setActiveSheet('updates');
        } else if (typeof window !== 'undefined') {
          window.location.reload();
        }
        break;
      case 'soundscape':
        audioEngine.setAmbientScene(target.scene, true);
        void setSetting('ambientScene', target.scene);
        break;
      case 'sakinah':
        setSakinahInitialTab(target.tab || 'mixer');
        setActiveSheet('sakinah_sanctuary');
        break;
      case 'dua_academy':
        setDuaAcademyInitialTab(target.tab || 'duas');
        setActiveSheet('dua_wird_academy');
        break;
      case 'studio_cosmic':
        setStudioCosmicInitialTab(target.tab || 'studio');
        setActiveSheet('studio_journal_cosmic');
        break;
    }
  }, []);

  // Instant non-blocking boot: 0ms FCP/LCP block!
  // Only warm up the primary Quran sheet gently on genuine idle after first paint (skipping Save-Data networks).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setMounted(true);
    setNow(new Date());

    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;

    const timer = window.setTimeout(() => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) {
        ric(() => {
          void loadSmartQuranSheet();
        }, { timeout: 4000 });
      }
    }, 3500);
    return () => window.clearTimeout(timer);
  }, []);

  // Coarse 15-second astronomical ticker for MishkahWorkspace.
  // 1-second live countdowns are isolated in LiveClockProvider (FluidHorizonLens & IOSDynamicIslandBar),
  // eliminating 93%+ of root workspace re-renders!
  useEffect(() => {
    let timer: number | null = null;
    const startTicker = () => {
      if (timer !== null) return;
      timer = window.setInterval(() => setNow(new Date()), 15_000);
    };
    const stopTicker = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) {
        stopTicker();
      } else {
        setNow(new Date());
        startTicker();
      }
    };
    if (!document.hidden) startTicker();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopTicker();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Reset daily Tasbih badge & today's 5-Prayer log when local midnight passes while the app remains open
  const todayLocalKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const lastDateKeyRef = useRef(todayLocalKey);
  useEffect(() => {
    if (lastDateKeyRef.current !== todayLocalKey) {
      lastDateKeyRef.current = todayLocalKey;
      void getWorshipDayLog(todayLocalKey).then((log) => {
        setDailyTasbihTotal(log.tasbihTotal);
      });
      void getDailyPrayerLog(todayLocalKey).then(setTodayPrayerLog);
    }
  }, [todayLocalKey]);

  // Surface Sacred Adhan Sanctuary automatically whenever live Adhan audio starts
  const prevAdhanPlayingRef = useRef(false);
  useEffect(() => {
    if (audioOverlay.isAdhanPlaying && !prevAdhanPlayingRef.current) {
      const curKey = scheduleRef.current?.nextPrayer.key;
      const validKeys: FivePrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
      const inferredPrayer: FivePrayerKey =
        curKey && validKeys.includes(curKey as FivePrayerKey)
          ? (curKey as FivePrayerKey)
          : 'dhuhr';
      setAdhanSanctuaryPrayer((prev) => prev || inferredPrayer);
      setAdhanSanctuaryDismissed(false);
    }
    prevAdhanPlayingRef.current = audioOverlay.isAdhanPlaying;
  }, [audioOverlay.isAdhanPlaying]);

  // Register Live Update Engine (manages Service Worker lifecycle on Web/PWA + Native APK updater on Android)
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && isCapacitorNative()) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((r) => void r.unregister()))
        .catch(() => {});
    }

    const unsubUpdate = liveUpdateEngine.subscribe(() => {
      setLiveUpdateState(liveUpdateEngine.getState());
    });
    void liveUpdateEngine.init();

    void hydrateAllSettings();
    void initNativeShell();
    const iosEnv = initIOSSafariEnhancements();
    setIsIOSDevice(iosEnv.isIOS);
    if (shouldPromptIOSSafariInstallBanner()) {
      setShowIOSInstallBanner(true);
    }
    audioEngine.bindMobileAudioUnlock();

    const unsubAudio = audioEngine.subscribe(() => {
      const s = audioEngine.getState();
      setAmbientPlaying((prev) => (prev === s.isAmbientRunning ? prev : s.isAmbientRunning));
      setAudioOverlay((prev) => {
        const homeMiniPillVisible = activeSheetRef.current === 'none';
        const progressChanged =
          homeMiniPillVisible && Math.abs(prev.quranProgress - s.quranProgress) >= 0.02;
        if (
          prev.isAdhanPlaying === s.isAdhanPlaying &&
          prev.isQuranPlaying === s.isQuranPlaying &&
          prev.activeQuranVerseKey === s.activeQuranVerseKey &&
          prev.activeSurahLabel === s.activeSurahLabel &&
          !progressChanged &&
          prev.sleepTimerMode === s.sleepTimerMode &&
          prev.sleepTimerRemainingSec === s.sleepTimerRemainingSec &&
          prev.currentMuezzinId === s.currentMuezzinId
        ) {
          return prev;
        }
        return {
          isAdhanPlaying: s.isAdhanPlaying,
          isQuranPlaying: s.isQuranPlaying,
          activeQuranVerseKey: s.activeQuranVerseKey,
          activeSurahLabel: s.activeSurahLabel,
          quranProgress: s.quranProgress,
          sleepTimerMode: s.sleepTimerMode,
          sleepTimerRemainingSec: s.sleepTimerRemainingSec,
          currentMuezzinId: s.currentMuezzinId,
        };
      });
    });
    return () => {
      unsubUpdate();
      unsubAudio();
    };
  }, [hydrateAllSettings]);

  // Unified Notification Action Handler (used by URL query params, Service Worker, Capacitor, and In-App Banner)
  const handleSmartAction = useCallback(
    async (
      action: string,
      extra?: {
        prayerKey?: string;
        sheet?: string;
        room?: string;
        dateKey?: string;
        athkar?: ThikrCategory;
        surahId?: number;
        minutes?: number;
      }
    ) => {
      if (extra?.athkar) {
        setInitialAthkarCategory(extra.athkar);
      }
      if (extra?.surahId && extra.surahId >= 1 && extra.surahId <= 114) {
        setInitialSurahId(extra.surahId);
      }

      if (action === 'stop_adhan' || action === 'stop-adhan') {
        audioEngine.stopAdhan();
        setLiveAlertBanner(null);
        return;
      }

      if (
        action === 'snooze_prayer' ||
        action === 'snooze-prayer' ||
        action === 'snooze_5m' ||
        action === 'snooze-5m'
      ) {
        const mins = Math.max(
          1,
          Math.min(30, extra?.minutes || notifSettings.snoozeDefaultMinutes || 5)
        );
        audioEngine.stopAdhan();
        setLiveAlertBanner(null);
        setAdhanSanctuaryDismissed(true);
        const pkRaw = extra?.prayerKey as FivePrayerKey | undefined;
        const pLabel = pkRaw ? getLocalizedPrayerName(pkRaw, locale) : '';
        await scheduleSnoozeAlert({
          title: pLabel
            ? L(`تذكير صلاة ${pLabel}`, `Rappel ${pLabel}`, `${pLabel} Reminder`)
            : L('تذكير الصلاة', 'Rappel Prière', 'Prayer Reminder'),
          body: L(
            'حان موعد التذكير بعد الغفوة — أقم صلاتك يرحمك الله.',
            'Votre rappel différé est prêt — qu’Allah accepte.',
            'Your snoozed prayer reminder is ready.'
          ),
          prayerKey: pkRaw,
          minutes: mins,
          locale,
          vibrationPattern: notifSettings.vibrationPattern,
        });
        showToast(
          L(
            `تم تأجيل التنبيه (غفوة ${mins} دقائق) ✓`,
            `Rappel différé de ${mins} min ✓`,
            `Prayer alert snoozed for ${mins} min ✓`
          )
        );
        return;
      }

      if (action === 'prayer_dnd_on' || action === 'prayer-dnd-on') {
        setNativePrayerDnd(true);
        showToast(
          L('تفعيل وضع عدم الإزعاج للصلاة ✓', 'Ne Pas Déranger activé ✓', 'Prayer DND active ✓')
        );
        return;
      }

      if (action === 'prayer_dnd_off' || action === 'prayer-dnd-off') {
        setNativePrayerDnd(false);
        showToast(
          L('تم إيقاف وضع عدم الإزعاج', 'Ne Pas Déranger désactivé', 'Prayer DND turned off')
        );
        return;
      }

      if (
        action === 'mosque_quiet_25m' ||
        action === 'mosque-quiet-25m' ||
        action === 'mosque_quiet' ||
        action === 'mosque-quiet'
      ) {
        audioEngine.stopAdhan();
        setLiveAlertBanner(null);
        const mins = Math.max(5, Math.min(180, extra?.minutes || 25));
        const untilMs = Date.now() + mins * 60_000;
        const updated = await updateHabitProfile({ mosqueQuietUntilMs: untilMs });
        setHabitProfile(updated);
        engageAutoPrayerDnd();
        showToast(
          L(
            `تم تفعيل وضع سكون المسجد لمدة ${mins} دقيقة ✓`,
            `Mode Silence Mosquée activé pour ${mins} min ✓`,
            `Mosque Quiet Mode enabled for ${mins} min ✓`
          )
        );
        return;
      }

      if (
        action === 'prayer_entered' ||
        action === 'prayer-entered' ||
        action === 'adhan_alarm' ||
        action === 'adhan-alarm'
      ) {
        const validKeys: FivePrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
        const pk = extra?.prayerKey as FivePrayerKey | undefined;
        const safeKey: FivePrayerKey = pk && validKeys.includes(pk) ? pk : 'fajr';
        setAdhanSanctuaryPrayer(safeKey);
        setAdhanSanctuaryDismissed(false);

        if (action === 'adhan_alarm' || action === 'adhan-alarm') {
          const nowMs = Date.now();
          const quietActive = Boolean(
            habitProfile.mosqueQuietUntilMs && habitProfile.mosqueQuietUntilMs > nowMs
          );
          if (!quietActive) {
            engageAutoPrayerDnd();
            const rule = notifSettings.perPrayer[safeKey];
            const resolvedAdhan = resolvePrayerAdhanSound(safeKey, notifSettings);
            const muezzin = audioEngine.getMuezzinById(resolvedAdhan.muezzinId);
            if (!rule || rule.mode === 'full_adhan') {
              void audioEngine.playMuezzinPreview(muezzin, resolvedAdhan.useFajrSpecial, true, {
                fadeInSeconds:
                  safeKey === 'fajr' && notifSettings.fajrFadeInWake ? 8 : 0,
              });
            } else if (rule.mode === 'short_takbir') {
              void audioEngine.playMuezzinPreview(muezzin, false, false, {
                maxDurationMs: 12000,
              });
            } else if (rule.mode === 'crystal_chime' || rule.mode === 'custom_ringtone') {
              audioEngine.playPreAdhanAlert();
            }
          }
        }
        return;
      }

      if (action === 'mark_prayed' || action === 'mark-prayed') {
        const pk = (extra?.prayerKey as FivePrayerKey) || 'fajr';
        const validKeys: FivePrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
        const safeKey: FivePrayerKey = validKeys.includes(pk) ? pk : 'fajr';
        const updated = await setPrayerLogStatus(safeKey, 'ontime', extra?.dateKey);
        if (!extra?.dateKey || extra.dateKey === getTodayDateKey()) {
          setTodayPrayerLog(updated);
        }
        void recordSpiritualActivityHour();
        releaseAutoPrayerDnd();
        setLiveAlertBanner(null);
        setAdhanSanctuaryDismissed(true);
        setAdhanSanctuaryPrayer(null);
        showToast(
          L(
            `تقبّل الله! سُجِّلت صلاة ${getLocalizedPrayerName(safeKey, 'ar')} في وقتها ✓`,
            `Qu’Allah accepte ! ${getLocalizedPrayerName(safeKey, 'fr')} enregistrée ✓`,
            `May Allah accept! ${getLocalizedPrayerName(safeKey, 'en')} logged ✓`
          )
        );
        return;
      }

      if (action === 'arm_fasting' || action === 'arm-fasting') {
        // Post-midnight before Fajr: arm TODAY's Fajr/Maghrib fast rather than skipping 24 hours ahead!
        const fajrToday = scheduleRef.current?.prayers.fajr;
        const nowCheck = new Date();
        const isPostMidnightBeforeFajr =
          fajrToday && nowCheck.getTime() < fajrToday.getTime();
        const targetFastKey = isPostMidnightBeforeFajr
          ? getTodayDateKey()
          : getTomorrowLocalDateKey();
        const updated = await updateHabitProfile({ armedFastingDateKey: targetFastKey });
        setHabitProfile(updated);
        setLiveAlertBanner(null);
        showToast(
          L(
            'تقبّل الله نيتك! جُدول تنبيه السحور والإفطار تلقائياً ✓',
            'Intention enregistrée ! Rappels Souhour et Iftar activés ✓',
            'Intention logged! Suhoor & Iftar alerts are armed ✓'
          )
        );
        return;
      }

      if (action === 'open_athkar') {
        setInitialAthkarCategory(extra?.athkar || 'afterPrayer');
        setActiveSheet('khatmah');
        setLiveAlertBanner(null);
        return;
      }

      if (action === 'open_quran' || action === 'start_wird' || action === 'start-wird') {
        setActiveSheet(action.includes('wird') ? 'khatmah' : 'quran');
        setLiveAlertBanner(null);
        return;
      }

      if (action === 'toggle_ambient' || action === 'toggle-ambient') {
        const running = audioEngine.toggleSpatialSoundscape();
        showToast(
          running
            ? L('تم تشغيل نسيم الحرم الصوتي ✓', 'Ambiance Haramain activée ✓', 'Haramain Soundscape active ✓')
            : L('تم إيقاف نسيم الحرم ✓', 'Ambiance arrêtée ✓', 'Soundscape paused ✓')
        );
        return;
      }

      if (action === 'tasbih_tap' || action === 'tasbih-tap') {
        const next = latestTasbihValueRef.current + 1;
        latestTasbihValueRef.current = next;
        setTasbihCount(next);
        audioEngine.playCrystalDroplet(next - 1, true, 33);
        void setSetting('tasbihCount', next);
        void incrementDailyTasbihLog().then(setDailyTasbihTotal);
        setActiveSheet('worship');
        return;
      }

      if (action === 'play_last_ayah' || action === 'play-last-ayah') {
        const [pos, savedRecId, idx] = await Promise.all([
          getLastReadPosition(),
          getSetting<string>('quranReciterId', QURAN_RECITERS[0].id),
          getBundledQuranIndex(),
        ]);
        const sid = pos?.surahId ?? 1;
        const aid = pos?.ayahNumber ?? 1;
        const rec = QURAN_RECITERS.find((r) => r.id === savedRecId) || QURAN_RECITERS[0];
        const surahVerses = idx?.bySurah.get(sid) || [];
        const startIdx = Math.max(0, surahVerses.findIndex((v) => v.ayahNumber === aid));
        const target = surahVerses[startIdx];
        if (target?.globalNumber) {
          const sMeta = ALL_SURAHS_META[sid - 1];
          const sLabel = sMeta ? `سورة ${sMeta.nameArabic}` : undefined;
          void audioEngine.playQuranAyah({
            globalAyahNumber: target.globalNumber,
            verseKey: target.verseKey,
            surahLabel: sLabel,
            reciter: rec,
            pageNumber: target.pageNumber,
            resolveUpcoming: (curKey) => {
              const curI = surahVerses.findIndex((v) => v.verseKey === curKey);
              if (curI < 0) return [];
              return surahVerses.slice(curI + 1, curI + 3).flatMap((nv) =>
                nv.globalNumber
                  ? [
                      {
                        globalAyahNumber: nv.globalNumber,
                        verseKey: nv.verseKey,
                        surahLabel: sLabel,
                        reciter: rec,
                        pageNumber: nv.pageNumber,
                      },
                    ]
                  : []
              );
            },
          });
          setInitialSurahId(sid);
          setActiveSheet('quran');
        } else {
          setActiveSheet('quran');
        }
        return;
      }

      if (extra?.sheet) {
        const s =
          extra.sheet === 'prayer'
            ? 'muezzin'
            : extra.sheet === 'notifications'
              ? 'alerts'
              : extra.sheet;
        if (
          s === 'quran' ||
          s === 'khatmah' ||
          s === 'qibla' ||
          s === 'alerts' ||
          s === 'worship' ||
          s === 'muezzin' ||
          s === 'night' ||
          s === 'location' ||
          s === 'security' ||
          s === 'ios' ||
          s === 'standby' ||
          s === 'google'
        ) {
          setActiveSheet(s);
        }
      }
    },
    [
      L,
      locale,
      showToast,
      engageAutoPrayerDnd,
      releaseAutoPrayerDnd,
      habitProfile.mosqueQuietUntilMs,
      notifSettings,
      selectedMuezzinId,
    ]
  );

  const handleSmartActionRef = useRef(handleSmartAction);
  useEffect(() => {
    handleSmartActionRef.current = handleSmartAction;
  }, [handleSmartAction]);

  // Support PWA shortcut deep links & Notification click URLs + SW postMessage + Capacitor actions
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const sheet = params.get('sheet');
    const action = params.get('action');
    const room = params.get('room');
    const prayer = params.get('prayer');
    const athkar = params.get('athkar') as ThikrCategory | null;
    const surahNum = Number(params.get('surah') || 0);
    const minutesNum = Number(params.get('minutes') || 0);

    if (athkar) setInitialAthkarCategory(athkar);
    if (surahNum >= 1 && surahNum <= 114) setInitialSurahId(surahNum);
    if (action) {
      void handleSmartActionRef.current(action, {
        prayerKey: prayer || undefined,
        sheet: sheet || undefined,
        room: room || undefined,
        athkar: athkar || undefined,
        surahId: surahNum >= 1 && surahNum <= 114 ? surahNum : undefined,
        minutes: minutesNum > 0 ? minutesNum : undefined,
      });
    } else if (sheet) {
      void handleSmartActionRef.current('', {
        sheet,
        room: room || undefined,
        athkar: athkar || undefined,
        surahId: surahNum >= 1 && surahNum <= 114 ? surahNum : undefined,
      });
    }
    if (action || sheet || room || prayer || athkar || surahNum > 0 || minutesNum > 0) {
      try {
        const cleanUrl = new URL(window.location.href);
        ['sheet', 'action', 'room', 'prayer', 'athkar', 'surah', 'minutes'].forEach((k) =>
          cleanUrl.searchParams.delete(k)
        );
        window.history.replaceState(window.history.state, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
      } catch {
        // Ignore history errors
      }
    }

    const onSwMessage = (ev: MessageEvent) => {
      if (ev.data?.type === 'MISHKAH_NOTIFICATION_ACTION') {
        const data = (ev.data.data || {}) as { prayerKey?: string; dateKey?: string };
        let parsedSheet: string | undefined;
        let parsedRoom: string | undefined;
        let parsedAthkar: ThikrCategory | undefined;
        let parsedSurah: number | undefined;
        let parsedMinutes: number | undefined;
        if (typeof ev.data.targetUrl === 'string') {
          try {
            const u = new URL(ev.data.targetUrl, window.location.origin);
            parsedSheet = u.searchParams.get('sheet') || undefined;
            parsedRoom = u.searchParams.get('room') || undefined;
            parsedAthkar = (u.searchParams.get('athkar') as ThikrCategory | null) || undefined;
            const sNum = Number(u.searchParams.get('surah') || 0);
            if (sNum >= 1 && sNum <= 114) parsedSurah = sNum;
            const mNum = Number(u.searchParams.get('minutes') || 0);
            if (mNum > 0) parsedMinutes = mNum;
          } catch {
            // Ignore invalid URL
          }
        }
        void handleSmartActionRef.current(String(ev.data.action || ''), {
          prayerKey: ev.data.prayerKey || data.prayerKey,
          dateKey: ev.data.dateKey || data.dateKey,
          sheet: parsedSheet,
          room: parsedRoom,
          athkar: parsedAthkar,
          surahId: parsedSurah,
          minutes: parsedMinutes,
        });
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    let capCleanup: (() => void) | null = null;
    void (async () => {
      try {
        const { Capacitor } = await import('@capacitor/core');
        if (cancelled) return;
        if (Capacitor.isNativePlatform()) {
          const { LocalNotifications } = await import('@capacitor/local-notifications');
          if (cancelled) return;
          const handle = await LocalNotifications.addListener(
            'localNotificationActionPerformed',
            (ev) => {
              const extra = (ev.notification?.extra || {}) as {
                prayerKey?: string;
                dateKey?: string;
                url?: string;
                deepLinkUrl?: string;
                minutes?: number;
              };
              const targetUrl = extra.url || extra.deepLinkUrl;
              if (ev.actionId === 'tap' && targetUrl) {
                try {
                  const u = new URL(targetUrl, window.location.origin);
                  const s = u.searchParams.get('sheet') || undefined;
                  const r = u.searchParams.get('room') || undefined;
                  const act = u.searchParams.get('action') || '';
                  const pr = u.searchParams.get('prayer') || extra.prayerKey;
                  const ath = (u.searchParams.get('athkar') as ThikrCategory | null) || undefined;
                  const sNum = Number(u.searchParams.get('surah') || 0);
                  const mNum = Number(u.searchParams.get('minutes') || 0);
                  if (act || s) {
                    void handleSmartActionRef.current(act, {
                      prayerKey: pr,
                      dateKey: extra.dateKey,
                      sheet: s,
                      room: r,
                      athkar: ath,
                      surahId: sNum >= 1 && sNum <= 114 ? sNum : undefined,
                      minutes: mNum > 0 ? mNum : extra.minutes,
                    });
                  }
                } catch {
                  // Ignore malformed deep link
                }
              } else {
                void handleSmartActionRef.current(ev.actionId, {
                  prayerKey: extra.prayerKey,
                  dateKey: extra.dateKey,
                  minutes: extra.minutes,
                });
              }
            }
          );
          if (cancelled) {
            void handle.remove();
            return;
          }
          capCleanup = () => {
            void handle.remove();
          };
        }
      } catch {
        // Web runtime
      }
    })();

    return () => {
      cancelled = true;
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      capCleanup?.();
    };
  }, []);

  const handleCloseSheet = useCallback(() => {
    const parent = parentSheetRef.current;
    if (parent !== 'none') {
      parentSheetRef.current = 'none';
      setActiveSheet(parent);
      return;
    }
    setActiveSheet('none');
    setInitialAthkarCategory(null);
    setSelectedJuzForMushaf(null);
    setInitialSurahId(null);
  }, []);

  const handleOpenCardStudioWithText = useCallback((text: string, source: string) => {
    setStudioSeedText(text);
    setStudioSeedSource(source);
    setStudioCosmicInitialTab('studio');
    setActiveSheet('studio_journal_cosmic');
  }, []);

  const handleOpenAdminCenter = useCallback(() => setActiveSheet('admin'), []);

  const handleAdminConfigUpdated = useCallback((cfg: GlobalAdminConfig) => {
    setGlobalAdminConfig(cfg);
    setBroadcastSessionKey((k) => k + 1);
  }, []);

  const handleOpenSheetById = useCallback((sheetId: string) => {
    setActiveSheet(sheetId as ActiveSheet);
  }, []);

  const handleAcceptOfflineBypass = useCallback(() => setOfflineBypassAccepted(true), []);

  const handleRefreshAdminStatus = useCallback(async () => {
    const mod = await import('@/lib/adminEngine');
    const fresh = await mod.fetchGlobalAdminConfig();
    setGlobalAdminConfig(fresh);
  }, []);

  const handleOpenUpdatesFromGate = useCallback(() => {
    if (isCapacitorNative()) {
      setActiveSheet('updates');
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, []);

  // Android native, iOS interactive edge-swipe & browser back button closes open sheets (with parent back-stack) or Focus mode
  useEffect(() => {
    const handleBackAction = (): boolean => {
      if (appLocked) {
        void minimizeOrExitNativeApp();
        return true;
      }
      if (adhanWakeEvent) {
        audioEngine.stopAdhan();
        setAdhanWakeEvent(null);
        return true;
      }
      if (activeSheet !== 'none') {
        handleCloseSheet();
        return true;
      }
      if (!adhanSanctuaryDismissed && adhanSanctuaryPrayer !== null) {
        setAdhanSanctuaryDismissed(true);
        setAdhanSanctuaryPrayer(null);
        return true;
      }
      if (focusMode) {
        toggleFocusMode();
        return true;
      }
      return false;
    };

    const unregisterAndroid = registerAndroidBackHandler(handleBackAction);
    const onIOSEdgeBack = () => {
      if (!appLocked) {
        handleBackAction();
      }
    };
    window.addEventListener('mishkah-ios-edge-back', onIOSEdgeBack);
    return () => {
      unregisterAndroid();
      window.removeEventListener('mishkah-ios-edge-back', onIOSEdgeBack);
    };
  }, [
    activeSheet,
    appLocked,
    adhanWakeEvent,
    focusMode,
    toggleFocusMode,
    handleCloseSheet,
    adhanSanctuaryDismissed,
    adhanSanctuaryPrayer,
  ]);

  // Automatic Foreground Idle Auto-Lock & Instant Window-Blur Privacy Veil
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const markActivity = () => {
      lastActivityMsRef.current = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;
    events.forEach((ev) => window.addEventListener(ev, markActivity, { passive: true }));

    const idleInterval = window.setInterval(() => {
      if (
        !securityConfig.pinEnabled ||
        !securityConfig.pinHashB64 ||
        !securityConfig.pinSaltB64 ||
        securityConfig.foregroundIdleMinutes <= 0 ||
        appLocked
      ) {
        return;
      }
      const idleMs = Date.now() - lastActivityMsRef.current;
      if (idleMs >= securityConfig.foregroundIdleMinutes * 60_000) {
        parentSheetRef.current = 'none';
        setActiveSheet('none');
        setAppLocked(true);
        void appendSecurityAuditEvent(
          'idle_locked',
          `Auto-locked after ${securityConfig.foregroundIdleMinutes}m foreground idle`
        );
      }
    }, 10_000);

    const onBlur = () => {
      if (securityConfig.blurOnWindowBlur) {
        setWindowPrivacyVeil(true);
      }
    };
    const onFocus = () => {
      setWindowPrivacyVeil(false);
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActivity));
      window.clearInterval(idleInterval);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [
    securityConfig.pinEnabled,
    securityConfig.pinHashB64,
    securityConfig.pinSaltB64,
    securityConfig.foregroundIdleMinutes,
    securityConfig.blurOnWindowBlur,
    appLocked,
  ]);

  // Automatic PIN Lock when returning from background after configured inactivity window
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => {
      if (!securityConfig.pinEnabled || !securityConfig.pinHashB64 || !securityConfig.pinSaltB64) {
        return;
      }
      if (document.hidden) {
        hiddenAtMsRef.current = Date.now();
        if (securityConfig.autoLockMinutes === 0) {
          setAppLocked(true);
        }
      } else if (hiddenAtMsRef.current !== null && securityConfig.autoLockMinutes > 0) {
        const elapsedMs = Date.now() - hiddenAtMsRef.current;
        hiddenAtMsRef.current = null;
        if (elapsedMs >= securityConfig.autoLockMinutes * 60_000) {
          setAppLocked(true);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [
    securityConfig.pinEnabled,
    securityConfig.pinHashB64,
    securityConfig.pinSaltB64,
    securityConfig.autoLockMinutes,
  ]);

  // Lock background page scroll cleanly on mobile iOS/Android whenever a glass sheet or PIN lock is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (activeSheet === 'none' && !appLocked) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const scrollContainer = document.querySelector('.app-scroll-content') as HTMLElement | null;
    const prevContainerOverflow = scrollContainer?.style.overflow ?? '';
    if (scrollContainer) {
      scrollContainer.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = prevOverflow;
      if (scrollContainer) {
        scrollContainer.style.overflow = prevContainerOverflow;
      }
    };
  }, [activeSheet, appLocked]);

  // Keep Screen awake during Khushu Focus Mode, StandBy Nightstand, or active Quran reading/recitation
  useEffect(() => {
    const needsWakeLock =
      focusMode ||
      activeSheet === 'quran' ||
      activeSheet === 'standby' ||
      audioOverlay.isQuranPlaying;
    if (needsWakeLock) {
      void acquireScreenWakeLock();
    } else {
      void releaseScreenWakeLock();
    }
    return () => {
      void releaseScreenWakeLock();
    };
  }, [focusMode, activeSheet, audioOverlay.isQuranPlaying]);

  // Optional iOS Auto-StandBy when rotating iPhone horizontally at night (21:00 – 06:00)
  useEffect(() => {
    if (typeof window === 'undefined' || !isIOSDevice) return;
    let timerId: number | null = null;
    const evaluateLandscapeStandBy = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(async () => {
        timerId = null;
        const enabled = await getSetting<boolean>('iosAutoStandByLandscape', false);
        if (!enabled) return;
        const hour = new Date().getHours();
        const isNight = hour >= 21 || hour < 6;
        const isLandscape = window.innerWidth > window.innerHeight && window.innerHeight <= 500;
        if (isNight && isLandscape) {
          setActiveSheet((cur) => (cur === 'none' ? 'standby' : cur));
        }
      }, 220);
    };
    window.addEventListener('orientationchange', evaluateLandscapeStandBy, { passive: true });
    window.addEventListener('resize', evaluateLandscapeStandBy, { passive: true });
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      window.removeEventListener('orientationchange', evaluateLandscapeStandBy);
      window.removeEventListener('resize', evaluateLandscapeStandBy);
    };
  }, [isIOSDevice]);

  const resolvedHighLatRule =
    highLatitudeRule === 'auto' ? location.highLatRule : highLatitudeRule;

  // Pre-calculate and cache 30-day offline prayer schedule during idle time when location/method/timezone changes
  useEffect(() => {
    if (!mounted || typeof window === 'undefined') return;
    let cancelled = false;
    const computeAndCache = () => {
      if (cancelled) return;
      const rows = generateMonthlyPrayerSchedule(
        location.latitude,
        location.longitude,
        method,
        madhab,
        new Date(),
        {
          timeZone: location.timeZone,
          highLatitudeRule: resolvedHighLatRule,
          adjustments: prayerAdjustments,
          precisionConfig,
          altitudeMeters: location.altitudeMeters,
          hijriOffsetDays,
        }
      );
      void saveMonthlyPrayerCache(rows).then(() => {
        if (!cancelled) setCachedDaysCount(rows.length);
      });
    };
    const timer = window.setTimeout(() => {
      type IdleWin = Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      };
      const w = window as IdleWin;
      if (typeof w.requestIdleCallback === 'function') {
        w.requestIdleCallback(computeAndCache, { timeout: 2500 });
      } else {
        computeAndCache();
      }
    }, 850);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    mounted,
    location.latitude,
    location.longitude,
    location.altitudeMeters,
    location.timeZone,
    method,
    madhab,
    resolvedHighLatRule,
    prayerAdjustments,
    precisionConfig,
    hijriOffsetDays,
  ]);

  const effectiveHijriOffsetDays = useMemo(() => {
    const adminOffset = Number(globalAdminConfig.siteControl?.hijriGlobalOffset ?? 0);
    const total = hijriOffsetDays + (Number.isFinite(adminOffset) ? adminOffset : 0);
    return Math.max(-2, Math.min(2, total));
  }, [hijriOffsetDays, globalAdminConfig.siteControl?.hijriGlobalOffset]);

  const isFastingToday = habitProfile.armedFastingDateKey === todayLocalKey;
  const customFastingActive =
    isFastingToday ||
    globalAdminConfig.siteControl?.ramadanModeOverride === 'force_on' ||
    (now.getHours() >= 17 && habitProfile.armedFastingDateKey === getTomorrowLocalDateKey(now));

  const prayerAdjustmentsSig = useMemo(
    () => JSON.stringify(prayerAdjustments),
    [prayerAdjustments]
  );
  const precisionConfigSig = useMemo(
    () => JSON.stringify(precisionConfig),
    [precisionConfig]
  );

  // Cached astronomical snapshot + ultra-fast 1-second countdown refresh via refreshSnapshotTick
  const schedule = useMemo(() => {
    const sig = [
      location.latitude,
      location.longitude,
      location.altitudeMeters ?? '',
      location.cityAr,
      location.timeZone,
      method,
      madhab,
      resolvedHighLatRule,
      effectiveHijriOffsetDays,
      phaseOverride || '',
      customFastingActive ? '1' : '0',
      prayerAdjustmentsSig,
      precisionConfigSig,
    ].join('|');

    const cached = baseSnapshotRef.current;
    if (cached && cached.sig === sig) {
      const ticked = refreshSnapshotTick(cached.snapshot, now);
      if (ticked) return ticked;
    }

    const fresh = computePrayerSnapshot({
      now,
      latitude: location.latitude,
      longitude: location.longitude,
      altitudeMeters: location.altitudeMeters,
      cityAr: location.cityAr,
      timeZone: location.timeZone,
      method,
      madhab,
      highLatitudeRule: resolvedHighLatRule,
      adjustments: prayerAdjustments,
      precisionConfig,
      hijriOffsetDays: effectiveHijriOffsetDays,
      phaseOverride,
      customFastingActive,
    });
    baseSnapshotRef.current = { sig, snapshot: fresh };
    return fresh;
  }, [
    now,
    location.latitude,
    location.longitude,
    location.altitudeMeters,
    location.cityAr,
    location.timeZone,
    method,
    madhab,
    resolvedHighLatRule,
    prayerAdjustments,
    prayerAdjustmentsSig,
    precisionConfig,
    precisionConfigSig,
    effectiveHijriOffsetDays,
    phaseOverride,
    customFastingActive,
  ]);
  useEffect(() => {
    scheduleRef.current = schedule;
  }, [schedule]);

  useEffect(() => {
    const onPreviewWake = () => {
      const s = scheduleRef.current;
      if (!s) return;
      const nextKey = (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(s.nextPrayer.key)
        ? s.nextPrayer.key
        : 'fajr') as FivePrayerKey;
      const activeMuezzin = MUEZZINS.find((m) => m.id === selectedMuezzinId);
      const locMuezzin = activeMuezzin ? getLocalizedMuezzin(activeMuezzin, locale).name : undefined;
      const locCity = getLocalizedLocationDisplay(
        {
          ...s.coordinates,
          countryAr: location.countryAr || '',
          timeZone: s.coordinates.timeZone || 'UTC',
          recommendedMethod: method,
          highLatRule: resolvedHighLatRule,
          source: 'preset',
          updatedAt: 0,
        },
        WORLD_CITIES,
        locale
      ).cityName;
      setAdhanWakeEvent({
        id: `preview-${Date.now()}`,
        prayerKey: nextKey,
        prayerName: getLocalizedPrayerName(nextKey, locale),
        clockTime: formatClockAr(s.nextPrayer.time, s.coordinates.timeZone),
        hijriDate: formatLocalizedHijriDate(s.hijri, locale),
        cityName: locCity,
        muezzinName: locMuezzin,
        iqamaMinutes: notifSettings.perPrayer[nextKey]?.iqamaMinutes ?? 15,
        startedAtMs: Date.now(),
        isFajr: nextKey === 'fajr',
      });
    };
    window.addEventListener('mishkah-preview-adhan-wake', onPreviewWake);
    return () => window.removeEventListener('mishkah-preview-adhan-wake', onPreviewWake);
  }, [locale, selectedMuezzinId, location.countryAr, method, resolvedHighLatRule, notifSettings.perPrayer]);

  // Build 48-hour live foreground smart alert timeline (recomputed once per minute or on settings change)
  const minuteBucket = Math.floor(now.getTime() / 60_000);

  // Stable minute-cadence schedule snapshot for modals so 1-second Home countdown ticks NEVER trigger modal re-renders!
  const modalSchedule = useMemo(
    () => schedule,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      minuteBucket,
      schedule.nextPrayer.key,
      location.latitude,
      location.longitude,
      location.cityAr,
      location.timeZone,
      method,
      madhab,
      resolvedHighLatRule,
      prayerAdjustments,
      hijriOffsetDays,
      phaseOverride,
      customFastingActive,
    ]
  );
  const activeTimeline = useMemo(() => {
    if (!mounted) return [];
    return buildSmartAlertTimeline({
      schedule,
      settings: notifSettings,
      locale,
      habitProfile,
      horizonDays: 2,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    mounted,
    minuteBucket,
    location.latitude,
    location.longitude,
    method,
    madhab,
    resolvedHighLatRule,
    prayerAdjustments,
    hijriOffsetDays,
    notifSettings,
    locale,
    habitProfile,
  ]);

  // Auto-reschedule 7-day native OS notifications cleanly whenever prayer/location/alert settings change
  useEffect(() => {
    if (!mounted || !notifSettings.enabled) return;
    const timer = window.setTimeout(() => {
      void requestAndSchedulePrayerNotifications(schedule, notifSettings, locale, habitProfile);
    }, 750);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    mounted,
    notifSettings,
    location.latitude,
    location.longitude,
    location.timeZone,
    method,
    madhab,
    resolvedHighLatRule,
    prayerAdjustments,
    hijriOffsetDays,
    locale,
    todayLocalKey,
    habitProfile.armedFastingDateKey,
    habitProfile.mosqueQuietUntilMs,
  ]);

  // Flip-to-Silence hardware listener while Adhan is playing
  useEffect(() => {
    if (!audioOverlay.isAdhanPlaying || !notifSettings.flipToSilence) return;
    return registerFlipToSilence(() => {
      audioEngine.stopAdhan();
      setLiveAlertBanner(null);
    });
  }, [audioOverlay.isAdhanPlaying, notifSettings.flipToSilence]);

  // Live Foreground Smart Alert Dispatcher («نبض مِشكاة» Runtime) — exact-second scheduling
  useEffect(() => {
    if (!mounted || (!notifSettings.enabled && !preAdhanAlert)) return;

    let timerId: number | null = null;
    let cancelled = false;

    const fireAlert = (alert: ScheduledSmartAlert, mosqueQuietActiveNow: boolean) => {
      void (async () => {
        // Smart Rescue Skip: if user already logged this prayer today, NEVER nag!
        if (alert.category === 'rescue' && alert.prayerKey) {
          const log = await getDailyPrayerLog(alert.dateKey);
          if (log.prayers[alert.prayerKey] && log.prayers[alert.prayerKey] !== 'none') {
            return;
          }
        }

        setLiveAlertBanner(alert);
        if (!mosqueQuietActiveNow) {
          triggerEdgeLighting({
            title: alert.title,
            subtitle: alert.body,
          });
        }
        if (alert.category === 'adhan' && alert.prayerKey) {
          if (notifSettings.fullScreenWakeModal) {
            const resolvedMuezzinId = resolvePrayerAdhanSound(alert.prayerKey, notifSettings).muezzinId;
            setAdhanSanctuaryPrayer(alert.prayerKey);
            setAdhanSanctuaryDismissed(false);
            setAdhanWakeEvent({
              id: alert.eventKey || `wake-${Date.now()}`,
              prayerKey: alert.prayerKey,
              prayerName: getLocalizedPrayerName(alert.prayerKey, locale),
              clockTime: formatClockAr(alert.fireAt, schedule.coordinates.timeZone),
              hijriDate: formatLocalizedHijriDate(schedule.hijri, locale),
              cityName: schedule.coordinates.cityAr,
              muezzinName: MUEZZINS.find((m) => m.id === resolvedMuezzinId)?.nameAr,
              iqamaMinutes: notifSettings.perPrayer[alert.prayerKey]?.iqamaMinutes ?? 15,
              startedAtMs: alert.fireAt.getTime(),
              isFajr: alert.prayerKey === 'fajr',
            });
          }
          if (!mosqueQuietActiveNow) {
            engageAutoPrayerDnd();
          }
        }

        const isNativeRuntime = isCapacitorNative();
        // On Capacitor Android/iOS, native LocalNotifications already handles OS banners & channel audio;
        // avoid firing a duplicate Web Notification or overlapping out-of-phase HTML5 Adhan!
        if (notifSettings.enabled && !mosqueQuietActiveNow && !isNativeRuntime) {
          void dispatchLiveWebNotification(alert, locale, notifSettings.vibrationPattern);
        }

        if (mosqueQuietActiveNow || (isNativeRuntime && notifSettings.enabled)) return;

        // Play custom vibration choreography when appropriate
        if (
          typeof navigator !== 'undefined' &&
          'vibrate' in navigator &&
          alert.soundMode !== 'silent'
        ) {
          const vib = resolveVibrationPatternArray(notifSettings.vibrationPattern);
          if (vib.length > 0) {
            navigator.vibrate(vib);
          }
        }

        // Play exact sound matched to the alert category & user's per-prayer sound mode
        if (alert.category === 'adhan' && alert.prayerKey) {
          const resolvedAdhan = resolvePrayerAdhanSound(alert.prayerKey, notifSettings);
          const muezzin = audioEngine.getMuezzinById(resolvedAdhan.muezzinId);
          if (alert.soundMode === 'full_adhan') {
            void audioEngine.playMuezzinPreview(muezzin, resolvedAdhan.useFajrSpecial, true, {
              fadeInSeconds:
                alert.prayerKey === 'fajr' && notifSettings.fajrFadeInWake ? 8 : 0,
            });
          } else if (alert.soundMode === 'short_takbir') {
            void audioEngine.playMuezzinPreview(muezzin, false, false, {
              maxDurationMs: 12000,
            });
          } else if (alert.soundMode === 'crystal_chime' || alert.soundMode === 'custom_ringtone') {
            audioEngine.playPreAdhanAlert();
          }
        } else if (alert.soundMode === 'gentle_chime' || alert.soundMode === 'crystal_chime') {
          audioEngine.playPreAdhanAlert();
        }
      })();
    };

    const runScheduler = () => {
      if (cancelled) return;
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }

      const nowMs = Date.now();
      const mosqueQuietActiveNow = Boolean(
        habitProfile.mosqueQuietUntilMs && habitProfile.mosqueQuietUntilMs > nowMs
      );

      let earliestUpcomingMs = Infinity;

      for (const alert of activeTimeline) {
        if (firedAlertKeysRef.current.has(alert.eventKey)) continue;
        // If notifications are globally paused, only allow legacy foreground Pre-Adhan chime if toggled on
        if (!notifSettings.enabled && alert.category !== 'pre_adhan') continue;

        const fireMs = alert.fireAt.getTime();
        const diffMs = nowMs - fireMs;

        // Fire precisely at scheduled time (allow small [-150ms, +90s] clock/throttle window; never fire 1.5s early)
        if (diffMs >= -150 && diffMs <= 90_000) {
          firedAlertKeysRef.current.add(alert.eventKey);
          if (firedAlertKeysRef.current.size > 120) {
            const first = firedAlertKeysRef.current.values().next().value;
            if (first) firedAlertKeysRef.current.delete(first);
          }
          fireAlert(alert, mosqueQuietActiveNow);
          continue;
        }

        if (diffMs < -150 && fireMs < earliestUpcomingMs) {
          earliestUpcomingMs = fireMs;
        }
      }

      if (Number.isFinite(earliestUpcomingMs)) {
        const delayMs = Math.min(2_147_000_000, Math.max(20, earliestUpcomingMs - Date.now()));
        timerId = window.setTimeout(runScheduler, delayMs);
      }
    };

    runScheduler();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        runScheduler();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    mounted,
    activeTimeline,
    notifSettings,
    preAdhanAlert,
    habitProfile.mosqueQuietUntilMs,
    locale,
    schedule.coordinates.timeZone,
    schedule.coordinates.cityAr,
    schedule.hijri,
    engageAutoPrayerDnd,
    triggerEdgeLighting,
  ]);

  // Sync circadian palette, solar elevation, lunar illumination, and fluid fill with WebGL shader
  const atmosphereBucket = Math.floor(now.getTime() / 30_000);
  useEffect(() => {
    const fluidLevel = tasbihFluidState.active
      ? Math.max(0, Math.min(1, tasbihFluidState.progress))
      : Math.min(0.75, schedule.nextPrayer.progressRatio * 0.72);
    setAtmosphere({
      palette: schedule.palette,
      solarElevationDeg: schedule.solarElevationDeg,
      lunarIlluminationPct: schedule.moon.illuminationPct,
      fluidLevel,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atmosphereBucket, schedule.phase, tasbihFluidState.active, tasbihFluidState.progress, setAtmosphere]);

  const handleApplyLocation = useCallback(
    (nextLoc: GeoLocationRecord, applyRecommendedMethod: boolean) => {
      setLocation(nextLoc);
      void setSetting('location', nextLoc);
      if (applyRecommendedMethod) {
        setMethod(nextLoc.recommendedMethod);
        void setSetting('calcMethod', nextLoc.recommendedMethod);
      }

      const localLoc = getLocalizedLocationDisplay(nextLoc, WORLD_CITIES, locale);
      // Smart Travel & Qasr Distance Detector (> 82 km from saved home coordinates)
      if (!habitProfile.homeCoords) {
        void updateHabitProfile({
          homeCoords: {
            latitude: nextLoc.latitude,
            longitude: nextLoc.longitude,
            cityAr: localLoc.cityName,
          },
        }).then(setHabitProfile);
      } else if (notifSettings.travelQasrAlert) {
        const distKm = Math.round(
          haversineKm(
            habitProfile.homeCoords.latitude,
            habitProfile.homeCoords.longitude,
            nextLoc.latitude,
            nextLoc.longitude
          )
        );
        if (distKm >= 82) {
          setTravelBanner({
            distanceKm: distKm,
            homeCity: habitProfile.homeCoords.cityAr,
            currentCity: localLoc.cityName,
          });
        } else {
          setTravelBanner(null);
        }
      }
    },
    [habitProfile.homeCoords, notifSettings.travelQasrAlert, locale]
  );

  const handleToggleMosqueQuiet = useCallback(
    async (minutes = 45) => {
      const isActive = Boolean(
        habitProfile.mosqueQuietUntilMs && habitProfile.mosqueQuietUntilMs > Date.now()
      );
      const nextUntil = isActive ? 0 : Date.now() + minutes * 60_000;
      const updated = await updateHabitProfile({ mosqueQuietUntilMs: nextUntil });
      setHabitProfile(updated);
      if (!isActive) {
        audioEngine.stopAdhan();
        showToast(
          L(
            `تم تفعيل وضع سكون المسجد لمدة ${minutes} دقيقة — سيعود الصوت تلقائياً بعدها`,
            `Mode Silence Mosquée activé pour ${minutes} min — réactivation automatique`,
            `Mosque Quiet Mode active for ${minutes} min — auto-resumes afterwards`
          )
        );
      } else {
        showToast(L('تم إنهاء وضع سكون المسجد', 'Mode Mosquée désactivé', 'Mosque Quiet Mode ended'));
      }
    },
    [habitProfile.mosqueQuietUntilMs, L, showToast]
  );

  // Khushu & Qiyam Breathing Meditation Timer Ticker (pure updater, side-effects in effect)
  useEffect(() => {
    if (!khushuRunning) return;
    const id = window.setInterval(() => {
      setKhushuRemainingSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [khushuRunning]);

  useEffect(() => {
    if (khushuRunning && khushuRemainingSec === 0) {
      setKhushuRunning(false);
      setKhushuDoneMsg(true);
      audioEngine.playSessionChime();
    }
  }, [khushuRunning, khushuRemainingSec]);

  const handleQuickGps = async () => {
    if (isLocatingQuick) return;
    setIsLocatingQuick(true);
    try {
      const nextLoc = await acquireHighPrecisionLocation(undefined, locale);
      handleApplyLocation(nextLoc, autoSyncMethod);
    } catch {
      setActiveSheet('location');
    } finally {
      setIsLocatingQuick(false);
    }
  };

  const localizedLoc = useMemo(
    () => getLocalizedLocationDisplay(location, WORLD_CITIES, locale),
    [location, locale]
  );
  const localizedCityName = localizedLoc.cityName;

  // Precompute 3-day upcoming prayer rows ONLY when calendar day or prayer configuration changes (NEVER on every tick/tap!)
  const osUpcomingMultiRows = useMemo(() => {
    if (!mounted) return [];
    return generateMonthlyPrayerSchedule(
      location.latitude,
      location.longitude,
      method,
      madhab,
      new Date(),
      {
        timeZone: location.timeZone,
        highLatitudeRule: resolvedHighLatRule,
        adjustments: prayerAdjustments,
        hijriOffsetDays,
        days: 3,
      }
    );
  }, [
    mounted,
    todayLocalKey,
    location.latitude,
    location.longitude,
    location.timeZone,
    method,
    madhab,
    resolvedHighLatRule,
    prayerAdjustments,
    hijriOffsetDays,
  ]);

  // Modern OS Integrations: Android 15/16 Home Widget, Quick Tile, Live Updates, Deep Links & iOS Theme/Badge
  // Strictly paced to once per minute (or meaningful state change) and deferred off the interactive frame!
  const osMinuteBucket = Math.floor(now.getTime() / 60_000);
  const osNextPrayerKey = schedule.nextPrayer.key;
  const osNextPrayerTimeMs = schedule.nextPrayer.time.getTime();
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    const runSync = () => {
      if (cancelled) return;
      const curSchedule = scheduleRef.current;
      if (!curSchedule) return;

      const nextName = getLocalizedPrayerName(curSchedule.nextPrayer.key, locale);
      const nextTimeStr = formatClockAr(curSchedule.nextPrayer.time, location.timeZone);
      const hijriStr = formatLocalizedHijriDate(curSchedule.hijri, locale);
      const fiveOrder = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
      const fiveEntries = curSchedule.entries.filter((e) => e.key !== 'sunrise');
      const fivePrayers = fiveEntries.map((e) => ({
        name: getLocalizedPrayerName(e.key, locale),
        time: formatClockAr(e.time, location.timeZone),
      }));
      const activeIndex = fiveOrder.indexOf(
        curSchedule.nextPrayer.key as (typeof fiveOrder)[number]
      );
      const nextEpochMs = curSchedule.nextPrayer.time.getTime();
      const ratio = Math.min(0.99, Math.max(0.01, curSchedule.nextPrayer.progressRatio));
      const remainingNowMs = Math.max(60_000, nextEpochMs - Date.now());
      const estimatedPrevEpochMs = Math.round(nextEpochMs - remainingNowMs / (1 - ratio));

      const strip = fiveEntries
        .map(
          (e) =>
            `${getLocalizedPrayerName(e.key, locale).slice(0, locale === 'ar' ? 6 : 3)} ${formatClockAr(
              e.time,
              location.timeZone
            )}`
        )
        .join(' · ');

      const nowEpoch = Date.now();
      const upcomingPrayers: Array<{
        name: string;
        time: string;
        epochMs: number;
        prevEpochMs: number;
        fiveIndex: number;
        fivePrayers: Array<{ name: string; time: string }>;
        hijri: string;
        strip: string;
      }> = [];
      let rollingPrev = estimatedPrevEpochMs;
      for (const r of osUpcomingMultiRows) {
        const dayFivePrayers = fiveOrder.map((k) => ({
          name: getLocalizedPrayerName(k, locale),
          time: formatClockAr(new Date(r[k]), location.timeZone),
        }));
        const dayStrip = fiveOrder
          .map(
            (k) =>
              `${getLocalizedPrayerName(k, locale).slice(0, locale === 'ar' ? 6 : 3)} ${formatClockAr(
                new Date(r[k]),
                location.timeZone
              )}`
          )
          .join(' · ');
        const dayHijri =
          r.hijriDay && r.hijriMonth && r.hijriYear
            ? formatLocalizedHijriDate(
                {
                  year: r.hijriYear,
                  month: r.hijriMonth,
                  day: r.hijriDay,
                  monthNameAr:
                    HIJRI_MONTHS_AR[r.hijriMonth - 1] || curSchedule.hijri.monthNameAr,
                },
                locale
              )
            : hijriStr;
        for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const) {
          const ep = r[k];
          if (ep > nowEpoch) {
            upcomingPrayers.push({
              name: getLocalizedPrayerName(k, locale),
              time: formatClockAr(new Date(ep), location.timeZone),
              epochMs: ep,
              prevEpochMs: rollingPrev,
              fiveIndex: fiveOrder.indexOf(k as (typeof fiveOrder)[number]),
              fivePrayers: dayFivePrayers,
              hijri: dayHijri,
              strip: dayStrip,
            });
          }
          rollingPrev = ep;
        }
        if (upcomingPrayers.length >= 12) break;
      }

      const curPrayerKey = curSchedule.nextPrayer.key;
      const isNextTrackable = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(curPrayerKey);
      const isCurrentPrayerLogged = isNextTrackable
        ? todayPrayerLog.prayers[curPrayerKey as FivePrayerKey] !== 'none'
        : false;
      const fastingSyncLabel = curSchedule.ramadanFasting.active
        ? curSchedule.ramadanFasting.isFastingWindow
          ? L('الإفطار', 'Iftar', 'Iftar')
          : L('السحور', 'Souhour', 'Suhoor')
        : undefined;

      pushLivePrayerStateToOS({
        city: localizedCityName,
        hijri: hijriStr,
        nextLabel: L('الصلاة القادمة', 'Prochaine prière', 'Next Prayer'),
        nextName,
        nextTime: nextTimeStr,
        strip,
        shortChip: `${nextName} ${nextTimeStr}`,
        nextEpochMs,
        prevEpochMs: estimatedPrevEpochMs,
        progressPermille: Math.round(curSchedule.nextPrayer.progressRatio * 1000),
        activeIndex,
        liveUpdateEnabled:
          osConfig.liveUpdateEnabled && (notifSettings.samsung?.nowBarLivePill ?? true),
        autoPrayerDnd: Boolean(notifSettings.autoPrayerDnd),
        locale,
        tasbihCount: latestTasbihValueRef.current,
        isPrayerLogged: isCurrentPrayerLogged,
        fastingLabel: fastingSyncLabel,
        recitingSurah: audioOverlay.isQuranPlaying
          ? `${audioOverlay.activeSurahLabel || ''} (${audioOverlay.activeQuranVerseKey || ''})`
          : undefined,
        fivePrayers,
        upcomingPrayers: upcomingPrayers.slice(0, 12),
      });

      // Update Android 7.1+ Dynamic App Shortcuts (Next Prayer + Last Read Surah)
      void getLastReadPosition().then((pos) => {
        if (cancelled) return;
        const sMeta = pos ? ALL_SURAHS_META[pos.surahId - 1] : null;
        const lastSurahName = sMeta
          ? locale === 'ar'
            ? `سورة ${sMeta.nameArabic}`
            : sMeta.nameTranslit
          : '';
        updateNativeDynamicShortcuts(`${nextName} · ${nextTimeStr}`, lastSurahName, sMeta?.id ?? 0);
      });

      // Update iOS 16.4-26 / Android PWA Home Screen App Icon Badge with remaining UNLOGGED prayers today
      const remainingUnprayedToday = fiveEntries.filter(
        (e) =>
          e.time.getTime() > Date.now() &&
          todayPrayerLog.prayers[e.key as FivePrayerKey] === 'none'
      ).length;
      void syncAppIconBadge(remainingUnprayedToday, osConfig.appBadgeEnabled);
    };

    const timerId = window.setTimeout(runSync, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [
    mounted,
    osMinuteBucket,
    osNextPrayerKey,
    osNextPrayerTimeMs,
    osUpcomingMultiRows,
    localizedCityName,
    location.timeZone,
    locale,
    osConfig.liveUpdateEnabled,
    notifSettings.samsung?.nowBarLivePill,
    osConfig.appBadgeEnabled,
    notifSettings.autoPrayerDnd,
    todayPrayerLog,
    audioOverlay.isQuranPlaying,
    audioOverlay.activeSurahLabel,
    audioOverlay.activeQuranVerseKey,
    schedule.ramadanFasting.active,
    schedule.ramadanFasting.isFastingWindow,
    L,
  ]);

  // Sync circadian Dynamic Theme-Color for iOS 18/26 Safari & Android chrome + Android Per-App Language
  useEffect(() => {
    if (!mounted) return;
    const phaseThemeHex: Record<PrayerPhase, string> = {
      fajr: '#0c1530',
      dhuhr: '#0a1c36',
      asr: '#1b1729',
      maghrib: '#1f1022',
      isha: '#060a18',
      tahajjud: '#05070e',
    };
    syncDynamicThemeColor(phaseThemeHex[schedule.phase] || '#05070e', osConfig.dynamicThemeColorEnabled);
  }, [mounted, schedule.phase, osConfig.dynamicThemeColorEnabled]);

  // Sync native OS app language only when user explicitly switches language (avoid overwriting OS settings on boot)
  const handleSelectLocale = useCallback(
    (nextLocale: AppLocale) => {
      setLocale(nextLocale);
      syncNativeAppLanguage(nextLocale);
    },
    [setLocale]
  );

  const flushPendingTasbih = useCallback(() => {
    if (tasbihFlushTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(tasbihFlushTimerRef.current);
      tasbihFlushTimerRef.current = null;
    }
    const delta = pendingTasbihDeltaRef.current;
    if (delta <= 0) return;
    pendingTasbihDeltaRef.current = 0;
    void setSetting('tasbihCount', latestTasbihValueRef.current);
    void incrementDailyTasbihLog(getTodayDateKey(), delta);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => {
      if (document.hidden) flushPendingTasbih();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      flushPendingTasbih();
    };
  }, [flushPendingTasbih]);

  const handleIncrementTasbih = useCallback(() => {
    setTasbihCount((c) => {
      const next = c + 1;
      latestTasbihValueRef.current = next;
      return next;
    });
    setDailyTasbihTotal((t) => t + 1);
    pendingTasbihDeltaRef.current += 1;
    if (typeof window !== 'undefined') {
      if (tasbihFlushTimerRef.current !== null) {
        window.clearTimeout(tasbihFlushTimerRef.current);
      }
      tasbihFlushTimerRef.current = window.setTimeout(flushPendingTasbih, 260);
    } else {
      flushPendingTasbih();
    }
  }, [flushPendingTasbih]);

  const handleResetTasbih = useCallback(() => {
    flushPendingTasbih();
    latestTasbihValueRef.current = 0;
    setTasbihCount(0);
    void setSetting('tasbihCount', 0);
  }, [flushPendingTasbih]);

  const handleCycleHomePrayer = useCallback(
    async (pk: FivePrayerKey, forcedState?: PrayerCompletionState) => {
      const cycle: PrayerCompletionState[] = ['none', 'jamaah', 'ontime', 'qada'];
      const cur = todayPrayerLog.prayers[pk] || 'none';
      const nextState =
        forcedState ?? cycle[(cycle.indexOf(cur) + 1) % cycle.length];
      audioEngine.playCrystalDroplet(cycle.indexOf(nextState) + 1, true);
      const updated = await setPrayerLogStatus(pk, nextState);
      setTodayPrayerLog(updated);
      void recordSpiritualActivityHour();
      if (nextState !== 'none') {
        const pName = getLocalizedPrayerName(pk, locale);
        const stateLabel =
          nextState === 'jamaah'
            ? L('جماعة ✓', 'En groupe ✓', 'Jamaah ✓')
            : nextState === 'ontime'
              ? L('في وقتها ✓', 'À l’heure ✓', 'On Time ✓')
              : L('قضاء', 'Rattrapée', 'Qada');
        showToast(`${pName}: ${stateLabel}`);
      }
    },
    [todayPrayerLog, locale, L, showToast]
  );

  const handleToggleFastingToday = useCallback(async () => {
    const nextKey = isFastingToday ? undefined : todayLocalKey;
    const updated = await updateHabitProfile({ armedFastingDateKey: nextKey });
    setHabitProfile(updated);
    showToast(
      nextKey
        ? L(
            'تقبّل الله صيامك! فُعِّل عدّاد الإفطار على العدسة الرئيسية ✓',
            'Mode Jeûneur activé sur la lentille principale ✓',
            'Fasting Mode active on the Home Lens ✓'
          )
        : L(
            'تم إيقاف وضع الصائم لليوم',
            'Mode Jeûneur désactivé',
            'Fasting Mode turned off'
          )
    );
  }, [isFastingToday, todayLocalKey, L, showToast]);

  const handleActivateTasbihPhrase = useCallback(
    async (label: string, target: number) => {
      flushPendingTasbih();
      const exists = customAdhkar.some((c) => c.label === label);
      if (!exists) {
        await addCustomThikr(label, target);
        const list = await getCustomAdhkar();
        setCustomAdhkar(list);
      }
      latestTasbihValueRef.current = 0;
      setTasbihCount(0);
      void setSetting('tasbihCount', 0);
      setExternalPhraseSelection({ label, seq: Date.now() });
      showToast(
        L(
          `فُعِّل وِرد «${label}» (${target}×) على مسبحة الأفق ✓`,
          `Wird « ${label} » (${target}×) activé ✓`,
          `Activated "${label}" (${target}×) on Tasbih Lens ✓`
        )
      );
    },
    [customAdhkar, flushPendingTasbih, L, showToast]
  );

  const handleResetForgottenPin = useCallback(async () => {
    try {
      await executeEmergencyVaultWipe();
      const authMod = await import('@/lib/googleAuthEngine');
      await authMod.signOutGooglePro().catch(() => {});
      setGoogleUser(null);
      setIsAdminUser(false);
      await appendSecurityAuditEvent(
        'emergency_wipe',
        'Forgotten PIN reset triggered full local wipe & sign-out'
      );
    } catch {
      // Ignore partial wipe failure
    }
    setIsDecoySession(false);
    persistSecurityConfig(DEFAULT_SECURITY_CONFIG);
    setAppLocked(false);
    showToast(
      L(
        'تمت إعادة ضبط رمز القفل ومسح جميع البيانات المحلية وتسجيل الخروج لحمايتك ✓',
        'Code PIN réinitialisé, données locales effacées et session déconnectée ✓',
        'PIN reset complete, local data wiped & session signed out ✓'
      )
    );
  }, [persistSecurityConfig, L, showToast]);

  const handleOpenHome = useCallback(() => {
    parentSheetRef.current = 'none';
    setActiveSheet('none');
  }, []);
  const handleOpenQuran = useCallback(() => {
    parentSheetRef.current = 'none';
    setSelectedJuzForMushaf(null);
    setInitialSurahId(null);
    setActiveSheet((cur) => (cur === 'quran' || cur === 'khatmah' ? 'none' : 'quran'));
  }, []);
  const handleOpenQibla = useCallback(() => {
    parentSheetRef.current = 'none';
    setActiveSheet((cur) => (cur === 'qibla' ? 'none' : 'qibla'));
  }, []);
  const handleOpenWorship = useCallback(() => {
    parentSheetRef.current = 'none';
    setActiveSheet((cur) => (cur === 'worship' ? 'none' : 'worship'));
  }, []);
  const handleOpenMuezzin = useCallback(() => {
    parentSheetRef.current = 'none';
    setActiveSheet((cur) => (cur === 'muezzin' || cur === 'alerts' ? 'none' : 'muezzin'));
  }, []);

  const handleSelectMuezzin = useCallback(
    (id: string) => {
      if (isFajrOnlyMuezzinId(id)) {
        persistNotifSettings({
          ...notifSettings,
          fajrSpecialAdhan: true,
          perPrayer: {
            ...notifSettings.perPrayer,
            fajr: { ...notifSettings.perPrayer.fajr, customMuezzinId: undefined },
          },
        });
        showToast(
          L(
            'تم تفعيل أذان الفجر المخصوص لصلاة الفجر فقط (لن يعمل في باقي الصلوات)',
            'Adhan spécial Fajr activé uniquement pour le Fajr',
            'Dedicated Fajr Adhan enabled for Fajr prayer only'
          )
        );
        return;
      }
      setSelectedMuezzinId(id);
      void setSetting('muezzinId', id);
      persistNotifSettings({ ...notifSettings, muezzinId: id });
    },
    [notifSettings, persistNotifSettings, showToast, L]
  );
  const handleToggleFajrAdhan = useCallback(() => {
    persistNotifSettings({ ...notifSettings, fajrSpecialAdhan: !isFajrAdhan });
  }, [isFajrAdhan, notifSettings, persistNotifSettings]);
  const handleTogglePreAdhanAlert = useCallback(() => {
    const nextEnabled = !preAdhanAlert;
    const nextPerPrayer = { ...notifSettings.perPrayer };
    (Object.keys(nextPerPrayer) as FivePrayerKey[]).forEach((pk) => {
      nextPerPrayer[pk] = {
        ...nextPerPrayer[pk],
        preAlertMinutes: nextEnabled ? 15 : 0,
      };
    });
    persistNotifSettings({ ...notifSettings, perPrayer: nextPerPrayer });
  }, [preAdhanAlert, notifSettings, persistNotifSettings]);
  const handleChangeMethod = useCallback((m: CalculationMethodId) => {
    setMethod(m);
    void setSetting('calcMethod', m);
  }, []);
  const handleChangeMadhab = useCallback((m: MadhabId) => {
    setMadhab(m);
    void setSetting('madhab', m);
  }, []);
  const handleChangeHighLatitudeRule = useCallback((r: HighLatitudeRuleId) => {
    setHighLatitudeRule(r);
    void setSetting('highLatitudeRule', r);
  }, []);
  const handleChangeAdjustments = useCallback((nextAdj: PrayerMinuteAdjustments) => {
    setPrayerAdjustments(nextAdj);
    void setSetting('prayerAdjustments', nextAdj);
  }, []);
  const handleChangeHijriOffsetDays = useCallback(
    (days: number) => {
      setHijriOffsetDays(days);
      void setSetting('hijriOffsetDays', days);
      persistNotifSettings({ ...notifSettings, hijriOffsetDays: days });
    },
    [notifSettings, persistNotifSettings]
  );
  const handleOpenSmartAlertsFromMuezzin = useCallback(() => {
    parentSheetRef.current = 'muezzin';
    setActiveSheet('alerts');
  }, []);
  const handleToggleMosqueQuietCb = useCallback(
    (mins?: number) => {
      void handleToggleMosqueQuiet(mins);
    },
    [handleToggleMosqueQuiet]
  );
  const handleAlertsBackupRestored = useCallback(() => {
    void hydrateAllSettings();
    showToast(
      L(
        'تمت استعادة بياناتك وإعداداتك بنجاح ✓',
        'Données et réglages restaurés avec succès ✓',
        'Your data and settings were restored ✓'
      )
    );
  }, [hydrateAllSettings, showToast, L]);
  const handleOpenIOSFromAlerts = useCallback(() => {
    parentSheetRef.current = 'alerts';
    setIosStudioInitialTab('alerts');
    setActiveSheet('ios');
  }, []);
  const handleActivateTasbihCb = useCallback(
    (label: string, target: number) => {
      void handleActivateTasbihPhrase(label, target);
    },
    [handleActivateTasbihPhrase]
  );
  const handleToggleFastingCb = useCallback(() => {
    void handleToggleFastingToday();
  }, [handleToggleFastingToday]);
  const handleToggleAutoSyncMethod = useCallback(() => {
    const next = !autoSyncMethod;
    setAutoSyncMethod(next);
    void setSetting('autoSyncMethod', next);
  }, [autoSyncMethod]);

  // Stable callbacks to keep React.memo modals & Dynamic Island 100% immune to 1-second Home timer ticks
  const handleChangePrecisionConfig = useCallback((nextPrec: PrayerPrecisionConfig) => {
    setPrecisionConfig(nextPrec);
    void setSetting('prayerPrecisionConfig', nextPrec);
  }, []);

  const handlePreviewEdgeLightingCb = useCallback(
    (style?: SamsungEdgeStyle, colorMode?: SamsungEdgeColorMode) => {
      triggerEdgeLighting(
        {
          title: L(
            'معاينة إضاءة حواف One UI+',
            'Aperçu Samsung Edge Lighting+',
            'Samsung Edge Lighting+ Preview'
          ),
          subtitle: L(
            'نبض مِشكاة — تنبيه صلاة متوهّج على حواف الشاشة',
            'Effet lumineux panoramique Samsung One UI',
            'Panoramic One UI perimeter prayer glow alert'
          ),
        },
        { style, colorMode }
      );
    },
    [triggerEdgeLighting, L]
  );

  const handleToggleIslandCapsuleCb = useCallback(() => {
    const next = !(showIslandOverride ?? isIOSDevice);
    setShowIslandOverride(next);
    void setSetting('iosShowIslandCapsule', next);
  }, [showIslandOverride, isIOSDevice]);

  const handleToggleLiveUpdateCb = useCallback(() => {
    persistOSConfig({
      ...osConfig,
      liveUpdateEnabled: !osConfig.liveUpdateEnabled,
    });
  }, [osConfig, persistOSConfig]);

  const handleOpenSurahFromInsights = useCallback((sId: number) => {
    setInitialSurahId(sId);
    setActiveSheet('quran');
  }, []);

  const handleQuickLogPrayerIsland = useCallback(
    (pk: FivePrayerKey) => {
      void handleCycleHomePrayer(pk, 'ontime');
    },
    [handleCycleHomePrayer]
  );

  const handleToggleMosqueQuiet30 = useCallback(() => {
    void handleToggleMosqueQuiet(30);
  }, [handleToggleMosqueQuiet]);

  const handleOpenIOSStudioFromIsland = useCallback(() => {
    setIosStudioInitialTab(
      detectIOSSafariEnvironment().isStandalone ? 'alerts' : 'install'
    );
    setActiveSheet('ios');
  }, []);

  const handleSnoozeLiveAlertIsland = useCallback(() => {
    if (!liveAlertBanner) return;
    void handleSmartAction('snooze_prayer', {
      prayerKey: liveAlertBanner.prayerKey,
      minutes: notifSettings.snoozeDefaultMinutes,
    });
  }, [liveAlertBanner, handleSmartAction, notifSettings.snoozeDefaultMinutes]);

  const handleDismissLiveAlertIsland = useCallback(() => {
    setLiveAlertBanner(null);
  }, []);

  const islandLiveAlert = useMemo(
    () =>
      notifSettings.iphone?.dynamicIslandLiveAlerts && liveAlertBanner
        ? {
            title: liveAlertBanner.title,
            body: liveAlertBanner.body,
            prayerKey: liveAlertBanner.prayerKey,
          }
        : null,
    [notifSettings.iphone?.dynamicIslandLiveAlerts, liveAlertBanner]
  );

  const modernDockLabels = useMemo(
    () => ({
      navAria: t.dock.navAria,
      home: L('الرئيسية', 'Accueil', 'Home'),
      quran: t.dock.quran,
      qibla: L('القبلة', 'Qibla', 'Qibla'),
      companion: t.dock.companion,
    }),
    [t.dock, L]
  );

  const activeDockTab: DockTabId = useMemo(() => {
    if (
      activeSheet === 'quran' ||
      activeSheet === 'hifz' ||
      activeSheet === 'khatmah' ||
      activeSheet === 'ai'
    ) {
      return 'quran';
    }
    if (activeSheet === 'qibla') return 'qibla';
    if (activeSheet === 'worship') return 'worship';
    return 'home';
  }, [activeSheet]);
  const handleEmergencyWipe = useCallback(async () => {
    await executeEmergencyVaultWipe();
    setIsDecoySession(false);
    setSecurityConfig(DEFAULT_SECURITY_CONFIG);
    setAppLocked(false);
    showToast(
      L(
        'تم تفعيل بروتوكول الحماية القصوى: مُسحت السجلات الخاصة ومفاتيح الخزنة لحمايتك.',
        'Effacement d’urgence exécuté : notes privées et clés purgées.',
        'Emergency security wipe complete: private notes, wealth & keys purged.'
      )
    );
  }, [L, showToast]);

  const handleCopySecure = useCallback(
    async (text: string, labelAr: string, labelFr: string, labelEn: string) => {
      const res = await copyWithClipboardAutoWipe(
        text,
        securityConfig.clipboardAutoClearSec,
        (secLeft) => setClipboardClearSec(secLeft)
      );
      if (res.ok) {
        showToast(
          res.willAutoClear
            ? L(
                `تم نسخ ${labelAr} (سيُمسح تلقائياً خلال ${securityConfig.clipboardAutoClearSec} ث) ✓`,
                `${labelFr} copié (effacement dans ${securityConfig.clipboardAutoClearSec}s) ✓`,
                `Copied ${labelEn} (auto-clears in ${securityConfig.clipboardAutoClearSec}s) ✓`
              )
            : L(`تم نسخ ${labelAr} ✓`, `${labelFr} copié ✓`, `Copied ${labelEn} ✓`)
        );
      }
    },
    [securityConfig.clipboardAutoClearSec, L, showToast]
  );

  const handleLockNow = useCallback(() => {
    parentSheetRef.current = 'none';
    setActiveSheet('none');
    setIsDecoySession(false);
    setAppLocked(true);
    void appendSecurityAuditEvent('panic_locked', 'Manual / Panic Lock triggered');
  }, []);
  const handleVaultBackupRestored = useCallback(() => {
    void hydrateAllSettings();
    showToast(
      L(
        'تمت استعادة النسخة المشفّرة وجميع إعداداتك بنجاح ✓',
        'Sauvegarde chiffrée restaurée avec succès ✓',
        'Encrypted backup & settings restored ✓'
      )
    );
  }, [hydrateAllSettings, showToast, L]);
  const handleOpenIOSFromSecurity = useCallback(() => {
    parentSheetRef.current = 'security';
    setIosStudioInitialTab(detectIOSSafariEnvironment().isStandalone ? 'hardware' : 'install');
    setActiveSheet('ios');
  }, []);
  const handleOpenStandBy = useCallback(() => {
    setActiveSheet('standby');
  }, []);

  // Native Android 15/16 Launcher Shortcuts Deep Links & Android 14-16 / iOS Screen Capture Alert
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const applyDeepLinkPayload = (payload: NativeDeepLinkPayload | null | undefined) => {
      if (!payload) return;
      if (payload.action || payload.sheet) {
        void handleSmartAction(payload.action || 'open_sheet', {
          sheet: payload.sheet,
          prayerKey: payload.prayer,
          room: payload.room,
          athkar: payload.athkar as ThikrCategory | undefined,
          surahId: payload.surah,
          minutes: payload.minutes,
        });
      }
    };

    applyDeepLinkPayload(consumeNativeDeepLinkPayload());

    const onNativeDeepLink = (ev: Event) => {
      const detail = (ev as CustomEvent<NativeDeepLinkPayload>).detail;
      applyDeepLinkPayload(detail);
    };

    const onScreenCapture = () => {
      if (!osConfig.screenCaptureAlertEnabled) return;
      showToast(
        L(
          'تم رصد لقطة شاشة — يمكنك تفعيل «منع التقاط الشاشة» من خزنة الأمان.',
          'Capture d’écran détectée — activez FLAG_SECURE dans le Coffre.',
          'Screenshot detected — enable Screen Shield in Security Vault if needed.'
        )
      );
    };

    const syncIOSWidgetActions = () => {
      const synced = consumeNativeIOSWidgetActions();
      if (!synced) return;
      if (typeof synced.tasbihDelta === 'number' && synced.tasbihDelta > 0) {
        const delta = synced.tasbihDelta;
        const nextVal = latestTasbihValueRef.current + delta;
        latestTasbihValueRef.current = nextVal;
        setTasbihCount(nextVal);
        void setSetting('tasbihCount', nextVal);
        void incrementDailyTasbihLog(getTodayDateKey(), delta).then(setDailyTasbihTotal);
      } else if (typeof synced.tasbihCount === 'number' && synced.tasbihCount >= 0) {
        latestTasbihValueRef.current = synced.tasbihCount;
        setTasbihCount(synced.tasbihCount);
        void setSetting('tasbihCount', synced.tasbihCount);
      }
      if (synced.loggedPrayerNow) {
        // Log the CURRENT prayer phase (already entered), NOT the upcoming nextPrayer!
        const phase = scheduleRef.current?.phase;
        const pk: FivePrayerKey =
          phase === 'fajr' ||
          phase === 'dhuhr' ||
          phase === 'asr' ||
          phase === 'maghrib' ||
          phase === 'isha'
            ? phase
            : 'isha';
        void setPrayerLogStatus(pk, 'ontime').then(setTodayPrayerLog);
      }
      if (typeof synced.mosqueQuietUntilMs === 'number') {
        void updateHabitProfile({ mosqueQuietUntilMs: synced.mosqueQuietUntilMs }).then(
          setHabitProfile
        );
      }
    };

    syncIOSWidgetActions();
    window.addEventListener('mishkah-ios-widget-sync', syncIOSWidgetActions);
    window.addEventListener('mishkah-native-deeplink', onNativeDeepLink);
    window.addEventListener('mishkah-screen-capture', onScreenCapture);
    return () => {
      window.removeEventListener('mishkah-ios-widget-sync', syncIOSWidgetActions);
      window.removeEventListener('mishkah-native-deeplink', onNativeDeepLink);
      window.removeEventListener('mishkah-screen-capture', onScreenCapture);
    };
  }, [handleSmartAction, osConfig.screenCaptureAlertEnabled, L, showToast]);

  const primaryOccasion = mounted ? schedule.occasions[0] || null : null;
  const localizedPrimaryOccasion = useMemo(
    () =>
      primaryOccasion
        ? getLocalizedOccasion(primaryOccasion, schedule.hijri.day, locale)
        : null,
    [primaryOccasion, schedule.hijri.day, locale]
  );
  const kaabaDistanceKm = useMemo(
    () => computeDistanceToKaabaKm(location.latitude, location.longitude),
    [location.latitude, location.longitude]
  );

  const mosqueQuietActive = Boolean(
    mounted && habitProfile.mosqueQuietUntilMs && habitProfile.mosqueQuietUntilMs > now.getTime()
  );

  // Breath phase (4s Inhale -> 2s Hold -> 6s Exhale)
  const breathCycleSec = khushuRemainingSec % 12;
  const breathPhaseLabel =
    breathCycleSec >= 8
      ? t.khushuTimer.breatheIn
      : breathCycleSec >= 6
        ? t.khushuTimer.breatheHold
        : t.khushuTimer.breatheOut;

  const isPinScreenVisible = appLocked && (securityConfig.pinEnabled || !pinBootAppliedRef.current);
  const showSanctuary =
    (adhanSanctuaryPrayer !== null || audioOverlay.isAdhanPlaying) && !adhanSanctuaryDismissed;
  const activeSanctuaryPrayer: FivePrayerKey =
    adhanSanctuaryPrayer ||
    (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(schedule.nextPrayer.key)
      ? (schedule.nextPrayer.key as FivePrayerKey)
      : 'dhuhr');

  const completedTodayPrayersCount = useMemo(() => {
    const keys: FivePrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
    return keys.reduce(
      (acc, k) => (todayPrayerLog.prayers[k] && todayPrayerLog.prayers[k] !== 'none' ? acc + 1 : acc),
      0
    );
  }, [todayPrayerLog]);

  const circadianAccentHex = useMemo(() => {
    const [r, g, b] = schedule.palette.colorAccent;
    const toHex = (v: number) =>
      Math.max(0, Math.min(255, Math.round(v * 255)))
        .toString(16)
        .padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }, [schedule.palette.colorAccent]);

  const syncGoogleProfileNow = useCallback(async () => {
    const curUser = googleUser || readCachedGoogleUserFast();
    if (!curUser || curUser.isAnonymous) {
      return { ok: false, error: 'not_authenticated' };
    }
    const [authMod, khatmahPlan, qBookmarks] = await Promise.all([
      import('@/lib/googleAuthEngine'),
      getKhatmahPlan(),
      getQuranBookmarks(),
    ]);
    const dev = authMod.describeCurrentDevice(
      foldable.metrics.hardwareDetected,
      foldable.activePosture
    );
    const res = await authMod.syncUserProfileToCloud({
      user: curUser,
      deviceLabel: dev.label,
      devicePlatform: dev.platform,
      isFoldable: foldable.metrics.hardwareDetected,
      posture: foldable.activePosture,
      preferences: {
        locale,
        method,
        madhab,
        highLatitudeRule,
        muezzinId: selectedMuezzinId,
        alertToneId: notifSettings.alertToneId,
        glassMode,
        foldableMode: foldable.preference,
        hijriOffsetDays,
        autoPrayerDnd: Boolean(notifSettings.autoPrayerDnd),
        notificationsJson: JSON.stringify(notifSettings).slice(0, 16000),
      },
      spiritualStats: {
        khatmahPage: khatmahPlan.currentPage,
        khatmahCycle: Math.max(
          1,
          Math.floor((khatmahPlan.completedLogDates?.length ?? 0) / Math.max(1, khatmahPlan.totalDays)) + 1
        ),
        totalTasbih: tasbihCount,
        streakDays: khatmahPlan.completedLogDates?.length ?? 0,
        todayDateKey: getTodayDateKey(),
        todayPrayersCount: completedTodayPrayersCount,
        bookmarksCount: qBookmarks.length,
        updatedAt: Date.now(),
      },
    });
    if (res.ok && res.syncedAt) {
      setLastCloudSyncMs(res.syncedAt);
    }
    return res;
  }, [
    googleUser,
    foldable.metrics.hardwareDetected,
    foldable.activePosture,
    foldable.preference,
    locale,
    method,
    madhab,
    highLatitudeRule,
    selectedMuezzinId,
    notifSettings,
    glassMode,
    hijriOffsetDays,
    tasbihCount,
    completedTodayPrayersCount,
  ]);

  const handleApplyCloudPreferences = useCallback(
    (profile: CloudUserProfileDoc) => {
      const prefs = profile.preferences;
      if (!prefs) return;
      if (
        prefs.locale === 'ar' ||
        prefs.locale === 'fr' ||
        prefs.locale === 'en' ||
        prefs.locale === 'tr' ||
        prefs.locale === 'id' ||
        prefs.locale === 'ur'
      ) {
        handleSelectLocale(prefs.locale);
      }
      if (prefs.method && CALCULATION_METHODS.some((m) => m.id === prefs.method)) {
        const nextMethod = prefs.method as CalculationMethodId;
        setMethod(nextMethod);
        void setSetting('calcMethod', nextMethod);
      }
      if (prefs.madhab === 'shafi' || prefs.madhab === 'hanafi') {
        setMadhab(prefs.madhab);
        void setSetting('madhab', prefs.madhab);
      }
      if (
        prefs.highLatitudeRule === 'auto' ||
        prefs.highLatitudeRule === 'middleOfTheNight' ||
        prefs.highLatitudeRule === 'seventhOfTheNight' ||
        prefs.highLatitudeRule === 'twilightAngle'
      ) {
        setHighLatitudeRule(prefs.highLatitudeRule);
        void setSetting('highLatitudeRule', prefs.highLatitudeRule);
      }
      if (prefs.muezzinId) {
        setSelectedMuezzinId(prefs.muezzinId);
        void setSetting('muezzinId', prefs.muezzinId);
      }
      if (typeof prefs.hijriOffsetDays === 'number') {
        setHijriOffsetDays(prefs.hijriOffsetDays);
        void setSetting('hijriOffsetDays', prefs.hijriOffsetDays);
      }
      if (
        prefs.foldableMode === 'auto' ||
        prefs.foldableMode === 'standard' ||
        prefs.foldableMode === 'dual-book' ||
        prefs.foldableMode === 'flex-tabletop' ||
        prefs.foldableMode === 'cover-compact'
      ) {
        foldable.setPreference(prefs.foldableMode);
      }
      if ((prefs.glassMode === 'clear' || prefs.glassMode === 'tinted') && prefs.glassMode !== glassMode) {
        toggleGlassMode();
      }
      if (prefs.notificationsJson) {
        try {
          const parsedNotif = JSON.parse(prefs.notificationsJson) as Partial<NotificationSettings>;
          persistNotifSettings(mergeNotificationSettings(parsedNotif));
        } catch {
          // Ignore malformed cloud notifications JSON
        }
      }
      showToast(
        L(
          'تمت مزامنة تفضيلات السحابة من حساب جوجل ✓',
          'Préférences cloud synchronisées depuis Google ✓',
          'Cloud preferences synced from Google account ✓'
        )
      );
    },
    [
      handleSelectLocale,
      foldable,
      glassMode,
      toggleGlassMode,
      persistNotifSettings,
      showToast,
      L,
    ]
  );

  const handleCycleFoldableMode = useCallback(() => {
    const order: FoldableModePreference[] = [
      'auto',
      'dual-book',
      'flex-tabletop',
      'cover-compact',
      'standard',
    ];
    const next = order[(order.indexOf(foldable.preference) + 1) % order.length];
    foldable.setPreference(next);
    const labelMap: Record<FoldableModePreference, string> = {
      auto: L('القابل للطي: تلقائي ذكي', 'Pliable : Auto', 'Foldable: Smart Auto'),
      'dual-book': L('وضع الكتاب المزدوج (مفتوح)', 'Mode Livre Pliable', 'Dual-Book Spread'),
      'flex-tabletop': L('وضع الطاولة المرن (90° Flex)', 'Mode Flex 90°', 'Flex Tabletop 90°'),
      'cover-compact': L('وضع شاشة الغلاف الخارجية', 'Écran Externe', 'Cover Compact'),
      standard: L('العرض القياسي الكامل', 'Affichage Standard', 'Standard View'),
    };
    showToast(labelMap[next]);
  }, [foldable, L, showToast]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    let unsubAuth: (() => void) | null = null;
    const attachAuth = () => {
      if (cancelled) return;
      void import('@/lib/googleAuthEngine').then((m) => {
        if (cancelled) return;
        unsubAuth = m.subscribeGoogleAuthState((user) => {
          if (!cancelled) setGoogleUser(user);
        });
      });
    };
    const timer = window.setTimeout(attachAuth, 1400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      unsubAuth?.();
    };
  }, []);

  const lastAutoSyncUidRef = useRef<string | null>(null);
  const syncGoogleProfileNowRef = useRef(syncGoogleProfileNow);
  useEffect(() => {
    syncGoogleProfileNowRef.current = syncGoogleProfileNow;
  }, [syncGoogleProfileNow]);

  useEffect(() => {
    if (!mounted || !googleUser || googleUser.isAnonymous) return;
    if (lastAutoSyncUidRef.current === googleUser.uid) return;
    const uidToSync = googleUser.uid;
    const tId = window.setTimeout(() => {
      lastAutoSyncUidRef.current = uidToSync;
      void syncGoogleProfileNowRef.current();
    }, 1800);
    return () => window.clearTimeout(tId);
  }, [mounted, googleUser]);

  // Real-Time Global Remote Config Sync (dynamically imports adminEngine/Firebase AFTER hydration!)
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    let unsubConfig: (() => void) | null = null;
    const timer = window.setTimeout(() => {
      void import('@/lib/adminEngine').then((mod) => {
        if (cancelled) return;
        void mod.fetchGlobalAdminConfig().then((cfg) => {
          if (!cancelled) setGlobalAdminConfig(cfg);
        });
        unsubConfig = mod.subscribeGlobalAdminConfig((cfg) => {
          if (!cancelled) setGlobalAdminConfig(cfg);
        });
      });
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (unsubConfig) unsubConfig();
    };
  }, [mounted]);

  // Zero-Trust Admin Verification (decoupled from global config subscription)
  useEffect(() => {
    if (!mounted) return;
    if (!googleUser || googleUser.isAnonymous) {
      setIsAdminUser(false);
      return;
    }
    const cachedIsRoot = isRootAdminEmail(googleUser.email);
    if (cachedIsRoot) {
      // Keep the Admin Crown button visible for the Root Admin; the modal still enforces full Zero-Trust verification
      setIsAdminUser(true);
    }
    let cancelled = false;
    void import('@/lib/adminEngine').then((mod) => {
      if (cancelled) return;
      void mod.verifyAdminAccess(googleUser).then((status) => {
        if (!cancelled) setIsAdminUser(status.isAdmin || cachedIsRoot);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [mounted, googleUser]);

  // Enforce Admin Remote Feature Flags & Full Site Control for non-admin clients
  const siteControl = globalAdminConfig.siteControl;

  // Massive Ramadan Edition State — STRICTLY DORMANT until activated from Admin Panel
  const [ramadanState, setRamadanState] = useState<RamadanEditionState>(DEFAULT_RAMADAN_STATE);
  const [ramadanHubTab, setRamadanHubTab] = useState<RamadanHubTab>('today');
  const [adminRamadanPreview, setAdminRamadanPreviewState] = useState(false);
  const [previewIftarMoment, setPreviewIftarMoment] = useState(false);

  useEffect(() => {
    if (!mounted) return;
    setRamadanState(loadRamadanState());
    setAdminRamadanPreviewState(getAdminRamadanPreview());
  }, [mounted]);

  const handleUpdateRamadanState = useCallback(
    (updater: (prev: RamadanEditionState) => RamadanEditionState) => {
      setRamadanState((prev) => {
        const next = updater(prev);
        saveRamadanState(next);
        return next;
      });
    },
    []
  );

  const handleToggleAdminRamadanPreview = useCallback(() => {
    setAdminRamadanPreviewState((prev) => {
      const next = !prev;
      setAdminRamadanPreview(next);
      return next;
    });
  }, []);

  const isRamadanEditionActive =
    mounted &&
    isRamadanEditionEnabled(
      siteControl?.ramadanModeOverride,
      isAdminUser,
      adminRamadanPreview
    );
  const isAdminRamadanPreviewOnly =
    isRamadanEditionActive && siteControl?.ramadanModeOverride !== 'force_on';

  const handleOpenRamadanHub = useCallback((initialTab: RamadanHubTab = 'today') => {
    setRamadanHubTab(initialTab);
    setActiveSheet('ramadan');
  }, []);

  const handleReplayWelcome = useCallback(() => {
    setOnboardingReplayMode(true);
    setShowFirstRunOnboarding(true);
  }, []);

  const handleSelectOnboardingBackdrop = useCallback(
    (backdropId: string) => {
      const tpl = getSacredTemplateById(backdropId);
      if (!tpl) return;
      updateBackgroundConfig({
        ...backgroundConfig,
        mode: 'preset',
        presetId: tpl.id,
        imageDataUrl: tpl.imageUrl,
        hasOriginalBlob: false,
        aspect: tpl.aspect,
        dim: tpl.recommendedDim,
        blur: tpl.recommendedBlur,
        atmosphereMix: tpl.recommendedAtmoMix,
        scrimTone: 'auto',
      });
    },
    [backgroundConfig, updateBackgroundConfig]
  );

  const handleRamadanQuickHydrate = useCallback(() => {
    const day =
      scheduleRef.current?.hijri.month === 9
        ? Math.max(1, Math.min(30, scheduleRef.current.hijri.day))
        : 1;
    handleUpdateRamadanState((prev) => {
      const nextCups = Math.min(12, (prev.hydrationByDay?.[day] ?? 0) + 1);
      return {
        ...prev,
        hydrationByDay: { ...(prev.hydrationByDay || {}), [day]: nextCups },
      };
    });
    showToast(L('💧 تمت إضافة كوب ماء لوردك اليومي', '💧 +1 verre d’eau ajouté', '💧 +1 water cup logged'));
  }, [handleUpdateRamadanState, showToast, L]);

  const handleRamadanMarkTodayFasted = useCallback(() => {
    const day =
      scheduleRef.current?.hijri.month === 9
        ? Math.max(1, Math.min(30, scheduleRef.current.hijri.day))
        : 1;
    handleUpdateRamadanState((prev) => {
      const currLog = prev.dayLogs?.[day] || {
        completedItems: [],
        taraweehRakahs: 0,
        taraweehAtMosque: false,
        qiyamRakahs: 0,
        witrRakahs: 0,
      };
      const items = currLog.completedItems.includes('fasting')
        ? currLog.completedItems
        : [...currLog.completedItems, 'fasting'];
      return {
        ...prev,
        dayLogs: {
          ...(prev.dayLogs || {}),
          [day]: { ...currLog, completedItems: items },
        },
      };
    });
    showToast(L('🌙 تقبّل الله صيامك — تم تسجيل صيام اليوم', '🌙 Jeûne du jour enregistré', '🌙 Today’s fast logged — may Allah accept'));
  }, [handleUpdateRamadanState, showToast, L]);

  // Sync [data-ramadan] root CSS attributes ONLY when Ramadan Edition is active
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (isRamadanEditionActive) {
      root.setAttribute('data-ramadan', 'true');
      root.setAttribute('data-ramadan-theme', ramadanState.themePreset);
    } else {
      root.removeAttribute('data-ramadan');
      root.removeAttribute('data-ramadan-theme');
    }
    return () => {
      root.removeAttribute('data-ramadan');
      root.removeAttribute('data-ramadan-theme');
    };
  }, [isRamadanEditionActive, ramadanState.themePreset]);

  // Close Ramadan Hub if Admin disables Ramadan Edition remotely
  useEffect(() => {
    if (!isRamadanEditionActive && activeSheet === 'ramadan') {
      setActiveSheet('none');
    }
  }, [isRamadanEditionActive, activeSheet]);
  useEffect(() => {
    if (!mounted || isAdminUser) return;
    const flags = globalAdminConfig.featureFlags;
    const sc = globalAdminConfig.siteControl;
    const blockedMsg = L('هذا القسم متوقف مؤقتاً من قبل الإدارة.', 'Section temporairement désactivée par l’administration.', 'This section is temporarily paused by Admin.');
    if (activeSheet === 'ai' && !flags.aiCompanionEnabled) {
      setActiveSheet('none');
      showToast(L('رفيق الذكاء الاصطناعي متوقف مؤقتاً للصيانة.', 'Compagnon IA temporairement désactivé.', 'AI Companion is temporarily paused by Admin.'));
    } else if (
      (activeSheet === 'quran' && !sc.quranEnabled) ||
      (activeSheet === 'hifz' && !sc.hifzEnabled) ||
      (activeSheet === 'khatmah' && !sc.khatmahEnabled) ||
      (activeSheet === 'qibla' && !sc.qiblaEnabled) ||
      (activeSheet === 'worship' && !sc.worshipEnabled) ||
      (activeSheet === 'muezzin' && !sc.muezzinEnabled) ||
      (activeSheet === 'sunnah_manasik' && !sc.sunnahEnabled) ||
      (activeSheet === 'insights_legacy' && !sc.insightsEnabled) ||
      (activeSheet === 'night' && !sc.nightHijriEnabled) ||
      (activeSheet === 'backdrop' && !sc.backdropStudioEnabled) ||
      (activeSheet === 'google' && !sc.googleSyncEnabled) ||
      (activeSheet === 'spotlight' && !sc.spotlightEnabled)
    ) {
      setActiveSheet('none');
      showToast(blockedMsg);
    }
  }, [mounted, isAdminUser, activeSheet, globalAdminConfig.featureFlags, globalAdminConfig.siteControl, L, showToast]);

  // Apply Admin Global Sky Theme Phase & Glass Mode Overrides in real time
  const adminForcedPhaseRef = useRef(false);
  useEffect(() => {
    const forced = globalAdminConfig.siteControl?.forceThemePhase;
    if (!forced || forced === 'auto') {
      if (adminForcedPhaseRef.current) {
        adminForcedPhaseRef.current = false;
        setPhaseOverride(null);
      }
      return;
    }
    adminForcedPhaseRef.current = true;
    setPhaseOverride(forced as PrayerPhase);
  }, [globalAdminConfig.siteControl?.forceThemePhase]);

  useEffect(() => {
    if (!mounted || isAdminUser) return;
    const forcedGlass = globalAdminConfig.siteControl?.forceGlassMode;
    if ((forcedGlass === 'clear' || forcedGlass === 'tinted') && forcedGlass !== glassMode) {
      toggleGlassMode();
    }
  }, [mounted, isAdminUser, globalAdminConfig.siteControl?.forceGlassMode, glassMode, toggleGlassMode]);

  const effectiveCustomAdhkar = useMemo(() => {
    const featured = siteControl?.featuredDhikrAr?.trim();
    if (!featured) return customAdhkar;
    const exists = customAdhkar.some((c) => c.label === featured);
    if (exists) return customAdhkar;
    return [
      {
        id: 'admin-featured-dhikr',
        label: featured,
        target: Math.max(1, Math.min(1000, siteControl.featuredDhikrTarget || 33)),
        createdAt: 0,
      },
      ...customAdhkar,
    ];
  }, [customAdhkar, siteControl?.featuredDhikrAr, siteControl?.featuredDhikrTarget]);

  const effectiveBrandName = useMemo(() => {
    const custom = isAr
      ? siteControl?.brandTitleAr?.trim()
      : isFr
        ? siteControl?.brandTitleFr?.trim()
        : siteControl?.brandTitleEn?.trim();
    return custom || t.brandName;
  }, [isAr, isFr, siteControl?.brandTitleAr, siteControl?.brandTitleFr, siteControl?.brandTitleEn, t.brandName]);

  const effectiveFooterNotice = useMemo(() => {
    return (
      (isAr
        ? siteControl?.footerNoticeAr?.trim()
        : isFr
          ? siteControl?.footerNoticeFr?.trim()
          : siteControl?.footerNoticeEn?.trim()) || ''
    );
  }, [isAr, isFr, siteControl?.footerNoticeAr, siteControl?.footerNoticeFr, siteControl?.footerNoticeEn]);

  const activeIqamaWindow = useMemo(() => {
    if (!mounted) return null;
    const nowMs = now.getTime();
    const keys: FivePrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
    for (const pk of keys) {
      const pTime = modalSchedule.prayers[pk];
      if (!pTime) continue;
      const windowMinutes = pk === 'maghrib' ? 10 : 15;
      const diffMs = nowMs - pTime.getTime();
      if (diffMs >= 0 && diffMs < windowMinutes * 60_000) {
        const remainingMin = Math.max(
          1,
          Math.ceil((windowMinutes * 60_000 - diffMs) / 60_000)
        );
        return {
          prayerKey: pk,
          remainingMin,
        };
      }
    }
    return null;
  }, [mounted, now, modalSchedule.prayers]);

  const maintenanceEvaluation = useMemo(
    () =>
      mounted
        ? evaluateMaintenanceState(globalAdminConfig, {
            isAdmin: isAdminUser,
            userEmail: googleUser?.email,
            isAnonymous: Boolean(googleUser?.isAnonymous),
            platform: getNativePlatform(),
            appVersion: APP_VERSION,
            offlineBypassAccepted,
          })
        : null,
    [mounted, globalAdminConfig, isAdminUser, googleUser?.email, googleUser?.isAnonymous, offlineBypassAccepted]
  );
  const isMaintenanceBlocking = Boolean(
    maintenanceEvaluation?.isHardLock || maintenanceEvaluation?.isVersionBlocked
  );

  const activePhaseReflection = useMemo(() => {
    const base = PHASE_DAILY_REFLECTIONS[schedule.phase] || PHASE_DAILY_REFLECTIONS.isha;
    const customAr = siteControl?.customReflectionAr?.trim();
    const customFr = siteControl?.customReflectionFr?.trim();
    const customEn = siteControl?.customReflectionEn?.trim();
    if (!customAr && !customFr && !customEn) return base;
    return {
      ...base,
      arabicText: customAr || base.arabicText,
      noteAr: customAr ? L('توجيه وإشراقة اليوم من مِشكاة', 'Message du jour Mishkah', 'Daily Message from Mishkah') : base.noteAr,
      noteFr: customFr || base.noteFr,
      noteEn: customEn || base.noteEn,
    };
  }, [schedule.phase, siteControl?.customReflectionAr, siteControl?.customReflectionFr, siteControl?.customReflectionEn, L]);

  const isSheetWithPersistentDock =
    !focusMode &&
    activeSheet !== 'none' &&
    activeSheet !== 'standby' &&
    activeSheet !== 'spotlight' &&
    activeSheet !== 'ramadan';

  const memoizedPrayerCardsGrid = useMemo(
    () => (
      <LiquidGlassSurface
        radiusPx={26}
        layerOrder={1}
        className="p-2 sm:p-2.5 grid grid-cols-3 sm:grid-cols-6 gap-1.5 sm:gap-2"
      >
        {modalSchedule.entries.map((entry) => {
          const isNext = mounted && modalSchedule.nextPrayer.key === entry.key;
          const isTrackablePrayer = entry.key !== 'sunrise';
          const pStatus: PrayerCompletionState = isTrackablePrayer
            ? todayPrayerLog.prayers[entry.key as FivePrayerKey] || 'none'
            : 'none';
          const isDone = pStatus !== 'none';

          if (!isTrackablePrayer) {
            return (
              <div
                key={entry.key}
                className={`min-h-[58px] flex flex-col items-center justify-center py-1.5 px-1.5 rounded-2xl transition ${
                  isNext
                    ? 'bg-amber-400/20 border border-amber-300/55 shadow-[0_0_20px_rgba(251,191,36,0.16)]'
                    : 'bg-white/[0.03] border border-transparent'
                }`}
              >
                <span
                  className={`text-[11px] font-semibold ${
                    isNext ? 'text-amber-200' : 'text-white/70'
                  }`}
                >
                  {getLocalizedPrayerName(entry.key, locale)}
                </span>
                <span
                  dir="ltr"
                  className={`font-mono tabular-nums text-sm sm:text-base font-bold mt-0.5 ${
                    isNext ? 'text-white' : 'text-white/90'
                  }`}
                >
                  {mounted ? entry.formattedTime : '--:--'}
                </span>
              </div>
            );
          }

          return (
            <button
              key={entry.key}
              type="button"
              onClick={() => void handleCycleHomePrayer(entry.key as FivePrayerKey)}
              aria-label={`${getLocalizedPrayerName(entry.key, locale)} — ${
                isDone ? L('مسجلة', 'Enregistrée', 'Logged') : L('سجّل صلاتك', 'Noter', 'Log')
              }`}
              className={`relative min-h-[58px] flex flex-col items-center justify-center py-1.5 px-1.5 rounded-2xl active:scale-95 transition touch-manipulation ${
                isDone
                  ? 'bg-emerald-500/20 border border-emerald-300/45 shadow-[0_0_18px_rgba(16,185,129,0.14)]'
                  : isNext
                    ? 'bg-amber-400/20 border border-amber-300/55 shadow-[0_0_20px_rgba(251,191,36,0.16)]'
                    : 'bg-white/[0.03] hover:bg-white/[0.08] border border-transparent'
              }`}
            >
              {isDone && (
                <span
                  className="absolute top-1 end-1.5 text-[10px] font-bold text-emerald-300"
                  aria-hidden="true"
                >
                  {pStatus === 'jamaah' ? '✓✓' : pStatus === 'ontime' ? '✓' : '↺'}
                </span>
              )}
              <span
                className={`text-[11px] font-semibold ${
                  isDone
                    ? 'text-emerald-100'
                    : isNext
                      ? 'text-amber-200'
                      : 'text-white/70'
                }`}
              >
                {getLocalizedPrayerName(entry.key, locale)}
              </span>
              <span
                dir="ltr"
                className={`font-mono tabular-nums text-sm sm:text-base font-bold mt-0.5 ${
                  isNext || isDone ? 'text-white' : 'text-white/90'
                }`}
              >
                {mounted ? entry.formattedTime : '--:--'}
              </span>
            </button>
          );
        })}
      </LiquidGlassSurface>
    ),
    [modalSchedule, mounted, todayPrayerLog, locale, handleCycleHomePrayer, L]
  );

  const memoizedDailyAyahCard = useMemo(
    () => (
      <LiquidGlassSurface
        radiusPx={20}
        layerOrder={1}
        className={`w-full px-3.5 py-2.5 border border-white/20 ${dailyAyahCollapsed ? '' : 'space-y-2'}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-bold text-amber-200 min-w-0">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {L('نفحة الآية الساعية', 'Verset du moment', 'Circadian Ayah')} ·{' '}
              {isAr
                ? activePhaseReflection.refAr
                : isFr
                  ? activePhaseReflection.refFr
                  : activePhaseReflection.refEn}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setInitialSurahId(activePhaseReflection.surahId);
                setActiveSheet('quran');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-300/40 text-[10px] font-bold text-emerald-100 transition touch-manipulation"
            >
              <BookOpen className="w-3 h-3" />
              <span>{L('اقرأ بالمصحف', 'Lire', 'Read')}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void handleCopySecure(
                  `${activePhaseReflection.arabicText} (${activePhaseReflection.refAr})`,
                  'الآية الكريمة',
                  'le verset',
                  'Ayah'
                )
              }
              aria-label={L('نسخ الآية', 'Copier le verset', 'Copy Ayah')}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white/85 transition touch-manipulation"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setDailyAyahCollapsed((v) => !v)}
              aria-label={dailyAyahCollapsed ? L('عرض', 'Afficher', 'Show') : L('طي', 'Réduire', 'Collapse')}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white/80 transition"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  dailyAyahCollapsed ? '' : 'rotate-180'
                }`}
              />
            </button>
          </div>
        </div>

        {!dailyAyahCollapsed && (
          <div className="space-y-1">
            <p className="font-quran text-base sm:text-lg text-white leading-relaxed text-center">
              ﴿ {activePhaseReflection.arabicText} ﴾
            </p>
            <p className="text-[11px] text-white/85 text-center leading-snug">
              {isAr
                ? activePhaseReflection.noteAr
                : isFr
                  ? activePhaseReflection.noteFr
                  : activePhaseReflection.noteEn}
            </p>
          </div>
        )}
      </LiquidGlassSurface>
    ),
    [activePhaseReflection, dailyAyahCollapsed, handleCopySecure, isAr, isFr, L]
  );

  const memoizedQuickPortalsStrip = useMemo(
    () => (
      <section
        aria-label={L('بوابات مِشكاة السريعة', 'Accès rapide Mishkah', 'Mishkah Quick Portals')}
        className="w-full max-w-3xl"
      >
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 px-1 justify-start scroll-smooth">
          <button
            type="button"
            onClick={handleOpenBackdropSheet}
            onPointerEnter={() => void loadBackdropCustomizerModal()}
            className="mishkah-liquid-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 text-[11px] font-bold text-amber-100 active:scale-95 transition touch-manipulation"
          >
            <ImagePlus className="w-3.5 h-3.5 text-amber-300" />
            <span>{L('المعالم والخلفيات', 'Sanctuaires & Fonds', 'Sacred Sites')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('hifz')}
            onPointerEnter={() => void loadSmartQuranSheet()}
            className="mishkah-liquid-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-300/35 text-[11px] font-bold text-emerald-100 active:scale-95 transition touch-manipulation"
          >
            <Brain className="w-3.5 h-3.5 text-emerald-300" />
            <span>{L('الحفظ والمتشابهات', 'Hifz SM-2', 'Hifz SM-2')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSunnahInitialTab('hadith');
              setActiveSheet('sunnah_manasik');
            }}
            onPointerEnter={() => void loadSunnahAndManasikModal()}
            className="mishkah-liquid-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-300/35 text-[11px] font-bold text-amber-100 active:scale-95 transition touch-manipulation"
          >
            <BookHeart className="w-3.5 h-3.5 text-amber-300" />
            <span>{L('السنة والرقية والمناسك', 'Sounnah, Ruqyah & Hajj', 'Sunnah, Ruqyah & Hajj')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInsightsInitialTab('analytics');
              setActiveSheet('insights_legacy');
            }}
            onPointerEnter={() => void loadInsightsAndLegacyModal()}
            className="mishkah-liquid-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-300/35 text-[11px] font-bold text-indigo-100 active:scale-95 transition touch-manipulation"
          >
            <Activity className="w-3.5 h-3.5 text-indigo-300" />
            <span>{L('البصيرة والسيرة', 'Heatmap & Sîrah', 'Heatmap & Seerah')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInsightsInitialTab('mirath');
              setActiveSheet('insights_legacy');
            }}
            onPointerEnter={() => void loadInsightsAndLegacyModal()}
            className="mishkah-liquid-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-500/15 hover:bg-teal-500/25 border border-teal-300/35 text-[11px] font-bold text-teal-100 active:scale-95 transition touch-manipulation"
          >
            <Scale className="w-3.5 h-3.5 text-teal-300" />
            <span>{L('المواريث والصدقات', 'Mirath & Sadaqah', 'Mirath & Sadaqah')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSakinahInitialTab('mixer');
              setActiveSheet('sakinah_sanctuary');
            }}
            onPointerEnter={() => void loadSakinahSanctuaryModal()}
            className="mishkah-liquid-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/40 text-[11px] font-bold text-emerald-100 active:scale-95 transition touch-manipulation"
          >
            <Waves className="w-3.5 h-3.5 text-emerald-300" />
            <span>{L('مختبر السكينة والخشوع', 'Studio Sakinah', 'Sakinah Studio')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDuaAcademyInitialTab('duas');
              setActiveSheet('dua_wird_academy');
            }}
            onPointerEnter={() => void loadDuaWirdAcademyModal()}
            className="mishkah-liquid-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-300/40 text-[11px] font-bold text-amber-100 active:scale-95 transition touch-manipulation"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>{L('الأدعية والورد والتجويد', 'Duas, Wird & Tajweed', 'Duas, Wird & Academy')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStudioCosmicInitialTab('studio');
              setActiveSheet('studio_journal_cosmic');
            }}
            onPointerEnter={() => void loadStudioJournalCosmicModal()}
            className="mishkah-liquid-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-500/20 hover:bg-violet-500/30 border border-violet-300/40 text-[11px] font-bold text-violet-100 active:scale-95 transition touch-manipulation"
          >
            <MoonStar className="w-3.5 h-3.5 text-violet-300" />
            <span>{L('البطاقات والمحاسبة والقمر', 'Cartes, Journal & Lune', 'Cards, Journal & Moon')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setStudioCosmicInitialTab('wrapped');
              setActiveSheet('studio_journal_cosmic');
            }}
            onPointerEnter={() => void loadStudioJournalCosmicModal()}
            className="mishkah-liquid-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-300/40 text-[11px] font-bold text-cyan-100 active:scale-95 transition touch-manipulation"
          >
            <Crown className="w-3.5 h-3.5 text-cyan-300" />
            <span>{L('حصادك الأسبوعي v7', 'Bilan v7', 'Weekly Wrapped')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('spotlight')}
            onPointerEnter={() => void loadSpotlightModal()}
            className="mishkah-liquid-pill shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold text-white/90 active:scale-95 transition touch-manipulation"
          >
            <Search className="w-3.5 h-3.5 text-amber-200" />
            <span>{L('الباحث الشامل', 'Recherche', 'Spotlight')}</span>
          </button>
        </div>
      </section>
    ),
    [L, handleOpenBackdropSheet]
  );

  return (
    <>
    <div
      style={
        isSheetWithPersistentDock
          ? ({
              '--dock-clearance': 'calc(5.25rem + var(--safe-bottom))',
            } as React.CSSProperties)
          : undefined
      }
      data-high-contrast={securityConfig.highContrastGlass ? 'true' : undefined}
      className={`mishkah-app-shell ${
        securityConfig.highContrastGlass ? 'mishkah-high-contrast' : ''
      }`}
    >
      {/* Dual-Pass WebGL Optical Refraction Engine (or Lite CSS Fallback) */}
      <LiquidGlassCanvas paused={isPinScreenVisible} modalOpen={activeSheet !== 'none'} />

      {/* Ramadan Atmospheric Effects Overlay (lazy-loaded & rendered ONLY when activated in Admin Panel) */}
      {isRamadanEditionActive && !isPinScreenVisible && (
        <RamadanEffectsOverlay
          themePreset={ramadanState.themePreset}
          intensity={ramadanState.effectsIntensity}
          liteMode={liteMode}
          isOddLastTen={
            schedule.hijri.month === 9 &&
            schedule.hijri.day >= 21 &&
            schedule.hijri.day % 2 === 1
          }
        />
      )}

      {!isPinScreenVisible && (
        <>
          {edgeLightingEvent && (
            <SamsungEdgeLightingOverlay
              activeEvent={edgeLightingEvent}
              styleMode={
                edgePreviewOverride?.style ?? notifSettings.samsung?.edgeLightingStyle ?? 'eclipse'
              }
              colorMode={
                edgePreviewOverride?.colorMode ??
                notifSettings.samsung?.edgeLightingColorMode ??
                'circadian'
              }
              circadianAccentHex={circadianAccentHex}
              showBriefPill={notifSettings.samsung?.briefLockscreenStyle ?? false}
            />
          )}

          {adhanWakeEvent && (
            <AdhanWakeOverlay
              event={adhanWakeEvent}
              snoozeMinutes={notifSettings.snoozeDefaultMinutes || 5}
              onMarkPrayed={(pk) => {
                void handleCycleHomePrayer(pk, 'ontime');
                audioEngine.stopAdhan();
                setAdhanWakeEvent(null);
              }}
              onSnooze={(mins) => {
                const pk = adhanWakeEvent?.prayerKey || 'dhuhr';
                const pLbl = getLocalizedPrayerName(pk, locale);
                audioEngine.stopAdhan();
                setAdhanWakeEvent(null);
                void scheduleSnoozeAlert({
                  title: `${pLbl} (${mins}m)`,
                  body: schedule.coordinates.cityAr,
                  prayerKey: pk,
                  minutes: mins as 5 | 10 | 15,
                  locale,
                  vibrationPattern: notifSettings.vibrationPattern,
                });
              }}
              onMosqueQuiet={() => {
                audioEngine.stopAdhan();
                setAdhanWakeEvent(null);
                void handleToggleMosqueQuiet(25);
              }}
              onDismiss={() => {
                audioEngine.stopAdhan();
                setAdhanWakeEvent(null);
                }}
            />
          )}

      {/* Live Foreground Smart Alert Banner («نبض مِشكاة») */}
      <AnimatePresence>
        {liveAlertBanner && (
          <m.div
            key="live-alert-banner"
            initial={{ opacity: 0, y: -32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.96 }}
            className="fixed mobile-top-fixed inset-x-0 z-[70] flex justify-center px-3 pointer-events-none"
          >
            <LiquidGlassSurface
              radiusPx={24}
              layerOrder={3}
              className="pointer-events-auto w-full max-w-lg px-4 py-3 border border-amber-300/45 shadow-2xl space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-200 shrink-0 mt-0.5">
                    <BellRing className="w-4 h-4 animate-bounce" />
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-white">
                      {liveAlertBanner.title}
                    </div>
                    <p className="text-[11px] text-white/80 leading-relaxed mt-0.5">
                      {liveAlertBanner.body}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLiveAlertBanner(null)}
                  aria-label={L('إغلاق', 'Fermer', 'Dismiss')}
                  className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white/75"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {audioOverlay.isAdhanPlaying && (
                  <button
                    type="button"
                    onClick={() => void handleSmartAction('stop_adhan')}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-500/25 hover:bg-rose-500/35 border border-rose-300/45 text-[11px] font-bold text-rose-100"
                  >
                    <Square className="w-3 h-3" />
                    <span>{L('إيقاف الأذان', 'Arrêter l’Adhan', 'Stop Adhan')}</span>
                  </button>
                )}

                {liveAlertBanner.prayerKey &&
                  (liveAlertBanner.category === 'adhan' ||
                    liveAlertBanner.category === 'iqama' ||
                    liveAlertBanner.category === 'rescue') && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void handleSmartAction('mark_prayed', {
                            prayerKey: liveAlertBanner.prayerKey,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-[11px] font-bold text-emerald-100"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{L('صليتُ ✓', 'Priée ✓', 'Prayed ✓')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleSmartAction('snooze_prayer', {
                            prayerKey: liveAlertBanner.prayerKey,
                            minutes: notifSettings.snoozeDefaultMinutes,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400/20 hover:bg-amber-400/35 border border-amber-300/45 text-[11px] font-bold text-amber-100"
                      >
                        <Clock className="w-3 h-3" />
                        <span>
                          {L(
                            `غفوة ${notifSettings.snoozeDefaultMinutes || 5}د`,
                            `+${notifSettings.snoozeDefaultMinutes || 5}m`,
                            `Snooze ${notifSettings.snoozeDefaultMinutes || 5}m`
                          )}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSmartAction('open_athkar')}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-semibold text-white"
                      >
                        <span>{L('أذكار بعد الصلاة', 'Athkar post-prière', 'After-Prayer Athkar')}</span>
                      </button>
                    </>
                  )}

                {liveAlertBanner.category === 'fasting_intent' && (
                  <button
                    type="button"
                    onClick={() => void handleSmartAction('arm_fasting')}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-[11px] font-bold text-amber-100"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>
                      {L('سأصوم غداً (جدولة السحور) ✓', 'Je jeûnerai demain ✓', 'I’ll Fast Tomorrow ✓')}
                    </span>
                  </button>
                )}

                {(liveAlertBanner.category === 'habit_wird' ||
                  liveAlertBanner.category === 'jumuah' ||
                  liveAlertBanner.category === 'qadr') && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleSmartAction('open_quran', {
                        surahId: liveAlertBanner.category === 'jumuah' ? 18 : undefined,
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-300/45 text-[11px] font-bold text-indigo-100"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>{L('فتح المصحف', 'Ouvrir le Coran', 'Open Mushaf')}</span>
                  </button>
                )}

                {liveAlertBanner.category === 'athkar' && (
                  <button
                    type="button"
                    onClick={() => {
                      const cat: ThikrCategory = now.getHours() >= 14 ? 'evening' : 'morning';
                      setInitialAthkarCategory(cat);
                      setActiveSheet('khatmah');
                      setLiveAlertBanner(null);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-[11px] font-bold text-emerald-100"
                  >
                    <span>{L('قراءة الأذكار', 'Lire les Athkar', 'Open Athkar')}</span>
                  </button>
                )}
              </div>
            </LiquidGlassSurface>
          </m.div>
        )}
      </AnimatePresence>

      {/* Action Confirmation Toast */}
      <AnimatePresence>
        {actionToast && (
          <m.div
            key="action-toast"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed mobile-top-fixed inset-x-0 z-[80] flex justify-center px-3 pointer-events-none"
          >
            <div className="mishkah-liquid-pill pointer-events-auto px-4 py-2 rounded-full bg-emerald-950/75 border border-emerald-300/45 text-xs font-bold text-emerald-100 shadow-xl text-center">
              {actionToast}
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {/* Sacred Adhan Sanctuary Overlay (Muezzin + Repeat Behind Muezzin + Post-Adhan Dua + Prayed Log) */}
      <AnimatePresence>
        {showSanctuary && activeSheet === 'none' && (
          <m.div
            key="adhan-sanctuary"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            className="fixed mobile-bottom-fixed inset-x-0 z-40 flex justify-center px-3 pointer-events-none"
          >
            <LiquidGlassSurface
              radiusPx={28}
              layerOrder={3}
              className="pointer-events-auto w-full max-w-lg p-4 border border-amber-300/45 shadow-2xl space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-amber-400/20 border border-amber-300/45 flex items-center justify-center text-amber-200 shrink-0">
                    <Volume2 className={`w-4 h-4 ${audioOverlay.isAdhanPlaying ? 'animate-pulse' : ''}`} />
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-amber-100">
                      {L(
                        `دخل وقت صلاة ${getLocalizedPrayerName(activeSanctuaryPrayer, 'ar')}`,
                        `Heure de ${getLocalizedPrayerName(activeSanctuaryPrayer, 'fr')}`,
                        `Time for ${getLocalizedPrayerName(activeSanctuaryPrayer, 'en')}`
                      )}
                    </div>
                    <div className="text-[11px] text-white/75">
                      {getLocalizedMuezzin(
                        audioEngine.getMuezzinById(audioOverlay.currentMuezzinId || selectedMuezzinId),
                        locale
                      ).name}{' '}
                      ·{' '}
                      {L(
                        'ردِّد خلف المؤذن بهدوء',
                        'Répétez calmement après le Muezzin',
                        'Repeat quietly after the Muezzin'
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    releaseAutoPrayerDnd();
                    setAdhanSanctuaryDismissed(true);
                    setAdhanSanctuaryPrayer(null);
                  }}
                  aria-label={L('إغلاق', 'Fermer', 'Close')}
                  className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/75"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-3 rounded-2xl bg-black/30 border border-amber-200/20 space-y-1">
                <div className="text-[10px] font-bold text-amber-200">
                  {L('دعاء ما بعد الأذان:', 'Dou‘a après l’Adhan :', 'Dua After the Adhan:')}
                </div>
                <p dir="rtl" className="font-quran text-sm sm:text-base text-white/95 leading-relaxed">
                  اللَّهُمَّ رَبَّ هَٰذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {audioOverlay.isAdhanPlaying && (
                  <button
                    type="button"
                    onClick={() => audioEngine.stopAdhan()}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-500/25 hover:bg-rose-500/35 border border-rose-300/45 text-[11px] font-bold text-rose-100"
                  >
                    <Square className="w-3 h-3" />
                    <span>{L('إيقاف الأذان', 'Arrêter l’Adhan', 'Stop Adhan')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    releaseAutoPrayerDnd();
                    void handleCycleHomePrayer(activeSanctuaryPrayer, 'jamaah');
                    setAdhanSanctuaryDismissed(true);
                    setAdhanSanctuaryPrayer(null);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-[11px] font-bold text-emerald-100"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{L('صليتُ جماعة ✓', 'En groupe ✓', 'Prayed Jamaah ✓')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    releaseAutoPrayerDnd();
                    void handleCycleHomePrayer(activeSanctuaryPrayer, 'ontime');
                    setAdhanSanctuaryDismissed(true);
                    setAdhanSanctuaryPrayer(null);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-sky-500/25 hover:bg-sky-500/35 border border-sky-300/45 text-[11px] font-bold text-sky-100"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{L('في وقتها ✓', 'À l’heure ✓', 'On Time ✓')}</span>
                </button>
              </div>
            </LiquidGlassSurface>
          </m.div>
        )}
      </AnimatePresence>

      {/* Floating Focus Mode Exit & Khushu Meditation Timer */}
      {focusMode && (
        <>
          <div className="fixed mobile-top-fixed start-3 sm:start-4 z-40">
            <button
              type="button"
              onClick={toggleFocusMode}
              aria-label={t.header.exitFocus}
              className="mishkah-liquid-pill inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-full hover:bg-white/15 active:scale-95 border border-white/30 text-xs font-bold text-amber-100 shadow-lg transition touch-manipulation"
            >
              <Minimize2 className="w-3.5 h-3.5 text-amber-300" />
              <span>{t.header.exitFocus}</span>
            </button>
          </div>

          <div className="fixed mobile-bottom-fixed inset-x-0 z-40 flex justify-center px-3 pointer-events-none">
            <LiquidGlassSurface
              radiusPx={28}
              layerOrder={3}
              className="pointer-events-auto px-4 py-3 w-full max-w-md flex flex-col gap-2.5 border border-white/25"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Timer className="w-4 h-4 text-emerald-300 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-white">{t.khushuTimer.title}</div>
                    <div className="text-[10px] text-white/65">
                      {khushuDoneMsg
                        ? t.khushuTimer.completedToast
                        : khushuRunning
                          ? breathPhaseLabel
                          : t.khushuTimer.subtitle}
                    </div>
                  </div>
                </div>
                <div dir="ltr" className="font-mono text-lg font-extrabold text-amber-200 tabular-nums">
                  {formatCountdown(khushuRemainingSec * 1000)}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { mins: 10, label: L('١٠د ذكر', '10m Dhikr', '10m Dhikr') },
                      { mins: 15, label: L('١٥د تلاوة', '15m Coran', '15m Quran') },
                      { mins: 25, label: L('٢٥د قيام', '25m Qiyam', '25m Qiyam') },
                      { mins: 40, label: L('٤٠د تدبّر', '40m Médit.', '40m Study') },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.mins}
                      type="button"
                      onClick={() => {
                        setKhushuMinutes(preset.mins);
                        setKhushuRemainingSec(preset.mins * 60);
                        setKhushuRunning(false);
                        setKhushuDoneMsg(false);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                        khushuMinutes === preset.mins
                          ? 'bg-amber-400/25 border-amber-300/45 text-amber-100'
                          : 'bg-white/8 border-white/15 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (khushuRemainingSec <= 0) {
                        setKhushuRemainingSec(khushuMinutes * 60);
                      }
                      setKhushuDoneMsg(false);
                      setKhushuRunning((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/40 text-[11px] font-bold text-emerald-100 transition"
                  >
                    {khushuRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{khushuRunning ? t.khushuTimer.pause : t.khushuTimer.start}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setKhushuRunning(false);
                      setKhushuDoneMsg(false);
                      setKhushuRemainingSec(khushuMinutes * 60);
                    }}
                    aria-label={t.khushuTimer.reset}
                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => audioEngine.toggleSpatialSoundscape()}
                    title={t.khushuTimer.ambientToggle}
                    className={`p-1.5 rounded-full border transition ${
                      ambientPlaying
                        ? 'bg-emerald-400/25 border-emerald-300/45 text-emerald-100'
                        : 'bg-white/10 border-white/15 text-white/70 hover:bg-white/20'
                    }`}
                  >
                    <Waves className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </LiquidGlassSurface>
          </div>
        </>
      )}

      {/* Isolated Scrollable App Content (cards pass visibly behind the Liquid Glass dock) */}
      <div className="app-scroll-content mishkah-surface-adaptive">
      {/* Top Navigation & Primary App Shell */}
      <div className="mishkah-top-header-safe relative z-20 w-full max-w-5xl mx-auto px-2.5 sm:px-6 flex flex-col items-center gap-2">
        {/* iOS 18 / iOS 26 Dynamic Island Pro Live Prayer, Audio & Taptic Tasbih Capsule */}
        {!focusMode && mounted && (showIslandOverride ?? isIOSDevice) && (
          <IOSDynamicIslandBar
            schedule={schedule}
            mounted={mounted}
            isAudioPlaying={
              ambientPlaying || audioOverlay.isAdhanPlaying || audioOverlay.isQuranPlaying
            }
            isAdhanPlaying={audioOverlay.isAdhanPlaying}
            isQuranPlaying={audioOverlay.isQuranPlaying}
            activeQuranVerseKey={audioOverlay.activeQuranVerseKey}
            ambientPlaying={ambientPlaying}
            tasbihCount={tasbihCount}
            mosqueQuietActive={mosqueQuietActive}
            isCurrentPrayerLogged={
              ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(schedule.nextPrayer.key)
                ? todayPrayerLog.prayers[schedule.nextPrayer.key as FivePrayerKey] !== 'none'
                : false
            }
            nativeLiveUpdateActive={
              osConfig.liveUpdateEnabled && (notifSettings.samsung?.nowBarLivePill ?? true)
            }
            onIncrementTasbih={handleIncrementTasbih}
            onQuickLogPrayer={handleQuickLogPrayerIsland}
            onToggleMosqueQuiet={handleToggleMosqueQuiet30}
            onOpenQibla={handleOpenQibla}
            onOpenQuran={handleOpenQuran}
            onOpenIOSStudio={handleOpenIOSStudioFromIsland}
            onOpenMuezzin={handleOpenMuezzin}
            onOpenStandBy={handleOpenStandBy}
            liveAlert={islandLiveAlert}
            onSnoozeLiveAlert={liveAlertBanner ? handleSnoozeLiveAlertIsland : undefined}
            onDismissLiveAlert={handleDismissLiveAlertIsland}
          />
        )}

        {/* Top Floating Header Glass Bar — Uncluttered 2-Line Design + Expandable Control Studio */}
        {!focusMode && (
          <header className="w-full">
            <LiquidGlassSurface
              radiusPx={22}
              layerOrder={2}
              className="w-full px-3 sm:px-4 py-2 flex flex-col gap-2"
            >
              {/* Row 1: Spacious Brand Title + City Pill + Account + Language */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div
                      aria-hidden="true"
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl sm:rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-200 shrink-0 shadow-sm"
                    >
                      <MoonStar className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                    <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white whitespace-nowrap">
                      {effectiveBrandName}
                    </h1>
                    {siteControl?.seasonalBadgeText?.trim() && (
                      <span className="hidden xs:inline-flex items-center px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[10px] font-extrabold text-amber-100 whitespace-nowrap">
                        {siteControl.seasonalBadgeText.trim()}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 min-w-0 flex-1 sm:max-w-[240px]">
                    <button
                      type="button"
                      onClick={() => setActiveSheet('location')}
                      aria-label={t.header.locationAria}
                      className="inline-flex items-center justify-start gap-1.5 px-2.5 py-1 min-h-[34px] rounded-full bg-white/10 hover:bg-white/20 active:scale-95 border border-white/20 text-xs font-semibold text-white transition min-w-[78px] w-full touch-manipulation"
                    >
                      <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="truncate">{localizedCityName}</span>
                      {location.source === 'gps' && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                          title={
                            location.accuracyMeters
                              ? `GPS ±${location.accuracyMeters} m`
                              : 'GPS'
                          }
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleQuickGps()}
                      disabled={isLocatingQuick}
                      aria-label={t.header.quickGpsAria}
                      title={t.header.quickGpsAria}
                      className="w-8 h-8 rounded-full bg-emerald-500/20 hover:bg-emerald-500/35 active:scale-95 border border-emerald-300/40 flex items-center justify-center text-emerald-100 transition shrink-0 touch-manipulation"
                    >
                      {isLocatingQuick ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Crosshair className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Trailing Essential Anchors Only: Google Account, Lock (when PIN active) / Vault, Language */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveSheet('google')}
                    onPointerEnter={() => void loadGoogleAccountModal()}
                    aria-label={L('حساب جوجل والمزامنة السحابية', 'Compte Google & Sync', 'Google Account & Cloud Sync')}
                    title={L('تسجيل الدخول عبر جوجل والمزامنة المشفّرة', 'Connexion Google & Cloud', 'Google Sign-In & Cloud Sync')}
                    className={`relative h-8 rounded-full border inline-flex items-center justify-center gap-1.5 transition touch-manipulation ${
                      googleUser && !googleUser.isAnonymous
                        ? 'px-1.5 sm:px-2.5 bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-300/50 text-emerald-50'
                        : 'px-2 sm:px-2.5 bg-white/10 hover:bg-white/20 border-white/20 text-white/95'
                    }`}
                  >
                    {googleUser && !googleUser.isAnonymous ? (
                      <>
                        {googleUser.photoURL ? (
                          <img
                            src={googleUser.photoURL}
                            alt={googleUser.displayName}
                            referrerPolicy="no-referrer"
                            className="w-5 h-5 rounded-full object-cover border border-white/40 shrink-0"
                          />
                        ) : (
                          <span className="w-5 h-5 rounded-full bg-emerald-400/30 text-[10px] font-black flex items-center justify-center shrink-0">
                            {googleUser.displayName.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span className="hidden md:inline max-w-[78px] truncate text-[11px] font-bold">
                          {googleUser.displayName.split(' ')[0]}
                        </span>
                        <Cloud className="w-3 h-3 text-emerald-300 hidden sm:inline shrink-0" />
                      </>
                    ) : (
                      <>
                        <InlineGoogleMarkIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline text-[11px] font-bold">
                          {L('دخول', 'Google', 'Sign in')}
                        </span>
                      </>
                    )}
                  </button>

                  {isRamadanEditionActive && (
                    <button
                      type="button"
                      onClick={() => handleOpenRamadanHub('today')}
                      aria-label={L('استوديو نسخة رمضان الكبرى', 'Studio Édition Ramadan', 'Ramadan Mega Studio')}
                      title={L('استوديو نسخة رمضان الكبرى', 'Studio Édition Ramadan', 'Ramadan Mega Studio')}
                      className="h-8 px-2.5 rounded-full bg-gradient-to-r from-amber-500/30 to-yellow-400/20 hover:from-amber-500/40 hover:to-yellow-400/30 border border-amber-300/55 inline-flex items-center justify-center gap-1 text-amber-100 font-black text-[11px] transition touch-manipulation"
                    >
                      <MoonStar className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="hidden md:inline">{L('رمضان', 'Ramadan', 'Ramadan')}</span>
                    </button>
                  )}

                  {isAdminUser && (
                    <button
                      type="button"
                      onClick={() => setActiveSheet('admin')}
                      onPointerEnter={() => void loadAdminCommandCenterModal()}
                      aria-label={L('مركز القيادة الأعلى (Ctrl+Shift+A)', 'Centre de Commandement Admin', 'Sovereign Admin Command Center (Ctrl+Shift+A)')}
                      title={L('لوحة الأدمن المتقدمة (Ctrl+Shift+A)', 'Admin Command Center', 'Admin Command Center (Ctrl+Shift+A)')}
                      className="relative h-8 px-2 sm:px-2.5 rounded-full bg-gradient-to-r from-amber-500/25 to-emerald-500/20 hover:from-amber-500/35 hover:to-emerald-500/30 border border-amber-300/55 inline-flex items-center justify-center gap-1.5 text-amber-100 transition touch-manipulation shadow-[0_0_16px_rgba(251,191,36,0.22)]"
                    >
                      <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="hidden lg:inline text-[11px] font-black tracking-tight">
                        {L('القيادة', 'Admin', 'Admin')}
                      </span>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    </button>
                  )}

                  {securityConfig.pinEnabled && (
                    <button
                      type="button"
                      onClick={handleLockNow}
                      aria-label={L('قفل فوري سريع (Ctrl+Shift+L)', 'Verrouillage immédiat', 'Instant Panic Lock')}
                      title={L('قفل فوري سريع (Ctrl+Shift+L)', 'Verrouillage immédiat', 'Instant Panic Lock')}
                      className="w-8 h-8 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/45 inline-flex items-center justify-center text-rose-100 transition touch-manipulation"
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}

                  {/* Compact single cycle pill on mobile, full 6-language selector on tablet/desktop */}
                  <button
                    type="button"
                    onClick={() => {
                      const order: AppLocale[] = ['ar', 'en', 'fr', 'tr', 'id', 'ur'];
                      const next = order[(order.indexOf(locale) + 1) % order.length];
                      handleSelectLocale(next);
                    }}
                    aria-label={t.header.langSwitchAria}
                    className="sm:hidden h-8 min-w-[36px] px-2 rounded-full bg-black/35 hover:bg-black/50 border border-white/20 text-[11px] font-extrabold text-amber-100 inline-flex items-center justify-center transition touch-manipulation"
                  >
                    {locale === 'ar' ? 'ع' : locale === 'ur' ? 'اردو' : locale.toUpperCase()}
                  </button>

                  <div
                    role="group"
                    aria-label={t.header.langSwitchAria}
                    className="hidden sm:inline-flex items-center rounded-full bg-black/35 border border-white/20 p-0.5 text-[10px] font-bold shrink-0"
                  >
                    {(
                      [
                        { id: 'ar', label: 'ع' },
                        { id: 'en', label: 'EN' },
                        { id: 'fr', label: 'FR' },
                        { id: 'tr', label: 'TR' },
                        { id: 'id', label: 'ID' },
                        { id: 'ur', label: 'اردو' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectLocale(item.id as AppLocale)}
                        aria-pressed={locale === item.id}
                        className={`px-2 py-1 rounded-full transition touch-manipulation ${
                          locale === item.id
                            ? 'bg-amber-400/30 text-amber-100 border border-amber-300/45 shadow-sm'
                            : 'text-white/75 hover:text-white border border-transparent'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 2: Uncluttered Primary Control Bar (Search · AI · Alerts · Muezzin · Ambient · Tools Studio) */}
              <div className="grid grid-cols-3 sm:flex sm:flex-wrap sm:items-center sm:justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveSheet('spotlight')}
                  onPointerEnter={() => void loadSpotlightModal()}
                  aria-label={L('الباحث الشامل الفوري (Ctrl+K)', 'Recherche Globale (Ctrl+K)', 'Global Spotlight (Ctrl+K)')}
                  className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-bold border bg-white/10 hover:bg-white/20 active:scale-95 border-white/20 text-white transition touch-manipulation"
                >
                  <Search className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">{L('بحث', 'Chercher', 'Search')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSheet('ai')}
                  onPointerEnter={() => void loadSmartQuranSheet()}
                  aria-label={L('رفيق مِشكاة الذكي (Gemini AI)', 'Assistant IA Gemini', 'Mishkah Gemini AI')}
                  className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-extrabold border bg-gradient-to-r from-teal-500/25 to-amber-500/25 hover:from-teal-500/35 hover:to-amber-500/35 active:scale-95 border-amber-300/40 text-amber-50 transition touch-manipulation"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                  <span className="truncate">{L('المساعد', 'IA', 'AI')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSheet('alerts')}
                  aria-label={L('استوديو التنبيهات الذكية', 'Alertes intelligentes', 'Smart Alerts')}
                  className={`relative inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-bold border active:scale-95 transition touch-manipulation ${
                    mosqueQuietActive
                      ? 'bg-amber-500/25 border-amber-300/50 text-amber-100'
                      : notifSettings.enabled
                        ? 'bg-emerald-500/22 border-emerald-300/45 text-emerald-50'
                        : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                  }`}
                >
                  {mosqueQuietActive ? (
                    <BellOff className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                  ) : notifSettings.enabled ? (
                    <BellRing className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  ) : (
                    <Bell className="w-3.5 h-3.5 text-amber-200 shrink-0" />
                  )}
                  <span className="truncate">
                    {mosqueQuietActive
                      ? L('المسجد', 'Mosquée', 'Quiet')
                      : L('تنبيهات', 'Alertes', 'Alerts')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenMuezzin}
                  onPointerEnter={() => void loadMuezzinModal()}
                  aria-label={t.dock.muezzin}
                  className={`relative inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-bold border active:scale-95 transition touch-manipulation ${
                    audioOverlay.isAdhanPlaying || activeSheet === 'muezzin'
                      ? 'bg-amber-500/28 border-amber-300/55 text-amber-50'
                      : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">{t.dock.muezzin}</span>
                  {audioOverlay.isAdhanPlaying && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1 end-1.5 flex h-2 w-2"
                    >
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-300" />
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => audioEngine.toggleSpatialSoundscape()}
                  aria-label={t.header.ambientAria}
                  className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 min-h-[34px] rounded-full text-[11px] font-bold border active:scale-95 transition touch-manipulation ${
                    ambientPlaying
                      ? 'bg-emerald-400/28 border-emerald-300/50 text-emerald-50'
                      : 'bg-white/10 hover:bg-white/20 border-white/20 text-white'
                  }`}
                >
                  <Waves className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{L('سكينة', 'Son', 'Ambient')}</span>
                </button>

                <HeaderToolsControl
                  activeSheetKey={activeSheet}
                  themeMode={themeMode}
                  onToggleThemeMode={handleToggleThemeMode}
                  glassMode={glassMode}
                  onToggleGlassMode={toggleGlassMode}
                  liteMode={liteMode}
                  onToggleLiteMode={toggleLiteMode}
                  gpuTitle={`GPU: ${gpuProfile.gpuTier} | ${gpuProfile.rendererName}`}
                  foldablePosture={foldable.activePosture}
                  foldablePreference={foldable.preference}
                  onCycleFoldableMode={handleCycleFoldableMode}
                  screenProfileLabel={L(
                    screenIntel.profileLabelAr,
                    screenIntel.profileLabelFr,
                    screenIntel.profileLabelEn
                  )}
                  isTvMode={screenIntel.isTvMode}
                  onToggleTvMode={screenIntel.toggleTvMode}
                  highContrastGlass={securityConfig.highContrastGlass}
                  onToggleHighContrast={handleToggleHighContrast}
                  securityActive={
                    securityConfig.pinEnabled ||
                    securityConfig.androidFlagSecure ||
                    securityConfig.privacyBlurSensitive
                  }
                  pinEnabled={securityConfig.pinEnabled}
                  hasLiveUpdateBadge={hasLiveUpdateBadge}
                  isNativeCapacitor={isCapacitorNative()}
                  mounted={mounted}
                  backdropLabel={t.header.backdropLabel}
                  focusLabel={t.header.focusLabel}
                  onOpenBackdrop={handleOpenBackdropSheet}
                  onOpenNight={handleOpenNightSheet}
                  onToggleFocusMode={toggleFocusMode}
                  onOpenSecurity={handleOpenSecuritySheet}
                  onOpenUpdates={handleOpenUpdatesSheet}
                  onPreloadUpdates={handlePreloadUpdates}
                  onOpenIosStudio={handleOpenIosStudioSheet}
                  onReplayWelcome={handleReplayWelcome}
                  L={L}
                />
              </div>
            </LiquidGlassSurface>
          </header>
        )}
      </div>

      {/* Main Content Foreground Hero Stage */}
      <div
        className={`relative z-10 flex-1 w-full mx-auto px-2.5 sm:px-6 pt-1 sm:pt-2 pb-2 flex flex-col items-center justify-start gap-1.5 sm:gap-2.5 ${
          foldable.isDualBook
            ? 'max-w-6xl'
            : foldable.isCoverCompact
              ? 'max-w-md'
              : screenIntel.isDesktopWide
                ? 'max-w-6xl'
                : 'max-w-5xl'
        }`}
      >

        {/* Travel & Qasr Distance Banner (> 82km from home) */}
        {!focusMode && travelBanner && (
          <LiquidGlassSurface
            radiusPx={20}
            layerOrder={2}
            className="w-full max-w-3xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border border-sky-300/35"
          >
            <div className="flex items-center gap-2 text-xs text-sky-100">
              <Plane className="w-4 h-4 text-sky-300 shrink-0" />
              <span>
                {L(
                  `أنت على بُعد ${travelBanner.distanceKm} كم من ${travelBanner.homeCity} — تُشرع رخصة القصر والجمع للمسافر، وتم ضبط المواقيت لـ ${travelBanner.currentCity}.`,
                  `Vous êtes à ${travelBanner.distanceKm} km de ${travelBanner.homeCity} — prière abrégée (Qasr) permise ; horaires ajustés pour ${travelBanner.currentCity}.`,
                  `You are ${travelBanner.distanceKm} km from ${travelBanner.homeCity} — Traveler’s Qasr applies; times synced to ${travelBanner.currentCity}.`
                )}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  void updateHabitProfile({
                    homeCoords: {
                      latitude: location.latitude,
                      longitude: location.longitude,
                      cityAr: location.cityAr,
                    },
                  }).then(setHabitProfile);
                  setTravelBanner(null);
                }}
                className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-white"
              >
                {L('اجعلها مدينتي الأساسية', 'Définir comme domicile', 'Set as Home')}
              </button>
              <button
                type="button"
                onClick={() => setTravelBanner(null)}
                aria-label="Dismiss"
                className="p-1 rounded-full bg-white/10 text-white/70 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </LiquidGlassSurface>
        )}

        {/* Foldable-Aware Primary Stage (Standard | Dual-Book Hinge Split | Flex 90° Tabletop | Cover Compact) */}
        <div
          className={`w-full my-auto ${
            foldable.isDualBook
              ? 'foldable-book-grid'
              : foldable.isFlexTabletop
                ? 'foldable-flex-split'
                : 'flex flex-col items-center gap-1.5 sm:gap-2.5'
          }`}
        >
          {/* Pane 1 / Upper Flex Screen: Whisper Strip & Liquid Glass Horizon Lens */}
          <div
            className={`w-full flex flex-col items-center justify-center gap-1.5 sm:gap-2 min-w-0 ${
              foldable.isFlexTabletop ? 'pb-2 border-b border-white/15' : ''
            }`}
          >
        {/* Occasion & Sunnah Times Whisper Strip */}
        {!focusMode && !foldable.isCoverCompact && (
          <div className="w-full flex flex-wrap items-center justify-center gap-2">
            {localizedPrimaryOccasion && (
              <LiquidGlassSurface
                radiusPx={999}
                layerOrder={1}
                className="px-3.5 py-1.5 inline-flex items-center gap-2 text-xs text-amber-100"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="font-bold">{localizedPrimaryOccasion.badge}</span>
                <span className="hidden sm:inline text-white/75">
                  — {localizedPrimaryOccasion.description}
                </span>
              </LiquidGlassSurface>
            )}

            <button
              type="button"
              onClick={() => setActiveSheet('night')}
              className="max-w-full text-start cursor-pointer"
            >
              <LiquidGlassSurface
                radiusPx={24}
                layerOrder={1}
                className="rounded-2xl sm:rounded-full px-3 py-1.5 inline-flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-[11px] text-white/85 hover:bg-white/15 transition"
              >
                <span>
                  {t.whisper.lastThird}:{' '}
                  <strong className="font-mono text-emerald-200" dir="ltr">
                    {mounted
                      ? formatClockAr(
                          schedule.sunnah.lastThirdOfTheNight,
                          schedule.coordinates.timeZone
                        )
                      : '--:--'}
                  </strong>
                </span>
                <span className="text-white/25">|</span>
                <span>
                  {t.whisper.crescent}:{' '}
                  <strong className="font-mono text-amber-200" dir="ltr">
                    {mounted ? `${schedule.moon.illuminationPct}%` : '--%'}
                  </strong>
                </span>
                <span className="text-white/25">|</span>
                <span>
                  {t.whisper.qibla}:{' '}
                  <strong className="font-mono text-amber-200" dir="ltr">
                    {mounted ? `${schedule.qiblaBearing}°` : '--°'}
                  </strong>
                </span>
                <span className="hidden sm:inline text-white/25">|</span>
                <span className="hidden sm:inline text-white/75">
                  {t.whisper.kaaba}: {formatLocalizedNumber(kaabaDistanceKm, locale)} {t.whisper.km}
                </span>
                <span className="hidden md:inline text-white/25">|</span>
                <span className="hidden md:inline text-white/70">
                  {t.whisper.offline}: {formatLocalizedNumber(cachedDaysCount, locale)} {t.whisper.days}
                </span>
              </LiquidGlassSurface>
            </button>
          </div>
        )}

        {/* Centerpiece: Fluid Horizon Lens (True Optical WebGL / CSS Liquid Glass + Tasbih Ripples) */}
        <FluidHorizonLens
          schedule={schedule}
          mounted={mounted}
          tasbihCount={tasbihCount}
          dailyTasbihTotal={dailyTasbihTotal}
          customPhrases={effectiveCustomAdhkar}
          externalPhraseSelection={externalPhraseSelection}
          onIncrementTasbih={handleIncrementTasbih}
          onResetTasbih={handleResetTasbih}
          onTasbihProgressChange={handleTasbihProgressChange}
          compactCover={foldable.isCoverCompact}
        />

        {!focusMode && foldable.isDualBook && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] font-bold text-amber-100/90">
            <Columns2 className="w-3 h-3 text-amber-300" />
            <span>
              {L(
                'وضع الكتاب المزدوج · محاذٍ لمفصل الشاشة',
                'Mode Livre Pliable · Charnière protégée',
                'Dual-Book Spread · Hinge-Safe Split'
              )}
            </span>
          </div>
        )}
          </div>

          {/* Pane 2 / Lower Flex Touch Deck: Flex Controls, Prayer Strip, Daily Ayah & Portals */}
          <div className="w-full flex flex-col items-center justify-center gap-1.5 sm:gap-2.5 min-w-0">
        {!focusMode && foldable.isFlexTabletop && (
          <LiquidGlassSurface
            radiusPx={24}
            layerOrder={1}
            className="w-full max-w-3xl px-3.5 py-2.5 border border-amber-300/35 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="text-xs">
                <div className="font-extrabold text-amber-100">
                  {L('لوحة التحكم السفلية (Flex 90°)', 'Deck Tactile Flex 90°', 'Flex 90° Lower Touch Deck')}
                </div>
                <div className="text-[10px] text-white/75">
                  {L(
                    'الشاشة العليا للعدسة والآيات · السفلية للتسبيح والمواقيت',
                    'Écran haut : lentille · Bas : contrôles rapides',
                    'Upper display: Lens · Lower deck: Touch controls'
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleIncrementTasbih}
                className="px-4 py-2 rounded-2xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/50 text-xs font-extrabold text-emerald-50 active:scale-95 transition touch-manipulation"
              >
                {L('تسبيح +١', 'Tasbih +1', 'Tasbih +1')}
              </button>
              <button
                type="button"
                onClick={handleOpenQibla}
                className="px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white active:scale-95 transition touch-manipulation"
              >
                {L('القبلة', 'Qibla', 'Qibla')}
              </button>
              <button
                type="button"
                onClick={handleOpenQuran}
                className="px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white active:scale-95 transition touch-manipulation"
              >
                {L('المصحف', 'Coran', 'Quran')}
              </button>
            </div>
          </LiquidGlassSurface>
        )}

        {/* Interactive Daily Prayer Times & Quick Completion Glass Strip */}
        {!focusMode && (
          <section className="w-full max-w-3xl space-y-1.5">
            {mounted && location.source === 'preset' && !gpsPrecisionPromptDismissed && (
              <div className="mishkah-liquid-pill flex items-center justify-between gap-2 px-3 py-1.5 rounded-full bg-emerald-950/55 border border-emerald-300/35 text-[11px] text-emerald-100">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Crosshair className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span className="truncate">
                    {L(
                      `المواقيت مضبوطة حاليًا لمركز ${localizedCityName} — فعّل GPS لدقة مسجد حيك بالثانية`,
                      `Horaires calés sur le centre de ${localizedCityName} — activez le GPS pour une précision exacte`,
                      `Synced to central ${localizedCityName} — tap GPS for exact neighborhood precision`
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleQuickGps()}
                    disabled={isLocatingQuick}
                    className="px-2.5 py-0.5 rounded-full bg-emerald-400/25 hover:bg-emerald-400/35 border border-emerald-300/50 font-extrabold text-emerald-50 transition"
                  >
                    {isLocatingQuick ? '...' : L('تحديد GPS الآن', 'GPS Exact', 'Lock GPS')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setGpsPrecisionPromptDismissed(true)}
                    aria-label="Dismiss"
                    className="p-0.5 text-white/60 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {/* Ramadan Home Command Banner (lazy-loaded & rendered ONLY when activated in Admin Panel) */}
            {isRamadanEditionActive && !focusMode && (
              <RamadanHomeBanner
                schedule={schedule}
                ramadanState={ramadanState}
                isAdminPreviewOnly={isAdminRamadanPreviewOnly}
                onOpenHub={handleOpenRamadanHub}
                onQuickOpenQuran={handleOpenQuran}
                onQuickHydrate={handleRamadanQuickHydrate}
              />
            )}

            {/* Compact Prayer Tracker Progress + Active Iqama Countdown */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px]">
              <div className="mishkah-liquid-pill inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-white/90">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>
                  {L(
                    `صلوات اليوم: ${formatLocalizedNumber(completedTodayPrayersCount, locale)} / ٥`,
                    `Prières du jour : ${completedTodayPrayersCount} / 5`,
                    `Today’s Prayers: ${completedTodayPrayersCount} / 5`
                  )}
                </span>
                <span className="w-14 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <span
                    className="block h-full bg-emerald-400 transition-all duration-300"
                    style={{ width: `${(completedTodayPrayersCount / 5) * 100}%` }}
                  />
                </span>
              </div>

              {activeIqamaWindow && (
                <span className="mishkah-liquid-pill inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-400/20 border border-amber-300/45 text-amber-100 font-bold animate-pulse">
                  <span>
                    {L(
                      `إقامة ${getLocalizedPrayerName(activeIqamaWindow.prayerKey, 'ar')} خلال ${formatLocalizedNumber(activeIqamaWindow.remainingMin, 'ar')} د`,
                      `Iqamah ${getLocalizedPrayerName(activeIqamaWindow.prayerKey, 'fr')} dans ${activeIqamaWindow.remainingMin}m`,
                      `${getLocalizedPrayerName(activeIqamaWindow.prayerKey, 'en')} Iqamah in ${activeIqamaWindow.remainingMin}m`
                    )}
                  </span>
                </span>
              )}
            </div>

            {(isAdminUser || siteControl?.showPrayerStrip !== false) && memoizedPrayerCardsGrid}

            {/* Collapsible Daily Circadian Ayah & Spiritual Reflection Card */}
            {(isAdminUser || siteControl?.showDailyReflection !== false) && memoizedDailyAyahCard}

            {effectiveFooterNotice && (
              <div className="px-3.5 py-2 rounded-2xl bg-white/[0.06] border border-white/15 text-center text-[11px] font-semibold text-amber-100/90">
                {effectiveFooterNotice}
              </div>
            )}
          </section>
        )}

        {/* Mishkah Quick Sanctuary Launchpad Strip */}
        {!focusMode && !foldable.isCoverCompact && memoizedQuickPortalsStrip}
          </div>
        </div>
      </div>

      {/* Floating Audio Mini-Controller Pill when Audio plays and modals are closed */}
      {!focusMode &&
        activeSheet === 'none' &&
        (ambientPlaying ||
          audioOverlay.isAdhanPlaying ||
          audioOverlay.isQuranPlaying) && (
          <div className="relative z-30 w-full flex justify-center px-3 pt-1">
            <LiquidGlassSurface
              radiusPx={999}
              layerOrder={2}
              className="px-3.5 py-1.5 inline-flex flex-col gap-1 text-xs max-w-full"
            >
              <div className="inline-flex items-center gap-2.5 flex-wrap justify-center">
                <button
                  type="button"
                  onClick={() => {
                    if (audioOverlay.isQuranPlaying) handleOpenQuran();
                    else if (audioOverlay.isAdhanPlaying) handleOpenMuezzin();
                  }}
                  className="inline-flex items-center gap-1.5 text-emerald-200 font-bold hover:text-emerald-100 transition truncate max-w-[230px] sm:max-w-xs"
                >
                  <Waves className="w-3.5 h-3.5 animate-pulse shrink-0" />
                  <span className="truncate">
                    {audioOverlay.isAdhanPlaying
                      ? `${t.audioPill.adhanOf} ${getLocalizedMuezzin(audioEngine.getMuezzinById(audioOverlay.currentMuezzinId), locale).name}`
                      : audioOverlay.isQuranPlaying
                        ? `${audioOverlay.activeSurahLabel || t.audioPill.quranRecitation} (${audioOverlay.activeQuranVerseKey || ''})`
                        : t.audioPill.ambientActive}
                  </span>
                </button>

                {audioOverlay.sleepTimerMode !== 'off' && (
                  <span className="px-2 py-0.5 rounded-full bg-violet-500/25 border border-violet-300/35 text-[10px] font-mono text-violet-100">
                    🌙{' '}
                    {audioOverlay.sleepTimerMode === 'end-of-surah'
                      ? L('نهاية السورة', 'Fin', 'End')
                      : `${Math.ceil((audioOverlay.sleepTimerRemainingSec ?? 60) / 60)}m`}
                  </span>
                )}

                {audioOverlay.isQuranPlaying && (
                  <div className="inline-flex items-center gap-1" dir="ltr">
                    <button
                      type="button"
                      onClick={() => audioEngine.skipPrevQuranAyah()}
                      aria-label={L('الآية السابقة', 'Précédent', 'Previous Ayah')}
                      className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white/85"
                    >
                      <SkipBack className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => audioEngine.skipNextQuranAyah()}
                      aria-label={L('الآية التالية', 'Suivant', 'Next Ayah')}
                      className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white/85"
                    >
                      <SkipForward className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => audioEngine.stopAllAudio()}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/35 text-[11px] font-bold text-rose-100 transition"
                >
                  <Square className="w-3 h-3" />
                  <span>{t.audioPill.stop}</span>
                </button>
              </div>

              {audioOverlay.isQuranPlaying && (
                <div className="h-[2px] w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-300 via-amber-300 to-emerald-400 transition-all duration-150"
                    style={{
                      width: `${Math.max(4, Math.round(audioOverlay.quranProgress * 100))}%`,
                    }}
                  />
                </div>
              )}
            </LiquidGlassSurface>
          </div>
        )}
      </div>{/* End .app-scroll-content */}

      {/* Keep-Alive Zero-Lag Instant Sheets & Modals (mounted once on first visit, toggled in <0.5ms via GPU/display) */}
      {(visitedSheets.has('muezzin') || activeSheet === 'muezzin') && (
        <MuezzinModal
          open={activeSheet === 'muezzin'}
          onClose={handleCloseSheet}
          schedule={modalSchedule}
          selectedMuezzinId={selectedMuezzinId}
          onSelectMuezzin={handleSelectMuezzin}
          isFajrAdhan={isFajrAdhan}
          onToggleFajrAdhan={handleToggleFajrAdhan}
          preAdhanAlert={preAdhanAlert}
          onTogglePreAdhanAlert={handleTogglePreAdhanAlert}
          method={method}
          onChangeMethod={handleChangeMethod}
          madhab={madhab}
          onChangeMadhab={handleChangeMadhab}
          highLatitudeRule={highLatitudeRule}
          onChangeHighLatitudeRule={handleChangeHighLatitudeRule}
          adjustments={prayerAdjustments}
          onChangeAdjustments={handleChangeAdjustments}
          precisionConfig={precisionConfig}
          onChangePrecisionConfig={handleChangePrecisionConfig}
          hijriOffsetDays={hijriOffsetDays}
          onChangeHijriOffsetDays={handleChangeHijriOffsetDays}
          phaseOverride={phaseOverride}
          onChangePhaseOverride={setPhaseOverride}
          notificationSettings={notifSettings}
          onUpdateNotificationSettings={persistNotifSettings}
          onOpenSmartAlerts={handleOpenSmartAlertsFromMuezzin}
          onPreviewAdhanCeremony={() => {
            window.dispatchEvent(new CustomEvent('mishkah-preview-adhan-wake'));
          }}
        />
      )}

      {(visitedSheets.has('alerts') || activeSheet === 'alerts') && (
        <SmartNotificationsModal
          open={activeSheet === 'alerts'}
          onClose={handleCloseSheet}
          schedule={modalSchedule}
          settings={notifSettings}
          onChangeSettings={persistNotifSettings}
          habitProfile={habitProfile}
          onToggleMosqueQuiet={handleToggleMosqueQuietCb}
          onBackupRestored={handleAlertsBackupRestored}
          onOpenIOSSafariStudio={handleOpenIOSFromAlerts}
          onPreviewEdgeLighting={handlePreviewEdgeLightingCb}
          showIslandCapsule={showIslandOverride ?? isIOSDevice}
          onToggleIslandCapsule={handleToggleIslandCapsuleCb}
          liveUpdateEnabled={osConfig.liveUpdateEnabled}
          onToggleLiveUpdate={handleToggleLiveUpdateCb}
          onPreviewAdhanCeremony={() => {
            window.dispatchEvent(new CustomEvent('mishkah-preview-adhan-wake'));
          }}
        />
      )}

      {(visitedSheets.has('quran_hub') ||
        activeSheet === 'quran' ||
        activeSheet === 'hifz' ||
        activeSheet === 'khatmah' ||
        activeSheet === 'ai') && (
        <SmartQuranSheet
          open={
            activeSheet === 'quran' ||
            activeSheet === 'hifz' ||
            activeSheet === 'khatmah' ||
            activeSheet === 'ai'
          }
          initialTab={
            activeSheet === 'quran' ||
            activeSheet === 'hifz' ||
            activeSheet === 'khatmah' ||
            activeSheet === 'ai'
              ? activeSheet
              : lastQuranTabRef.current
          }
          initialSurahId={initialSurahId}
          initialAyah={initialAyahNumber}
          initialJuz={selectedJuzForMushaf}
          initialAthkarCategory={initialAthkarCategory}
          onClose={handleCloseSheet}
        />
      )}

      {(visitedSheets.has('sunnah_manasik') || activeSheet === 'sunnah_manasik') && (
        <SunnahAndManasikModal
          open={activeSheet === 'sunnah_manasik'}
          initialTab={sunnahInitialTab}
          onClose={handleCloseSheet}
        />
      )}

      {(visitedSheets.has('insights_legacy') || activeSheet === 'insights_legacy') && (
        <InsightsAndLegacyModal
          open={activeSheet === 'insights_legacy'}
          initialTab={insightsInitialTab}
          privacyBlurSensitive={securityConfig.privacyBlurSensitive || isDecoySession}
          isDecoySession={isDecoySession}
          onClose={handleCloseSheet}
          onOpenSurahInMushaf={handleOpenSurahFromInsights}
        />
      )}

      {(visitedSheets.has('sakinah_sanctuary') || activeSheet === 'sakinah_sanctuary') && (
        <SakinahSanctuaryModal
          open={activeSheet === 'sakinah_sanctuary'}
          initialTab={sakinahInitialTab}
          onClose={handleCloseSheet}
        />
      )}

      {(visitedSheets.has('dua_wird_academy') || activeSheet === 'dua_wird_academy') && (
        <DuaWirdAcademyModal
          open={activeSheet === 'dua_wird_academy'}
          initialTab={duaAcademyInitialTab}
          onClose={handleCloseSheet}
          onOpenCardStudioWithText={handleOpenCardStudioWithText}
        />
      )}

      {(visitedSheets.has('studio_journal_cosmic') || activeSheet === 'studio_journal_cosmic') && (
        <StudioJournalCosmicModal
          open={activeSheet === 'studio_journal_cosmic'}
          initialTab={studioCosmicInitialTab}
          initialStudioText={studioSeedText}
          initialStudioSource={studioSeedSource}
          privacyBlurSensitive={securityConfig.privacyBlurSensitive || isDecoySession}
          isDecoySession={isDecoySession}
          onClose={handleCloseSheet}
        />
      )}

      {activeSheet === 'spotlight' && (
        <SpotlightModal
          open
          onClose={handleCloseSheet}
          onExecuteTarget={handleExecuteSpotlight}
        />
      )}

      {(visitedSheets.has('qibla') || activeSheet === 'qibla') && (
        <ARQiblaCompass
          open={activeSheet === 'qibla'}
          onClose={handleCloseSheet}
          schedule={modalSchedule}
        />
      )}

      {(visitedSheets.has('backdrop') || activeSheet === 'backdrop') && (
        <BackdropCustomizerModal open={activeSheet === 'backdrop'} onClose={handleCloseSheet} />
      )}

      {(visitedSheets.has('worship') || activeSheet === 'worship') && (
        <WorshipCompanionModal
          open={activeSheet === 'worship'}
          initialTab={worshipInitialTab}
          onClose={handleCloseSheet}
          onCustomAdhkarChanged={setCustomAdhkar}
          privacyBlurSensitive={securityConfig.privacyBlurSensitive || isDecoySession}
          isDecoySession={isDecoySession}
          hijriOffsetDays={hijriOffsetDays}
          onActivateTasbihPhrase={handleActivateTasbihCb}
          isFastingToday={isFastingToday}
          onToggleFastingToday={handleToggleFastingCb}
          onTodayPrayerLogChanged={setTodayPrayerLog}
        />
      )}

      {(visitedSheets.has('night') || activeSheet === 'night') && (
        <NightAndHijriModal
          open={activeSheet === 'night'}
          onClose={handleCloseSheet}
          schedule={modalSchedule}
          hijriOffsetDays={hijriOffsetDays}
        />
      )}

      {(visitedSheets.has('location') || activeSheet === 'location') && (
        <LocationManagerModal
          open={activeSheet === 'location'}
          onClose={handleCloseSheet}
          location={location}
          onApplyLocation={handleApplyLocation}
          autoSyncMethod={autoSyncMethod}
          onToggleAutoSyncMethod={handleToggleAutoSyncMethod}
          currentMethod={method}
        />
      )}

      {(visitedSheets.has('security') || activeSheet === 'security') && (
        <SecurityVaultModal
          open={activeSheet === 'security'}
          onClose={handleCloseSheet}
          securityConfig={securityConfig}
          onUpdateSecurityConfig={persistSecurityConfig}
          osConfig={osConfig}
          onUpdateOSConfig={persistOSConfig}
          onLockNow={handleLockNow}
          onBackupRestored={handleVaultBackupRestored}
          onOpenIOSSafariStudio={handleOpenIOSFromSecurity}
          isDecoySession={isDecoySession}
        />
      )}

      {(visitedSheets.has('ios') || activeSheet === 'ios') && (
        <IOSSafariCompanionModal
          open={activeSheet === 'ios'}
          onClose={handleCloseSheet}
          schedule={modalSchedule}
          hijriOffsetDays={hijriOffsetDays}
          initialTab={iosStudioInitialTab}
          onOpenStandBy={handleOpenStandBy}
          showIslandCapsule={showIslandOverride ?? isIOSDevice}
          onToggleIslandCapsule={handleToggleIslandCapsuleCb}
          liveUpdateEnabled={osConfig.liveUpdateEnabled}
          onToggleLiveUpdate={handleToggleLiveUpdateCb}
        />
      )}

      {activeSheet === 'standby' && (
        <IOSStandByOverlay
          open
          onClose={handleCloseSheet}
          schedule={schedule}
          hijriOffsetDays={hijriOffsetDays}
          tasbihCount={tasbihCount}
          onIncrementTasbih={handleIncrementTasbih}
          onResetTasbih={handleResetTasbih}
          onOpenQuran={handleOpenQuran}
          onOpenQibla={handleOpenQibla}
        />
      )}

      {mounted && screenIntel.isTvMode && (
        <MishkahTVShell
          schedule={schedule}
          intelligence={screenIntel}
          onChangeScreenPreference={screenIntel.setPreference}
          onTriggerTestAdhan={() => {
            const activeMuezzin =
              MUEZZINS.find((m) => m.id === selectedMuezzinId) ?? MUEZZINS[0];
            if (activeMuezzin) {
              void audioEngine.playMuezzinPreview(activeMuezzin, false, false);
            }
          }}
        />
      )}

      {(visitedSheets.has('google') || activeSheet === 'google') && (
        <GoogleAccountModal
          open={activeSheet === 'google'}
          onClose={handleCloseSheet}
          googleUser={googleUser}
          onUserChanged={setGoogleUser}
          onSyncNow={syncGoogleProfileNow}
          onApplyCloudPreferences={handleApplyCloudPreferences}
          onVaultRestored={handleVaultBackupRestored}
          lastSyncedAtMs={lastCloudSyncMs}
          isAdminUser={isAdminUser}
          onOpenAdminCenter={handleOpenAdminCenter}
        />
      )}

      {activeSheet === 'admin' && (
        <AdminCommandCenterModal
          open
          onClose={handleCloseSheet}
          googleUser={googleUser}
          onUserChanged={setGoogleUser}
          onConfigUpdated={handleAdminConfigUpdated}
          themeMode={themeMode}
          onToggleThemeMode={handleToggleThemeMode}
          adminRamadanPreview={adminRamadanPreview}
          onToggleAdminRamadanPreview={handleToggleAdminRamadanPreview}
        />
      )}

      {isRamadanEditionActive && activeSheet === 'ramadan' && (
        <RamadanMegaHubModal
          open
          onClose={handleCloseSheet}
          initialTab={ramadanHubTab}
          schedule={schedule}
          location={{
            latitude: location.latitude,
            longitude: location.longitude,
            altitudeMeters: location.altitudeMeters,
            cityAr: location.cityAr,
            timeZone: location.timeZone,
          }}
          method={method}
          madhab={madhab}
          highLatitudeRule={resolvedHighLatRule}
          prayerAdjustments={prayerAdjustments}
          precisionConfig={precisionConfig}
          ramadanState={ramadanState}
          onUpdateRamadanState={handleUpdateRamadanState}
          onOpenQuran={handleOpenQuran}
          isAdminPreviewOnly={isAdminRamadanPreviewOnly}
          onPreviewIftarMoment={() => {
            setActiveSheet('none');
            setPreviewIftarMoment(true);
          }}
        />
      )}

      {isRamadanEditionActive && !isPinScreenVisible && (
        <RamadanIftarMomentOverlay
          schedule={schedule}
          ramadanState={ramadanState}
          forcePreview={previewIftarMoment}
          onClosePreview={() => setPreviewIftarMoment(false)}
          onOpenHub={handleOpenRamadanHub}
          onQuickHydrate={handleRamadanQuickHydrate}
          onMarkTodayFasted={handleRamadanMarkTodayFasted}
        />
      )}

      {mounted &&
        isCapacitorNative() &&
        (visitedSheets.has('updates') ||
          activeSheet === 'updates' ||
          liveUpdateState.isMandatory) && (
        <LiveUpdateModal
          open={activeSheet === 'updates' || liveUpdateState.isMandatory}
          onClose={handleCloseSheet}
          updateState={liveUpdateState}
        />
      )}
        </>
      )}

      {/* Global Admin Broadcast Overlay (lazy-loaded ONLY when broadcastEnabled is true!) */}
      {mounted && globalAdminConfig.broadcastEnabled && (
        <GlobalBroadcastOverlay
          config={globalAdminConfig}
          isAdminUser={isAdminUser}
          isAuthenticated={Boolean(googleUser)}
          isAnonymous={Boolean(googleUser?.isAnonymous)}
          platform={getNativePlatform()}
          isPinScreenVisible={isPinScreenVisible}
          onOpenSheet={handleOpenSheetById}
          sessionResetKey={broadcastSessionKey}
        />
      )}

      {/* Advanced Maintenance Policy & Minimum Version Gate (lazy-loaded ONLY when active/configured!) */}
      {mounted &&
        (globalAdminConfig.maintenanceMode ||
          Boolean(globalAdminConfig.maintenanceScheduledStartAt) ||
          globalAdminConfig.minVersionEnforceMode !== 'off') && (
        <MaintenanceGateOverlay
          config={globalAdminConfig}
          isAdminUser={isAdminUser}
          userEmail={googleUser?.email}
          isAnonymous={Boolean(googleUser?.isAnonymous)}
          platform={getNativePlatform()}
          offlineBypassAccepted={offlineBypassAccepted}
          onAcceptOfflineBypass={handleAcceptOfflineBypass}
          onRefreshStatus={handleRefreshAdminStatus}
          onOpenUpdatesSheet={handleOpenUpdatesFromGate}
        />
      )}

      {/* Floating Non-Intrusive Live Update Banner Pill (Native Android APK only — Web updates automatically) */}
      {mounted &&
        isCapacitorNative() &&
        hasLiveUpdateBadge &&
        (isAdminUser || globalAdminConfig.featureFlags.autoUpdatesEnabled) &&
        !liveUpdateState.isDismissedForSession &&
        !liveUpdateState.isMandatory &&
        activeSheet !== 'updates' &&
        !isPinScreenVisible && (
          <div className="fixed bottom-[86px] sm:bottom-24 inset-x-0 z-[74] flex justify-center px-3 pointer-events-none">
            <m.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              className={`mishkah-liquid-pill pointer-events-auto max-w-md w-full rounded-full border px-3 py-2 flex items-center justify-between gap-2.5 ${
                themeMode === 'light'
                  ? 'mishkah-surface-adaptive bg-white/94 border-amber-500/45 shadow-[0_12px_36px_rgba(15,23,42,0.16)]'
                  : 'bg-slate-950/92 border-amber-300/45 shadow-[0_12px_36px_rgba(0,0,0,0.55)]'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveSheet('updates')}
                className="flex items-center gap-2 min-w-0 text-start flex-1"
              >
                <span className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-400/35 to-emerald-400/30 border border-amber-300/50 flex items-center justify-center text-amber-100 shrink-0">
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-black text-amber-50 truncate">
                    {liveUpdateState.remoteRelease
                      ? L(
                          `تحديث مِشكاة v${liveUpdateState.remoteRelease.version} متاح الآن`,
                          `Mishkah v${liveUpdateState.remoteRelease.version} disponible`,
                          `Mishkah v${liveUpdateState.remoteRelease.version} is available`
                        )
                      : L(
                          'تحديث فوري جديد جاهز للتطبيق',
                          'Nouvelle mise à jour prête',
                          'New live update ready to apply'
                        )}
                  </div>
                  <div className="text-[10px] text-white/65 truncate">
                    {L('اضغط لعرض التفاصيل أو التحديث الفوري', 'Touchez pour mettre à jour', 'Tap to inspect or update now')}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (liveUpdateState.platform === 'web-pwa' && liveUpdateState.swUpdateReady) {
                      void liveUpdateEngine.applyWebUpdate();
                    } else {
                      setActiveSheet('updates');
                    }
                  }}
                  className="px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400/35 to-emerald-400/35 hover:from-amber-400/45 hover:to-emerald-400/45 border border-amber-300/50 text-[10px] font-black text-amber-50 transition"
                >
                  {L('تحديث', 'Mettre à jour', 'Update')}
                </button>
                <button
                  type="button"
                  onClick={() => liveUpdateEngine.dismissBannerForSession()}
                  aria-label={L('إخفاء مؤقتاً', 'Masquer', 'Dismiss')}
                  className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/75 transition"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </m.div>
          </div>
        )}

      {/* Instant Clipboard Auto-Wipe Security Indicator */}
      {clipboardClearSec > 0 && !isPinScreenVisible && (
        <div className="fixed bottom-20 inset-x-0 z-[75] flex justify-center px-3 pointer-events-none">
          <div
            className={`pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-full border shadow-xl text-[11px] font-bold ${
              themeMode === 'light'
                ? 'mishkah-surface-adaptive bg-white/94 border-amber-500/45 text-amber-900'
                : 'bg-slate-950/90 border-amber-300/45 text-amber-100'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>
              {L(
                `حماية الحافظة: مسح تلقائي خلال ${formatLocalizedNumber(clipboardClearSec, 'ar')} ث`,
                `Presse-papiers effacé dans ${clipboardClearSec}s`,
                `Clipboard auto-wipes in ${clipboardClearSec}s`
              )}
            </span>
            <button
              type="button"
              onClick={() => {
                setClipboardClearSec(0);
                void clearClipboardNow();
              }}
              className="px-2 py-0.5 rounded-full bg-rose-500/30 hover:bg-rose-500/45 text-[10px] text-rose-100 transition"
            >
              {L('امسح الآن', 'Vider', 'Wipe Now')}
            </button>
          </div>
        </div>
      )}

      {/* Window-Blur Instant Frosted Privacy Veil */}
      {windowPrivacyVeil && !isPinScreenVisible && (
        <div
          role="button"
          tabIndex={0}
          aria-label={L('إلغاء ستار الخصوصية والعودة إلى مِشكاة', 'Désactiver le voile de confidentialité', 'Dismiss privacy veil and resume Mishkah')}
          onClick={() => setWindowPrivacyVeil(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
              e.preventDefault();
              setWindowPrivacyVeil(false);
            }
          }}
          className={`fixed inset-0 z-[95] backdrop-blur-md flex flex-col items-center justify-center p-6 text-center gap-3 cursor-pointer ${
            themeMode === 'light'
              ? 'mishkah-surface-adaptive bg-slate-100/96 text-slate-900'
              : 'bg-[#040711]/96 text-white'
          }`}
        >
          <div className="w-14 h-14 rounded-3xl bg-emerald-500/20 border border-emerald-300/45 flex items-center justify-center text-emerald-200">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="text-base font-extrabold text-white">
            {L('ستار الخصوصية الفوري نشط', 'Voile de confidentialité actif', 'Instant Privacy Veil Active')}
          </div>
          <p className="text-xs text-white/75 max-w-xs">
            {L(
              'أُخفيت الشاشة تلقائياً عند مغادرة النافذة. انقر للعودة إلى مِشكاة.',
              'Contenu masqué lorsque la fenêtre est inactive. Touchez pour reprendre.',
              'Screen automatically shielded while window is unfocused. Tap to resume.'
            )}
          </p>
        </div>
      )}

      {/* Salted PBKDF2-SHA256 PIN Lock Screen + Duress Decoy & Biometric Unlock */}
      {isPinScreenVisible && securityConfig.pinEnabled && (
        <PinLockOverlay
          config={securityConfig}
          osConfig={osConfig}
          onUnlocked={(meta) => {
            setIsDecoySession(Boolean(meta?.decoy));
            setAppLocked(false);
            lastActivityMsRef.current = Date.now();
            if (!meta?.decoy && (securityConfig.failedAttempts > 0 || securityConfig.lockoutUntilMs > 0)) {
              persistSecurityConfig({
                ...securityConfig,
                failedAttempts: 0,
                lockoutUntilMs: 0,
              });
            }
          }}
          onFailedAttempt={(nextFailed, nextLockoutUntilMs) => {
            persistSecurityConfig({
              ...securityConfig,
              failedAttempts: nextFailed,
              lockoutUntilMs: nextLockoutUntilMs,
            });
          }}
          onEmergencyWipe={() => void handleEmergencyWipe()}
          onResetForgottenPin={() => void handleResetForgottenPin()}
        />
      )}
      {/* First-Run Cinematic Onboarding & Setup (v2.0 — 6-step interactive studio + replay mode) */}
      {showFirstRunOnboarding && !isPinScreenVisible && !isMaintenanceBlocking && (
        <FirstRunOnboardingOverlay
          themeMode={themeMode}
          onSelectThemeMode={handleSelectThemeMode}
          googleUser={googleUser}
          onGoogleUserChanged={setGoogleUser}
          onSyncNow={syncGoogleProfileNow}
          isRamadanMode={isRamadanEditionActive}
          isReplayMode={onboardingReplayMode}
          onCloseReplay={() => {
            setShowFirstRunOnboarding(false);
            setOnboardingReplayMode(false);
          }}
          location={location}
          onSelectLocation={(nextLoc) => {
            setLocation(nextLoc);
            void setSetting('location', nextLoc);
          }}
          onRequestGps={handleQuickGps}
          isLocatingGps={isLocatingQuick}
          selectedBackdropId={backgroundConfig.presetId}
          onSelectBackdrop={handleSelectOnboardingBackdrop}
          selectedMuezzinId={selectedMuezzinId}
          onSelectMuezzin={handleSelectMuezzin}
          onComplete={(res) => {
            setOnboardingReplayMode(false);
            handleCompleteFirstRunOnboarding(res);
          }}
        />
      )}
    </div>

    {/* Dismissible Floating Liquid Glass iOS Safari "Add to Home Screen" Hint Toast (above dock) */}
    {!focusMode &&
      !showFirstRunOnboarding &&
      !isPinScreenVisible &&
      !adhanWakeEvent &&
      !windowPrivacyVeil &&
      activeSheet === 'none' &&
      showIOSInstallBanner && (
        <div
          role="status"
          dir={dir}
          className="mishkah-ios-install-toast px-3.5 py-2.5 flex items-center justify-between gap-2.5"
        >
          <button
            type="button"
            onClick={() => {
              setIosStudioInitialTab('install');
              setActiveSheet('ios');
            }}
            className="flex items-center gap-2.5 min-w-0 flex-1 text-start"
          >
            <span className="w-8 h-8 rounded-full bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300 shrink-0">
              <Share className="w-4 h-4" />
            </span>
            <span className="text-[11.5px] leading-snug font-semibold">
              {L(
                'لتجربة ملء الشاشة الأصلية: اضغط على مشاركة ← «إضافة إلى الصفحة الرئيسية»',
                'Plein écran natif : touchez Partager → « Sur l’écran d’accueil »',
                'For full-screen native mode: tap Share → “Add to Home Screen”'
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              snoozeIOSSafariInstallBanner(5);
              setShowIOSInstallBanner(false);
            }}
            aria-label={L('إغلاق', 'Fermer', 'Dismiss')}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 opacity-85 hover:opacity-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

    {/* Authentic iOS Liquid Glass Detached Bottom Dock (<nav> directly outside any transform/overflow:hidden parent) */}
    {!focusMode &&
      !showFirstRunOnboarding &&
      !isPinScreenVisible &&
      !adhanWakeEvent &&
      !windowPrivacyVeil &&
      !isMaintenanceBlocking &&
      !liveUpdateState.isMandatory &&
      activeSheet !== 'standby' &&
      activeSheet !== 'spotlight' &&
      activeSheet !== 'ramadan' &&
      activeSheet !== 'admin' &&
      activeSheet !== 'updates' &&
      (isAdminUser || siteControl?.showBottomDock !== false) && (
        <ModernBottomDock
          activeTab={activeDockTab}
          dir={dir}
          labels={modernDockLabels}
          isQuranPlaying={audioOverlay.isQuranPlaying}
          onSelectHome={handleOpenHome}
          onSelectQuran={handleOpenQuran}
          onSelectQibla={handleOpenQibla}
          onSelectWorship={handleOpenWorship}
          onPreloadQuran={loadSmartQuranSheet}
          onPreloadQibla={loadARQiblaCompass}
          onPreloadWorship={loadWorshipCompanionModal}
        />
      )}
    </>
  );
}

export function MishkahExperience() {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={() => import('framer-motion').then((m) => m.domMax)}>
        <I18nProvider>
          <LiquidGlassProvider>
            <LiveClockProvider>
              <MishkahWorkspace />
            </LiveClockProvider>
          </LiquidGlassProvider>
        </I18nProvider>
      </LazyMotion>
    </MotionConfig>
  );
}
