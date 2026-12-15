'use client';

import type {
  EvaluatedMaintenanceState,
  GlobalAdminConfig,
  SiteControlConfig,
  TargetPlatform,
} from '@/lib/adminEngine';
import { compareSemver } from '@/lib/appVersion';

export type { GlobalAdminConfig, EvaluatedMaintenanceState };

export const ROOT_ADMIN_EMAIL = 'attouabdelkarim2@gmail.com';

export function normalizeEmailLite(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function isRootAdminEmailLite(email?: string | null): boolean {
  return normalizeEmailLite(email) === ROOT_ADMIN_EMAIL;
}

const DEFAULT_SITE_CONTROL_LITE: SiteControlConfig = {
  brandTitleAr: '',
  brandTitleEn: '',
  brandTitleFr: '',
  brandSubtitleAr: '',
  brandSubtitleEn: '',
  brandSubtitleFr: '',
  seasonalBadgeText: '',

  forceGlassMode: 'auto',
  forceThemePhase: 'auto',
  accentColorOverride: '',
  enableLiquidAnimations: true,

  quranEnabled: true,
  hifzEnabled: true,
  khatmahEnabled: true,
  qiblaEnabled: true,
  worshipEnabled: true,
  muezzinEnabled: true,
  sunnahEnabled: true,
  insightsEnabled: true,
  nightHijriEnabled: true,
  backdropStudioEnabled: true,
  googleSyncEnabled: true,
  spotlightEnabled: true,
  tasbihEnabled: true,
  showBottomDock: true,
  showDailyReflection: true,
  showPrayerStrip: true,

  customReflectionAr: '',
  customReflectionEn: '',
  customReflectionFr: '',
  featuredDhikrAr: '',
  featuredDhikrTarget: 33,
  ramadanModeOverride: 'auto',
  hijriGlobalOffset: 0,

  allowGuestAccess: true,
  allowMajlisCreation: true,
  supportUrl: '',
  footerNoticeAr: '',
  footerNoticeEn: '',
  footerNoticeFr: '',
};

export const DEFAULT_GLOBAL_ADMIN_CONFIG_LITE: GlobalAdminConfig = {
  maintenanceMode: false,
  maintenanceModeType: 'full_lock',
  maintenanceTheme: 'amber_gold',
  maintenanceIcon: 'shield',
  maintenanceTitleAr: 'صيانة مجدولة — مِشكاة',
  maintenanceTitleEn: 'Scheduled Maintenance — Mishkah',
  maintenanceTitleFr: 'Maintenance programmée — Mishkah',
  maintenanceMessageAr:
    'نقوم حالياً بتحديثات أمنية وصيانة سريعة لتحسين تجربتكم. سنعود قريباً بإذن الله.',
  maintenanceMessageEn:
    'Mishkah is undergoing scheduled security & performance maintenance. We will be back shortly.',
  maintenanceMessageFr:
    'Mishkah effectue une maintenance de sécurité et de performance. Nous revenons très vite.',
  maintenanceScheduledStartAt: null,
  maintenanceEstimatedEndAt: null,
  maintenanceAutoDisableAtEnd: true,
  maintenanceProgressPercent: null,
  maintenanceProgressLabelAr: 'جاري تطبيق التحديثات...',
  maintenanceProgressLabelEn: 'Applying updates...',
  maintenanceProgressLabelFr: 'Application des mises à jour...',
  maintenanceChecklist: [],
  maintenanceAllowAdmins: true,
  maintenanceAllowAnonymous: false,
  maintenanceAllowedEmails: [],
  maintenanceAllowOfflineBypass: false,
  maintenanceTargetPlatforms: ['web', 'android', 'ios'],
  maintenanceShowCountdown: true,
  maintenanceShowRefreshButton: true,
  maintenanceSupportUrl: '',
  maintenanceSupportLabelAr: 'متابعة حالة الخدمة',
  maintenanceSupportLabelEn: 'Service Status',
  maintenanceSupportLabelFr: 'État du service',

  minAppVersion: '5.0.0',
  minVersionEnforceMode: 'off',
  minVersionUpdateUrl: '',

  broadcastEnabled: false,
  broadcastId: 'default-broadcast',
  broadcastTitle: '',
  broadcastBody: '',
  broadcastTitleAr: '',
  broadcastTitleEn: '',
  broadcastTitleFr: '',
  broadcastBodyAr: '',
  broadcastBodyEn: '',
  broadcastBodyFr: '',
  broadcastSeverity: 'info',
  broadcastStyle: 'floating_banner',
  broadcastIcon: 'megaphone',
  broadcastBadgeText: '',
  broadcastCtaLabelAr: '',
  broadcastCtaLabelEn: '',
  broadcastCtaLabelFr: '',
  broadcastCtaAction: 'none',
  broadcastCtaTarget: '',
  broadcastStartAt: null,
  broadcastExpiresAt: null,
  broadcastDismissible: true,
  broadcastRequireAcknowledge: false,
  broadcastTargetAudience: 'all',
  broadcastTargetPlatforms: ['web', 'android', 'ios'],
  broadcastTargetLocales: ['ar', 'en', 'fr'],

  featureFlags: {
    aiCompanionEnabled: true,
    liveTajweedEnabled: true,
    majlisRoomsEnabled: true,
    cloudVaultEnabled: true,
    autoUpdatesEnabled: true,
  },
  siteControl: { ...DEFAULT_SITE_CONTROL_LITE },
  updatedAt: 0,
  updatedBy: ROOT_ADMIN_EMAIL,
};

export function evaluateMaintenanceStateLite(
  config: GlobalAdminConfig,
  ctx: {
    isAdmin: boolean;
    userEmail?: string | null;
    isAnonymous?: boolean;
    platform: TargetPlatform;
    appVersion: string;
    offlineBypassAccepted?: boolean;
    now?: number;
  }
): EvaluatedMaintenanceState {
  const now = ctx.now ?? Date.now();
  const normalizedEmail = ctx.userEmail ? normalizeEmailLite(ctx.userEmail) : '';
  const isWhitelistedEmail =
    !!normalizedEmail &&
    (config.maintenanceAllowedEmails || []).some(
      (e) => normalizeEmailLite(e) === normalizedEmail
    );
  const isAdminExempt = ctx.isAdmin && config.maintenanceAllowAdmins;
  const isAnonExempt = !!ctx.isAnonymous && config.maintenanceAllowAnonymous;
  const platformTargeted =
    !config.maintenanceTargetPlatforms?.length ||
    config.maintenanceTargetPlatforms.includes(ctx.platform);

  const startAt = config.maintenanceScheduledStartAt;
  const endAt = config.maintenanceEstimatedEndAt;
  const msUntilStart = startAt && startAt > now ? startAt - now : null;
  const msUntilEnd = endAt && endAt > now ? endAt - now : null;

  const autoEnded = Boolean(
    !config.maintenanceMode && config.maintenanceAutoDisableAtEnd && endAt && now >= endAt
  );
  const scheduledStarted = Boolean(startAt && now >= startAt && !autoEnded);
  const isGracefulWaitingForStart = Boolean(
    config.maintenanceModeType === 'graceful_countdown' &&
      msUntilStart !== null &&
      msUntilStart > 0
  );

  const rawActive =
    !isGracefulWaitingForStart &&
    ((config.maintenanceMode && !autoEnded) || scheduledStarted);
  const isExempt = isAdminExempt || isWhitelistedEmail || isAnonExempt || !platformTargeted;

  const isPreWarning = Boolean(!rawActive && !isExempt && isGracefulWaitingForStart);

  const effectiveActive =
    rawActive &&
    !isExempt &&
    !(config.maintenanceAllowOfflineBypass && ctx.offlineBypassAccepted);
  const isReadOnlyBanner = effectiveActive && config.maintenanceModeType === 'read_only_banner';
  const isHardLock = effectiveActive && config.maintenanceModeType !== 'read_only_banner';

  const needsUpdate =
    Boolean(config.minAppVersion) && compareSemver(ctx.appVersion, config.minAppVersion) < 0;
  const versionMode = config.minVersionEnforceMode || 'off';
  const isVersionBlocked = !ctx.isAdmin && needsUpdate && versionMode === 'hard_block';
  const isVersionSoftNudge = !ctx.isAdmin && needsUpdate && versionMode === 'soft_nudge';

  return {
    isMaintenanceActive: effectiveActive,
    isPreWarning,
    isReadOnlyBanner,
    isHardLock,
    msUntilStart,
    msUntilEnd,
    isVersionBlocked,
    isVersionSoftNudge,
  };
}
