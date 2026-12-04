'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Calendar,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  HardDrive,
  LayoutGrid,
  MoonStar,
  PictureInPicture2,
  PlusSquare,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  Vibrate,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useLiquidGlass } from '@/components/LiquidGlassProvider';
import { useI18n } from '@/lib/i18n';
import { audioEngine } from '@/lib/audioEngine';
import {
  shareOrSaveTextFile,
  triggerNativeHapticTap,
  triggerNativeMilestoneHaptic,
} from '@/lib/nativeBridge';
import {
  exportMishkahBackup,
  getSetting,
  importMishkahBackup,
  setSetting,
} from '@/lib/offlineStore';
import {
  formatClockAr,
  formatLocalizedHijriDate,
  getLocalizedPrayerName,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import {
  detectIOSSafariEnvironment,
  ensureIOSSafariStoragePersistence,
  generateIOSScriptableWidgetScript,
  getIOSWebPushState,
  IOS_AUTOMATION_RECIPES,
  isIOSFloatingIslandActive,
  openAppleCalendarPrayerSync,
  sendTestIOSWebPush,
  subscribeIOSFloatingIsland,
  subscribeIOSWebPush,
  supportsIOSFloatingPiP,
  toggleIOSFloatingLiveIslandPiP,
  triggerIOSSafariHaptic,
  unsubscribeIOSWebPush,
  type IOSSafariEnvironment,
  type IOSStorageHealth,
  type IOSWebPushState,
} from '@/lib/iosSafariEngine';

interface IOSSafariCompanionModalProps {
  open: boolean;
  onClose: () => void;
  schedule: PrayerScheduleSnapshot;
  hijriOffsetDays?: number;
  initialTab?: 'install' | 'alerts' | 'widgets' | 'automation' | 'hardware';
  onOpenStandBy?: () => void;
  showIslandCapsule?: boolean;
  onToggleIslandCapsule?: () => void;
  liveUpdateEnabled?: boolean;
  onToggleLiveUpdate?: () => void;
}

type CompanionTab = 'install' | 'alerts' | 'widgets' | 'automation' | 'hardware';

export const IOSSafariCompanionModal = React.memo(function IOSSafariCompanionModal({
  open,
  onClose,
  schedule,
  hijriOffsetDays = 0,
  initialTab = 'install',
  onOpenStandBy,
  showIslandCapsule = true,
  onToggleIslandCapsule,
  liveUpdateEnabled = true,
  onToggleLiveUpdate,
}: IOSSafariCompanionModalProps) {
  const { locale } = useI18n();
  const { gyroGranted, requestGyroPermission } = useLiquidGlass();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [tab, setTab] = useState<CompanionTab>(initialTab);
  const [env, setEnv] = useState<IOSSafariEnvironment>(() => detectIOSSafariEnvironment());
  const [storageHealth, setStorageHealth] = useState<IOSStorageHealth | null>(null);
  const [pushState, setPushState] = useState<IOSWebPushState | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Apple Calendar (.ics) customization state
  const [calDays, setCalDays] = useState<7 | 14 | 30>(30);
  const [calPreMin, setCalPreMin] = useState<0 | 5 | 10 | 15>(10);
  const [calLastThird, setCalLastThird] = useState(true);
  const [calFridayKahf, setCalFridayKahf] = useState(true);
  const [calSunnahFasting, setCalSunnahFasting] = useState(false);
  const [calAdhkarWindows, setCalAdhkarWindows] = useState(true);
  const [autoStandByLandscape, setAutoStandByLandscape] = useState(false);
  const [pipFloatingActive, setPipFloatingActive] = useState(() => isIOSFloatingIslandActive());
  const [pipSupported, setPipSupported] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPipSupported(supportsIOSFloatingPiP());
    return subscribeIOSFloatingIsland(() => setPipFloatingActive(isIOSFloatingIslandActive()));
  }, []);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    const detected = detectIOSSafariEnvironment();
    setEnv(detected);
    if (detected.isStandalone && initialTab === 'install') {
      setTab('alerts');
    }
    void ensureIOSSafariStoragePersistence().then(setStorageHealth);
    void getIOSWebPushState().then(setPushState);
    void getSetting<boolean>('iosAutoStandByLandscape', false).then(setAutoStandByLandscape);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const hasOpenedRef = useRef(open);
  if (open) hasOpenedRef.current = true;
  if (!open && !hasOpenedRef.current) return null;

  const handleCopyLink = async (pathSuffix = '') => {
    const base =
      typeof window !== 'undefined' ? window.location.origin : 'https://mishkah.app';
    const targetUrl = `${base}${pathSuffix}`;
    try {
      await navigator.clipboard.writeText(targetUrl);
      void triggerNativeHapticTap(false);
      setFeedbackMsg(
        L(
          `تم نسخ الرابط بنجاح: ${pathSuffix || '/'} ✓`,
          `Lien copié : ${pathSuffix || '/'} ✓`,
          `Link copied: ${pathSuffix || '/'} ✓`
        )
      );
    } catch {
      setFeedbackMsg(
        L(
          'تعذر نسخ الرابط تلقائياً — انسخه من شريط العنوان.',
          'Impossible de copier automatiquement.',
          'Could not copy automatically — copy from the address bar.'
        )
      );
    }
  };

  const handleSubscribePush = async () => {
    setPushBusy(true);
    setFeedbackMsg(null);
    const res = await subscribeIOSWebPush(locale);
    const updated = await getIOSWebPushState();
    setPushState(updated);
    setFeedbackMsg(res.message);
    setPushBusy(false);
  };

  const handleUnsubscribePush = async () => {
    setPushBusy(true);
    await unsubscribeIOSWebPush();
    const updated = await getIOSWebPushState();
    setPushState(updated);
    setFeedbackMsg(
      L(
        'تم إيقاف اشتراك إشعارات الدفع لهذا الجهاز.',
        'Abonnement Push désactivé sur cet appareil.',
        'Web Push subscription disabled on this device.'
      )
    );
    setPushBusy(false);
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    const nextKey = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(
      schedule.nextPrayer.key
    )
      ? (schedule.nextPrayer.key as 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha')
      : 'dhuhr';
    const res = await sendTestIOSWebPush({
      locale,
      cityName: schedule.coordinates.cityAr,
      nextPrayerName: getLocalizedPrayerName(nextKey, locale),
      nextPrayerTime: formatClockAr(
        schedule.nextPrayer.time,
        schedule.coordinates.timeZone
      ),
    });
    setFeedbackMsg(res.message);
    setPushBusy(false);
  };

  const handleSyncAppleCalendar = () => {
    void triggerNativeHapticTap(true);
    const { eventCount } = openAppleCalendarPrayerSync(schedule, {
      days: calDays,
      preAlertMinutes: calPreMin,
      includeSunrise: true,
      includeLastThird: calLastThird,
      includeFridayKahf: calFridayKahf,
      includeSunnahFasting: calSunnahFasting,
      includeAdhkarWindows: calAdhkarWindows,
      locale,
      hijriOffsetDays,
    });
    setFeedbackMsg(
      L(
        `تم تجهيز ${eventCount} موعد صلاة وتنبيه لتقويم آبل — اضغط «إضافة الكل» في نافذة التقويم ✓`,
        `${eventCount} horaires générés pour Calendrier Apple — touchez « Tout ajouter » ✓`,
        `Prepared ${eventCount} prayer events with alarms for Apple Calendar — tap "Add All" ✓`
      )
    );
  };

  const handleExportScriptableWidget = async (copyOnly = false) => {
    void triggerNativeHapticTap(true);
    const scriptCode = generateIOSScriptableWidgetScript(schedule, locale, hijriOffsetDays);
    if (copyOnly) {
      try {
        await navigator.clipboard.writeText(scriptCode);
        setFeedbackMsg(
          L(
            'تم نسخ كود الودجت! افتح تطبيق Scriptable على الآيفون ← اضغط (+) ← الصق الكود واحفظه ✓',
            'Script copié ! Ouvrez Scriptable sur iPhone → (+) → Collez et enregistrez ✓',
            'Widget script copied! Open Scriptable on iPhone → (+) → Paste & Done ✓'
          )
        );
      } catch {
        setFeedbackMsg(L('تعذر النسخ التلقائي — جرب زر تصدير الملف.', 'Échec de copie.', 'Copy failed — try Export File.'));
      }
      return;
    }
    const res = await shareOrSaveTextFile({
      content: scriptCode,
      fileName: 'MishkahPrayerWidget.js',
      mimeType: 'application/javascript',
      title: 'Mishkah iOS Widget (Scriptable)',
    });
    if (res !== 'cancelled') {
      setFeedbackMsg(
        L(
          'تم تجهيز ملف الودجت — اختر تطبيق «Scriptable» أو «حفظ في الملفات» لتشغيله على الشاشة الرئيسية وشاشة القفل ✓',
          'Fichier prêt — partagez vers « Scriptable » pour l’ajouter sur l’écran d’accueil iOS ✓',
          'Widget file ready — share to "Scriptable" to add to your iPhone Home or Lock Screen ✓'
        )
      );
    }
  };

  const handleImportICloudBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importMishkahBackup(text);
      if (res.ok) {
        void triggerNativeMilestoneHaptic();
        setFeedbackMsg(
          L(
            `تمت استعادة النسخة الاحتياطية من iCloud بنجاح (${res.restoredCount} عنصر) ✓`,
            `Sauvegarde iCloud restaurée (${res.restoredCount} éléments) ✓`,
            `iCloud backup restored successfully (${res.restoredCount} items) ✓`
          )
        );
      } else {
        setFeedbackMsg(
          L(
            'ملف النسخة الاحتياطية غير صالح.',
            'Fichier de sauvegarde invalide.',
            'Invalid backup file format.'
          )
        );
      }
    } catch {
      setFeedbackMsg(L('تعذر قراءة الملف.', 'Erreur de lecture.', 'Could not read file.'));
    }
  };

  const handleExportICloudBackup = async () => {
    const json = await exportMishkahBackup();
    const fileName = `mishkah-ios-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const res = await shareOrSaveTextFile({
      content: json,
      fileName,
      mimeType: 'application/json',
      title: L('نسخة مِشكاة الاحتياطية (iCloud)', 'Sauvegarde Mishkah iCloud', 'Mishkah iCloud Backup'),
    });
    if (res !== 'cancelled') {
      setFeedbackMsg(
        L(
          'تم تصدير النسخة الاحتياطية — اختر «حفظ في الملفات / iCloud Drive» لضمان عدم ضياع ختمتك أبداً ✓',
          'Sauvegarde prête — choisissez « Enregistrer dans Fichiers / iCloud Drive » ✓',
          'Backup ready — choose "Save to Files / iCloud Drive" for permanent safety ✓'
        )
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      hidden={!open}
      aria-hidden={!open}
      aria-label={L('استوديو مِشكاة لنظام iOS و Safari', 'Studio Mishkah iOS & Safari', 'Mishkah iOS & Safari Studio')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${open ? 'flex' : 'hidden'} fixed inset-0 z-50 items-end sm:items-center justify-center sm:p-5 mishkah-modal-backdrop`}
    >
      <div className="w-full sm:max-w-2xl mobile-sheet-frame flex flex-col mishkah-sheet-enter">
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
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-br from-amber-400/25 to-emerald-400/20 border border-amber-300/40 flex items-center justify-center text-amber-100 shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-white leading-snug">
                  {L(
                    'نسخة مِشكاة المتكاملة لـ iOS Safari',
                    'Édition Mishkah pour iOS & Safari',
                    'Mishkah for iOS & Safari'
                  )}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/75 leading-snug mt-0.5">
                  {L(
                    'تطبيق مستقل بملء الشاشة · تنبيهات Apple Push وتقويم آبل · اهتزازات Taptic وبوصلة حقيقية',
                    'Mode plein écran · Apple Push & Calendrier .ics · Moteur Taptic & Vrai Nord',
                    'Full-Screen WebApp · Apple Push & Calendar Sync · Taptic Engine & True North'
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
          <div className="px-4 sm:px-5 py-2.5 flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5 border-b border-white/10 shrink-0">
            {(
              [
                {
                  id: 'install',
                  label: L('التثبيت في Safari', 'Installation Safari', 'Safari Install'),
                  icon: PlusSquare,
                },
                {
                  id: 'alerts',
                  label: L('التنبيهات والتقويم', 'Push & Calendrier', 'Push & Calendar'),
                  icon: BellRing,
                },
                {
                  id: 'widgets',
                  label: L('ودجت الشاشة والقفل', 'Widgets iOS', 'iOS Widgets'),
                  icon: LayoutGrid,
                },
                {
                  id: 'automation',
                  label: L('StandBy والأتمتة', 'StandBy & Siri', 'StandBy & Shortcuts'),
                  icon: Wand2,
                },
                {
                  id: 'hardware',
                  label: L('عتاد الآيفون و iCloud', 'Matériel & iCloud', 'Hardware & iCloud'),
                  icon: Sparkles,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-full text-xs font-bold border active:scale-95 transition touch-manipulation ${
                    tab === item.id
                      ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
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
            {/* Live Runtime Status Pill Strip */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-amber-200 font-bold">
                {env.isIOS ? env.versionLabel : L('وضع معاينة iOS Safari', 'Aperçu iOS Safari', 'iOS Safari Mode')}
              </span>
              <span
                className={`px-2.5 py-1 rounded-full border font-semibold ${
                  env.isStandalone
                    ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                    : 'bg-amber-500/15 border-amber-300/35 text-amber-100'
                }`}
              >
                {env.isStandalone
                  ? L('مثبّت على الشاشة الرئيسية ✓', 'Installé en plein écran ✓', 'Standalone Installed ✓')
                  : L('يعمل داخل تبويب المتصفح', 'Ouvert dans le navigateur', 'Browser Tab Mode')}
              </span>
              {env.supportsAudioSession && (
                <span className="px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-300/35 text-sky-100">
                  AudioSession Playback ✓
                </span>
              )}
              {env.hasDynamicIslandGeometry && (
                <span className="px-2.5 py-1 rounded-full bg-violet-500/15 border border-violet-300/35 text-violet-100">
                  Dynamic Island ✓
                </span>
              )}
              {env.supportsProMotion120Hz && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-300/35 text-emerald-100">
                  ProMotion 120Hz ✓
                </span>
              )}
            </div>

            {/* Flagship Dynamic Island Pro, Live Activities & Floating PiP Console */}
            <div className="p-4 rounded-2xl bg-black/90 border border-amber-300/35 shadow-[0_12px_36px_rgba(0,0,0,0.65)] space-y-3">
              <div className="flex items-start justify-between gap-2.5 flex-wrap">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-amber-100">
                    <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>
                      {L(
                        'الجزيرة التفاعلية الاحترافية (Dynamic Island Pro & Live Activities)',
                        'Dynamic Island Pro & Activités en direct (iOS 18/26)',
                        'Dynamic Island Pro & Live Activities (iOS 18/26)'
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/70 leading-relaxed">
                    {L(
                      'تواصل مباشر مع كبسولة Dynamic Island، بث العدّاد العائم فوق جميع التطبيقات (PiP)، التحكّم الحي بالتلاوة على شاشة القفل، ونبضات محرّك Taptic.',
                      'Intégration directe Dynamic Island, compteur flottant PiP au-dessus des apps, contrôles Écran verrouillé et moteur Taptic.',
                      'Direct Dynamic Island integration, floating PiP countdown over all apps, Lock Screen media bridge, and Taptic Engine haptics.'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {pipSupported && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!triggerIOSSafariHaptic('heavy')) {
                        void triggerNativeHapticTap(true);
                      }
                      const validKey = (['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(
                        schedule.nextPrayer.key
                      )
                        ? schedule.nextPrayer.key
                        : 'dhuhr') as 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
                      const res = await toggleIOSFloatingLiveIslandPiP({
                        city: schedule.coordinates.cityAr,
                        hijri: formatLocalizedHijriDate(schedule.hijri, locale),
                        headingLabel: L('الصلاة القادمة', 'Prochaine prière', 'Next Prayer'),
                        prayerName: getLocalizedPrayerName(validKey, locale),
                        prayerClock: formatClockAr(schedule.nextPrayer.time, schedule.coordinates.timeZone),
                        targetEpochMs: schedule.nextPrayer.time.getTime(),
                        progressRatio: schedule.nextPrayer.progressRatio || 0.5,
                        tasbihCount: 0,
                      });
                      if (res.active) {
                        setFeedbackMsg(
                          L(
                            'انطلق العدّاد العائم الحي! اخرج الآن للشاشة الرئيسية أو أي تطبيق ليبقى عائماً أو مدمجاً مع Dynamic Island ✓',
                            'Compteur flottant actif ! Revenez à l’écran d’accueil iPhone pour le voir flotter ✓',
                            'Floating Live Island active! Swipe home on your iPhone to dock it in Dynamic Island / PiP ✓'
                          )
                        );
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-extrabold border active:scale-95 transition touch-manipulation ${
                      pipFloatingActive
                        ? 'bg-emerald-500/30 border-emerald-300/60 text-emerald-50 shadow-[0_0_18px_rgba(52,211,153,0.28)]'
                        : 'bg-gradient-to-r from-amber-400/25 to-emerald-500/25 hover:from-amber-400/35 hover:to-emerald-500/35 border-amber-300/50 text-amber-50'
                    }`}
                  >
                    <PictureInPicture2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {pipFloatingActive
                        ? L('إيقاف البث العائم الحي ●', 'Arrêter PiP en direct ●', 'Stop Live Floating Island ●')
                        : L('بث الجزيرة العائمة (PiP / Dynamic Island)', 'Lancer l’îlot flottant PiP', 'Launch Floating Island (PiP)')}
                    </span>
                  </button>
                )}

                {onToggleIslandCapsule && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!triggerIOSSafariHaptic('light')) {
                        void triggerNativeHapticTap(false);
                      }
                      onToggleIslandCapsule();
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold border active:scale-95 transition touch-manipulation ${
                      showIslandCapsule
                        ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                        : 'bg-white/8 hover:bg-white/15 border-white/15 text-white/80'
                    }`}
                  >
                    <MoonStar className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      {showIslandCapsule
                        ? L('كبسولة Dynamic Island: مفعّلة ✓', 'Capsule Dynamic Island : Active ✓', 'Dynamic Island Bar: On ✓')
                        : L('إظهار كبسولة Dynamic Island', 'Afficher Dynamic Island', 'Show Dynamic Island Bar')}
                    </span>
                  </button>
                )}

                {onToggleLiveUpdate && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!triggerIOSSafariHaptic('light')) {
                        void triggerNativeHapticTap(false);
                      }
                      onToggleLiveUpdate();
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold border active:scale-95 transition touch-manipulation ${
                      liveUpdateEnabled
                        ? 'bg-emerald-500/20 border-emerald-300/45 text-emerald-100'
                        : 'bg-white/8 hover:bg-white/15 border-white/15 text-white/80'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    <span>
                      {liveUpdateEnabled
                        ? L('مزامنة ActivityKit الحية: نشطة ✓', 'ActivityKit Live : Actif ✓', 'ActivityKit Live Sync: On ✓')
                        : L('تفعيل مزامنة ActivityKit', 'Activer ActivityKit', 'Enable ActivityKit Sync')}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const ok = triggerIOSSafariHaptic('milestone');
                    if (!ok) void triggerNativeMilestoneHaptic();
                    audioEngine.playCrystalDroplet(32, false, 33);
                    setFeedbackMsg(
                      ok
                        ? L('تم إطلاق نبضة Taptic Engine الثلاثية على الآيفون ✓', 'Impulsion Taptic Engine déclenchée ✓', 'iPhone Taptic Engine milestone pulse fired ✓')
                        : L('تمت معاينة الرنين والنبض التفاعلي ✓', 'Retour tactile testé ✓', 'Haptic & crystal pulse tested ✓')
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold text-white/90 active:scale-95 transition touch-manipulation"
                >
                  <Vibrate className="w-3.5 h-3.5 text-sky-300" />
                  <span>{L('اختبار Taptic', 'Test Taptic', 'Test Taptic')}</span>
                </button>
              </div>
            </div>

            {feedbackMsg && (
              <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-300/40 text-xs font-semibold text-emerald-100 flex items-center justify-between gap-2">
                <span>{feedbackMsg}</span>
                <button
                  type="button"
                  onClick={() => setFeedbackMsg(null)}
                  className="text-white/70 hover:text-white p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* ================= TAB 1: SAFARI VISUAL INSTALL WIZARD ================= */}
            {tab === 'install' && (
              <div className="space-y-3.5">
                {env.browserKind === 'in-app-webview' && (
                  <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-300/45 space-y-2.5">
                    <div className="text-xs sm:text-sm font-extrabold text-rose-100">
                      {L(
                        `أنت تفتح مِشكاة داخل متصفح «${env.inAppHostName}» المدمج`,
                        `Vous êtes dans le navigateur intégré de ${env.inAppHostName}`,
                        `You are inside the ${env.inAppHostName} in-app browser`
                      )}
                    </div>
                    <p className="text-xs text-white/80 leading-relaxed">
                      {L(
                        'يمنع نظام iOS تثبيت التطبيقات أو تفعيل الإشعارات داخل متصفحات التطبيقات الاجتماعية. اضغط أيقونة البوصلة (Safari) في أسفل الشاشة أو انسخ الرابط وافتحه في متصفح Safari الأصلي.',
                        'iOS bloque l’installation depuis les navigateurs intégrés. Touchez l’icône boussole Safari ou copiez le lien dans Safari.',
                        'iOS disables Home Screen installation inside social WebViews. Tap the Safari compass icon in the corner or copy the link into Safari.'
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleCopyLink('')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-xs font-bold text-white transition touch-manipulation"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{L('نسخ رابط مِشكاة لفتحه في Safari', 'Copier le lien pour Safari', 'Copy Link for Safari')}</span>
                    </button>
                  </div>
                )}

                {env.isStandalone ? (
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-950/60 via-slate-900/70 to-amber-950/35 border border-emerald-300/40 space-y-2.5">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-100">
                      <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                      <span>
                        {L(
                          'مِشكاة يعمل الآن كتطبيق iOS مستقل بملء الشاشة!',
                          'Mishkah fonctionne en mode Application iOS autonome !',
                          'Mishkah is running as a Full-Screen Standalone iOS App!'
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-white/75 leading-relaxed">
                      {L(
                        'جميع مزايا Safari المتقدمة مفعّلة الآن: شاشة إقلاع Retina الذهبية، توافق Dynamic Island، بقاء البيانات دون حذف تلقائي، وإشعارات Apple Push المباشرة.',
                        'Toutes les capacités iOS sont actives : écran d’accueil Retina, Dynamic Island, stockage persistant et Apple Web Push.',
                        'All advanced iOS capabilities are unlocked: Retina splash screen, Dynamic Island safe-area, persistent offline storage, and Apple Web Push.'
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab('alerts')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-xs font-bold text-emerald-100 transition touch-manipulation"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>
                        {L(
                          'الانتقال لتفعيل تنبيهات الصلاة وتقويم آبل ←',
                          'Configurer les alertes de prière iOS →',
                          'Configure iOS Prayer Alerts & Calendar →'
                        )}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900/80 via-indigo-950/45 to-amber-950/30 border border-white/15 space-y-3.5">
                    <div>
                      <h3 className="text-xs sm:text-sm font-extrabold text-amber-100">
                        {L(
                          'حوّل «مِشكاة» إلى تطبيق iOS أصيل في ٣ خطوات سريعة',
                          'Installez Mishkah sur votre écran d’accueil iPhone/iPad en 3 étapes',
                          'Install Mishkah on your iPhone / iPad Home Screen in 3 Steps'
                        )}
                      </h3>
                      <p className="text-[11px] text-white/65 mt-0.5 leading-relaxed">
                        {env.thirdPartyBrowserName
                          ? L(
                              `أنت تستخدم متصفح ${env.thirdPartyBrowserName} على iOS — اضغط أيقونة المشاركة في أعلى يمين شريط العنوان أو افتح الرابط في Safari لتجربة التثبيت الكاملة.`,
                              `Depuis ${env.thirdPartyBrowserName} sur iOS : touchez Partager en haut de la barre d’adresse ou ouvrez dans Safari.`,
                              `Using ${env.thirdPartyBrowserName} on iOS: tap the Share icon in the top address bar, or open in Safari.`
                            )
                          : L(
                              'التثبيت يمنحك شاشة كاملة بدون أشرطة المتصفح، ويفتح إشعارات Apple Push على شاشة القفل، ويحمي ختمتك من المسح التلقائي.',
                              'L’installation offre le plein écran Liquid Glass, débloque les notifications Apple Push et protège vos données hors ligne.',
                              'Installing removes browser bars, unlocks Lock Screen Web Push notifications, and protects your Khatmah data.'
                            )}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {/* Step 1 */}
                      <div className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/15 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="w-6 h-6 rounded-full bg-amber-400/25 border border-amber-300/50 text-amber-100 text-xs font-extrabold flex items-center justify-center">
                            1
                          </span>
                          <div className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-300/40 text-sky-200 inline-flex items-center gap-1 text-[11px] font-bold">
                            <Share className="w-3.5 h-3.5" />
                            <span>Share</span>
                          </div>
                        </div>
                        <div className="text-xs font-bold text-white">
                          {L('اضغط زر «المشاركة»', 'Touchez « Partager »', 'Tap the Share Button')}
                        </div>
                        <p className="text-[11px] text-white/65 leading-relaxed">
                          {L(
                            'أيقونة المربع الذي يخرج منه سهم للأعلى في شريط Safari السفلي (أو العلوي في iPad).',
                            'L’icône carré avec une flèche vers le haut dans la barre d’outils Safari.',
                            'Tap the square-with-up-arrow icon in Safari’s bottom toolbar (or top right on iPad).'
                          )}
                        </p>
                      </div>

                      {/* Step 2 */}
                      <div className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/15 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="w-6 h-6 rounded-full bg-amber-400/25 border border-amber-300/50 text-amber-100 text-xs font-extrabold flex items-center justify-center">
                            2
                          </span>
                          <div className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-300/40 text-emerald-200 inline-flex items-center gap-1 text-[11px] font-bold">
                            <PlusSquare className="w-3.5 h-3.5" />
                            <span>+ Home</span>
                          </div>
                        </div>
                        <div className="text-xs font-bold text-white">
                          {L(
                            'اختر «إضافة إلى الشاشة الرئيسية»',
                            'Choisissez « Sur l’écran d’accueil »',
                            'Select "Add to Home Screen"'
                          )}
                        </div>
                        <p className="text-[11px] text-white/65 leading-relaxed">
                          {L(
                            'مرّر قائمة المشاركة قليلاً للأعلى ثم اضغط خيار «إضافة إلى الشاشة الرئيسية».',
                            'Faites défiler la feuille de partage et touchez « Sur l’écran d’accueil ».',
                            'Scroll down the iOS share sheet and tap "Add to Home Screen".'
                          )}
                        </p>
                      </div>

                      {/* Step 3 */}
                      <div className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/15 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="w-6 h-6 rounded-full bg-amber-400/25 border border-amber-300/50 text-amber-100 text-xs font-extrabold flex items-center justify-center">
                            3
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-amber-400/25 border border-amber-300/45 text-amber-100 text-[11px] font-extrabold">
                            {L('إضافة · Add', 'Ajouter', 'Tap Add')}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-white">
                          {L(
                            'افتح مِشكاة من شاشتك الرئيسية',
                            'Lancez Mishkah depuis l’écran d’accueil',
                            'Launch from Home Screen'
                          )}
                        </div>
                        <p className="text-[11px] text-white/65 leading-relaxed">
                          {L(
                            'اضغط «إضافة» في الزاوية العلوية ليظهر مِشكاة بأيقونته الذهبية وشاشة إقلاع Retina كاملة.',
                            'Touchez « Ajouter » en haut à droite pour profiter du plein écran Retina.',
                            'Tap "Add" in the top corner to enjoy full-screen Liquid Glass & Lock Screen alerts.'
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB 2: iOS ALERTS, WEB PUSH & APPLE CALENDAR ================= */}
            {tab === 'alerts' && (
              <div className="space-y-3.5">
                {/* 1. Apple Web Push (iOS 16.4+) */}
                <div className="p-4 rounded-2xl bg-white/[0.05] border border-white/15 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-emerald-400/15 border border-emerald-300/35 flex items-center justify-center text-emerald-200 shrink-0 mt-0.5">
                        <BellRing className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold text-white">
                          {L(
                            'إشعارات Apple Web Push لشاشة القفل (iOS 16.4+)',
                            'Notifications Apple Web Push (iOS 16.4+)',
                            'Apple Lock Screen Web Push (iOS 16.4+)'
                          )}
                        </div>
                        <p className="text-[11px] text-white/65 leading-relaxed mt-0.5">
                          {pushState?.requiresHomeScreenInstall
                            ? L(
                                'ملاحظة نظام آبل: لتفعيل إشعارات الدفع على الآيفون، أضف مِشكاة أولاً إلى الشاشة الرئيسية من تبويب «التثبيت في Safari»، ثم افتحه منها.',
                                'Sur iOS, ajoutez d’abord Mishkah à l’écran d’accueil depuis Safari pour débloquer Apple Web Push.',
                                'Apple iOS requires installing Mishkah to your Home Screen first to enable Web Push notifications.'
                              )
                            : L(
                                'يربط التطبيق بخدمة Apple Push لإيصال تنبيهات الصلاة وشارات الأيقونة حتى عند إغلاق التطبيق.',
                                'Connecte Mishkah au service Apple Push pour recevoir les rappels même l’application fermée.',
                                'Connects to Apple Push Notification Service so alerts reach your Lock Screen & Apple Watch.'
                              )}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {pushState?.requiresHomeScreenInstall ? (
                      <button
                        type="button"
                        onClick={() => setTab('install')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-xs font-bold text-amber-100 transition touch-manipulation"
                      >
                        <PlusSquare className="w-3.5 h-3.5" />
                        <span>{L('عرض خطوات الإضافة للشاشة الرئيسية', 'Voir comment installer', 'How to Add to Home Screen')}</span>
                      </button>
                    ) : pushState?.subscribed ? (
                      <>
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={() => void handleTestPush()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/45 text-xs font-bold text-emerald-100 transition touch-manipulation disabled:opacity-50"
                        >
                          <BellRing className="w-3.5 h-3.5" />
                          <span>{L('إرسال إشعار تجريبي لشاشة القفل', 'Tester le Push iOS', 'Send Test Lock Screen Push')}</span>
                        </button>
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={() => void handleUnsubscribePush()}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold text-white/80 transition touch-manipulation disabled:opacity-50"
                        >
                          <span>{L('إلغاء الاشتراك', 'Désactiver', 'Unsubscribe')}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={() => void handleSubscribePush()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-emerald-500/30 hover:bg-emerald-500/40 border border-emerald-300/50 text-xs font-extrabold text-emerald-50 transition touch-manipulation disabled:opacity-50"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>
                          {pushBusy
                            ? '...'
                            : L('تفعيل إشعارات Apple Push الآن', 'Activer Apple Web Push', 'Enable Apple Web Push')}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 2. Apple Calendar Native Offline Sync (.ics) */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-950/40 via-slate-900/70 to-emerald-950/35 border border-amber-300/35 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-200 shrink-0 mt-0.5">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-extrabold text-amber-100">
                        {L(
                          'مزامنة تقويم آبل الذكية (.ics) — تنبيهات نظام مضمونة ١٠٠٪ بدون إنترنت',
                          'Synchronisation Calendrier Apple (.ics) — Alertes 100 % hors ligne',
                          'Apple Calendar Smart Sync (.ics) — 100% Guaranteed Offline Alerts'
                        )}
                      </div>
                      <p className="text-[11px] text-white/70 leading-relaxed mt-0.5">
                        {L(
                          `يضيف مواقيت صلاة «${schedule.coordinates.cityAr}» مباشرة إلى تقويم الآيفون وساعة Apple Watch مع منبّهات دقيقة ورابط مباشر لتسجيل الصلاة.`,
                          `Ajoute les horaires précis de « ${schedule.coordinates.cityAr} » dans Calendrier iOS & Apple Watch avec alarmes natives.`,
                          `Adds exact "${schedule.coordinates.cityAr}" prayer times directly into iPhone Calendar & Apple Watch with native OS alarms.`
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 space-y-1.5">
                      <span className="text-[11px] text-white/70 font-semibold block">
                        {L('المدى الزمني للمزامنة:', 'Période à synchroniser :', 'Sync Horizon:')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {([7, 14, 30] as const).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => setCalDays(d)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-bold border transition ${
                              calDays === d
                                ? 'bg-amber-400/25 border-amber-300/50 text-amber-100'
                                : 'bg-white/5 border-white/15 text-white/70'
                            }`}
                          >
                            {L(`${d} يوم`, `${d} j`, `${d}d`)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 space-y-1.5">
                      <span className="text-[11px] text-white/70 font-semibold block">
                        {L('تنبيه التمهيد قبل الصلاة:', 'Pré-alerte avant la prière :', 'Pre-Prayer Alert:')}
                      </span>
                      <div className="flex items-center gap-1">
                        {([0, 5, 10, 15] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setCalPreMin(m)}
                            className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                              calPreMin === m
                                ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
                                : 'bg-white/5 border-white/15 text-white/70'
                            }`}
                          >
                            {m === 0 ? L('عند الأذان', '0m', 'Exact') : `${m}m`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCalLastThird((v) => !v)}
                      className={`px-3 py-1.5 rounded-full border font-semibold transition ${
                        calLastThird
                          ? 'bg-violet-500/25 border-violet-300/45 text-violet-100'
                          : 'bg-white/5 border-white/15 text-white/65'
                      }`}
                    >
                      {calLastThird ? '✓ ' : ''}
                      {L('الثلث الأخير من الليل', 'Dernier tiers de la nuit', 'Last Third of Night')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalFridayKahf((v) => !v)}
                      className={`px-3 py-1.5 rounded-full border font-semibold transition ${
                        calFridayKahf
                          ? 'bg-teal-500/25 border-teal-300/45 text-teal-100'
                          : 'bg-white/5 border-white/15 text-white/65'
                      }`}
                    >
                      {calFridayKahf ? '✓ ' : ''}
                      {L('تذكير سورة الكهف الجمعة', 'Sourate Al-Kahf vendredi', 'Friday Surah Al-Kahf')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalAdhkarWindows((v) => !v)}
                      className={`px-3 py-1.5 rounded-full border font-semibold transition ${
                        calAdhkarWindows
                          ? 'bg-amber-400/25 border-amber-300/45 text-amber-100'
                          : 'bg-white/5 border-white/15 text-white/65'
                      }`}
                    >
                      {calAdhkarWindows ? '✓ ' : ''}
                      {L('أذكار الصباح والمساء', 'Adhkar matin & soir', 'Morning & Evening Adhkar')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalSunnahFasting((v) => !v)}
                      className={`px-3 py-1.5 rounded-full border font-semibold transition ${
                        calSunnahFasting
                          ? 'bg-sky-500/25 border-sky-300/45 text-sky-100'
                          : 'bg-white/5 border-white/15 text-white/65'
                      }`}
                    >
                      {calSunnahFasting ? '✓ ' : ''}
                      {L('صيام الاثنين والخميس', 'Jeûne Lundi/Jeudi', 'Mon/Thu Sunnah Fasting')}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleSyncAppleCalendar}
                    className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-gradient-to-r from-amber-400/30 via-emerald-500/25 to-amber-400/30 hover:from-amber-400/40 hover:to-amber-400/40 active:scale-[0.99] border border-amber-300/55 text-xs sm:text-sm font-extrabold text-amber-50 flex items-center justify-center gap-2 shadow-lg transition touch-manipulation"
                  >
                    <Calendar className="w-4 h-4 text-amber-200" />
                    <span>
                      {L(
                        'إضافة المواقيت إلى تقويم آبل وساعة Apple Watch الآن',
                        'Ajouter au Calendrier Apple & Apple Watch',
                        'Add Prayer Schedule to Apple Calendar & Watch'
                      )}
                    </span>
                  </button>
                </div>

                {/* 3. Apple Shortcuts / Action Button Quick Deep Links */}
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/15 space-y-2.5">
                  <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5 text-sky-300" />
                    <span>
                      {L(
                        'روابط سريعة لتطبيق «الاختصارات» (Shortcuts) وزر الإجراءات (Action Button)',
                        'Liens directs pour Raccourcis Apple & Bouton Action iPhone',
                        'Deep Links for Apple Shortcuts & iPhone Action Button'
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/65 leading-relaxed">
                    {L(
                      'انسخ أي رابط وضعه في إجراء «فتح عنوان URL» داخل تطبيق الاختصارات في الآيفون لفتح المصحف أو البوصلة أو المسبحة بضغطة زر واحدة:',
                      'Copiez un lien dans l’action « Ouvrir l’URL » de l’app Raccourcis iOS :',
                      'Copy any link into an "Open URL" action inside iOS Shortcuts or bind it to your iPhone Action Button:'
                    )}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: L('المصحف الكريم', 'Coran', 'Mushaf'), path: '/?sheet=quran' },
                      { label: L('بوصلة القبلة', 'Qibla', 'Qibla'), path: '/?sheet=qibla' },
                      { label: L('المسبحة والعبادة', 'Tasbih', 'Worship'), path: '/?sheet=worship' },
                      { label: L('مجلس الختمة', 'Majlis', 'Majlis'), path: '/?sheet=majlis' },
                    ].map((sc) => (
                      <button
                        key={sc.path}
                        type="button"
                        onClick={() => void handleCopyLink(sc.path)}
                        className="px-2.5 py-2 min-h-[38px] rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-white/90 flex items-center justify-center gap-1.5 transition touch-manipulation"
                      >
                        <Copy className="w-3 h-3 text-amber-300 shrink-0" />
                        <span className="truncate">{sc.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 3: NATIVE iOS WIDGETS (SCRIPTABLE HOME & LOCK SCREEN) ================= */}
            {tab === 'widgets' && (
              <div className="space-y-3.5">
                <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900/90 via-indigo-950/50 to-amber-950/35 border border-amber-300/35 space-y-3.5">
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-amber-100">
                      {L(
                        'ودجت مِشكاة الأصيل لشاشة الآيفون الرئيسية وشاشة القفل (١٠٠٪ أوفلاين)',
                        'Widget natif Écran d’accueil & Écran verrouillé iOS (100 % hors ligne)',
                        'Native iPhone Home & Lock Screen Offline Prayer Widget'
                      )}
                    </h3>
                    <p className="text-[11px] text-white/70 mt-1 leading-relaxed">
                      {L(
                        `يولّد مِشكاة كود ودجت مخصّصاً لمدينتك «${schedule.coordinates.cityAr}» يعمل بدون إنترنت لمدة ٣٠ يوماً عبر تطبيق Scriptable المجاني على متجر App Store، دون الحاجة لحاسوب Mac أو اشتراك مطوّر.`,
                        `Génère un widget iOS sur mesure pour « ${schedule.coordinates.cityAr} » (30 jours hors ligne) compatible avec l’app gratuite Scriptable sur l’App Store.`,
                        `Generates a custom 30-day offline iOS Home & Lock Screen widget for "${schedule.coordinates.cityAr}" powered by the free Scriptable App Store utility.`
                      )}
                    </p>
                  </div>

                  {/* Live Mockup Preview of iOS Medium Home Screen Widget */}
                  <div className="p-4 rounded-[24px] bg-gradient-to-br from-[#091326] to-[#04060d] border border-white/15 shadow-xl space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-amber-200">
                        مِشكاة · {schedule.coordinates.cityAr}
                      </span>
                      <span className="text-[11px] text-white/65">
                        {L('معاينة حية للودجت', 'Aperçu en direct', 'Live Widget Preview')}
                      </span>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <div className="text-xl font-extrabold text-white">
                          {getLocalizedPrayerName(
                            (['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(
                              schedule.nextPrayer.key
                            )
                              ? schedule.nextPrayer.key
                              : 'dhuhr') as 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha',
                            locale
                          )}
                        </div>
                        <div dir="ltr" className="font-mono text-sm font-bold text-amber-200">
                          {formatClockAr(schedule.nextPrayer.time, schedule.coordinates.timeZone)}
                        </div>
                      </div>
                      <div dir="ltr" className="font-mono text-lg font-extrabold text-emerald-300">
                        -{schedule.nextPrayer.formattedCountdown}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleExportScriptableWidget(false)}
                      className="flex-1 min-w-[180px] py-2.5 px-4 min-h-[42px] rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/50 text-xs font-extrabold text-amber-50 flex items-center justify-center gap-1.5 transition touch-manipulation"
                    >
                      <Share className="w-3.5 h-3.5 text-amber-200" />
                      <span>
                        {L(
                          'مشاركة الودجت إلى Scriptable / الملفات',
                          'Exporter vers Scriptable / Fichiers',
                          'Share Widget to Scriptable / Files'
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportScriptableWidget(true)}
                      className="py-2.5 px-3.5 min-h-[42px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition touch-manipulation"
                    >
                      <Copy className="w-3.5 h-3.5 text-sky-300" />
                      <span>{L('نسخ الكود', 'Copier le script', 'Copy Script')}</span>
                    </button>
                  </div>

                  <div className="text-[11px] text-white/65 space-y-1 pt-1 border-t border-white/10">
                    <div>
                      {L(
                        '١. حمّل تطبيق Scriptable المجاني من App Store ثم اضغط زر التصدير أو الصق الكود داخله.',
                        '1. Installez l’app gratuite Scriptable depuis l’App Store puis importez le fichier.',
                        '1. Install the free "Scriptable" app from the App Store and import/paste the script.'
                      )}
                    </div>
                    <div>
                      {L(
                        '٢. اضغط مطولاً على شاشة الآيفون الرئيسية أو شاشة القفل ← (+) ← اختر Scriptable وحدد سكريبت Mishkah.',
                        '2. Appui long sur l’écran d’accueil ou verrouillé → (+) → Scriptable → sélectionnez Mishkah.',
                        '2. Long-press Home or Lock Screen → (+) → Scriptable → choose MishkahPrayerWidget.'
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 4: STANDBY NIGHTSTAND, ACTION BUTTON, BACK TAP & FOCUS ================= */}
            {tab === 'automation' && (
              <div className="space-y-3.5">
                {/* 1. MagSafe StandBy Nightstand Mode Card */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#220707]/90 via-slate-950/90 to-amber-950/35 border border-[#ff453a]/40 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#ff453a]/20 border border-[#ff453a]/45 flex items-center justify-center text-[#ff6961] shrink-0 mt-0.5">
                        <MoonStar className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold text-white">
                          {L(
                            'وضع الاستعداد الليلي للآيفون (iOS StandBy · الطيف الأحمر)',
                            'Mode de chevet iOS StandBy (Spectre Rouge Nocturne)',
                            'iOS MagSafe StandBy Nightstand Mode (Red Night Spectrum)'
                          )}
                        </div>
                        <p className="text-[11px] text-white/70 leading-relaxed mt-0.5">
                          {L(
                            'يحوّل شاشة الآيفون على قاعدة الشحن بجانب السرير إلى ساعة OLED عملاقة بطيف ضوئي أحمر يحافظ على راحة العين ليلاً مع عدّاد الفجر ومسبحة السحر.',
                            'Transforme l’iPhone sur chargeur MagSafe en horloge OLED rouge apaisante avec compte à rebours du Fajr et Tasbih.',
                            'Turns your bedside iPhone into a true-black red-spectrum OLED Fajr countdown clock & tactile Tasbih.'
                          )}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {onOpenStandBy && (
                      <button
                        type="button"
                        onClick={() => {
                          void triggerNativeHapticTap(true);
                          onClose();
                          onOpenStandBy();
                        }}
                        className="px-4 py-2 min-h-[40px] rounded-xl bg-[#ff453a]/25 hover:bg-[#ff453a]/35 border border-[#ff453a]/55 text-xs font-extrabold text-[#ffaba6] flex items-center gap-1.5 transition touch-manipulation"
                      >
                        <MoonStar className="w-3.5 h-3.5" />
                        <span>{L('تشغيل شاشة StandBy الآن', 'Ouvrir StandBy maintenant', 'Launch StandBy Now')}</span>
                      </button>
                    )}

                    <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoStandByLandscape}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setAutoStandByLandscape(next);
                          void setSetting('iosAutoStandByLandscape', next);
                        }}
                        className="accent-rose-500 rounded"
                      />
                      <span>
                        {L(
                          'تفعيل تلقائي عند تدوير الآيفون أفقياً ليلاً',
                          'Auto en paysage la nuit',
                          'Auto-open in Landscape at night'
                        )}
                      </span>
                    </label>
                  </div>
                </div>

                {/* 2. Action Button, Back Tap & Focus Mode Automation Recipes */}
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/15 space-y-3">
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-amber-100">
                      {L(
                        'وصفات الأتمتة الجاهزة لتطبيق «الاختصارات» (Shortcuts) وزر Action والضغط الخلفي',
                        'Recettes Raccourcis iOS, Bouton Action, Toucher le dos & Modes Concentration',
                        'iOS Shortcuts, Action Button, Back Tap & Focus Mode Recipes'
                      )}
                    </div>
                    <p className="text-[11px] text-white/65 mt-0.5">
                      {L(
                        'اضغط «نسخ الرابط» لأي وصفة، ثم الصقه داخل إجراء «فتح عنوان URL» في تطبيق Shortcuts لربطه بأزرار الآيفون أو أوضاع التركيز:',
                        'Copiez n’importe quel lien et collez-le dans l’action « Ouvrir l’URL » de l’app Raccourcis iOS :',
                        'Copy any recipe link into an "Open URL" action in Apple Shortcuts:'
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {IOS_AUTOMATION_RECIPES.map((rec) => (
                      <div
                        key={rec.id}
                        className="p-3 rounded-2xl bg-black/30 border border-white/10 flex flex-col justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-extrabold text-white">
                              {L(rec.titleAr, rec.titleFr, rec.titleEn)}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/35 text-[9px] font-mono font-bold text-amber-200 shrink-0">
                              {rec.badge}
                            </span>
                          </div>
                          <p className="text-[10px] text-white/65 leading-relaxed">
                            {L(rec.descAr, rec.descFr, rec.descEn)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyLink(rec.path)}
                          className="w-full py-1.5 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-amber-100 flex items-center justify-center gap-1.5 transition touch-manipulation"
                        >
                          <Copy className="w-3 h-3 text-amber-300" />
                          <span>{L('نسخ رابط الأتمتة', 'Copier l’URL', 'Copy Shortcut URL')}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 5: WEBKIT HARDWARE & STORAGE SHIELD ================= */}
            {tab === 'hardware' && (
              <div className="space-y-3.5">
                {/* 1. iOS 18+ WebKit Switch Taptic Engine */}
                <div className="p-4 rounded-2xl bg-white/[0.05] border border-white/15 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center text-amber-200 shrink-0 mt-0.5">
                      <Vibrate className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        {L(
                          'محرك اهتزازات الآيفون اللمسية (Taptic Engine)',
                          'Retour haptique Taptic Engine iOS 18+',
                          'iPhone Taptic Engine Feedback (iOS 18+)'
                        )}
                      </div>
                      <p className="text-[11px] text-white/65 leading-relaxed mt-0.5">
                        {L(
                          'يفعّل نبضات Taptic الحقيقية عند التسبيح وعند إتمام ٣٣ أو ١٠٠ تسبيحة داخل متصفح Safari.',
                          'Déclenche de vraies vibrations Taptic lors du Tasbih dans Safari iOS 18+.',
                          'Fires genuine iPhone Taptic ticks on Tasbih beads & 33/100 milestones in Safari.'
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playCrystalDroplet(1, true, 33);
                      }}
                      className="px-3 py-2 min-h-[38px] rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 text-xs font-bold text-amber-100 transition touch-manipulation"
                    >
                      {L('نبضة تسبيح', 'Impulsion', 'Bead Tap')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void triggerNativeMilestoneHaptic();
                        audioEngine.playPreAdhanAlert();
                      }}
                      className="px-3 py-2 min-h-[38px] rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/45 text-xs font-bold text-emerald-100 transition touch-manipulation"
                    >
                      {L('نبضة الـ ٣٣', 'Palier 33', '33 Milestone')}
                    </button>
                  </div>
                </div>

                {/* 2. AudioSession Silent Switch Bypass & Lock Screen Now Playing */}
                <div className="p-4 rounded-2xl bg-white/[0.05] border border-white/15 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-sky-400/15 border border-sky-300/35 flex items-center justify-center text-sky-200 shrink-0 mt-0.5">
                      <Volume2 className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        {L(
                          'ثبات الأذان والقرآن على شاشة القفل وتجاوز زر الصامت',
                          'Audio sur écran verrouillé & contournement mode silencieux',
                          'Lock Screen Audio & Silent Switch Bypass'
                        )}
                      </div>
                      <p className="text-[11px] text-white/65 leading-relaxed mt-0.5">
                        {L(
                          'يضبط قناة الصوت على نمط Playback في iOS 17+ ليُسمع الأذان وتلاوة القرآن بوضوح مع عناصر تحكم شاشة القفل وDynamic Island.',
                          'Configure AudioSession en mode Playback (iOS 17+) pour l’Adhan, le Coran et Dynamic Island.',
                          'Uses WebKit AudioSession "playback" category so Adhan & Quran play even when Silent Mode is on.'
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => audioEngine.playPreAdhanAlert()}
                    className="px-3.5 py-2 min-h-[38px] rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-300/45 text-xs font-bold text-sky-100 transition touch-manipulation shrink-0"
                  >
                    {L('اختبار الرنين', 'Tester l’audio', 'Test Chime')}
                  </button>
                </div>

                {/* 3. True North Compass Sensor Permission */}
                <div className="p-4 rounded-2xl bg-white/[0.05] border border-white/15 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-xl bg-emerald-400/15 border border-emerald-300/35 flex items-center justify-center text-emerald-200 shrink-0 mt-0.5">
                      <Compass className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        {L(
                          'حساس بوصلة القبلة المغناطيسية (webkitCompassHeading)',
                          'Capteur Boussole Vrai Nord (webkitCompassHeading)',
                          'True North Magnetic Compass Sensor'
                        )}
                      </div>
                      <p className="text-[11px] text-white/65 leading-relaxed mt-0.5">
                        {gyroGranted
                          ? L(
                              'تم منح إذن حساس الحركة والاتجاه بنجاح لبوصلة الكعبة والانكسار البصري الزجاجي ✓',
                              'Autorisation accordée pour la boussole Qibla et la parallaxe optique ✓',
                              'Motion & True North orientation sensor active ✓'
                            )
                          : L(
                              'امنح إذن الحساس لتمكين اتجاه الشمال الحقيقي وتأثير إمالة الزجاج السائل.',
                              'Autorisez le capteur pour activer la Qibla en direct et la parallaxe Liquid Glass.',
                              'Grant sensor access for live True North Qibla & Liquid Glass tilt parallax.'
                            )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void requestGyroPermission()}
                    className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-bold border transition touch-manipulation shrink-0 ${
                      gyroGranted
                        ? 'bg-emerald-500/25 border-emerald-300/45 text-emerald-100'
                        : 'bg-white/15 hover:bg-white/25 border-white/25 text-white'
                    }`}
                  >
                    {gyroGranted ? L('مفعّل ✓', 'Actif ✓', 'Granted ✓') : L('تفعيل الحساس', 'Autoriser', 'Enable Sensor')}
                  </button>
                </div>

                {/* 4. Safari ITP Storage Eviction Shield + iCloud Backup */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900/80 to-indigo-950/45 border border-white/15 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-indigo-400/15 border border-indigo-300/35 flex items-center justify-center text-indigo-200 shrink-0 mt-0.5">
                        <HardDrive className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                          <span>
                            {L(
                              'درع حماية البيانات ضد مسح Safari التلقائي (٧ أيام)',
                              'Bouclier anti-effacement Safari ITP (7 jours)',
                              'Safari 7-Day Storage Eviction Shield'
                            )}
                          </span>
                          {storageHealth?.persisted && (
                            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-white/65 leading-relaxed mt-0.5">
                          {storageHealth?.evictionRisk
                            ? L(
                                'تنبيه: قد يمسح متصفح Safari بيانات المواقع غير المثبّتة إذا لم تُفتح لمدة ٧ أيام. أضف مِشكاة للشاشة الرئيسية لحماية دائمة ١٠٠٪.',
                                'Attention : Safari peut purger le stockage après 7 jours d’inactivité. Installez sur l’écran d’accueil pour une protection permanente.',
                                'Note: Mobile Safari may evict browser-tab data after 7 days of inactivity. Add to Home Screen for permanent storage immunity.'
                              )
                            : L(
                                `التخزين المحلي الدائم محمي ونشط (${storageHealth?.usageMB ?? 0} ميجابايت مستخدمة للمصحف والأذكار والختمة).`,
                                `Stockage persistant protégé (${storageHealth?.usageMB ?? 0} Mo utilisés hors ligne).`,
                                `Persistent offline storage protected (${storageHealth?.usageMB ?? 0} MB cached for Quran, Khatmah & logs).`
                              )}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleExportICloudBackup()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-300/45 text-xs font-bold text-indigo-100 transition touch-manipulation"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {L(
                          'حفظ نسخة احتياطية في iCloud Drive',
                          'Sauvegarder dans iCloud Drive',
                          'Save Backup to iCloud Drive'
                        )}
                      </span>
                    </button>

                    <input
                      ref={restoreInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={(e) => void handleImportICloudBackupFile(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => restoreInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/40 text-xs font-bold text-emerald-100 transition touch-manipulation"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {L(
                          'استعادة من iCloud Drive / الملفات',
                          'Restaurer depuis iCloud Drive',
                          'Restore from iCloud Drive'
                        )}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
});
