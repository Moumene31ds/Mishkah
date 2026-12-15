'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownToLine,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Globe,
  History,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  APP_PACKAGE_ID,
  formatBytes,
  type UpdateChannel,
} from '@/lib/appVersion';
import {
  liveUpdateEngine,
  type LiveUpdateState,
  type ReleaseChangelogItem,
  type UpdateCheckFrequency,
} from '@/lib/liveUpdateEngine';
import { sanitizeExternalHttpUrl } from '@/lib/adminEngine';
import { formatLocalizedNumber, useI18n } from '@/lib/i18n';

interface LiveUpdateModalProps {
  open: boolean;
  onClose: () => void;
  updateState: LiveUpdateState;
}

type UpdateTab = 'overview' | 'settings' | 'history';

function formatEta(etaSec: number | null, locale: string): string {
  if (etaSec === null || !Number.isFinite(etaSec) || etaSec < 0) {
    return locale === 'ar' ? 'جاري الحساب...' : locale === 'fr' ? 'Calcul...' : 'Calculating...';
  }
  if (etaSec < 60) {
    const n = Math.max(1, Math.round(etaSec));
    return locale === 'ar' ? `${n} ث` : `${n}s`;
  }
  const mins = Math.floor(etaSec / 60);
  const secs = Math.round(etaSec % 60);
  return locale === 'ar' ? `${mins} د ${secs} ث` : `${mins}m ${secs}s`;
}

function formatErrorLabel(
  code: string | null,
  L: (ar: string, fr: string, en: string) => string
): string {
  if (!code) return '';
  switch (code) {
    case 'sha256_mismatch':
      return L(
        'فشل التحقق التشفيري SHA-256! تم حذف الملف تلقائياً لحماية جهازك.',
        'Échec de vérification SHA-256 ! Fichier supprimé pour votre sécurité.',
        'SHA-256 cryptographic verification failed! File was deleted to protect your device.'
      );
    case 'package_identity_mismatch':
      return L(
        'هوية الحزمة لا تطابق تطبيق مِشكاة الأصلي (app.mishkah.spiritual). تم إلغاء التثبيت.',
        'Identité du paquet invalide. Installation annulée par sécurité.',
        'APK package identity does not match Mishkah. Installation aborted.'
      );
    case 'insecure_apk_url':
    case 'insecure_redirect_url':
      return L(
        'تم رفض الرابط لأنه لا يستخدم بروتوكول HTTPS الآمن.',
        'Lien refusé : protocole HTTPS sécurisé requis.',
        'Download blocked: only encrypted HTTPS URLs are permitted.'
      );
    case 'apk_url_not_configured':
      return L(
        'لم يتم ربط رابط APK مباشر في مصدر التحديث الحالي بعد. يمكنك إضافة رابط مصدر مخصص أو رابط GitHub Releases من تبويب الإعدادات.',
        'Aucune URL APK directe configurée. Ajoutez une source personnalisée dans les paramètres.',
        'No direct APK URL is configured on the active update source yet. Set a custom manifest or GitHub Releases URL in Settings.'
      );
    case 'manifest_unreachable':
      return L(
        'تعذّر الوصول إلى خادم التحديثات حالياً. تحقق من اتصال الإنترنت أو رابط المصدر المخصص.',
        'Serveur de mise à jour inaccessible. Vérifiez votre connexion ou l’URL personnalisée.',
        'Unable to reach the update server right now. Check your connection or custom manifest URL.'
      );
    case 'installer_launch_failed':
      return L(
        'تعذّر فتح مثبّت أندرويد. تأكد من تفعيل إذن تثبيت التطبيقات لمِشكاة.',
        'Impossible d’ouvrir l’installateur Android. Vérifiez l’autorisation d’installation.',
        'Could not launch Android installer. Verify install permission for Mishkah.'
      );
    default:
      return L(
        `حدث خطأ أثناء التحديث (${code}). حاول مرة أخرى.`,
        `Erreur de mise à jour (${code}). Veuillez réessayer.`,
        `Update error (${code}). Please try again.`
      );
  }
}

export const LiveUpdateModal = React.memo(function LiveUpdateModal({
  open,
  onClose,
  updateState,
}: LiveUpdateModalProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [activeTab, setActiveTab] = useState<UpdateTab>('overview');
  const [customUrlInput, setCustomUrlInput] = useState(
    updateState.preferences.customManifestUrl || ''
  );
  const [urlSavedFlash, setUrlSavedFlash] = useState(false);
  const [cacheRepairBusy, setCacheRepairBusy] = useState(false);
  const [cacheRepairDone, setCacheRepairDone] = useState(false);
  const [copiedDiag, setCopiedDiag] = useState(false);

  useEffect(() => {
    if (open) {
      setCustomUrlInput(updateState.preferences.customManifestUrl || '');
      liveUpdateEngine.refreshNativePermissions();
    }
  }, [open, updateState.preferences.customManifestUrl]);

  const release = updateState.remoteRelease;
  const isBusy =
    updateState.phase === 'checking' ||
    updateState.phase === 'downloading' ||
    updateState.phase === 'verifying' ||
    updateState.phase === 'installing';

  const hasActionableUpdate =
    updateState.phase === 'available' ||
    updateState.phase === 'ready' ||
    updateState.swUpdateReady;

  const platformBadge = useMemo(() => {
    if (updateState.platform === 'android-native') {
      return L('أندرويد أصلي (APK)', 'Android Natif (APK)', 'Android Native (APK)');
    }
    if (updateState.platform === 'ios-native') {
      return L('iOS أصلي', 'iOS Natif', 'iOS Native');
    }
    return L('تطبيق ويب PWA', 'Web PWA', 'Web PWA');
  }, [updateState.platform, L]);

  const lastCheckedFormatted = useMemo(() => {
    const ts = updateState.preferences.lastCheckedAtMs;
    if (!ts) return L('لم يتم الفحص بعد', 'Jamais vérifié', 'Never checked');
    try {
      return new Intl.DateTimeFormat(isAr ? 'ar-EG' : isFr ? 'fr-FR' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(ts));
    } catch {
      return new Date(ts).toLocaleString();
    }
  }, [updateState.preferences.lastCheckedAtMs, isAr, isFr, L]);

  const handleSaveCustomUrl = async () => {
    await liveUpdateEngine.updatePreferences({
      customManifestUrl: customUrlInput.trim(),
    });
    setUrlSavedFlash(true);
    window.setTimeout(() => setUrlSavedFlash(false), 2000);
    void liveUpdateEngine.checkForUpdates({ force: true });
  };

  const handleChannelChange = async (channel: UpdateChannel) => {
    await liveUpdateEngine.updatePreferences({ channel });
    void liveUpdateEngine.checkForUpdates({ force: true });
  };

  const handleRepairCaches = async () => {
    setCacheRepairBusy(true);
    setCacheRepairDone(false);
    const ok = await liveUpdateEngine.repairWebCachesPreservingQuran();
    setCacheRepairBusy(false);
    if (ok) {
      setCacheRepairDone(true);
      window.setTimeout(() => setCacheRepairDone(false), 3500);
    }
  };

  const handleCopyDiagnostics = async () => {
    try {
      await navigator.clipboard.writeText(liveUpdateEngine.buildDiagnosticsText());
      setCopiedDiag(true);
      window.setTimeout(() => setCopiedDiag(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  const renderChangelogBadge = (type: ReleaseChangelogItem['type']) => {
    switch (type) {
      case 'security':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 border border-emerald-300/40 text-emerald-200 shrink-0">
            <ShieldCheck className="w-3 h-3" />
            {L('أمان', 'Sécurité', 'Security')}
          </span>
        );
      case 'performance':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-500/20 border border-sky-300/40 text-sky-200 shrink-0">
            <Zap className="w-3 h-3" />
            {L('أداء', 'Perf', 'Speed')}
          </span>
        );
      case 'fix':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/20 border border-rose-300/40 text-rose-200 shrink-0">
            <Wrench className="w-3 h-3" />
            {L('إصلاح', 'Correctif', 'Fix')}
          </span>
        );
      case 'improvement':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-500/20 border border-indigo-300/40 text-indigo-200 shrink-0">
            <Sparkles className="w-3 h-3" />
            {L('تحسين', 'Amélioration', 'Polish')}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 border border-amber-300/40 text-amber-100 shrink-0">
            <Flame className="w-3 h-3" />
            {L('جديد', 'Nouveau', 'New')}
          </span>
        );
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={L('مركز التحديث المباشر', 'Centre de mises à jour', 'Live Update Center')}
      onClick={(e) => {
        if (e.target === e.currentTarget && !updateState.isMandatory) {
          onClose();
        }
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 26, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col"
      >
        <LiquidGlassSurface
          layerOrder={4}
          radiusPx={32}
          className="rounded-t-[2rem] sm:rounded-[2rem] border border-white/25 overflow-hidden flex flex-col max-h-[92dvh]"
        >
          {/* Header */}
          <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-white/15 flex items-center justify-between gap-3 bg-gradient-to-l from-amber-500/12 via-sky-500/8 to-transparent">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400/30 via-sky-400/25 to-emerald-400/25 border border-amber-300/45 flex items-center justify-center text-amber-100 shrink-0 shadow-[0_0_24px_rgba(245,158,11,0.22)]">
                {updateState.phase === 'checking' || updateState.phase === 'verifying' ? (
                  <Loader2 className="w-5 h-5 animate-spin text-amber-200" />
                ) : updateState.phase === 'downloading' ? (
                  <ArrowDownToLine className="w-5 h-5 animate-bounce text-sky-200" />
                ) : hasActionableUpdate ? (
                  <Sparkles className="w-5 h-5 text-amber-200" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-emerald-300" />
                )}
                {hasActionableUpdate && (
                  <span className="absolute -top-1 -end-1 w-3 h-3 rounded-full bg-amber-400 ring-2 ring-slate-950 animate-pulse" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-white truncate">
                    {L('مركز التحديث المباشر', 'Mises à jour en direct', 'Live Update Center')}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/12 border border-white/20 text-amber-100">
                    v{updateState.currentVersion}
                  </span>
                </div>
                <p className="text-[11px] text-white/70 truncate">
                  {platformBadge} •{' '}
                  {updateState.preferences.channel === 'beta'
                    ? L('القناة التجريبية Beta', 'Canal Bêta', 'Beta Channel')
                    : L('القناة المستقرة Stable', 'Canal Stable', 'Stable Channel')}
                </p>
              </div>
            </div>

            {!updateState.isMandatory && (
              <button
                type="button"
                onClick={onClose}
                aria-label={L('إغلاق', 'Fermer', 'Close')}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-white/90 transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Tabs */}
          <div className="px-4 sm:px-6 pt-2.5 pb-2 border-b border-white/10 flex items-center gap-1.5 bg-black/20">
            {(
              [
                {
                  id: 'overview',
                  icon: <Download className="w-3.5 h-3.5" />,
                  label: L('التحديث', 'Mise à jour', 'Update'),
                },
                {
                  id: 'settings',
                  icon: <Settings2 className="w-3.5 h-3.5" />,
                  label: L('القنوات والمصادر', 'Canaux & Source', 'Channels & Source'),
                },
                {
                  id: 'history',
                  icon: <History className="w-3.5 h-3.5" />,
                  label: L('السجل والتشخيص', 'Historique', 'History & Info'),
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition touch-manipulation ${
                  activeTab === tab.id
                    ? 'bg-amber-400/22 border-amber-300/45 text-amber-50 shadow-sm'
                    : 'bg-white/5 hover:bg-white/12 border-white/10 text-white/75'
                }`}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="p-4 sm:p-6 overflow-y-auto space-y-4 overscroll-contain">
            {activeTab === 'overview' && (
              <>
                {/* Hero Status Card */}
                <div
                  className={`rounded-3xl p-4 sm:p-5 border transition-colors ${
                    updateState.phase === 'error'
                      ? 'bg-rose-500/12 border-rose-300/35'
                      : hasActionableUpdate
                        ? 'bg-gradient-to-br from-amber-500/16 via-sky-500/12 to-emerald-500/10 border-amber-300/40'
                        : 'bg-gradient-to-br from-emerald-500/12 via-teal-500/8 to-white/5 border-emerald-300/30'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider">
                        {updateState.phase === 'checking' && (
                          <span className="text-sky-200 flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            {L('جاري الاتصال بخادم التحديثات...', 'Vérification en cours...', 'Checking for updates...')}
                          </span>
                        )}
                        {updateState.phase === 'downloading' && (
                          <span className="text-sky-200 flex items-center gap-1.5">
                            <ArrowDownToLine className="w-3.5 h-3.5 animate-bounce" />
                            {L('جاري التحميل المباشر المشفّر...', 'Téléchargement sécurisé...', 'Downloading update package...')}
                          </span>
                        )}
                        {updateState.phase === 'verifying' && (
                          <span className="text-amber-200 flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 animate-pulse" />
                            {L('جاري التحقق من بصمة SHA-256 وهوية الحزمة...', 'Vérification SHA-256...', 'Verifying SHA-256 & package signature...')}
                          </span>
                        )}
                        {updateState.phase === 'installing' && (
                          <span className="text-emerald-200 flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            {L('جاري تطبيق التحديث...', 'Installation en cours...', 'Applying update...')}
                          </span>
                        )}
                        {updateState.phase === 'ready' && (
                          <span className="text-emerald-200 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {L('التحديث جاهز للتثبيت الفوري ✓', 'Mise à jour prête à installer ✓', 'Update ready to install ✓')}
                          </span>
                        )}
                        {updateState.phase === 'available' && (
                          <span className="text-amber-200 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" />
                            {updateState.isMandatory
                              ? L('تحديث أمني إلزامي متاح', 'Mise à jour obligatoire disponible', 'Mandatory update available')
                              : L('إصدار جديد متاح الآن', 'Nouvelle version disponible', 'New version available')}
                          </span>
                        )}
                        {(updateState.phase === 'up-to-date' || updateState.phase === 'idle') &&
                          !updateState.swUpdateReady && (
                            <span className="text-emerald-200 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {L('تطبيق مِشكاة محدّث لأحدث إصدار', 'Mishkah est à jour', 'Mishkah is up to date')}
                            </span>
                          )}
                        {updateState.phase === 'error' && (
                          <span className="text-rose-200 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {L('تعذّر إكمال التحديث', 'Échec de la mise à jour', 'Update could not complete')}
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg sm:text-xl font-black text-white">
                        {release
                          ? isAr
                            ? release.title.ar
                            : isFr
                              ? release.title.fr
                              : release.title.en
                          : L(
                              `مِشكاة الإصدار v${updateState.currentVersion}`,
                              `Mishkah v${updateState.currentVersion}`,
                              `Mishkah v${updateState.currentVersion}`
                            )}
                      </h3>

                      <p className="text-xs text-white/80 leading-relaxed">
                        {updateState.phase === 'error'
                          ? formatErrorLabel(updateState.errorMessage, L)
                          : release
                            ? isAr
                              ? release.summary.ar
                              : isFr
                                ? release.summary.fr
                                : release.summary.en
                            : L(
                                'تحقق من وجود إصدارات جديدة، تحسينات أمنية، ومزايا إضافية مباشرة من داخل التطبيق.',
                                'Vérifiez les nouvelles versions et améliorations directement depuis l’application.',
                                'Check for new releases, security upgrades, and features right inside Mishkah.'
                              )}
                      </p>
                    </div>

                    <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
                      <div className="text-[11px] text-white/65">
                        {L('الإصدار الحالي', 'Version actuelle', 'Current')}
                      </div>
                      <div className="text-sm font-black text-amber-100 tabular-nums">
                        v{updateState.currentVersion}{' '}
                        <span className="text-[11px] font-bold text-white/55">
                          (#{updateState.currentVersionCode})
                        </span>
                      </div>
                      {release && release.version !== updateState.currentVersion && (
                        <div className="px-2.5 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/45 text-[11px] font-black text-amber-50 tabular-nums">
                          → v{release.version}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Live Download Telemetry */}
                  {(updateState.phase === 'downloading' || updateState.phase === 'verifying') && (
                    <div className="mt-4 pt-3.5 border-t border-white/15 space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-sky-100 tabular-nums">
                          {updateState.phase === 'verifying'
                            ? L('التحقق التشفيري SHA-256...', 'Vérification SHA-256...', 'Verifying SHA-256...')
                            : `${formatBytes(updateState.download.downloadedBytes)} / ${
                                updateState.download.totalBytes > 0
                                  ? formatBytes(updateState.download.totalBytes)
                                  : '...'
                              }`}
                        </span>
                        <span className="text-amber-200 font-black tabular-nums">
                          {formatLocalizedNumber(updateState.download.percent, locale)}%
                        </span>
                      </div>

                      <div className="h-2.5 rounded-full bg-black/45 border border-white/15 overflow-hidden">
                        <motion.div
                          className="h-full rounded-full bg-gradient-to-r from-sky-400 via-amber-300 to-emerald-400"
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(4, updateState.download.percent)}%` }}
                          transition={{ ease: 'easeOut', duration: 0.25 }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-white/75 tabular-nums">
                        <span>
                          {updateState.download.speedBps > 0
                            ? `${formatBytes(updateState.download.speedBps)}/s`
                            : L('جاري تهيئة الاتصال...', 'Connexion...', 'Connecting...')}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-200" />
                          {formatEta(updateState.download.etaSec, locale)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Android Install Permission Warning */}
                  {updateState.platform === 'android-native' &&
                    !updateState.canInstallPackages &&
                    (hasActionableUpdate || updateState.cachedApkReady) && (
                      <div className="mt-4 p-3 rounded-2xl bg-amber-500/15 border border-amber-300/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-start gap-2 text-xs text-amber-50">
                          <Smartphone className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                          <span>
                            {L(
                              'يتطلب أندرويد السماح لمِشكاة بتثبيت التحديثات المباشرة لمرة واحدة فقط.',
                              'Android requiert l’autorisation d’installer des mises à jour depuis Mishkah.',
                              'Android requires a one-time permission allowing Mishkah to install updates.'
                            )}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => liveUpdateEngine.openAndroidInstallPermissionSettings()}
                          className="px-3 py-1.5 rounded-xl bg-amber-400/30 hover:bg-amber-400/45 border border-amber-300/50 text-xs font-extrabold text-amber-50 shrink-0 transition"
                        >
                          {L('منح الإذن الآن', 'Autoriser', 'Grant Permission')}
                        </button>
                      </div>
                    )}

                  {/* Primary Action Buttons */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {updateState.phase === 'downloading' ? (
                      <button
                        type="button"
                        onClick={() => liveUpdateEngine.cancelNativeDownload()}
                        className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-300/45 text-xs sm:text-sm font-extrabold text-rose-100 transition"
                      >
                        <X className="w-4 h-4" />
                        {L('إلغاء التحميل', 'Annuler le téléchargement', 'Cancel Download')}
                      </button>
                    ) : updateState.phase === 'ready' && updateState.platform === 'android-native' ? (
                      <button
                        type="button"
                        onClick={() => liveUpdateEngine.installReadyApk()}
                        className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500/35 to-teal-500/35 hover:from-emerald-500/45 hover:to-teal-500/45 border border-emerald-300/55 text-xs sm:text-sm font-black text-emerald-50 shadow-lg transition"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {L('تثبيت التحديث الآن', 'Installer maintenant', 'Install Verified Update')}
                      </button>
                    ) : hasActionableUpdate ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void liveUpdateEngine.startUpdateDownloadOrApply()}
                        className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500/35 via-amber-400/30 to-emerald-500/35 hover:from-amber-500/45 hover:to-emerald-500/45 border border-amber-300/55 text-xs sm:text-sm font-black text-amber-50 shadow-lg transition disabled:opacity-50"
                      >
                        {updateState.platform === 'web-pwa' ? (
                          <>
                            <Zap className="w-4 h-4" />
                            {L('تطبيق التحديث الفوري وإعادة التشغيل', 'Appliquer et redémarrer', 'Apply Live Update Now')}
                          </>
                        ) : (
                          <>
                            <Download className="w-4 h-4" />
                            {L('تحميل وتثبيت التحديث المباشر', 'Télécharger la mise à jour', 'Download & Verify Update')}
                          </>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void liveUpdateEngine.checkForUpdates({ force: true })}
                        className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500/30 to-amber-500/30 hover:from-sky-500/40 hover:to-amber-500/40 border border-sky-300/45 text-xs sm:text-sm font-extrabold text-white transition disabled:opacity-50"
                      >
                        <RefreshCw className={`w-4 h-4 ${updateState.phase === 'checking' ? 'animate-spin' : ''}`} />
                        {L('فحص التحديثات الآن', 'Vérifier les mises à jour', 'Check for Updates')}
                      </button>
                    )}

                    {hasActionableUpdate && !updateState.isMandatory && !isBusy && (
                      <button
                        type="button"
                        onClick={() => {
                          void liveUpdateEngine.skipCurrentRemoteVersion();
                          onClose();
                        }}
                        className="px-3.5 py-2.5 rounded-2xl bg-white/8 hover:bg-white/16 border border-white/15 text-xs font-bold text-white/80 transition"
                      >
                        {L('تخطي هذا الإصدار', 'Ignorer', 'Skip Version')}
                      </button>
                    )}

                    {(() => {
                      const safeStoreUrl = sanitizeExternalHttpUrl(release?.android.storeUrl);
                      if (!safeStoreUrl || updateState.platform !== 'android-native') return null;
                      return (
                        <a
                          href={safeStoreUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/8 hover:bg-white/16 border border-white/15 text-xs font-bold text-white/85 transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          {L('صفحة الإصدار', 'Page de sortie', 'Release Page')}
                        </a>
                      );
                    })()}
                  </div>
                </div>

                {/* Cryptographic Integrity & Trust Strip */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-2xl p-2.5 bg-white/5 border border-white/12 flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-200">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{L('نقل مشفّر', 'HTTPS TLS', 'HTTPS TLS')}</span>
                    </div>
                    <div className="text-[10px] text-white/65 truncate">
                      {updateState.verification.httpsVerified
                        ? L('موثّق ومشفّر ✓', 'Chiffré ✓', 'Verified ✓')
                        : L('غير موثّق', 'Non vérifié', 'Unverified')}
                    </div>
                  </div>

                  <div className="rounded-2xl p-2.5 bg-white/5 border border-white/12 flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-200">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">SHA-256</span>
                    </div>
                    <div className="text-[10px] text-white/65 truncate">
                      {updateState.verification.sha256Matched === true
                        ? L('تطابق تام ✓', 'Conforme ✓', 'Matched ✓')
                        : updateState.verification.sha256Matched === false
                          ? L('غير مطابق ✕', 'Invalide ✕', 'Mismatch ✕')
                          : L('تحقق تلقائي', 'Auto-vérifié', 'Auto-checked')}
                    </div>
                  </div>

                  <div className="rounded-2xl p-2.5 bg-white/5 border border-white/12 flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-200">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{L('آخر فحص', 'Vérifié', 'Last Check')}</span>
                    </div>
                    <div className="text-[10px] text-white/65 truncate">{lastCheckedFormatted}</div>
                  </div>
                </div>

                {/* Rich Categorized Changelog */}
                {release && release.changelog.length > 0 && (
                  <div className="rounded-3xl p-4 bg-white/5 border border-white/12 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs sm:text-sm font-extrabold text-amber-100 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        {L(
                          `ما الجديد في الإصدار v${release.version}`,
                          `Nouveautés de la v${release.version}`,
                          `What's New in v${release.version}`
                        )}
                      </h4>
                      {release.android.fileSizeBytes > 0 && updateState.platform === 'android-native' && (
                        <span className="text-[11px] font-bold text-white/65 tabular-nums">
                          {formatBytes(release.android.fileSizeBytes)}
                        </span>
                      )}
                    </div>
                    <ul className="space-y-2">
                      {release.changelog.map((item, idx) => (
                        <li
                          key={`${item.type}-${idx}`}
                          className="flex items-start gap-2.5 text-xs text-white/85 leading-relaxed bg-black/20 rounded-2xl p-2.5 border border-white/8"
                        >
                          {renderChangelogBadge(item.type)}
                          <span className="flex-1">
                            {isAr ? item.ar : isFr ? item.fr : item.en}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-4">
                {/* Release Channel Selector */}
                <div className="rounded-3xl p-4 bg-white/5 border border-white/12 space-y-3">
                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold text-white">
                      {L('قناة التحديثات', 'Canal de mise à jour', 'Release Channel')}
                    </h4>
                    <p className="text-[11px] text-white/65 mt-0.5">
                      {L(
                        'اختر القناة المستقرة للاستخدام اليومي، أو التجريبية لتجربة المزايا الجديدة مبكراً.',
                        'Choisissez Stable pour un usage quotidien ou Bêta pour les nouveautés en avant-première.',
                        'Choose Stable for daily reliability, or Beta to preview upcoming features early.'
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        {
                          id: 'stable' as const,
                          title: L('المستقرة (Stable)', 'Stable', 'Stable'),
                          desc: L('موصى بها ومختبرة بالكامل', 'Recommandée & testée', 'Recommended & tested'),
                        },
                        {
                          id: 'beta' as const,
                          title: L('التجريبية (Beta)', 'Bêta', 'Beta'),
                          desc: L('مزايا مبكرة قبل الإطلاق', 'Accès anticipé', 'Early access builds'),
                        },
                      ] as const
                    ).map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => void handleChannelChange(ch.id)}
                        className={`p-3 rounded-2xl border text-start transition ${
                          updateState.preferences.channel === ch.id
                            ? 'bg-amber-400/20 border-amber-300/50 text-amber-50'
                            : 'bg-black/20 hover:bg-white/10 border-white/12 text-white/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold">{ch.title}</span>
                          {updateState.preferences.channel === ch.id && (
                            <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          )}
                        </div>
                        <div className="text-[10px] text-white/65 mt-1">{ch.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Automatic Check Frequency */}
                <div className="rounded-3xl p-4 bg-white/5 border border-white/12 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs sm:text-sm font-extrabold text-white">
                        {L('الفحص التلقائي عن التحديثات', 'Vérification automatique', 'Automatic Update Checks')}
                      </h4>
                      <p className="text-[11px] text-white/65">
                        {L(
                          'فحص صامت في الخلفية دون استهلاك للبيانات أو البطارية.',
                          'Vérification discrète en arrière-plan.',
                          'Quiet background checks with minimal bandwidth.'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={updateState.preferences.autoCheck}
                      onClick={() =>
                        void liveUpdateEngine.updatePreferences({
                          autoCheck: !updateState.preferences.autoCheck,
                        })
                      }
                      className={`w-12 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                        updateState.preferences.autoCheck
                          ? 'bg-emerald-400/80'
                          : 'bg-white/20'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                          updateState.preferences.autoCheck
                            ? isAr
                              ? '-translate-x-6'
                              : 'translate-x-6'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {updateState.preferences.autoCheck && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                      {(
                        [
                          { id: 'launch', label: L('عند كل فتح', 'Au lancement', 'On Launch') },
                          { id: '6h', label: L('كل ٦ ساعات', 'Toutes les 6h', 'Every 6h') },
                          { id: 'daily', label: L('يومياً', 'Quotidien', 'Daily') },
                          { id: 'manual', label: L('يدوياً فقط', 'Manuel', 'Manual') },
                        ] as Array<{ id: UpdateCheckFrequency; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            void liveUpdateEngine.updatePreferences({
                              checkFrequency: opt.id,
                            })
                          }
                          className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border transition ${
                            updateState.preferences.checkFrequency === opt.id
                              ? 'bg-sky-400/25 border-sky-300/50 text-sky-50'
                              : 'bg-black/20 hover:bg-white/10 border-white/12 text-white/75'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Custom Manifest / GitHub Releases Mirror */}
                <div className="rounded-3xl p-4 bg-white/5 border border-white/12 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-sky-300 shrink-0" />
                    <h4 className="text-xs sm:text-sm font-extrabold text-white">
                      {L(
                        'مصدر التحديث المخصص (JSON / GitHub Releases)',
                        'Source personnalisée (JSON / GitHub Releases)',
                        'Custom Update Source (JSON / GitHub Releases)'
                      )}
                    </h4>
                  </div>
                  <p className="text-[11px] text-white/65 leading-relaxed">
                    {L(
                      'اتركه فارغاً لاستخدام خادم مِشكاة الافتراضي، أو أدخل رابط ملف update-manifest.json الخاص بك أو رابط GitHub Releases API.',
                      'Laissez vide pour le serveur officiel, ou collez votre URL update-manifest.json / GitHub Releases API.',
                      'Leave empty for the default Mishkah server, or enter your own HTTPS update-manifest.json or GitHub Releases API URL.'
                    )}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      dir="ltr"
                      value={customUrlInput}
                      onChange={(e) => setCustomUrlInput(e.target.value)}
                      placeholder="https://example.com/update-manifest.json"
                      className="flex-1 px-3 py-2 rounded-xl bg-black/35 border border-white/20 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-amber-300/60"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleSaveCustomUrl()}
                        className="px-3.5 py-2 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/50 text-xs font-extrabold text-amber-50 transition"
                      >
                        {urlSavedFlash
                          ? L('تم الحفظ ✓', 'Enregistré ✓', 'Saved ✓')
                          : L('حفظ وفحص', 'Enregistrer', 'Save & Check')}
                      </button>
                      {updateState.preferences.customManifestUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomUrlInput('');
                            void liveUpdateEngine
                              .updatePreferences({ customManifestUrl: '' })
                              .then(() => liveUpdateEngine.checkForUpdates({ force: true }));
                          }}
                          title={L('إعادة للوضع الافتراضي', 'Réinitialiser', 'Reset to default')}
                          className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white/80 transition"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Smart Cache Repair & APK Storage Cleanup */}
                <div className="rounded-3xl p-4 bg-white/5 border border-white/12 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-emerald-300 shrink-0" />
                    <h4 className="text-xs sm:text-sm font-extrabold text-white">
                      {L('صيانة ملفات التحديث والذاكرة', 'Maintenance & Cache', 'Update Cache & Repair')}
                    </h4>
                  </div>
                  <p className="text-[11px] text-white/65 leading-relaxed">
                    {L(
                      'يُصلح ملفات التطبيق المؤقتة ويجلب أحدث نسخة نظيفة مع الحفاظ الكامل على بياناتك وتلاوات القرآن المحفوظة للأوفلاين.',
                      'Répare les fichiers en cache tout en préservant vos données et récitations hors ligne.',
                      'Refreshes stale app shell caches while strictly preserving your settings and offline Quran audio.'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {updateState.platform === 'web-pwa' && (
                      <button
                        type="button"
                        disabled={cacheRepairBusy}
                        onClick={() => void handleRepairCaches()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/40 text-xs font-extrabold text-emerald-100 transition disabled:opacity-50"
                      >
                        {cacheRepairBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        {cacheRepairDone
                          ? L('تم تنظيف وتحديث الذاكرة ✓', 'Cache réparé ✓', 'Cache Repaired ✓')
                          : L('إصلاح الذاكرة وجلب الأحدث', 'Réparer le cache', 'Repair & Refresh Cache')}
                      </button>
                    )}

                    {updateState.platform === 'android-native' && updateState.cachedApkReady && (
                      <button
                        type="button"
                        onClick={() => liveUpdateEngine.clearCachedApk()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-300/40 text-xs font-extrabold text-rose-100 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {L(
                          `حذف حزمة التحديث المؤقتة (${formatBytes(updateState.cachedApkSizeBytes)})`,
                          `Supprimer APK en cache (${formatBytes(updateState.cachedApkSizeBytes)})`,
                          `Clear Cached APK (${formatBytes(updateState.cachedApkSizeBytes)})`
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'history' && (
              <div className="space-y-4">
                {/* System Diagnostics */}
                <div className="rounded-3xl p-4 bg-white/5 border border-white/12 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                      <Globe className="w-4 h-4 text-sky-300" />
                      {L('تشخيص النظام والإصدار', 'Diagnostics système', 'System & Build Diagnostics')}
                    </h4>
                    <button
                      type="button"
                      onClick={() => void handleCopyDiagnostics()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white transition"
                    >
                      {copiedDiag ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-300" />
                          {L('نُسخ ✓', 'Copié ✓', 'Copied ✓')}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          {L('نسخ التقرير', 'Copier', 'Copy')}
                        </>
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/8">
                      <div className="text-white/55">{L('المعرّف', 'Package ID', 'Package ID')}</div>
                      <div className="font-mono font-bold text-white/90 truncate" dir="ltr">
                        {APP_PACKAGE_ID}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/8">
                      <div className="text-white/55">{L('الإصدار المثبّت', 'Version', 'Installed')}</div>
                      <div className="font-mono font-bold text-amber-100" dir="ltr">
                        v{updateState.currentVersion} ({updateState.currentVersionCode})
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/8">
                      <div className="text-white/55">Service Worker</div>
                      <div className="font-mono font-bold text-emerald-200 truncate" dir="ltr">
                        {updateState.swVersion || (updateState.platform === 'web-pwa' ? 'active' : 'native')}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/8">
                      <div className="text-white/55">{L('نقطة الاتصال', 'Endpoint', 'Endpoint')}</div>
                      <div className="font-mono font-bold text-sky-200 truncate" dir="ltr">
                        {updateState.activeEndpoint || '/api/app-update'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* History Timeline */}
                <div className="rounded-3xl p-4 bg-white/5 border border-white/12 space-y-2.5">
                  <h4 className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                    <History className="w-4 h-4 text-amber-300" />
                    {L('سجل نشاط التحديثات', 'Journal des mises à jour', 'Update Activity Log')}
                  </h4>
                  {updateState.preferences.history.length === 0 ? (
                    <p className="text-xs text-white/60 py-4 text-center">
                      {L(
                        'لا يوجد سجل تحديثات بعد. اضغط على «فحص التحديثات الآن» للبدء.',
                        'Aucun historique pour le moment.',
                        'No update activity recorded yet.'
                      )}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pe-1">
                      {updateState.preferences.history.map((rec) => (
                        <div
                          key={rec.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-black/25 border border-white/8 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2 h-2 rounded-full bg-amber-300 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">
                                v{rec.version}{' '}
                                <span className="text-white/55 font-normal">
                                  •{' '}
                                  {rec.action === 'applied'
                                    ? L('تم التطبيق', 'Appliquée', 'Applied')
                                    : rec.action === 'downloaded'
                                      ? L('تم التحميل والتحقق', 'Téléchargée', 'Downloaded & Verified')
                                      : rec.action === 'cache-repaired'
                                        ? L('إصلاح الذاكرة', 'Cache réparé', 'Cache Repaired')
                                        : L('فحص التحديثات', 'Vérifiée', 'Checked')}
                                </span>
                              </div>
                              <div className="text-[10px] text-white/50 truncate" dir="ltr">
                                {rec.channel} • {rec.platform}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] text-white/55 shrink-0 tabular-nums">
                            {new Date(rec.timestampMs).toLocaleDateString(
                              isAr ? 'ar-EG' : isFr ? 'fr-FR' : 'en-US'
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </LiquidGlassSurface>
      </motion.div>
    </div>
  );
});
