'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import {
  evaluateMaintenanceState,
  sanitizeExternalHttpUrl,
  type GlobalAdminConfig,
  type MaintenanceIconType,
  type MaintenanceTheme,
  type TargetPlatform,
} from '@/lib/adminEngine';
import { APP_VERSION } from '@/lib/appVersion';
import { useI18n } from '@/lib/i18n';
import { useIsLightMode } from '@/lib/motionSystem';

interface MaintenanceGateOverlayProps {
  config: GlobalAdminConfig;
  isAdminUser: boolean;
  userEmail?: string | null;
  isAnonymous?: boolean;
  platform: TargetPlatform;
  offlineBypassAccepted: boolean;
  onAcceptOfflineBypass: () => void;
  onRefreshStatus: () => Promise<void> | void;
  onOpenUpdatesSheet?: () => void;
  previewMode?: boolean;
  previewForceHardLock?: boolean;
}

const THEME_STYLES: Record<
  MaintenanceTheme,
  {
    border: string;
    glow: string;
    iconBg: string;
    iconColor: string;
    accentText: string;
    progressBar: string;
    badgeBg: string;
  }
> = {
  amber_gold: {
    border: 'border-amber-300/35',
    glow: 'from-amber-500/20 via-orange-500/5 to-transparent',
    iconBg: 'bg-amber-400/15 border-amber-300/40',
    iconColor: 'text-amber-300',
    accentText: 'text-amber-200',
    progressBar: 'from-amber-400 to-orange-400',
    badgeBg: 'bg-amber-500/15 border-amber-300/30 text-amber-200',
  },
  emerald_serenity: {
    border: 'border-emerald-300/35',
    glow: 'from-emerald-500/20 via-teal-500/5 to-transparent',
    iconBg: 'bg-emerald-400/15 border-emerald-300/40',
    iconColor: 'text-emerald-300',
    accentText: 'text-emerald-200',
    progressBar: 'from-emerald-400 to-teal-300',
    badgeBg: 'bg-emerald-500/15 border-emerald-300/30 text-emerald-200',
  },
  crimson_emergency: {
    border: 'border-rose-400/45',
    glow: 'from-rose-500/25 via-red-500/10 to-transparent',
    iconBg: 'bg-rose-500/20 border-rose-400/45',
    iconColor: 'text-rose-300',
    accentText: 'text-rose-200',
    progressBar: 'from-rose-400 to-amber-400',
    badgeBg: 'bg-rose-500/20 border-rose-400/35 text-rose-200',
  },
  indigo_cosmic: {
    border: 'border-indigo-300/40',
    glow: 'from-indigo-500/25 via-sky-500/10 to-transparent',
    iconBg: 'bg-indigo-400/15 border-indigo-300/40',
    iconColor: 'text-indigo-300',
    accentText: 'text-indigo-200',
    progressBar: 'from-indigo-400 to-sky-400',
    badgeBg: 'bg-indigo-500/15 border-indigo-300/30 text-indigo-200',
  },
};

function renderMaintenanceIcon(icon: MaintenanceIconType, className: string) {
  switch (icon) {
    case 'wrench':
      return <Wrench className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'alert':
      return <AlertTriangle className={className} />;
    case 'shield':
    default:
      return <ShieldCheck className={className} />;
  }
}

function splitCountdown(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
}

export const MaintenanceGateOverlay = React.memo(function MaintenanceGateOverlay({
  config,
  isAdminUser,
  userEmail,
  isAnonymous,
  platform,
  offlineBypassAccepted,
  onAcceptOfflineBypass,
  onRefreshStatus,
  onOpenUpdatesSheet,
  previewMode = false,
  previewForceHardLock = false,
}: MaintenanceGateOverlayProps) {
  const { locale } = useI18n();
  const isLight = useIsLightMode();
  const isAr = locale === 'ar' || locale === 'ur';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [now, setNow] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [softNudgeDismissed, setSoftNudgeDismissed] = useState(false);

  const needsLiveTicker = Boolean(
    previewMode ||
      previewForceHardLock ||
      config.maintenanceMode ||
      config.maintenanceScheduledStartAt ||
      config.maintenanceEstimatedEndAt
  );

  useEffect(() => {
    if (!needsLiveTicker) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [needsLiveTicker]);

  const state = evaluateMaintenanceState(config, {
    isAdmin: previewMode ? false : isAdminUser,
    userEmail: previewMode ? null : userEmail,
    isAnonymous: previewMode ? false : isAnonymous,
    platform,
    appVersion: APP_VERSION,
    offlineBypassAccepted: previewMode ? false : offlineBypassAccepted,
    now,
  });

  const theme = THEME_STYLES[config.maintenanceTheme || 'amber_gold'] || THEME_STYLES.amber_gold;

  const title = isAr
    ? config.maintenanceTitleAr || L('صيانة مجدولة — مِشكاة', 'Maintenance programmée', 'Scheduled Maintenance')
    : isFr
      ? config.maintenanceTitleFr || config.maintenanceTitleEn || 'Maintenance programmée — Mishkah'
      : config.maintenanceTitleEn || 'Scheduled Maintenance — Mishkah';

  const message = isAr
    ? config.maintenanceMessageAr
    : isFr
      ? config.maintenanceMessageFr || config.maintenanceMessageEn
      : config.maintenanceMessageEn;

  const progressLabel = isAr
    ? config.maintenanceProgressLabelAr
    : isFr
      ? config.maintenanceProgressLabelFr || config.maintenanceProgressLabelEn
      : config.maintenanceProgressLabelEn;

  const supportLabel = isAr
    ? config.maintenanceSupportLabelAr || 'متابعة حالة الخدمة'
    : isFr
      ? config.maintenanceSupportLabelFr || config.maintenanceSupportLabelEn || 'État du service'
      : config.maintenanceSupportLabelEn || 'Service Status';

  const safeSupportUrl = sanitizeExternalHttpUrl(config.maintenanceSupportUrl);
  const safeUpdateUrl = sanitizeExternalHttpUrl(config.minVersionUpdateUrl);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      window.setTimeout(() => setRefreshing(false), 350);
    }
  };

  const showHardLock = previewForceHardLock || state.isHardLock;

  // 1. Hard Maintenance Lock Screen
  if (showHardLock) {
    const countdown = state.msUntilEnd !== null ? splitCountdown(state.msUntilEnd) : null;
    const progressPct =
      typeof config.maintenanceProgressPercent === 'number'
        ? Math.max(0, Math.min(100, config.maintenanceProgressPercent))
        : null;

    return (
      <div
        role={previewMode ? undefined : 'alertdialog'}
        aria-modal={previewMode ? undefined : 'true'}
        aria-label={title}
        className={
          previewMode
            ? `mishkah-surface-adaptive relative rounded-3xl overflow-hidden border p-5 text-center ${
                isLight ? 'bg-slate-50/95 border-slate-200 text-slate-900' : 'bg-slate-950/95 border-white/15'
              }`
            : `mishkah-surface-adaptive fixed inset-0 z-[115] backdrop-blur-2xl flex items-center justify-center p-4 sm:p-6 safe-area-shell text-center overflow-y-auto ${
                isLight ? 'bg-slate-100/92 text-slate-900' : 'bg-slate-950/95'
              }`
        }
      >
        <div
          className={`relative w-full max-w-lg rounded-3xl bg-gradient-to-b ${theme.glow} border ${theme.border} p-6 sm:p-7 space-y-5 shadow-2xl mx-auto ${
            isLight ? 'bg-white/95' : 'bg-slate-900/90'
          }`}
        >
          {/* Icon + Live Pulse */}
          <div className="flex flex-col items-center gap-3">
            <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center ${theme.iconBg}`}>
              {renderMaintenanceIcon(config.maintenanceIcon || 'shield', `w-7 h-7 ${theme.iconColor}`)}
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${theme.badgeBg}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
              {L('تحديث جاري للنظام', 'Mise à jour système', 'System Maintenance Active')}
            </span>
          </div>

          {/* Title & Message */}
          <div className="space-y-2">
            <h2 className="text-lg sm:text-xl font-black text-white leading-snug">{title}</h2>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed whitespace-pre-line">{message}</p>
          </div>

          {/* Live Countdown */}
          {config.maintenanceShowCountdown && countdown && (
            <div className="rounded-2xl bg-black/30 border border-white/10 p-3.5 space-y-2">
              <p className="text-[11px] font-semibold text-white/60">
                {L('الوقت المتوقع للعودة', 'Retour estimé dans', 'Estimated Time Remaining')}
              </p>
              <div className="grid grid-cols-4 gap-2 max-w-xs mx-auto" dir="ltr">
                {[
                  { val: countdown.days, label: L('يوم', 'J', 'DAYS') },
                  { val: countdown.hours, label: L('ساعة', 'H', 'HRS') },
                  { val: countdown.minutes, label: L('دقيقة', 'M', 'MIN') },
                  { val: countdown.seconds, label: L('ثانية', 'S', 'SEC') },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-1"
                  >
                    <div className={`text-lg font-black font-mono ${theme.accentText}`}>
                      {String(unit.val).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] text-white/70 font-bold">{unit.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Progress Bar */}
          {progressPct !== null && (
            <div className="space-y-1.5 text-start">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/75 font-semibold">{progressLabel}</span>
                <span className={`font-mono font-black ${theme.accentText}`}>{progressPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${theme.progressBar} transition-all duration-500`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Live Status Checklist */}
          {config.maintenanceChecklist && config.maintenanceChecklist.length > 0 && (
            <div className="rounded-2xl bg-black/25 border border-white/10 p-3.5 space-y-2 text-start">
              <p className="text-[11px] font-bold text-white/60">
                {L('مراحل التحديث المباشر', 'Étapes en cours', 'Live Maintenance Progress')}
              </p>
              <div className="space-y-1.5">
                {config.maintenanceChecklist.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 text-white/85 min-w-0">
                      {item.status === 'done' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : item.status === 'in_progress' ? (
                        <Loader2 className="w-3.5 h-3.5 text-amber-300 animate-spin shrink-0" />
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0" />
                      )}
                      <span className={item.status === 'done' ? 'line-through text-white/50' : ''}>
                        {isAr ? item.labelAr : isFr ? item.labelFr || item.labelEn : item.labelEn}
                      </span>
                    </span>
                    <span className="text-[10px] font-semibold text-white/70 shrink-0">
                      {item.status === 'done'
                        ? L('مكتمل', 'Fait', 'Done')
                        : item.status === 'in_progress'
                          ? L('جارٍ', 'En cours', 'Active')
                          : L('قيد الانتظار', 'En attente', 'Queued')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Interactive Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {config.maintenanceShowRefreshButton && (
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={refreshing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                {L('فحص الحالة الآن', 'Vérifier le statut', 'Check Status')}
              </button>
            )}

            {safeSupportUrl && (
              <a
                href={safeSupportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold transition ${theme.badgeBg} hover:brightness-110`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {supportLabel}
              </a>
            )}

            {config.maintenanceAllowOfflineBypass && (
              <button
                type="button"
                onClick={onAcceptOfflineBypass}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-100 transition"
              >
                <WifiOff className="w-3.5 h-3.5" />
                {L('المتابعة في الوضع المحلي (بدون سحابة)', 'Mode hors-ligne local', 'Continue in Local Offline Mode')}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. Hard Minimum Version Block (z-[115] so LiveUpdateModal z-[120] opens cleanly above it)
  if (!previewMode && state.isVersionBlocked) {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={L('تحديث إجباري مطلوب', 'Mise à jour obligatoire', 'Required App Update')}
        className={`fixed inset-0 z-[115] backdrop-blur-2xl flex items-center justify-center p-6 safe-area-shell overflow-y-auto text-center ${
          isLight ? 'mishkah-surface-adaptive bg-slate-100/94 text-slate-900' : 'bg-slate-950/95 text-white'
        }`}
      >
        <div
          className={`max-w-md w-full rounded-3xl border border-rose-400/40 p-6 space-y-4 shadow-2xl ${
            isLight ? 'bg-white/96' : 'bg-slate-900/95'
          }`}
        >
          <div className="w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7 text-rose-300" />
          </div>
          <h2 className="text-lg font-black text-white">
            {L('تحديث إجباري مطلوب', 'Mise à jour obligatoire', 'Required App Update')}
          </h2>
          <p className="text-xs text-white/75 leading-relaxed">
            {L(
              `إصدارك الحالي (v${APP_VERSION}) أقدم من الحد الأدنى المطلوب (v${config.minAppVersion}). يرجى التحديث للمتابعة بأمان.`,
              `Votre version (v${APP_VERSION}) est antérieure au minimum requis (v${config.minAppVersion}).`,
              `Your current version (v${APP_VERSION}) is below the minimum required (v${config.minAppVersion}). Please update to continue.`
            )}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {safeUpdateUrl ? (
              <a
                href={safeUpdateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-xs"
              >
                <ArrowUpCircle className="w-4 h-4" />
                {L('تحديث التطبيق الآن', 'Mettre à jour', 'Update Now')}
              </a>
            ) : (
              onOpenUpdatesSheet && (
                <button
                  type="button"
                  onClick={onOpenUpdatesSheet}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-xs"
                >
                  <ArrowUpCircle className="w-4 h-4" />
                  {L('فتح مركز التحديثات', 'Ouvrir les mises à jour', 'Open Updates Center')}
                </button>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. Pre-Maintenance Graceful Countdown OR Read-Only Banner OR Soft Version Nudge
  if (!previewMode && (state.isPreWarning || state.isReadOnlyBanner || (state.isVersionSoftNudge && !softNudgeDismissed))) {
    const preCountdown = state.msUntilStart !== null ? splitCountdown(state.msUntilStart) : null;
    return (
      <div className="fixed mobile-top-fixed inset-x-0 z-[73] flex justify-center px-3 pointer-events-none">
        <div
          className={`mishkah-surface-adaptive pointer-events-auto max-w-xl w-full rounded-2xl backdrop-blur-2xl border px-3.5 py-2 flex items-center justify-between gap-3 shadow-xl ${
            isLight
              ? 'bg-amber-50/95 border-amber-300/80 text-amber-950'
              : 'bg-amber-950/92 border-amber-300/45 text-amber-50'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Clock className="w-4 h-4 text-amber-300 shrink-0" />
            <div className="text-[11px] leading-snug min-w-0">
              {state.isPreWarning && preCountdown ? (
                <span className="font-bold">
                  {L('صيانة مجدولة تبدأ خلال ', 'Maintenance prévue dans ', 'Scheduled maintenance in ')}
                  <span className="font-mono text-amber-200" dir="ltr">
                    {preCountdown.days > 0 ? `${preCountdown.days}d ` : ''}
                    {String(preCountdown.hours).padStart(2, '0')}:
                    {String(preCountdown.minutes).padStart(2, '0')}:
                    {String(preCountdown.seconds).padStart(2, '0')}
                  </span>
                </span>
              ) : state.isReadOnlyBanner ? (
                <span className="font-bold">
                  {title} — <span className="opacity-85 font-normal">{message}</span>
                </span>
              ) : (
                <span className="font-bold">
                  {L(
                    `يتوفر إصدار أحدث (v${config.minAppVersion}+) لتحسين الأداء.`,
                    `Une version plus récente (v${config.minAppVersion}+) est recommandée.`,
                    `A newer version (v${config.minAppVersion}+) is recommended.`
                  )}
                </span>
              )}
            </div>
          </div>
          {state.isVersionSoftNudge && !state.isPreWarning && !state.isReadOnlyBanner && (
            <div className="flex items-center gap-1.5 shrink-0">
              {safeUpdateUrl ? (
                <a
                  href={safeUpdateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black hover:brightness-110 transition"
                >
                  {L('تحديث', 'Maj', 'Update')}
                </a>
              ) : (
                onOpenUpdatesSheet && (
                  <button
                    type="button"
                    onClick={onOpenUpdatesSheet}
                    className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black hover:brightness-110 transition"
                  >
                    {L('تحديث', 'Maj', 'Update')}
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => setSoftNudgeDismissed(true)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:bg-white/10 shrink-0"
                aria-label={L('إغلاق', 'Fermer', 'Dismiss')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
});
