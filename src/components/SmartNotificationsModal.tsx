'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Download,
  Flame,
  History,
  MoonStar,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Vibrate,
  Volume2,
  VolumeX,
  Watch,
  X,
  Zap,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useI18n } from '@/lib/i18n';
import {
  formatClockAr,
  getLocalizedPrayerName,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import {
  analyzeNotificationScheduleHealth,
  applyNotificationPreset,
  buildSmartAlertTimeline,
  clearNotificationHistoryLog,
  computeNotificationReliabilityScore,
  getNotificationDiagnostics,
  getNotificationHistoryLog,
  NOTIFICATION_TONE_CATALOG,
  requestAndroidExactAlarmSettings,
  requestAndSchedulePrayerNotifications,
  resolveVibrationPatternArray,
  sendTestSmartNotification,
  simulateSmartAlertPreview,
  type AlarmStreamMode,
  type CustomSmartReminder,
  type NotificationDiagnostics,
  type NotificationEscalationMode,
  type NotificationLogEntry,
  type NotificationPresetProfileId,
  type NotificationSettings,
  type NotificationToneId,
  type PrayerAlertSoundMode,
  type SamsungEdgeColorMode,
  type SamsungEdgeStyle,
  type SmartAlertCategory,
  type VibrationProfileId,
} from '@/lib/notifications';
import { getLocalizedMuezzin, MUEZZINS } from '@/data/muezzins';
import {
  exportMishkahBackup,
  importMishkahBackup,
  inferGoldenSpiritualHour,
  type FivePrayerKey,
  type HabitLearningProfile,
} from '@/lib/offlineStore';
import { audioEngine } from '@/lib/audioEngine';
import { shareOrSaveTextFile } from '@/lib/nativeBridge';
import {
  canScheduleNativeExactAlarms,
  detectOSCapabilities,
  hasNativeDndAccess,
  isIgnoringNativeBatteryOptimization,
  openNativeBatterySettings,
  openNativeSystemRingtonePicker,
  previewNativeSystemRingtone,
  requestNativeDndAccess,
  stopNativeSystemRingtone,
} from '@/lib/osFeaturesEngine';
import { openAppleCalendarPrayerSync } from '@/lib/iosSafariEngine';

interface SmartNotificationsModalProps {
  open: boolean;
  onClose: () => void;
  schedule: PrayerScheduleSnapshot;
  settings: NotificationSettings;
  onChangeSettings: (next: NotificationSettings) => void;
  habitProfile: HabitLearningProfile;
  onToggleMosqueQuiet: (minutes?: number) => void;
  onBackupRestored?: () => void;
  onOpenIOSSafariStudio?: () => void;
  onPreviewEdgeLighting?: (style?: SamsungEdgeStyle, colorMode?: SamsungEdgeColorMode) => void;
  showIslandCapsule?: boolean;
  onToggleIslandCapsule?: () => void;
  liveUpdateEnabled?: boolean;
  onToggleLiveUpdate?: () => void;
  onPreviewAdhanCeremony?: () => void;
}

type StudioTab = 'overview' | 'prayers' | 'smart' | 'custom' | 'platforms' | 'context';

const FIVE_PRAYERS: FivePrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const SmartNotificationsModal = React.memo(function SmartNotificationsModal({
  open,
  onClose,
  schedule,
  settings,
  onChangeSettings,
  habitProfile,
  onToggleMosqueQuiet,
  onBackupRestored,
  onOpenIOSSafariStudio,
  onPreviewEdgeLighting,
  showIslandCapsule = false,
  onToggleIslandCapsule,
  liveUpdateEnabled = true,
  onToggleLiveUpdate,
  onPreviewAdhanCeremony,
}: SmartNotificationsModalProps) {
  const { locale } = useI18n();
  const [tab, setTab] = useState<StudioTab>('overview');
  const [diagnostics, setDiagnostics] = useState<NotificationDiagnostics | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [androidHealth, setAndroidHealth] = useState<{
    isAndroidNative: boolean;
    batteryUnrestricted: boolean;
    exactAlarmsReady: boolean;
    supportsDnd: boolean;
    dndAccessGranted: boolean;
  }>({
    isAndroidNative: false,
    batteryUnrestricted: true,
    exactAlarmsReady: true,
    supportsDnd: false,
    dndAccessGranted: false,
  });
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const toneAudioRef = useRef<HTMLAudioElement | null>(null);
  const [previewingMuezzin, setPreviewingMuezzin] = useState(false);
  const [historyLog, setHistoryLog] = useState<NotificationLogEntry[]>([]);
  const [newRemTitle, setNewRemTitle] = useState('');
  const [newRemTime, setNewRemTime] = useState('21:30');
  const [newRemDays, setNewRemDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [newRemSound, setNewRemSound] = useState<'crystal_chime' | 'vibrate_only' | 'silent'>('crystal_chime');
  const [newRemTarget, setNewRemTarget] = useState('/?sheet=quran');
  const [simBusy, setSimBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      stopNativeSystemRingtone();
      if (toneAudioRef.current) {
        toneAudioRef.current.pause();
        toneAudioRef.current = null;
      }
      return;
    }
    const onRingtonePicked = (ev: Event) => {
      const detail = (ev as CustomEvent<{ uri?: string; title?: string }>).detail;
      if (!detail?.uri) return;
      const next: NotificationSettings = {
        ...settings,
        alertToneId: 'custom_system_uri',
        customRingtoneUri: detail.uri,
        customRingtoneTitle: detail.title || 'نغمة الهاتف المخصصة',
      };
      onChangeSettings(next);
      previewNativeSystemRingtone(detail.uri);
      if (next.enabled) {
        void requestAndSchedulePrayerNotifications(schedule, next, locale, habitProfile);
      }
      setStatusMsg(
        locale === 'fr'
          ? `Sonnerie sélectionnée : ${detail.title || 'Personnalisée'} ✓`
          : locale === 'en'
            ? `Custom ringtone selected: ${detail.title || 'Custom'} ✓`
            : `تم اختيار نغمة الرنين المخصّصة: «${detail.title || 'نغمة الهاتف'}» ✓`
      );
    };
    window.addEventListener('mishkah-ringtone-picked', onRingtonePicked);
    return () => {
      window.removeEventListener('mishkah-ringtone-picked', onRingtonePicked);
    };
  }, [open, settings, onChangeSettings, schedule, locale, habitProfile]);

  useEffect(() => {
    if (!open) return;
    void getNotificationDiagnostics(habitProfile.mosqueQuietUntilMs).then(setDiagnostics);
    void getNotificationHistoryLog().then(setHistoryLog);
    const refreshHealth = () => {
      void detectOSCapabilities().then((caps) => {
        setAndroidHealth({
          isAndroidNative: caps.isNativeApp && caps.platform === 'android',
          batteryUnrestricted: isIgnoringNativeBatteryOptimization(),
          exactAlarmsReady: canScheduleNativeExactAlarms(),
          supportsDnd: caps.supportsDndControl,
          dndAccessGranted: hasNativeDndAccess(),
        });
      });
    };
    refreshHealth();
    const onVis = () => {
      if (document.visibilityState === 'visible') refreshHealth();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [open, settings.enabled, habitProfile.mosqueQuietUntilMs]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const timeline = useMemo(() => {
    if (!open) return [];
    return buildSmartAlertTimeline({
      schedule,
      settings,
      locale,
      habitProfile,
      horizonDays: 7,
    });
  }, [open, schedule, settings, locale, habitProfile]);

  const next24hAlerts = useMemo(() => {
    const cutoff = Date.now() + 24 * 3600_000;
    return timeline.filter((a) => a.fireAt.getTime() <= cutoff);
  }, [timeline]);

  const scheduleHealth = useMemo(
    () => analyzeNotificationScheduleHealth(timeline, settings, locale),
    [timeline, settings, locale]
  );

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const goldenHour = inferGoldenSpiritualHour(habitProfile);
  const mosqueActive = Boolean(
    habitProfile.mosqueQuietUntilMs && habitProfile.mosqueQuietUntilMs > Date.now()
  );

  const commitAndReschedule = async (next: NotificationSettings) => {
    onChangeSettings(next);
    setScheduling(true);
    try {
      const res = await requestAndSchedulePrayerNotifications(schedule, next, locale, habitProfile);
      setStatusMsg(res.messageAr);
      const diag = await getNotificationDiagnostics(habitProfile.mosqueQuietUntilMs);
      setDiagnostics(diag);
    } finally {
      setScheduling(false);
    }
  };

  const updatePrayerRule = (
    key: FivePrayerKey,
    patch: Partial<NotificationSettings['perPrayer'][FivePrayerKey]>
  ) => {
    const next: NotificationSettings = {
      ...settings,
      perPrayer: {
        ...settings.perPrayer,
        [key]: {
          ...settings.perPrayer[key],
          ...patch,
        },
      },
    };
    onChangeSettings(next);
  };

  const getCategoryMeta = (cat: SmartAlertCategory) => {
    switch (cat) {
      case 'adhan':
        return { label: L('أذان', 'Adhan', 'Adhan'), cls: 'bg-amber-400/20 text-amber-100 border-amber-300/35' };
      case 'pre_adhan':
        return { label: L('تمهيد', 'Prép.', 'Prep'), cls: 'bg-sky-400/20 text-sky-100 border-sky-300/35' };
      case 'iqama':
        return { label: L('إقامة', 'Iqâmah', 'Iqama'), cls: 'bg-indigo-400/20 text-indigo-100 border-indigo-300/35' };
      case 'rescue':
        return { label: L('تدارك', 'Rappel', 'Rescue'), cls: 'bg-rose-400/20 text-rose-100 border-rose-300/35' };
      case 'suhoor':
      case 'iftar_prep':
        return { label: L('صيام', 'Jeûne', 'Fast'), cls: 'bg-emerald-400/20 text-emerald-100 border-emerald-300/35' };
      case 'jumuah':
        return { label: L('جمعة', 'Vendredi', 'Jumuah'), cls: 'bg-amber-500/25 text-amber-100 border-amber-300/45' };
      case 'tahajjud':
      case 'witr':
      case 'qadr':
        return { label: L('قيام', 'Nuit', 'Night'), cls: 'bg-violet-400/20 text-violet-100 border-violet-300/35' };
      case 'shuruq':
      case 'duha':
        return { label: L('إشراق/ضحى', 'Douhâ', 'Duha'), cls: 'bg-amber-300/20 text-amber-100 border-amber-200/35' };
      case 'mulk':
        return { label: L('سورة الملك', 'Al-Mulk', 'Al-Mulk'), cls: 'bg-teal-400/20 text-teal-100 border-teal-300/35' };
      case 'salawat':
        return { label: L('صلوات ﷺ', 'Salawât ﷺ', 'Salawat ﷺ'), cls: 'bg-amber-400/20 text-amber-100 border-amber-300/40' };
      case 'snooze':
        return { label: L('غفوة', 'Rappel', 'Snooze'), cls: 'bg-sky-400/20 text-sky-100 border-sky-300/40' };
      case 'custom':
        return { label: L('مخصّص', 'Perso', 'Custom'), cls: 'bg-cyan-400/20 text-cyan-100 border-cyan-300/40' };
      default:
        return { label: L('ورد', 'Wird', 'Wird'), cls: 'bg-white/10 text-white/85 border-white/20' };
    }
  };

  const handleExportBackup = async () => {
    const json = await exportMishkahBackup();
    const fileName = `mishkah-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const outcome = await shareOrSaveTextFile({
      content: json,
      fileName,
      mimeType: 'application/json',
      title: L('نسخة مِشكاة الاحتياطية', 'Sauvegarde Mishkah', 'Mishkah Backup'),
    });
    if (outcome === 'cancelled') return;
    setBackupMsg(
      L(
        'تم تصدير نسختك الاحتياطية الكاملة بنجاح ✓',
        'Sauvegarde complète exportée avec succès ✓',
        'Full Mishkah backup exported cleanly ✓'
      )
    );
  };

  const handleImportBackup = async (file?: File | null) => {
    if (!file) return;
    try {
      const txt = await file.text();
      const res = await importMishkahBackup(txt);
      if (res.ok) {
        setBackupMsg(
          L(
            `تمت استعادة ${res.restoredCount} سجلاً بنجاح — جارٍ تحديث الواجهة ✓`,
            `${res.restoredCount} éléments restaurés avec succès ✓`,
            `Restored ${res.restoredCount} records cleanly ✓`
          )
        );
        onBackupRestored?.();
      } else {
        setBackupMsg(
          L('ملف النسخة الاحتياطية غير صالح.', 'Fichier de sauvegarde invalide.', 'Invalid backup file format.')
        );
      }
    } catch {
      setBackupMsg(L('تعذرت قراءة الملف.', 'Lecture du fichier échouée.', 'Could not read backup file.'));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={L('استوديو نبض مِشكاة للإشعارات الذكية', 'Studio Pouls de Mishkah', 'Mishkah Smart Alerts Studio')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-40 items-end sm:items-center justify-center sm:p-5 mishkah-modal-backdrop`}
    >
      <div className="w-full sm:max-w-3xl mobile-sheet-frame flex flex-col mishkah-sheet-enter">
        <LiquidGlassSurface
          radiusPx={28}
          layerOrder={3}
          className="flex flex-col max-h-full min-h-0 overflow-hidden rounded-t-[28px] rounded-b-none sm:rounded-[32px]"
        >
          {/* Mobile Bottom-Sheet Drag Pill */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
            <span className="w-10 h-1 rounded-full bg-white/25" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between gap-2.5 px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/15 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-emerald-400/20 border border-emerald-300/35 flex items-center justify-center text-emerald-100 shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-extrabold text-white leading-snug">
                  {L('نبض مِشكاة — نظام التنبيهات الذكي', 'Pouls de Mishkah — Alertes Intelligentes', 'Mishkah Pulse — Smart Alert Engine')}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                  {L(
                    'جدولة ٧ أيام متدحرجة · قنوات أذان منفصلة عن التمهيد · وعي فقهي وسلوكي محلي',
                    'Planification glissante 7 jours · Canaux isolés · Intelligence spirituelle locale',
                    'Rolling 7-Day Horizon · Isolated Adhan/Prep Channels · On-Device Habit AI'
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={L('إغلاق', 'Fermer', 'Close')}
              className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 flex items-center justify-center text-white/80 hover:text-white transition touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tabs */}
          <div className="px-4 sm:px-5 py-2.5 flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-1.5 border-b border-white/10 shrink-0">
            {(
              [
                { id: 'overview', label: L('اللوحة والجدول الحي', 'Tableau & 24h', 'Live & 24h'), icon: Bell },
                { id: 'prayers', label: L('الصلوات الخمس', '5 Prières', '5 Prayers'), icon: Clock },
                { id: 'smart', label: L('الذكاء الروحاني', 'Esprit & Saisons', 'Smart Triggers'), icon: Sparkles },
                { id: 'custom', label: L('تذكيراتي والسجل', 'Perso & Journal', 'Custom & Log'), icon: History },
                { id: 'platforms', label: L('سامسونج وآيفون', 'Samsung & iPhone', 'Samsung & iOS'), icon: Smartphone },
                { id: 'context', label: L('السياق والنسخ', 'Contexte & Backup', 'Context & Backup'), icon: Sliders },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-full text-xs font-bold border active:scale-95 transition touch-manipulation ${
                    tab === item.id
                      ? 'bg-emerald-400/25 border-emerald-300/45 text-emerald-100'
                      : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Body */}
          <div className="overflow-y-auto mobile-sheet-scroll min-h-0 px-4 sm:px-5 py-4 space-y-4 mobile-sheet-bottom-pad">
            {/* Master Control Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-950/50 via-slate-900/60 to-amber-950/35 border border-white/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {settings.enabled ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                  ) : (
                    <BellOff className="w-5 h-5 text-white/50 shrink-0" />
                  )}
                  <div>
                    <div className="text-sm font-bold text-white">
                      {settings.enabled
                        ? L('نظام «نبض مِشكاة» مفعّل ومُجدوَل', 'Pouls de Mishkah actif', 'Mishkah Smart Pulse Armed')
                        : L('التنبيهات الذكية متوقفة حالياً', 'Alertes en pause', 'Smart Alerts Currently Paused')}
                    </div>
                    <div className="text-[11px] text-white/65">
                      {L(
                        `${next24hAlerts.length} تنبيهاً خلال ٢٤ ساعة · ${timeline.length} خلال ٧ أيام`,
                        `${next24hAlerts.length} alertes / 24h · ${timeline.length} sur 7 jours`,
                        `${next24hAlerts.length} alerts in 24h · ${timeline.length} across 7 days`
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={scheduling}
                    onClick={() => void commitAndReschedule({ ...settings, enabled: !settings.enabled })}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                      settings.enabled
                        ? 'bg-rose-500/20 hover:bg-rose-500/30 border-rose-300/40 text-rose-100'
                        : 'bg-emerald-500/30 hover:bg-emerald-500/40 border-emerald-300/50 text-emerald-50'
                    }`}
                  >
                    {settings.enabled
                      ? L('إيقاف التنبيهات', 'Désactiver', 'Turn Off')
                      : L('تفعيل وجدولة ٧ أيام', 'Activer (7 jours)', 'Enable & Schedule 7 Days')}
                  </button>

                  {settings.enabled && (
                    <button
                      type="button"
                      disabled={scheduling}
                      onClick={() => void commitAndReschedule(settings)}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-100 transition"
                    >
                      {L('تحديث الجدول الآن', 'Synchroniser', 'Sync Schedule')}
                    </button>
                  )}
                </div>
              </div>

              {statusMsg && (
                <p className="text-[11px] text-emerald-100 bg-emerald-500/15 border border-emerald-300/25 rounded-xl px-3 py-2">
                  {statusMsg}
                </p>
              )}

              {/* Ultra v2: Reliability Score Gauge + Next Alert Live Countdown + Quick Pause Non-Obligatory */}
              {(() => {
                const reliability = computeNotificationReliabilityScore({
                  settings,
                  diagnostics,
                  batteryUnrestricted: androidHealth.batteryUnrestricted,
                  exactAlarmsReady: androidHealth.exactAlarmsReady,
                  isAndroidNative: androidHealth.isAndroidNative,
                });
                const circ = 2 * Math.PI * 20;
                const dashOffset = circ - (reliability.score / 100) * circ;
                const ringColor =
                  reliability.score >= 90
                    ? '#34d399'
                    : reliability.score >= 70
                      ? '#fbbf24'
                      : '#fb7185';
                const nextAlert = timeline[0];
                const minsUntilNext = nextAlert
                  ? Math.max(0, Math.round((nextAlert.fireAt.getTime() - Date.now()) / 60_000))
                  : null;
                const nextCountdownLabel =
                  minsUntilNext === null
                    ? L('لا يوجد تنبيه قادم', 'Aucune alerte à venir', 'No upcoming alert')
                    : minsUntilNext < 60
                      ? L(`خلال ${minsUntilNext} د`, `dans ${minsUntilNext} min`, `in ${minsUntilNext}m`)
                      : L(
                          `خلال ${Math.floor(minsUntilNext / 60)}س ${minsUntilNext % 60}د`,
                          `dans ${Math.floor(minsUntilNext / 60)}h ${minsUntilNext % 60}m`,
                          `in ${Math.floor(minsUntilNext / 60)}h ${minsUntilNext % 60}m`
                        );
                const pauseActive = Boolean(
                  settings.pauseNonObligatoryUntilMs && settings.pauseNonObligatoryUntilMs > Date.now()
                );

                return (
                  <div className="pt-2.5 border-t border-white/10 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <svg width="48" height="48" viewBox="0 0 48 48" className="shrink-0">
                          <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
                          <circle
                            cx="24"
                            cy="24"
                            r="20"
                            fill="none"
                            stroke={ringColor}
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeDasharray={circ}
                            strokeDashoffset={dashOffset}
                            transform="rotate(-90 24 24)"
                            style={{ transition: 'stroke-dashoffset 450ms ease' }}
                          />
                          <text
                            x="24"
                            y="24"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#fff"
                            fontSize="11"
                            fontWeight="800"
                            fontFamily="monospace"
                          >
                            {reliability.score}%
                          </text>
                        </svg>
                        <div>
                          <div className="text-[11px] font-extrabold text-white">
                            {L('مؤشر موثوقية التنبيهات', 'Score de fiabilité', 'Alert Reliability Score')}
                          </div>
                          <div className="flex flex-wrap items-center gap-1 mt-0.5">
                            {reliability.checks.map((ck) => (
                              <span
                                key={ck.id}
                                className={`text-[9px] px-1.5 py-0.5 rounded-full border ${
                                  ck.ok
                                    ? 'bg-emerald-500/15 border-emerald-300/30 text-emerald-100'
                                    : 'bg-rose-500/15 border-rose-300/30 text-rose-200'
                                }`}
                              >
                                {ck.ok ? '✓' : '!'}{' '}
                                {L(ck.labelAr, ck.labelFr, ck.labelEn).split(' ')[0]}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {nextAlert && (
                        <div className="px-3 py-1.5 rounded-xl bg-black/35 border border-amber-300/30 text-start">
                          <div className="text-[9px] font-bold text-amber-200/80 uppercase">
                            {L('التنبيه القادم', 'Prochaine alerte', 'Next Alert')} · {nextCountdownLabel}
                          </div>
                          <div className="text-[11px] font-bold text-white truncate max-w-[200px]">
                            {nextAlert.title}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Pause Non-Obligatory Quick Pills */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold text-white/65 me-1">
                        {L('هدوء مؤقت لغير الفرائض:', 'Pause secondaires :', 'Mute non-obligatory:')}
                      </span>
                      {(
                        [
                          { label: L('ساعتان', '2h', '2h'), until: () => Date.now() + 2 * 3600_000 },
                          { label: L('٤ ساعات', '4h', '4h'), until: () => Date.now() + 4 * 3600_000 },
                          {
                            label: L('حتى الفجر', 'Jusqu’au Fajr', 'Until Fajr'),
                            until: () => {
                              const f = schedule.prayers.fajr?.getTime();
                              return f && f > Date.now() ? f : Date.now() + 8 * 3600_000;
                            },
                          },
                        ] as const
                      ).map((opt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            const next: NotificationSettings = {
                              ...settings,
                              pauseNonObligatoryUntilMs: opt.until(),
                            };
                            if (next.enabled) void commitAndReschedule(next);
                            else onChangeSettings(next);
                          }}
                          className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/8 hover:bg-indigo-500/25 border border-white/15 text-white/85 transition"
                        >
                          {opt.label}
                        </button>
                      ))}
                      {pauseActive && (
                        <button
                          type="button"
                          onClick={() => {
                            const next: NotificationSettings = {
                              ...settings,
                              pauseNonObligatoryUntilMs: null,
                            };
                            if (next.enabled) void commitAndReschedule(next);
                            else onChangeSettings(next);
                          }}
                          className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-500/25 border border-emerald-300/45 text-emerald-100"
                        >
                          {L('إلغاء الإيقاف ✓', 'Reprendre ✓', 'Resume All ✓')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {tab === 'overview' && (
              <>
                {/* Smart Schedule Health & Conflict Radar Card */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-white/[0.04] to-amber-500/10 border border-emerald-300/25 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-100">
                      <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span>
                        {L(
                          'رادار صحة الجدولة والتعارضات الذكية',
                          'Radar de santé du planning intelligent',
                          'Smart Schedule Health & Conflict Radar'
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          scheduleHealth.healthGrade === 'excellent'
                            ? 'bg-emerald-500/25 border-emerald-300/45 text-emerald-100'
                            : scheduleHealth.healthGrade === 'good'
                              ? 'bg-sky-500/25 border-sky-300/45 text-sky-100'
                              : 'bg-amber-500/25 border-amber-300/45 text-amber-100'
                        }`}
                      >
                        {scheduleHealth.healthGrade === 'excellent'
                          ? L('ممتاز', 'Excellent', 'Excellent')
                          : scheduleHealth.healthGrade === 'good'
                            ? L('جيّد', 'Bon', 'Good')
                            : L('يحتاج ضبط', 'À ajuster', 'Needs Tuning')}
                      </span>
                      {onPreviewAdhanCeremony && (
                        <button
                          type="button"
                          onClick={onPreviewAdhanCeremony}
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-100 transition"
                        >
                          {L('معاينة الأذان', 'Tester Adhan', 'Preview Adhan')}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-white/[0.05] border border-white/10">
                      <div className="text-[10px] text-white/60">
                        {L('التنبيه القادم', 'Prochaine', 'Next Alert')}
                      </div>
                      <div className="text-xs font-bold font-mono text-amber-200 mt-0.5" dir="ltr">
                        {scheduleHealth.nextAlertInMinutes !== null
                          ? `${scheduleHealth.nextAlertInMinutes}m`
                          : '—'}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/[0.05] border border-white/10">
                      <div className="text-[10px] text-white/60">
                        {L('فرائض ٢٤س', 'Oblig. 24h', 'Oblig. 24h')}
                      </div>
                      <div className="text-xs font-bold font-mono text-emerald-200 mt-0.5">
                        {scheduleHealth.obligatoryCount24h}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/[0.05] border border-white/10">
                      <div className="text-[10px] text-white/60">
                        {L('سنن وورد ٢٤س', 'Sounnah 24h', 'Sunnah 24h')}
                      </div>
                      <div className="text-xs font-bold font-mono text-sky-200 mt-0.5">
                        {scheduleHealth.sunnahCount24h}
                      </div>
                    </div>
                  </div>
                  {scheduleHealth.conflicts.length > 0 && (
                    <div className="space-y-1">
                      {scheduleHealth.conflicts.map((c) => (
                        <div
                          key={c.code}
                          className={`text-[10.5px] px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 ${
                            c.severity === 'warn'
                              ? 'bg-amber-500/15 border-amber-300/35 text-amber-100'
                              : 'bg-sky-500/10 border-sky-300/25 text-sky-100'
                          }`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{c.message}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* One-Tap Smart Notification Profiles Strip */}
                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/15 space-y-2">
                  <div className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>
                      {L(
                        'ملفات التهيئة الفورية بنقرة واحدة',
                        'Profils d’alertes intelligents (1-clic)',
                        '1-Tap Smart Alert Profiles'
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'balanced', label: L('متوازن', 'Équilibré', 'Balanced') },
                        { id: 'ramadan', label: L('رمضان المكثف', 'Ramadan Pro', 'Ramadan Pro') },
                        { id: 'masjid_focus', label: L('خشوع المسجد', 'Focus Mosquée', 'Masjid Quiet') },
                        { id: 'night_qiyam', label: L('القيام والتهجد', 'Qiyam & Nuit', 'Night Qiyam') },
                        { id: 'travel', label: L('السفر والقصر', 'Voyage (Qasr)', 'Travel Qasr') },
                      ] as Array<{ id: NotificationPresetProfileId; label: string }>
                    ).map((preset) => {
                      const activePreset = settings.activePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            const next = applyNotificationPreset(preset.id, settings);
                            if (next.enabled) {
                              void commitAndReschedule(next);
                            } else {
                              onChangeSettings(next);
                            }
                            setStatusMsg(
                              L(
                                `تم تطبيق وضع «${preset.label}» بنجاح ✓`,
                                `Profil « ${preset.label} » appliqué ✓`,
                                `Applied "${preset.label}" alert profile ✓`
                              )
                            );
                          }}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition active:scale-95 touch-manipulation ${
                            activePreset
                              ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                              : 'bg-white/5 hover:bg-white/15 border-white/15 text-white/80'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Escalation Mode Selector */}
                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/15 space-y-2">
                  <div className="text-[11px] font-bold text-emerald-200 flex items-center gap-1.5">
                    <Vibrate className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>
                      {L('أسلوب تصعيد التنبيه والأذان', 'Mode d’escalade des alertes', 'Alert Escalation Mode')}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: 'instant' as NotificationEscalationMode,
                          title: L('فوري', 'Instantané', 'Instant'),
                          desc: L('بمستوى الصوت الكامل مباشرة', 'Volume plein immédiat', 'Immediate full alert volume'),
                        },
                        {
                          id: 'gentle_ramp' as NotificationEscalationMode,
                          title: L('تدرّج ناعم', 'Montée douce', 'Gentle Ramp'),
                          desc: L('يرتفع الصوت بهدوء خلال ٥ ثوانٍ', 'Monte doucement sur 5s', 'Soft fade-in over 5 seconds'),
                        },
                        {
                          id: 'fajr_persistent' as NotificationEscalationMode,
                          title: L('إيقاظ الفجر المثابر', 'Réveil Fajr tenace', 'Fajr Persistent'),
                          desc: L('تكرار ناعم وتنبيه حتى التأكيد', 'Rappel jusqu’à confirmation', 'Persistent wake chime until ack'),
                        },
                      ] as const
                    ).map((m) => {
                      const active = (settings.escalationMode || 'gentle_ramp') === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onChangeSettings({ ...settings, escalationMode: m.id })}
                          className={`p-2.5 rounded-xl border text-start transition ${
                            active
                              ? 'bg-emerald-500/20 border-emerald-300/45 text-emerald-50'
                              : 'bg-black/20 border-white/10 text-white/75 hover:bg-white/10'
                          }`}
                        >
                          <div className="text-xs font-extrabold">{m.title}</div>
                          <div className="text-[10px] opacity-75 mt-0.5">{m.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* iOS Safari Web Push + Apple Calendar (.ics) Native Offline Sync Card */}
                {!androidHealth.isAndroidNative && (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-950/55 via-slate-900/65 to-amber-950/35 border border-amber-300/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-extrabold text-amber-100 flex items-center gap-1.5">
                        <Smartphone className="w-4 h-4 text-amber-300 shrink-0" />
                        <span>
                          {L(
                            'تنبيهات iOS Safari في الخلفية وتقويم آبل الذكي',
                            'Alertes arrière-plan iOS Safari & Calendrier Apple',
                            'iOS Safari Background Push & Apple Calendar Sync'
                          )}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/70 leading-relaxed">
                        {L(
                          'على الآيفون والآيباد: زامن مواقيت صلواتك مع تقويم آبل لتنبيهات دقيقة بدون إنترنت، أو فعّل إشعارات Apple Web Push بعد الإضافة للشاشة الرئيسية.',
                          'Sur iPhone/iPad : synchronisez vos horaires dans Calendrier Apple (.ics) ou activez Apple Web Push.',
                          'On iPhone/iPad: sync 30 days of prayer alarms into Apple Calendar (.ics) or enable Lock Screen Web Push.'
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const { eventCount } = openAppleCalendarPrayerSync(schedule, {
                            days: 30,
                            preAlertMinutes: 10,
                            includeSunrise: true,
                            includeLastThird: true,
                            includeFridayKahf: true,
                            locale,
                            hijriOffsetDays: settings.hijriOffsetDays,
                          });
                          setStatusMsg(
                            L(
                              `تم تجهيز ${eventCount} موعد صلاة لتقويم آبل — اضغط «إضافة الكل» ✓`,
                              `${eventCount} horaires prêts pour Calendrier Apple ✓`,
                              `Prepared ${eventCount} Apple Calendar prayer alerts ✓`
                            )
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-xs font-bold text-amber-100 transition touch-manipulation"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{L('مزامنة تقويم آبل (.ics)', 'Calendrier .ics', 'Sync Calendar .ics')}</span>
                      </button>
                      {onOpenIOSSafariStudio && (
                        <button
                          type="button"
                          onClick={onOpenIOSSafariStudio}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-xs font-bold text-emerald-100 transition touch-manipulation"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          <span>{L('استوديو iOS Push', 'Studio iOS Push', 'iOS Push Studio')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Diagnostics & Quick Actions */}
                {/* Muezzin & Custom Ringtone Studio Card */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/12 via-slate-900/55 to-emerald-500/10 border border-amber-300/30 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-amber-100">
                      <Music className="w-4 h-4 text-amber-300 shrink-0" />
                      <span>
                        {L(
                          'تخصيص صوت المؤذن ونغمة الرنين',
                          'Personnalisation du Muezzin & de la Sonnerie',
                          'Muezzin Voice & Custom Ringtone Studio'
                        )}
                      </span>
                    </div>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-emerald-100 font-bold">
                      {MUEZZINS.length} {L('مؤذناً أوفلاين', 'Muezzins', 'Muezzins')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Global Muezzin Picker + Live Preview */}
                    <div className="p-3 rounded-2xl bg-black/30 border border-white/15 space-y-2">
                      <div className="text-[11px] font-bold text-white/85">
                        {L('المؤذن المعتمد للأذان:', 'Muezzin principal :', 'Primary Adhan Muezzin:')}
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={settings.muezzinId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            const next = { ...settings, muezzinId: nextId };
                            if (settings.enabled) {
                              void commitAndReschedule(next);
                            } else {
                              onChangeSettings(next);
                            }
                          }}
                          className="flex-1 min-w-0 rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-2 text-xs text-white font-semibold focus:outline-none focus:border-amber-300"
                        >
                          {MUEZZINS.filter((m) => !m.fajrOnly).map((m) => {
                            const locM = getLocalizedMuezzin(m, locale);
                            return (
                              <option key={m.id} value={m.id} className="bg-slate-900">
                                {locM.name} — {locM.mosque}
                              </option>
                            );
                          })}
                        </select>
                        <button
                          type="button"
                          onClick={async () => {
                            if (previewingMuezzin) {
                              audioEngine.stopAdhan();
                              setPreviewingMuezzin(false);
                              return;
                            }
                            stopNativeSystemRingtone();
                            if (toneAudioRef.current) {
                              toneAudioRef.current.pause();
                              toneAudioRef.current = null;
                            }
                            const m = audioEngine.getMuezzinById(settings.muezzinId);
                            setPreviewingMuezzin(true);
                            await audioEngine.playMuezzinPreview(m, false, false);
                          }}
                          aria-label={L('معاينة صوت المؤذن', 'Écouter le Muezzin', 'Preview Muezzin')}
                          className="w-9 h-9 shrink-0 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 flex items-center justify-center text-amber-100 transition"
                        >
                          {previewingMuezzin ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Custom Ringtone / Chime Picker + Android Native System Picker */}
                    <div className="p-3 rounded-2xl bg-black/30 border border-white/15 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-white/85">
                          {L('نغمة الرنين والتنبيهات:', 'Sonnerie d’alerte :', 'Notification Ringtone:')}
                        </span>
                        {settings.alertToneId === 'custom_system_uri' && settings.customRingtoneTitle && (
                          <span className="text-[10px] text-amber-200 truncate max-w-[130px]">
                            {settings.customRingtoneTitle}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={settings.alertToneId || 'crystal_makkah'}
                          onChange={(e) => {
                            const nextTone = e.target.value as NotificationToneId;
                            if (nextTone === 'custom_system_uri' && androidHealth.isAndroidNative) {
                              openNativeSystemRingtonePicker(settings.customRingtoneUri || '');
                              return;
                            }
                            const next = { ...settings, alertToneId: nextTone };
                            if (settings.enabled) {
                              void commitAndReschedule(next);
                            } else {
                              onChangeSettings(next);
                            }
                          }}
                          className="flex-1 min-w-0 rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-2 text-xs text-white font-semibold focus:outline-none focus:border-emerald-300"
                        >
                          {NOTIFICATION_TONE_CATALOG.filter(
                            (tItem) => tItem.id !== 'custom_system_uri' || androidHealth.isAndroidNative
                          ).map((tItem) => (
                            <option key={tItem.id} value={tItem.id} className="bg-slate-900">
                              {isAr ? tItem.nameAr : isFr ? tItem.nameFr : tItem.nameEn}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            audioEngine.stopAdhan();
                            setPreviewingMuezzin(false);
                            if (toneAudioRef.current) {
                              toneAudioRef.current.pause();
                              toneAudioRef.current = null;
                            }
                            const tId = settings.alertToneId || 'crystal_makkah';
                            if (tId === 'custom_system_uri' && settings.customRingtoneUri) {
                              previewNativeSystemRingtone(settings.customRingtoneUri);
                              return;
                            }
                            if (tId === 'device_default') {
                              if (!previewNativeSystemRingtone('device_default')) {
                                audioEngine.playPreAdhanAlert();
                              }
                              return;
                            }
                            const found = NOTIFICATION_TONE_CATALOG.find((x) => x.id === tId);
                            if (found?.previewUrl) {
                              const a = new Audio(found.previewUrl);
                              toneAudioRef.current = a;
                              void a.play().catch(() => audioEngine.playPreAdhanAlert());
                            } else {
                              audioEngine.playPreAdhanAlert();
                            }
                          }}
                          aria-label={L('معاينة النغمة', 'Écouter la sonnerie', 'Preview Ringtone')}
                          className="w-9 h-9 shrink-0 rounded-xl bg-emerald-400/25 hover:bg-emerald-400/35 border border-emerald-300/45 flex items-center justify-center text-emerald-100 transition"
                        >
                          <BellRing className="w-4 h-4" />
                        </button>
                      </div>
                      {androidHealth.isAndroidNative && (
                        <button
                          type="button"
                          onClick={() => openNativeSystemRingtonePicker(settings.customRingtoneUri || '')}
                          className="w-full py-1.5 px-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-amber-100 transition text-center"
                        >
                          {L(
                            '📱 اختيار نغمة رنين مخصّصة من جهازك',
                            '📱 Choisir une sonnerie du téléphone',
                            '📱 Pick Custom Ringtone from Phone'
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/15 space-y-1">
                    <div className="text-[10px] text-white/60">{L('صلاحية الإشعارات', 'Permission OS', 'OS Permission')}</div>
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <ShieldCheck
                        className={`w-4 h-4 ${
                          diagnostics?.permission === 'granted' ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      />
                      <span className="text-white">
                        {diagnostics?.permission === 'granted'
                          ? L('ممنوحة ✓', 'Accordée ✓', 'Granted ✓')
                          : L('بحاجة لتفعيل', 'À autoriser', 'Needs Permission')}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-white/5 border border-white/15 space-y-1">
                    <div className="text-[10px] text-white/60">
                      {L('دقة المنبّه (Android 12+)', 'Alarme exacte', 'Exact Alarm')}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">
                        {diagnostics?.exactAlarm === 'granted'
                          ? L('دقيق للثانية ✓', 'Exact ✓', 'Exact ✓')
                          : diagnostics?.exactAlarm === 'not_applicable'
                            ? L('وضع المتصفح النشط', 'Mode Web actif', 'Active Web Engine')
                            : L('يحتاج إذن الدقة', 'À activer', 'Action Needed')}
                      </span>
                      {diagnostics?.platform === 'native-android' && diagnostics.exactAlarm !== 'granted' && (
                        <button
                          type="button"
                          onClick={() => void requestAndroidExactAlarmSettings()}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/45 text-amber-100 font-bold"
                        >
                          {L('ضبط', 'Régler', 'Fix')}
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playCrystalDroplet(2, true);
                      onToggleMosqueQuiet(mosqueActive ? 0 : 25);
                    }}
                    className={`p-3 rounded-2xl border text-start transition ${
                      mosqueActive
                        ? 'bg-indigo-500/25 border-indigo-300/50 text-indigo-100'
                        : 'bg-white/5 border-white/15 text-white/85 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-[10px] opacity-75">
                      {L('وضع المسجد الذكي (كتم ٢٥ د)', 'Mode Mosquée (25m)', 'Mosque Quiet Mode (25m)')}
                    </div>
                    <div className="text-xs font-bold flex items-center gap-1.5 mt-1">
                      {mosqueActive ? <VolumeX className="w-4 h-4 text-indigo-200" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
                      <span>
                        {mosqueActive
                          ? L('مفعّل — كتم الأذان تلقائياً ✓', 'Actif — Silencieux ✓', 'Active — Auto-Silenced ✓')
                          : L('أنا في المسجد الآن', 'Je suis à la mosquée', 'I am at the Mosque')}
                      </span>
                    </div>
                  </button>
                </div>

                {/* Live 5-Second Test Buttons */}
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <div className="text-xs font-bold text-white">
                      {L('اختبار فوري لوصول الإشعار والصوت', 'Tester les alertes instantanément', 'Instant Delivery & Sound Verification')}
                    </div>
                    <div className="text-[11px] text-white/60">
                      {L(
                        'تأكّد من أن قنوات التمهيد منفصلة تماماً عن قناة الأذان قبل الاعتماد عليها في الصيام.',
                        'Vérifiez la séparation entre le carillon doux et le canal Adhan.',
                        'Verify isolated preparation chime vs Adhan channel before relying on fasting alerts.'
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        audioEngine.playPreAdhanAlert();
                        const res = await sendTestSmartNotification(settings.muezzinId, locale, false, {
                          alertToneId: settings.alertToneId,
                          customRingtoneUri: settings.customRingtoneUri,
                        });
                        setStatusMsg(res.message);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-sky-400/20 hover:bg-sky-400/30 border border-sky-300/35 text-[11px] font-bold text-sky-100 transition"
                    >
                      {L('تجربة رنين التمهيد', 'Test carillon', 'Test Prep Chime')}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await sendTestSmartNotification(settings.muezzinId, locale, true);
                        setStatusMsg(res.message);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-[11px] font-bold text-amber-100 transition"
                    >
                      {L('تجربة قناة الأذان (٥ ث)', 'Test Adhan (5s)', 'Test Adhan (5s)')}
                    </button>
                  </div>
                </div>

                {/* Next 24h Live Alert Timeline */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {L(
                          `الجدول الزمني الذكي للـ ٢٤ ساعة القادمة (${next24hAlerts.length})`,
                          `Chronologie intelligente des prochaines 24h (${next24hAlerts.length})`,
                          `Smart Alert Timeline — Next 24 Hours (${next24hAlerts.length})`
                        )}
                      </span>
                    </h3>
                  </div>

                  <div className="space-y-1.5 max-h-[260px] overflow-y-auto pe-1">
                    {next24hAlerts.length === 0 ? (
                      <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs text-white/60 text-center">
                        {L('لا توجد تنبيهات نشطة — فعّل الصلوات أو المواسم أعلاه.', 'Aucune alerte active.', 'No active alerts in the next 24h.')}
                      </div>
                    ) : (
                      next24hAlerts.map((item) => {
                        const meta = getCategoryMeta(item.category);
                        return (
                          <div
                            key={item.eventKey}
                            className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl bg-white/5 border border-white/10"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${meta.cls}`}>
                                  {meta.label}
                                </span>
                                <span className="text-xs font-bold text-white truncate">{item.title}</span>
                              </div>
                              <p className="text-[11px] text-white/60 truncate mt-0.5">{item.body}</p>
                            </div>
                            <span dir="ltr" className="font-mono text-xs font-bold text-amber-200 shrink-0">
                              {formatClockAr(item.fireAt, schedule.coordinates.timeZone)}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}

            {tab === 'prayers' && (
              <div className="space-y-3">
                {/* Fajr Special Features */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <ToggleCard
                    active={settings.fajrSpecialAdhan}
                    onClick={() => onChangeSettings({ ...settings, fajrSpecialAdhan: !settings.fajrSpecialAdhan })}
                    title={L('أذان الفجر المخصوص', 'Adhan spécial Fajr', 'Dedicated Fajr Adhan')}
                    desc={L('نداء «الصلاة خير من النوم» لصلاة الفجر.', 'Appel authentique du Fajr.', 'Authentic Fajr call (“Prayer is better than sleep”).')}
                  />
                  <ToggleCard
                    active={settings.fajrFadeInWake}
                    onClick={() => onChangeSettings({ ...settings, fajrFadeInWake: !settings.fajrFadeInWake })}
                    title={L('إيقاظ فجر تدريجي ناعم (Fade-In)', 'Réveil Fajr progressif', 'Gentle Fajr Volume Fade-In')}
                    desc={L('يرتفع صوت الفجر بنعومة خلال ٨ ثوانٍ دون فزع.', 'Monte doucement sur 8 secondes.', 'Smooth 8-second volume ramp for peaceful awakening.')}
                  />
                </div>

                {/* Per-Prayer Granular Matrix */}
                <div className="space-y-2.5">
                  {FIVE_PRAYERS.map((pKey) => {
                    const rule = settings.perPrayer[pKey];
                    const pName = getLocalizedPrayerName(pKey, locale);
                    return (
                      <div
                        key={pKey}
                        className="p-3.5 rounded-2xl bg-white/5 border border-white/15 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              role="switch"
                              dir="ltr"
                              aria-checked={rule.enabled}
                              onClick={() => updatePrayerRule(pKey, { enabled: !rule.enabled })}
                              className={`w-9 h-5 rounded-full p-0.5 transition flex items-center ${
                                rule.enabled ? 'bg-emerald-400/80 justify-end' : 'bg-white/20 justify-start'
                              }`}
                              aria-label={pName}
                            >
                              <span className="w-4 h-4 rounded-full bg-white shadow" />
                            </button>
                            <span className="text-sm font-bold text-white">{pName}</span>
                          </div>

                          <select
                            value={rule.mode}
                            disabled={!rule.enabled}
                            onChange={(e) =>
                              updatePrayerRule(pKey, { mode: e.target.value as PrayerAlertSoundMode })
                            }
                            className="rounded-xl bg-slate-900/85 border border-white/20 px-2.5 py-1 text-[11px] text-white disabled:opacity-40"
                          >
                            <option value="full_adhan">{L('أذان كامل', 'Adhan complet', 'Full Adhan')}</option>
                            <option value="short_takbir">{L('تكبيرة مختصرة', 'Takbîr court', 'Short Takbir')}</option>
                            <option value="custom_ringtone">{L('نغمة الرنين المختارة', 'Sonnerie choisie', 'Custom Ringtone')}</option>
                            <option value="crystal_chime">{L('رنين كريستالي', 'Carillon cristal', 'Crystal Chime')}</option>
                            <option value="vibrate_only">{L('اهتزاز فقط', 'Vibreur seul', 'Vibrate Only')}</option>
                            <option value="silent">{L('إشعار صامت', 'Silencieux', 'Silent Banner')}</option>
                          </select>
                        </div>

                        {rule.enabled && rule.mode === 'full_adhan' && (
                          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-400/10 border border-amber-300/20 text-[11px]">
                            <span className="text-amber-100/85 font-semibold shrink-0">
                              {L('مؤذن هذه الصلاة:', 'Muezzin dédié :', 'Prayer Muezzin:')}
                            </span>
                            <select
                              value={rule.customMuezzinId || ''}
                              onChange={(e) =>
                                updatePrayerRule(pKey, {
                                  customMuezzinId: e.target.value || undefined,
                                })
                              }
                              className="bg-slate-900/90 border border-white/15 rounded-lg px-2 py-1 text-white max-w-[210px] truncate focus:outline-none"
                            >
                              <option value="" className="bg-slate-900">
                                {L('المؤذن العام الافتراضي', 'Muezzin principal', 'Default Muezzin')}
                              </option>
                              {MUEZZINS.filter((m) => pKey === 'fajr' || !m.fajrOnly).map((m) => (
                                <option key={m.id} value={m.id} className="bg-slate-900">
                                  {getLocalizedMuezzin(m, locale).name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {rule.enabled && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                            <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/25 border border-white/10">
                              <span className="text-white/70">{L('تمهيد قبل', 'Prép. avant', 'Pre-Alert')}</span>
                              <select
                                value={rule.preAlertMinutes}
                                onChange={(e) =>
                                  updatePrayerRule(pKey, {
                                    preAlertMinutes: Number(e.target.value) as 0 | 5 | 10 | 15 | 20 | 30,
                                  })
                                }
                                className="bg-transparent text-amber-200 font-mono focus:outline-none"
                              >
                                {[0, 5, 10, 15, 20, 30].map((m) => (
                                  <option key={m} value={m} className="bg-slate-900">
                                    {m === 0 ? L('إيقاف', 'Off', 'Off') : `-${m}m`}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/25 border border-white/10">
                              <span className="text-white/70">{L('تذكير الإقامة', 'Iqâmah', 'Iqama')}</span>
                              <select
                                value={rule.iqamaMinutes}
                                onChange={(e) =>
                                  updatePrayerRule(pKey, {
                                    iqamaMinutes: Number(e.target.value) as 0 | 10 | 15 | 20 | 25,
                                  })
                                }
                                className="bg-transparent text-sky-200 font-mono focus:outline-none"
                              >
                                {[0, 10, 15, 20, 25].map((m) => (
                                  <option key={m} value={m} className="bg-slate-900">
                                    {m === 0 ? L('إيقاف', 'Off', 'Off') : `+${m}m`}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/25 border border-white/10">
                              <span className="text-white/70">{L('تدارك الوقت', 'Dernier rappel', 'Rescue')}</span>
                              <select
                                value={rule.lastChanceRescueMinutes}
                                onChange={(e) =>
                                  updatePrayerRule(pKey, {
                                    lastChanceRescueMinutes: Number(e.target.value) as 0 | 15 | 20,
                                  })
                                }
                                className="bg-transparent text-rose-200 font-mono focus:outline-none"
                              >
                                {[0, 15, 20].map((m) => (
                                  <option key={m} value={m} className="bg-slate-900">
                                    {m === 0 ? L('إيقاف', 'Off', 'Off') : `-${m}m`}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'smart' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <ToggleCard
                    active={settings.afterPrayerAthkarAlert !== false}
                    onClick={() =>
                      onChangeSettings({
                        ...settings,
                        afterPrayerAthkarAlert: !(settings.afterPrayerAthkarAlert !== false),
                      })
                    }
                    title={L('أذكار ما بعد الصلاة التلقائية (+١٢ د)', 'Athkar après chaque prière (+12m)', 'Auto Post-Prayer Athkar (+12m)')}
                    desc={L(
                      'تذكير لطيف بعد كل صلاة مفروضة لاختتامها بالتسبيح والأذكار.',
                      'Rappel doux 12 min après chaque prière obligatoire.',
                      'Gentle reminder 12 minutes after every obligatory prayer.'
                    )}
                  />

                  <ToggleCard
                    active={settings.streakGuardianAlert !== false}
                    onClick={() =>
                      onChangeSettings({
                        ...settings,
                        streakGuardianAlert: !(settings.streakGuardianAlert !== false),
                      })
                    }
                    title={L('حارس سلسلة القراءة المسائي (٢٠:٣٠)', 'Gardien de série Coran (20:30)', 'Quran Streak Guardian (20:30)')}
                    desc={L(
                      'تذكير هادئ في المساء للحفاظ على استمرارية وردك القرآني اليومي.',
                      'Rappel bienveillant le soir pour garder votre régularité.',
                      'Calm evening nudge to keep your daily Quran reading streak alive.'
                    )}
                  />

                  <div className="sm:col-span-2 p-3 rounded-2xl bg-white/[0.04] border border-white/15 space-y-2">
                    <div className="text-[11px] font-bold text-amber-200">
                      {L('أسلوب تصعيد التنبيه الذكي', 'Stratégie d’escalade des alertes', 'Smart Alert Escalation Policy')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'instant', label: L('فوري ومباشر', 'Instantané', 'Instant') },
                          { id: 'gentle_ramp', label: L('تدرّج هادئ', 'Progressif doux', 'Gentle Ramp') },
                          { id: 'fajr_persistent', label: L('مُثابر للفجر', 'Persistant Fajr', 'Fajr Persistent') },
                        ] as Array<{ id: NotificationEscalationMode; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChangeSettings({ ...settings, escalationMode: opt.id })}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${
                            (settings.escalationMode || 'gentle_ramp') === opt.id
                              ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                              : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/10'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <ToggleCard
                    active={settings.jumuahOrchestrator}
                    onClick={() =>
                      onChangeSettings({ ...settings, jumuahOrchestrator: !settings.jumuahOrchestrator })
                    }
                    title={L('منظّم يوم الجمعة وساعة الاستجابة', 'Vendredi : Al-Kahf & Heure d’exaucement', 'Jumu‘ah Kahf & Hour of Response')}
                    desc={L(
                      'تذكير سورة الكهف صباحاً + ساعة الاستجابة قبل مغرب الجمعة بـ ٤٥ د.',
                      'Sourate Al-Kahf le matin + dernière heure avant Maghrib.',
                      'Morning Al-Kahf reminder + final 45-min Hour of Response.'
                    )}
                  />

                  <ToggleCard
                    active={settings.tahajjudAlert}
                    onClick={() => onChangeSettings({ ...settings, tahajjudAlert: !settings.tahajjudAlert })}
                    title={L('منبّه الثلث الأخير والتهجد الفلكي', 'Alarme dynamique du Tahajjoud', 'Dynamic Last-Third Tahajjud Alarm')}
                    desc={L(
                      'يتكيّف تلقائياً كل ليلة مع تغيّر طول الليل الفلكي.',
                      'S’ajuste chaque nuit selon la durée astronomique.',
                      'Auto-adapts nightly to true astronomical night length.'
                    )}
                  />

                  <ToggleCard
                    active={settings.suhoorAlert}
                    onClick={() => onChangeSettings({ ...settings, suhoorAlert: !settings.suhoorAlert })}
                    title={L(`تنبيه السحور (-${settings.suhoorMinutesBefore} د · رنين مستقل)`, `Souhour (-${settings.suhoorMinutesBefore}m · carillon)`, `Suhoor (-${settings.suhoorMinutesBefore}m · Chime Only)`)}
                    desc={L(
                      'رنين هادئ منفصل تماماً عن أذان الفجر للاستيقاظ للسحور.',
                      'Carillon distinct de l’Adhan du Fajr.',
                      'Gentle chime strictly separate from Fajr Adhan.'
                    )}
                  />

                  <ToggleCard
                    active={settings.iftarAlert}
                    onClick={() => onChangeSettings({ ...settings, iftarAlert: !settings.iftarAlert })}
                    title={L(`دعاء ما قبل الإفطار (-${settings.iftarMinutesBefore} د · بدون أذان)`, `Pré-Iftar (-${settings.iftarMinutesBefore}m · sans Adhan)`, `Pre-Iftar Dua (-${settings.iftarMinutesBefore}m · No Adhan)`)}
                    desc={L(
                      'يذكّرك بدعاء الصائم قبل المغرب دون أي التباس بصوت الأذان.',
                      'Rappel d’invocation sans jamais lancer l’Adhan trop tôt.',
                      'Reminds you to make Dua — NEVER plays Maghrib Adhan early.'
                    )}
                  />

                  <ToggleCard
                    active={settings.fastingPreNightAlert}
                    onClick={() =>
                      onChangeSettings({ ...settings, fastingPreNightAlert: !settings.fastingPreNightAlert })
                    }
                    title={L('تبييت نية الصيام ليلاً', 'Intention de jeûne la veille', 'Pre-Night Fasting Intention')}
                    desc={L(
                      'تذكير ليلي قبل الإثنين والخميس والأيام البيض وعرفة وعاشوراء.',
                      'Rappel la veille des lundis, jeudis, Jours Blancs et ‘Arafah.',
                      'Evening prompt before Mon/Thu, White Days, Arafah, Ashura.'
                    )}
                  />

                  <ToggleCard
                    active={settings.laylatAlQadrAlert}
                    onClick={() =>
                      onChangeSettings({ ...settings, laylatAlQadrAlert: !settings.laylatAlQadrAlert })
                    }
                    title={L('تحرّي الليالي الوترية عند المغرب', 'Nuits impaires de Ramadan au Maghrib', 'Laylat al-Qadr Odd Nights at Maghrib')}
                    desc={L(
                      'ينبّهك عند مغرب ليالي ٢١، ٢٣، ٢٥، ٢٧، ٢٩ رمضان.',
                      'Alerte au coucher du soleil des nuits impaires.',
                      'Triggers right at sunset when each odd night begins.'
                    )}
                  />

                  <ToggleCard
                    active={settings.athkarAlert}
                    onClick={() => onChangeSettings({ ...settings, athkarAlert: !settings.athkarAlert })}
                    title={L('أذكار الصباح والمساء', 'Athkar matin & soir', 'Morning & Evening Athkar')}
                    desc={L('بعد الشروق بـ ١٥ د وبعد العصر بـ ٣٠ د.', '15m après Chourouq & 30m après Asr.', '15m after Sunrise & 30m after Asr.')}
                  />

                  <ToggleCard
                    active={settings.sunriseShuruqAlert}
                    onClick={() =>
                      onChangeSettings({ ...settings, sunriseShuruqAlert: !settings.sunriseShuruqAlert })
                    }
                    title={L('إشراق الشمس (أجر حجة وعمرة)', 'Ichrâq (16m après lever)', 'Sunrise Ishraq Window')}
                    desc={L(
                      'ينبّهك بعد الشروق بـ ١٦ د لركعتي الإشراق بعد ذكر الفجر.',
                      '16 min après le lever du soleil pour les 2 rak‘at d’Ichrâq.',
                      '16 mins after sunrise for the two blessed Rak‘ahs of Ishraq.'
                    )}
                  />

                  <ToggleCard
                    active={settings.duhaAlert}
                    onClick={() => onChangeSettings({ ...settings, duhaAlert: !settings.duhaAlert })}
                    title={L('نافذة صلاة الضحى', 'Fenêtre de Salat ad-Douhâ', 'Salat al-Duha Window')}
                    desc={L('تذكير رقيق بعد ارتفاع الشمس بـ ٣٥ دقيقة.', '35 min après le lever du soleil.', '35 mins after sunrise.')}
                  />

                  <ToggleCard
                    active={settings.witrNightAlert}
                    onClick={() => onChangeSettings({ ...settings, witrNightAlert: !settings.witrNightAlert })}
                    title={L('تذكير صلاة الوتر', 'Rappel Salat al-Witr', 'Salat al-Witr Night Seal')}
                    desc={L(
                      'بعد العشاء بـ ٦٥ د لختم صلاة يومك بالوتر.',
                      '65 min après Isha pour clôturer votre journée par le Witr.',
                      '65 mins after Isha to seal your daily prayers with Witr.'
                    )}
                  />

                  <ToggleCard
                    active={settings.mulkSleepAlert}
                    onClick={() => onChangeSettings({ ...settings, mulkSleepAlert: !settings.mulkSleepAlert })}
                    title={L('سورة الملك المنجية قبل النوم', 'Sourate Al-Mulk avant sommeil', 'Surah Al-Mulk Before Sleep')}
                    desc={L(
                      'يفتح سورة الملك مباشرة بعد العشاء بساعة وأربعين دقيقة.',
                      'Ouvre directement Sourate Al-Mulk avant le coucher.',
                      'One-tap launch to Surah Al-Mulk before sleep.'
                    )}
                  />

                  <ToggleCard
                    active={settings.salawatHourlyAlert}
                    onClick={() =>
                      onChangeSettings({ ...settings, salawatHourlyAlert: !settings.salawatHourlyAlert })
                    }
                    title={L('نبض الصلاة على النبي ﷺ نهاراً', 'Rappel Salawât ﷺ en journée', 'Daytime Salawat ﷺ Micro-Pulses')}
                    desc={L(
                      '٣ نفحات لطيفة خلال النهار للصلاة والسلام على رسول الله ﷺ.',
                      '3 doux rappels quotidiens pour invoquer les bénédictions sur le Prophète ﷺ.',
                      '3 serene daytime reminders to send Salawat upon the Prophet ﷺ.'
                    )}
                  />

                  <ToggleCard
                    active={settings.fullScreenWakeModal}
                    onClick={() =>
                      onChangeSettings({ ...settings, fullScreenWakeModal: !settings.fullScreenWakeModal })
                    }
                    title={L('محراب الأذان التفاعلي الشامل', 'Sanctuaire interactif d’Adhan', 'Interactive Adhan Sanctuary Overlay')}
                    desc={L(
                      'يعرض شاشة إيقاظ الأذان الكاملة فوق القفل مع أزرار صليتُ والغفوة وكتم المسجد.',
                      'Affiche l’écran de réveil Adhan complet avec validation, rappel et silence.',
                      'Displays full-screen lock-screen Adhan wake overlay with Prayed, Snooze & Mosque Quiet.'
                    )}
                  />
                </div>

                {/* v6.4 Instant Full-Screen Adhan Wake Preview */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-amber-500/10 border border-amber-300/25 text-xs">
                  <div className="text-amber-100 font-bold">
                    {L(
                      'اختبار شاشة إيقاظ الأذان الكاملة (Samsung / iPhone)',
                      'Tester l’écran de réveil Adhan plein écran',
                      'Test Full-Screen Adhan Wake Overlay'
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('mishkah-preview-adhan-wake'));
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-amber-100 font-extrabold text-[11px] transition"
                  >
                    {L('معاينة فورية ✨', 'Aperçu immédiat ✨', 'Preview Now ✨')}
                  </button>
                </div>

                {/* Tahajjud Timing + On-Device Habit Learning */}
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1.5">
                    <span className="font-bold text-white/85 flex items-center gap-1.5">
                      <MoonStar className="w-3.5 h-3.5 text-violet-300" />
                      <span>{L('توقيت منبّه التهجد', 'Horaire du Tahajjoud', 'Tahajjud Alarm Mode')}</span>
                    </span>
                    <select
                      value={settings.tahajjudMode}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          tahajjudMode: e.target.value as NotificationSettings['tahajjudMode'],
                        })
                      }
                      className="w-full rounded-xl bg-slate-900/85 border border-white/20 px-3 py-2 text-xs text-white"
                    >
                      <option value="last_third_start">{L('بداية الثلث الأخير من الليل', 'Début du dernier tiers', 'Start of Last Third')}</option>
                      <option value="before_fajr_45">{L('قبل الفجر بـ ٤٥ دقيقة', '45 min avant Fajr', '45 mins before Fajr')}</option>
                      <option value="before_fajr_30">{L('قبل الفجر بـ ٣٠ دقيقة', '30 min avant Fajr', '30 mins before Fajr')}</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <span className="font-bold text-white/85 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-amber-300" />
                      <span>{L('ساعة الخشوع الذهبية (تعلّم محلي)', 'Heure dorée apprise', 'Learned Golden Hour (On-Device)')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSettings({ ...settings, adaptiveHabitWird: !settings.adaptiveHabitWird })
                      }
                      className={`w-full rounded-xl px-3 py-2 border text-start transition ${
                        settings.adaptiveHabitWird
                          ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                          : 'bg-white/5 border-white/15 text-white/70'
                      }`}
                    >
                      {settings.adaptiveHabitWird
                        ? L(`مفعّل — التوقيت المتعلّم حالياً: ${String(goldenHour).padStart(2, '0')}:15`, `Actif — Heure idéale : ${String(goldenHour).padStart(2, '0')}:15`, `Active — Learned Ideal Time: ${String(goldenHour).padStart(2, '0')}:15`)
                        : L('متوقف — انقر للتفعيل', 'Inactif — cliquer pour activer', 'Paused — tap to enable')}
                    </button>
                  </div>

                  {/* Suhoor & Pre-Iftar Lead-Time Selectors */}
                  <div className="space-y-1.5">
                    <span className="font-bold text-white/85">
                      {L('مهلة تنبيه السحور قبل الفجر', 'Délai rappel Souhour', 'Suhoor Lead Time')}
                    </span>
                    <select
                      value={settings.suhoorMinutesBefore}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          suhoorMinutesBefore: Number(e.target.value) as 15 | 30 | 45,
                        })
                      }
                      className="w-full rounded-xl bg-slate-900/85 border border-white/20 px-3 py-2 text-xs text-white"
                    >
                      <option value={15}>{L('قبل الفجر بـ ١٥ دقيقة', '15 min avant Fajr', '15 mins before Fajr')}</option>
                      <option value={30}>{L('قبل الفجر بـ ٣٠ دقيقة', '30 min avant Fajr', '30 mins before Fajr')}</option>
                      <option value={45}>{L('قبل الفجر بـ ٤٥ دقيقة', '45 min avant Fajr', '45 mins before Fajr')}</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <span className="font-bold text-white/85">
                      {L('مهلة تذكير دعاء الإفطار قبل المغرب', 'Délai rappel Pré-Iftar', 'Pre-Iftar Lead Time')}
                    </span>
                    <select
                      value={settings.iftarMinutesBefore}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          iftarMinutesBefore: Number(e.target.value) as 10 | 15,
                        })
                      }
                      className="w-full rounded-xl bg-slate-900/85 border border-white/20 px-3 py-2 text-xs text-white"
                    >
                      <option value={10}>{L('قبل المغرب بـ ١٠ دقائق', '10 min avant Maghrib', '10 mins before Maghrib')}</option>
                      <option value={15}>{L('قبل المغرب بـ ١٥ دقيقة', '15 min avant Maghrib', '15 mins before Maghrib')}</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <span className="font-bold text-white/85 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-sky-300" />
                      <span>{L('مدة الغفوة الذكية (Snooze) على شاشة القفل', 'Durée de rappel (Snooze)', 'Lockscreen Snooze Interval')}</span>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {([5, 10, 15] as const).map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => onChangeSettings({ ...settings, snoozeDefaultMinutes: mins })}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                            settings.snoozeDefaultMinutes === mins
                              ? 'bg-sky-400/25 border-sky-300/50 text-sky-100'
                              : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/15'
                          }`}
                        >
                          {L(`غفوة ${mins} دقائق`, `${mins} min`, `${mins} mins`)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'platforms' && (
              <div className="space-y-4">
                {/* SAMSUNG ONE UI GALAXY PRO SUITE */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-sky-950/55 via-slate-900/75 to-indigo-950/45 border border-sky-300/35 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-sky-500/25 border border-sky-300/45 flex items-center justify-center text-sky-200 shrink-0">
                        <Zap className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs sm:text-sm font-extrabold text-white">
                          {L(
                            'منظومة Samsung One UI المتقدمة (S / Z Fold / Z Flip / Watch)',
                            'Suite Avancée Samsung One UI & Galaxy',
                            'Samsung One UI & Galaxy Pro Suite'
                          )}
                        </h3>
                        <p className="text-[10.5px] text-sky-100/75">
                          {L(
                            'إضاءة الحافة Edge Lighting+ · شريط Now Bar · ساعة Galaxy Watch · تجاوز الصامت لقناة المنبّه · أوضاع وروتينات سامسونج',
                            'Edge Lighting+ · Now Bar · Galaxy Watch · Flux Alarme · Modes & Routines',
                            'Edge Lighting+ · Now Bar · Galaxy Watch · Alarm Stream Bypass · Modes & Routines'
                          )}
                        </p>
                      </div>
                    </div>
                    {onPreviewEdgeLighting && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewEdgeLighting(
                            settings.samsung.edgeLightingStyle,
                            settings.samsung.edgeLightingColorMode
                          )
                        }
                        className="px-3 py-1.5 rounded-full bg-sky-400/25 hover:bg-sky-400/35 border border-sky-300/50 text-[11px] font-extrabold text-sky-50 active:scale-95 transition touch-manipulation"
                      >
                        {L('✨ معاينة إضاءة الحافة الآن', '✨ Tester Edge Lighting', '✨ Preview Edge Lighting')}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <ToggleCard
                      active={settings.samsung.edgeLightingEnabled}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          samsung: {
                            ...settings.samsung,
                            edgeLightingEnabled: !settings.samsung.edgeLightingEnabled,
                          },
                        })
                      }
                      title={L('إضاءة الحافة المضيئة Edge Lighting+', 'Éclairage des bords Edge Lighting+', 'Samsung Edge Lighting+ Aura')}
                      desc={L(
                        'توهّج بصري حول حواف الشاشة المنحنية والقابلة للطي عند كل تنبيه أو أذان.',
                        'Halo lumineux sur les bords incurvés et pliables à chaque alerte.',
                        'Radiant edge perimeter glow on Galaxy & Foldable screens on alerts.'
                      )}
                    />

                    <ToggleCard
                      active={settings.samsung.nowBarLivePill}
                      onClick={() => {
                        onChangeSettings({
                          ...settings,
                          samsung: {
                            ...settings.samsung,
                            nowBarLivePill: !settings.samsung.nowBarLivePill,
                          },
                        });
                        onToggleLiveUpdate?.();
                      }}
                      title={L('شريط Now Bar والإشعار الحي المستمر', 'Now Bar & Notification Live', 'One UI Now Bar & Live Pill')}
                      desc={L(
                        'يعرض عدّاد الصلاة القادمة وشريط التقدم الحي على شاشة القفل و AOD.',
                        'Affiche le compte à rebours en direct sur l’écran verrouillé One UI.',
                        'Pins live prayer countdown & progress bar on One UI Lock Screen & AOD.'
                      )}
                    />

                    <ToggleCard
                      active={settings.samsung.briefLockscreenStyle}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          samsung: {
                            ...settings.samsung,
                            briefLockscreenStyle: !settings.samsung.briefLockscreenStyle,
                          },
                        })
                      }
                      title={L('نمط الإشعار الموجز Samsung Brief', 'Style Compact Samsung Brief', 'Samsung Brief Compact Style')}
                      desc={L(
                        'يعرض العناوين مركّزة ومختصرة تناسب كبسولة Now Bar وشاشة الغلاف Z Flip.',
                        'Condense les titres pour Now Bar et l’écran externe Z Flip.',
                        'Concise headlines tuned for Now Bar & Z Flip FlexWindow cover.'
                      )}
                    />

                    <ToggleCard
                      active={settings.samsung.galaxyWatchBridge}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          samsung: {
                            ...settings.samsung,
                            galaxyWatchBridge: !settings.samsung.galaxyWatchBridge,
                          },
                        })
                      }
                      title={L('تكامل ساعة Galaxy Watch و Wear OS', 'Actions Galaxy Watch / Wear OS', 'Galaxy Watch Wrist Actions')}
                      desc={L(
                        'يرسل أزرار «صليتُ ✓» و«الأذكار» و«سكون المسجد» مباشرة إلى معصمك.',
                        'Ajoute les actions rapides directement sur votre Galaxy Watch.',
                        'Bridges Prayed ✓, Athkar, and Quiet 25m buttons to Galaxy Watch.'
                      )}
                    />
                  </div>

                  {/* Edge Lighting Style, Color & Samsung Alarm Stream + Vibration */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                      <span className="font-bold text-sky-100 block">
                        {L('نمط ولون إضاءة الحافة Edge Lighting+:', 'Style & couleur Edge Lighting+ :', 'Edge Lighting+ Style & Color:')}
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={settings.samsung.edgeLightingStyle}
                          onChange={(e) =>
                            onChangeSettings({
                              ...settings,
                              samsung: {
                                ...settings.samsung,
                                edgeLightingStyle: e.target.value as SamsungEdgeStyle,
                              },
                            })
                          }
                          className="rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-2 text-xs text-white"
                        >
                          <option value="eclipse">{L('توهّج الخسوف', 'Éclipse', 'Eclipse')}</option>
                          <option value="prism">{L('موجة الطيف', 'Prisme', 'Prism Wave')}</option>
                          <option value="crescent">{L('نبض الهلال', 'Croissant', 'Crescent')}</option>
                          <option value="fireflies">{L('يراع السكينة', 'Lucioles', 'Fireflies')}</option>
                          <option value="spotlight">{L('هالة الحرم', 'Spotlight', 'Spotlight')}</option>
                        </select>
                        <select
                          value={settings.samsung.edgeLightingColorMode}
                          onChange={(e) =>
                            onChangeSettings({
                              ...settings,
                              samsung: {
                                ...settings.samsung,
                                edgeLightingColorMode: e.target.value as SamsungEdgeColorMode,
                              },
                            })
                          }
                          className="rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-2 text-xs text-white"
                        >
                          <option value="circadian">{L('فلكي تلقائي', 'Circadien', 'Circadian')}</option>
                          <option value="gold">{L('ذهبي الحرم', 'Or Haram', 'Haram Gold')}</option>
                          <option value="emerald">{L('زمردي', 'Émeraude', 'Emerald')}</option>
                          <option value="cyan">{L('سماوي', 'Cyan', 'Cyan')}</option>
                        </select>
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                      <span className="font-bold text-sky-100 flex items-center gap-1.5">
                        <Radio className="w-3.5 h-3.5 text-amber-300" />
                        <span>{L('قناة الصوت على أجهزة سامسونج وأندرويد:', 'Canal audio Samsung / Android :', 'Samsung Audio Stream Channel:')}</span>
                      </span>
                      <select
                        value={settings.alarmStreamMode}
                        onChange={(e) =>
                          onChangeSettings({
                            ...settings,
                            alarmStreamMode: e.target.value as AlarmStreamMode,
                          })
                        }
                        className="w-full rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-2 text-xs text-white"
                      >
                        <option value="notification">
                          {L('قناة الإشعارات (يحترم وضع الصامت والاهتزاز)', 'Canal Notification (respecte silencieux)', 'Notification Stream (Respects Mute)')}
                        </option>
                        <option value="alarm_bypass_silent">
                          {L('قناة المنبّه Alarm (يرنّ للأذان حتى لو كان الهاتف صامتاً)', 'Canal Alarme (sonne même en silencieux)', 'Alarm Stream (Rings Even on Silent)')}
                        </option>
                      </select>
                    </div>

                    <div className="p-3 rounded-2xl bg-black/30 border border-white/10 space-y-2 sm:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sky-100 flex items-center gap-1.5">
                          <Vibrate className="w-3.5 h-3.5 text-emerald-300" />
                          <span>{L('هندسة نبضات الاهتزاز الحسي (Vibration Pattern):', 'Chorégraphie de vibration :', 'Tactile Vibration Pattern:')}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const arr = resolveVibrationPatternArray(settings.vibrationPattern);
                            if (arr.length > 0 && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                              navigator.vibrate(arr);
                            }
                            setStatusMsg(L('تم إرسال نبضة الاهتزاز المختارة ✓', 'Vibration testée ✓', 'Tested selected vibration pattern ✓'));
                          }}
                          className="px-2.5 py-1 rounded-full bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-300/40 text-[10.5px] font-bold text-emerald-100"
                        >
                          {L('اختبار الاهتزاز', 'Tester', 'Test Vibrate')}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'adhan_cadence', label: L('إيقاع الأذان', 'Cadence Adhan', 'Adhan Cadence') },
                            { id: 'heartbeat_soft', label: L('نبضة قلب هادئة', 'Battement doux', 'Soft Heartbeat') },
                            { id: 'double_tap', label: L('نقرة مزدوجة', 'Double Tap', 'Double Tap') },
                            { id: 'gentle_wave', label: L('موجة لطيفة', 'Onde douce', 'Gentle Wave') },
                            { id: 'none', label: L('بدون اهتزاز', 'Sans vibreur', 'None') },
                          ] as Array<{ id: VibrationProfileId; label: string }>
                        ).map((vib) => (
                          <button
                            key={vib.id}
                            type="button"
                            onClick={() => onChangeSettings({ ...settings, vibrationPattern: vib.id })}
                            className={`px-3 py-1 rounded-full border text-[11px] font-bold transition ${
                              settings.vibrationPattern === vib.id
                                ? 'bg-sky-500/30 border-sky-300/50 text-sky-50'
                                : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/15'
                            }`}
                          >
                            {vib.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Samsung Modes & Routines / Bixby URI Quick Triggers */}
                  <div className="p-3 rounded-2xl bg-black/35 border border-white/10 space-y-2">
                    <div className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
                      <Watch className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {L(
                          'أوامر «أوضاع وروتينات سامسونج» و Bixby (Modes & Routines Deep-Links)',
                          'Déclencheurs Samsung Modes & Routines',
                          'Samsung Modes & Routines Automation Triggers'
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10.5px]">
                      {[
                        {
                          label: L('كتم المسجد ٣٠د عند الوصول', 'Silence Mosquée 30m', 'Mosque Quiet 30m'),
                          uri: 'mishkah://open?action=mosque_quiet&minutes=30',
                        },
                        {
                          label: L('تفعيل وضع عدم الإزعاج للصلاة', 'Activer NPD Prière', 'Enable Prayer DND'),
                          uri: 'mishkah://open?action=prayer_dnd_on',
                        },
                        {
                          label: L('فتح وضع السرير الليلي AOD', 'Ouvrir StandBy AOD', 'Open Night AOD StandBy'),
                          uri: 'mishkah://open?sheet=standby',
                        },
                      ].map((item) => (
                        <button
                          key={item.uri}
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(item.uri);
                            setStatusMsg(
                              L(
                                `تم نسخ رابط الروتين: ${item.uri} ✓`,
                                `Lien Routine copié : ${item.uri} ✓`,
                                `Copied Routine trigger: ${item.uri} ✓`
                              )
                            );
                          }}
                          className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/15 text-start flex items-center justify-between gap-2 transition"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">{item.label}</div>
                            <div dir="ltr" className="font-mono text-[9.5px] text-sky-200/80 truncate">
                              {item.uri}
                            </div>
                          </div>
                          <Copy className="w-3.5 h-3.5 text-white/70 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* IPHONE / IOS 18-26 PRO SUITE */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-950/45 via-slate-900/75 to-violet-950/40 border border-amber-300/35 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-300/45 flex items-center justify-center text-amber-200 shrink-0">
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs sm:text-sm font-extrabold text-white">
                          {L(
                            'منظومة iPhone و iOS المتقدمة (Dynamic Island / Focus / Apple Watch)',
                            'Suite Avancée iPhone & iOS (Dynamic Island / Focus)',
                            'iPhone & iOS Pro Suite (Dynamic Island / Focus / Watch)'
                          )}
                        </h3>
                        <p className="text-[10.5px] text-amber-100/75">
                          {L(
                            'تمدّد الجزيرة التفاعلية · تنبيهات Time-Sensitive · ملخص الإشعارات المجدول · تجميع حسب الفئة · Apple Watch',
                            'Dynamic Island · Alertes Time-Sensitive · Résumé programmé · Apple Watch',
                            'Live Island Morphing · Time-Sensitive Focus Bypass · Scheduled Summary · Watch'
                          )}
                        </p>
                      </div>
                    </div>
                    {onOpenIOSSafariStudio && (
                      <button
                        type="button"
                        onClick={onOpenIOSSafariStudio}
                        className="px-3 py-1.5 rounded-full bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/50 text-[11px] font-extrabold text-amber-100 active:scale-95 transition"
                      >
                        {L('استوديو iOS & Push ←', 'Studio iOS & Push →', 'iOS & Push Studio →')}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <ToggleCard
                      active={settings.iphone.dynamicIslandLiveAlerts}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          iphone: {
                            ...settings.iphone,
                            dynamicIslandLiveAlerts: !settings.iphone.dynamicIslandLiveAlerts,
                          },
                        })
                      }
                      title={L('تفاعل الجزيرة الديناميكية Dynamic Island', 'Alertes dans la Dynamic Island', 'Dynamic Island Live Alert Morphing')}
                      desc={L(
                        'تتوسّع الكبسولة العلوية عند كل تنبيه أو أذان بأزرار «صليتُ» و«غفوة».',
                        'La pilule supérieure s’anime à chaque alerte avec boutons rapides.',
                        'Morphs the top capsule on every alert with Prayed & Snooze actions.'
                      )}
                    />

                    {onToggleIslandCapsule && (
                      <ToggleCard
                        active={showIslandCapsule}
                        onClick={onToggleIslandCapsule}
                        title={L('إظهار كبسولة Dynamic Island دائماً', 'Afficher Dynamic Island sur tout appareil', 'Always Show Dynamic Island Capsule')}
                        desc={L(
                          'تفعيل كبسولة الجزيرة الديناميكية أعلى الشاشة على iPhone والأجهزة الأخرى.',
                          'Affiche la capsule Live Activity en haut sur iPhone et autres écrans.',
                          'Displays the Live Activity capsule at top on iPhone and Android/Web.'
                        )}
                      />
                    )}

                    <ToggleCard
                      active={settings.iphone.timeSensitivePrayers}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          iphone: {
                            ...settings.iphone,
                            timeSensitivePrayers: !settings.iphone.timeSensitivePrayers,
                          },
                        })
                      }
                      title={L('إشعارات حساسة للوقت (Time-Sensitive)', 'Alertes urgentes (Focus Bypass)', 'iOS Time-Sensitive Prayer Delivery')}
                      desc={L(
                        'تسمح لأذان الصلوات الخمس والسحور بتجاوز نمط التركيز (Focus Mode) على iPhone.',
                        'Permet aux 5 prières de traverser le mode Concentration iOS.',
                        'Allows obligatory Adhan & Suhoor to break through iOS Focus Modes.'
                      )}
                    />

                    <ToggleCard
                      active={settings.iphone.scheduledSummarySecondary}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          iphone: {
                            ...settings.iphone,
                            scheduledSummarySecondary: !settings.iphone.scheduledSummarySecondary,
                          },
                        })
                      }
                      title={L('توافق الملخص المجدول (Scheduled Summary)', 'Résumé programmé iOS (Passif)', 'iOS Scheduled Summary Friendly')}
                      desc={L(
                        'يرسل الأذكار والضحى والصلوات ﷺ بمستوى هادئ لتُجمع في ملخص iPhone اليومي.',
                        'Envoie Athkar & rappels secondaires au résumé programmé iOS.',
                        'Marks Athkar & optional reminders as passive for Apple Scheduled Summary.'
                      )}
                    />

                    <ToggleCard
                      active={settings.iphone.threadGrouping}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          iphone: {
                            ...settings.iphone,
                            threadGrouping: !settings.iphone.threadGrouping,
                          },
                        })
                      }
                      title={L('تجميع الإشعارات حسب الموضوع (Thread Stacks)', 'Regroupement par catégorie', 'Smart Notification Thread Stacking')}
                      desc={L(
                        'يرتّب تنبيهات الصلاة والصيام والأذكار في مجموعات أنيقة على شاشة قفل iPhone.',
                        'Empile proprement prières, jeûne et Athkar sur l’écran verrouillé.',
                        'Stacks Prayer, Fasting, and Athkar notifications cleanly on Lock Screen.'
                      )}
                    />

                    <ToggleCard
                      active={settings.iphone.appleWatchMirrorActions}
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          iphone: {
                            ...settings.iphone,
                            appleWatchMirrorActions: !settings.iphone.appleWatchMirrorActions,
                          },
                        })
                      }
                      title={L('مزامنة أزرار Apple Watch و StandBy', 'Synchronisation Apple Watch', 'Apple Watch & StandBy Mirroring')}
                      desc={L(
                        'يمرّر أزرار التسجيل الفوري والغفوة وعداد التسبيح لساعة آبل ووضع StandBy.',
                        'Synchronise les actions et le compteur vers l’Apple Watch.',
                        'Mirrors instant prayer actions and live activity countdown to Apple Watch.'
                      )}
                    />
                  </div>
                </div>
              </div>
            )}

            {tab === 'custom' && (
              <div className="space-y-4">
                {/* Custom Spiritual Reminder Builder */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-cyan-950/40 via-slate-900/60 to-emerald-950/35 border border-cyan-300/25 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-cyan-100 flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-cyan-300" />
                      <span>
                        {L(
                          'منشئ التذكيرات الروحانية المخصّصة',
                          'Créateur de rappels personnalisés',
                          'Custom Spiritual Reminder Builder'
                        )}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-white/60">
                      {(settings.customReminders || []).length}
                    </span>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const title = newRemTitle.trim();
                      if (!title) return;
                      const created: CustomSmartReminder = {
                        id: `rem-${Date.now()}`,
                        title,
                        timeHHMM: newRemTime,
                        daysOfWeek: newRemDays.length > 0 ? [...newRemDays].sort() : [0, 1, 2, 3, 4, 5, 6],
                        soundMode: newRemSound,
                        deepLinkUrl: newRemTarget,
                        enabled: true,
                      };
                      const next: NotificationSettings = {
                        ...settings,
                        customReminders: [created, ...(settings.customReminders || [])],
                      };
                      setNewRemTitle('');
                      if (next.enabled) void commitAndReschedule(next);
                      else onChangeSettings(next);
                    }}
                    className="space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newRemTitle}
                        onChange={(e) => setNewRemTitle(e.target.value)}
                        placeholder={L('مثال: قراءة صفحة من سورة البقرة', 'Ex : 1 page de Coran', 'e.g. Read 1 page of Al-Baqarah')}
                        className="sm:col-span-2 rounded-xl bg-slate-950/80 border border-white/20 px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-cyan-300"
                      />
                      <input
                        type="time"
                        value={newRemTime}
                        onChange={(e) => setNewRemTime(e.target.value)}
                        dir="ltr"
                        className="rounded-xl bg-slate-950/80 border border-white/20 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-300"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { d: 0, ar: 'أح', fr: 'Di', en: 'Su' },
                          { d: 1, ar: 'إث', fr: 'Lu', en: 'Mo' },
                          { d: 2, ar: 'ثل', fr: 'Ma', en: 'Tu' },
                          { d: 3, ar: 'أر', fr: 'Me', en: 'We' },
                          { d: 4, ar: 'خم', fr: 'Je', en: 'Th' },
                          { d: 5, ar: 'جم', fr: 'Ve', en: 'Fr' },
                          { d: 6, ar: 'سب', fr: 'Sa', en: 'Sa' },
                        ] as const
                      ).map((wd) => {
                        const active = newRemDays.includes(wd.d);
                        return (
                          <button
                            key={wd.d}
                            type="button"
                            onClick={() =>
                              setNewRemDays((prev) =>
                                prev.includes(wd.d) ? prev.filter((x) => x !== wd.d) : [...prev, wd.d]
                              )
                            }
                            className={`w-8 h-8 rounded-full text-[10px] font-bold border transition ${
                              active
                                ? 'bg-cyan-400/25 border-cyan-300/50 text-cyan-50'
                                : 'bg-white/5 border-white/15 text-white/60 hover:bg-white/10'
                            }`}
                          >
                            {L(wd.ar, wd.fr, wd.en)}
                          </button>
                        );
                      })}

                      <select
                        value={newRemSound}
                        onChange={(e) => setNewRemSound(e.target.value as 'crystal_chime' | 'vibrate_only' | 'silent')}
                        className="ms-auto rounded-lg bg-slate-950/80 border border-white/20 px-2.5 py-1.5 text-[11px] text-white"
                      >
                        <option value="crystal_chime">{L('نغمة ناعمة', 'Carillon doux', 'Gentle chime')}</option>
                        <option value="vibrate_only">{L('اهتزاز فقط', 'Vibreur seul', 'Vibrate only')}</option>
                        <option value="silent">{L('صامت', 'Silencieux', 'Silent')}</option>
                      </select>

                      <select
                        value={newRemTarget}
                        onChange={(e) => setNewRemTarget(e.target.value)}
                        className="rounded-lg bg-slate-950/80 border border-white/20 px-2.5 py-1.5 text-[11px] text-white"
                      >
                        <option value="/?sheet=quran">{L('فتح المصحف', 'Ouvrir Coran', 'Open Quran')}</option>
                        <option value="/?sheet=khatmah">{L('الأذكار والختمة', 'Athkar & Khatmah', 'Athkar & Khatmah')}</option>
                        <option value="/?sheet=worship">{L('رفيق العبادة', 'Compagnon', 'Worship')}</option>
                        <option value="/?sheet=night">{L('القيام والتهجد', 'Nuit & Qiyam', 'Night & Qiyam')}</option>
                      </select>

                      <button
                        type="submit"
                        disabled={!newRemTitle.trim()}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-cyan-400/25 hover:bg-cyan-400/35 disabled:opacity-40 border border-cyan-300/45 text-xs font-extrabold text-cyan-50 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{L('إضافة', 'Ajouter', 'Add')}</span>
                      </button>
                    </div>
                  </form>

                  {/* Custom Reminders List */}
                  <div className="space-y-1.5 pt-1">
                    {(settings.customReminders || []).length === 0 ? (
                      <p className="text-[11px] text-white/55 text-center py-2">
                        {L('لا توجد تذكيرات مخصّصة بعد.', 'Aucun rappel personnalisé pour le moment.', 'No custom reminders added yet.')}
                      </p>
                    ) : (
                      (settings.customReminders || []).map((rem) => (
                        <div
                          key={rem.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/30 border border-white/12"
                        >
                          <div className="min-w-0">
                            <div className={`text-xs font-bold truncate ${rem.enabled ? 'text-white' : 'text-white/45 line-through'}`}>
                              {rem.title}
                            </div>
                            <div className="text-[10px] font-mono text-cyan-200/80" dir="ltr">
                              {rem.timeHHMM} · {rem.soundMode} · {rem.daysOfWeek.length === 7 ? L('يومياً', 'Tous les jours', 'Daily') : `${rem.daysOfWeek.length}d/w`}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const next: NotificationSettings = {
                                  ...settings,
                                  customReminders: (settings.customReminders || []).map((x) =>
                                    x.id === rem.id ? { ...x, enabled: !x.enabled } : x
                                  ),
                                };
                                if (next.enabled) void commitAndReschedule(next);
                                else onChangeSettings(next);
                              }}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                                rem.enabled
                                  ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                                  : 'bg-white/5 border-white/15 text-white/60'
                              }`}
                            >
                              {rem.enabled ? L('مفعّل', 'Actif', 'On') : L('متوقف', 'Pause', 'Off')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next: NotificationSettings = {
                                  ...settings,
                                  customReminders: (settings.customReminders || []).filter((x) => x.id !== rem.id),
                                };
                                if (next.enabled) void commitAndReschedule(next);
                                else onChangeSettings(next);
                              }}
                              aria-label={L('حذف', 'Supprimer', 'Delete')}
                              className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-300/30 text-rose-200"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Interactive Alert Simulator */}
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/15 space-y-2.5">
                  <div className="text-xs font-extrabold text-amber-100 flex items-center gap-1.5">
                    <BellRing className="w-4 h-4 text-amber-300" />
                    <span>
                      {L('محاكي اختبار التنبيهات والاهتزاز', 'Simulateur d’alertes & haptique', 'Interactive Alert Simulator')}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'adhan', label: L('أذان الفجر', 'Adhan Fajr', 'Fajr Adhan') },
                        { id: 'pre_adhan', label: L('تمهيد الوضوء', 'Prép. Wudu', 'Pre-Adhan Wudu') },
                        { id: 'iqama', label: L('الإقامة', 'Iqâmah', 'Iqama') },
                        { id: 'rescue', label: L('تدارك الصلاة', 'Rappel doux', 'Rescue') },
                        { id: 'tahajjud', label: L('التهجد', 'Tahajjoud', 'Tahajjud') },
                      ] as const
                    ).map((sim) => (
                      <button
                        key={sim.id}
                        type="button"
                        disabled={simBusy !== null}
                        onClick={async () => {
                          setSimBusy(sim.id);
                          try {
                            const res = await simulateSmartAlertPreview(sim.id, settings, locale);
                            setStatusMsg(res.message);
                            setHistoryLog(await getNotificationHistoryLog());
                          } finally {
                            setSimBusy(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 disabled:opacity-50 border border-amber-300/35 text-[11px] font-bold text-amber-100 transition"
                      >
                        <Play className="w-3 h-3" />
                        <span>{sim.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Delivery & Adherence History Log */}
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/15 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                      <History className="w-4 h-4 text-emerald-300" />
                      <span>{L('سجل التنبيهات والاختبارات الأخيرة', 'Journal des alertes récentes', 'Delivery & Test History Log')}</span>
                    </div>
                    {historyLog.length > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          await clearNotificationHistoryLog();
                          setHistoryLog([]);
                        }}
                        className="text-[10px] font-bold text-rose-200 hover:text-rose-100 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-300/25"
                      >
                        {L('مسح السجل', 'Vider', 'Clear Log')}
                      </button>
                    )}
                  </div>
                  {historyLog.length === 0 ? (
                    <p className="text-[11px] text-white/55 text-center py-3">
                      {L('لا توجد أحداث مسجلة بعد — جرّب محاكي التنبيهات أعلاه.', 'Aucun événement enregistré.', 'No events logged yet — try the simulator above.')}
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-[220px] overflow-y-auto pe-1">
                      {historyLog.map((entry) => {
                        const meta = getCategoryMeta(entry.category);
                        return (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-[11px]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border shrink-0 ${meta.cls}`}>
                                {meta.label}
                              </span>
                              <span className="text-white/90 truncate">{entry.title}</span>
                            </div>
                            <span className="text-[10px] font-mono text-white/55 shrink-0" dir="ltr">
                              {new Date(entry.ts).toLocaleTimeString(isAr ? 'ar-EG' : isFr ? 'fr-FR' : 'en-US', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'context' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <ToggleCard
                    active={settings.flipToSilence}
                    onClick={() => onChangeSettings({ ...settings, flipToSilence: !settings.flipToSilence })}
                    title={L('قلب الهاتف لكتم الأذان', 'Retourner pour couper l’Adhan', 'Flip Phone Face-Down to Mute')}
                    desc={L('اقلب الهاتف على وجهه لإسكات الأذان بلطف فوراً.', 'Retournez l’écran vers le bas pour silence immédiat.', 'Turn phone face-down to silence active Adhan.')}
                  />

                  <ToggleCard
                    active={settings.travelQasrAlert}
                    onClick={() => onChangeSettings({ ...settings, travelQasrAlert: !settings.travelQasrAlert })}
                    title={L('الوعي بالسفر ورخص القصر (> ٨٠ كم)', 'Détection de voyage (> 80 km)', 'Travel & Qasr Auto-Detect (> 80 km)')}
                    desc={L('ينبّهك عند تجاوز مسافة القصر لتحديث المواقيت ودعاء السفر.', 'Propose mise à jour et prière du voyageur.', 'Prompts travel prayer times & Qasr guidance automatically.')}
                  />

                  <ToggleCard
                    active={settings.antiFatigueEnabled}
                    onClick={() =>
                      onChangeSettings({ ...settings, antiFatigueEnabled: !settings.antiFatigueEnabled })
                    }
                    title={L('سياسة الرفق ومنع الإرهاق التنبيهي', 'Anti-fatigue & douceur', 'Gentle Anti-Fatigue Throttling')}
                    desc={L('يتراجع برفق إذا تجاهلت تذكيراً غير مفروض ٣ مرات.', 'S’adapte sans jamais harceler.', 'Softly backs off if optional reminders are dismissed 3×.')}
                  />

                  <ToggleCard
                    active={settings.quietHoursEnabled}
                    onClick={() =>
                      onChangeSettings({ ...settings, quietHoursEnabled: !settings.quietHoursEnabled })
                    }
                    title={L('ساعات الهدوء الليلية', 'Heures calmes nocturnes', 'Adaptive Quiet Hours')}
                    desc={L(
                      `كتم التذكيرات الثانوية من ${settings.quietStartHour}:00 إلى ${settings.quietEndHour}:00 (مع استثناء الفجر).`,
                      `Silencieux de ${settings.quietStartHour}h à ${settings.quietEndHour}h (sauf Fajr).`,
                      `Silences secondary reminders ${settings.quietStartHour}:00–${settings.quietEndHour}:00 (Fajr exempt).`
                    )}
                  />
                </div>

                {settings.quietHoursEnabled && (
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/15 grid grid-cols-2 gap-3 text-xs">
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-white/75">{L('بداية الهدوء', 'Début', 'Quiet Start')}</span>
                      <select
                        value={settings.quietStartHour}
                        onChange={(e) =>
                          onChangeSettings({ ...settings, quietStartHour: Number(e.target.value) })
                        }
                        className="rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-1 font-mono text-white"
                      >
                        {[21, 22, 23, 0].map((h) => (
                          <option key={h} value={h} className="bg-slate-900">
                            {String(h).padStart(2, '0')}:00
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-white/75">{L('نهاية الهدوء', 'Fin', 'Quiet End')}</span>
                      <select
                        value={settings.quietEndHour}
                        onChange={(e) =>
                          onChangeSettings({ ...settings, quietEndHour: Number(e.target.value) })
                        }
                        className="rounded-xl bg-slate-900/90 border border-white/20 px-2.5 py-1 font-mono text-white"
                      >
                        {[3, 4, 5, 6].map((h) => (
                          <option key={h} value={h} className="bg-slate-900">
                            {String(h).padStart(2, '0')}:00
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}

                {/* Android Native Auto-DND & OEM Battery Optimization Health Panel */}
                {androidHealth.isAndroidNative && androidHealth.supportsDnd && (
                  <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-300/25 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-indigo-100">
                          {L(
                            'كتم الإشعارات تلقائياً وقت الصلاة (عدم الإزعاج DND)',
                            'Mode Ne Pas Déranger automatique pendant la prière',
                            'Auto Do-Not-Disturb During Prayer (Android)'
                          )}
                        </div>
                        <p className="text-[11px] text-white/70 mt-0.5 leading-relaxed">
                          {L(
                            'يفعّل عدم الإزعاج تلقائياً لـ ١٢ دقيقة عند دخول وقت الصلاة ثم يعيده لحالته السابقة.',
                            'Active automatiquement Ne Pas Déranger pendant 12 min à l’entrée de la prière.',
                            'Quietly silences distracting notifications for 12 mins at Adhan then restores.'
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(settings.autoPrayerDnd)}
                        onClick={() => {
                          if (!settings.autoPrayerDnd && !androidHealth.dndAccessGranted) {
                            requestNativeDndAccess();
                          }
                          onChangeSettings({
                            ...settings,
                            autoPrayerDnd: !settings.autoPrayerDnd,
                          });
                        }}
                        className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition shrink-0 ${
                          settings.autoPrayerDnd
                            ? 'bg-emerald-500/30 border-emerald-300/50 text-emerald-100'
                            : 'bg-white/10 border-white/20 text-white/80'
                        }`}
                      >
                        {settings.autoPrayerDnd
                          ? L('مفعّل ✓', 'Actif ✓', 'Active ✓')
                          : L('تفعيل', 'Activer', 'Enable')}
                      </button>
                    </div>
                    {!androidHealth.dndAccessGranted && (
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                        <span className="text-[10px] text-amber-200">
                          {L(
                            'يتطلب منح إذن «الوصول إلى عدم الإزعاج» من إعدادات النظام.',
                            'Requiert l’autorisation « Ne Pas Déranger » dans Android.',
                            'Requires granting Do Not Disturb Access in Android settings.'
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => requestNativeDndAccess()}
                          className="px-2.5 py-1 rounded-full bg-amber-400/20 hover:bg-amber-400/35 border border-amber-300/40 text-[10px] font-bold text-amber-100 shrink-0"
                        >
                          {L('فتح الإذن', 'Autoriser', 'Grant Access')}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Android OEM Battery Optimization Reliability Tip + Live Diagnostics */}
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-300/25 space-y-2 text-xs">
                  <div className="font-bold text-amber-200 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        {L(
                          'لضمان أذان بدقة ١٠٠٪ على أجهزة Xiaomi / Samsung / Huawei / Oppo',
                          'Fiabilité 100% sur Xiaomi / Samsung / Huawei / Oppo',
                          '100% Background Adhan Reliability on Android OEMs'
                        )}
                      </span>
                    </div>
                    {androidHealth.isAndroidNative && (
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span
                          className={`px-2 py-0.5 rounded-full border ${
                            androidHealth.batteryUnrestricted
                              ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                              : 'bg-rose-500/20 border-rose-300/40 text-rose-100'
                          }`}
                        >
                          {androidHealth.batteryUnrestricted
                            ? L('البطارية: بلا قيود ✓', 'Batterie : Libre ✓', 'Battery: Unrestricted ✓')
                            : L('البطارية: مقيّدة ⚠', 'Batterie : Restreinte ⚠', 'Battery: Restricted ⚠')}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border ${
                            androidHealth.exactAlarmsReady
                              ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                              : 'bg-amber-500/20 border-amber-300/40 text-amber-100'
                          }`}
                        >
                          {androidHealth.exactAlarmsReady
                            ? L('المنبه الدقيق ✓', 'Alarme exacte ✓', 'Exact Alarms ✓')
                            : L('يحتاج إذن ⚠', 'Permission ⚠', 'Needs Grant ⚠')}
                        </span>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-white/75 leading-relaxed">
                    {L(
                      'افتح إعدادات الهاتف ← التطبيقات ← مِشكاة ← البطارية ← اختر «بدون قيود / Unrestricted» وفعّل «المنبّهات والتذكيرات الدقيقة».',
                      'Réglages → Applications → Mishkah → Batterie → « Sans restriction » et activez « Alarmes et rappels ».',
                      'Open Settings → Apps → Mishkah → Battery → Unrestricted, and allow “Alarms & Reminders”.'
                    )}
                  </p>
                  {androidHealth.isAndroidNative && (!androidHealth.batteryUnrestricted || !androidHealth.exactAlarmsReady) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {!androidHealth.batteryUnrestricted && (
                        <button
                          type="button"
                          onClick={() => openNativeBatterySettings()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-[11px] font-bold text-amber-100 transition"
                        >
                          <span>
                            {L('استثناء مِشكاة من قيود البطارية الآن', 'Exempt. batterie maintenant', 'Disable Battery Restriction Now')}
                          </span>
                        </button>
                      )}
                      {!androidHealth.exactAlarmsReady && (
                        <button
                          type="button"
                          onClick={() => void requestAndroidExactAlarmSettings()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-400/25 hover:bg-sky-400/35 border border-sky-300/45 text-[11px] font-bold text-sky-100 transition"
                        >
                          <span>
                            {L('تفعيل إذن المنبّه الدقيق الآن', 'Autoriser alarmes exactes', 'Enable Exact Alarms Now')}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Full Offline Backup & Restore */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/15 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Compass className="w-4 h-4 text-emerald-300" />
                    <span>
                      {L(
                        'النسخ الاحتياطي والاستعادة الكاملة لبياناتك (أوفلاين)',
                        'Sauvegarde & Restauration complètes (Hors-ligne)',
                        'Full Local Backup & Restore (.json)'
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/65">
                    {L(
                      'احفظ الختمة، المحفوظات، دفتر المناجاة، سجل الصلوات، صيام القضاء، وإعدادات نبض مِشكاة في ملف واحد.',
                      'Exportez Khatmah, favoris, journal, suivi des prières, Qada et alertes en un fichier.',
                      'Export Khatmah, bookmarks, journal, prayer tracker, Qada, and Smart Alert settings safely.'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleExportBackup()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/40 text-xs font-bold text-emerald-100 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{L('تصدير نسخة احتياطية', 'Exporter JSON', 'Export Backup')}</span>
                    </button>
                    <input
                      ref={importInputRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        void handleImportBackup(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white transition"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{L('استعادة من ملف', 'Importer JSON', 'Restore Backup')}</span>
                    </button>
                  </div>
                  {backupMsg && <p className="text-[11px] text-emerald-200">{backupMsg}</p>}
                </div>
              </div>
            )}
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});

function ToggleCard({
  active,
  onClick,
  title,
  desc,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      onClick={onClick}
      className={`p-3 rounded-2xl border text-start transition flex items-start justify-between gap-2.5 ${
        active
          ? 'bg-emerald-500/18 border-emerald-300/45 text-white'
          : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/10'
      }`}
    >
      <div className="min-w-0">
        <div className="text-xs font-bold">{title}</div>
        <div className="text-[11px] opacity-70 mt-0.5 leading-relaxed">{desc}</div>
      </div>
      <span
        dir="ltr"
        className={`w-8 h-4.5 rounded-full p-0.5 shrink-0 mt-0.5 transition flex items-center ${
          active ? 'bg-emerald-400/85 justify-end' : 'bg-white/20 justify-start'
        }`}
      >
        <span className="w-3.5 h-3.5 rounded-full bg-white shadow" />
      </span>
    </button>
  );
}
