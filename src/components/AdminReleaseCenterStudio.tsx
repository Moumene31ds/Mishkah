'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { m } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Megaphone,
  PackageCheck,
  RefreshCw,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  sanitizeExternalHttpUrl,
  type AdminUpdateManifestSnapshot,
  type GlobalAdminConfig,
  type MinVersionEnforceMode,
} from '@/lib/adminEngine';
import { APP_VERSION, APP_VERSION_CODE, compareSemver } from '@/lib/appVersion';
import { useIsLightMode } from '@/lib/motionSystem';

interface AdminReleaseCenterStudioProps {
  L: (ar: string, fr: string, en: string) => string;
  globalConfig: GlobalAdminConfig;
  setGlobalConfig: React.Dispatch<React.SetStateAction<GlobalAdminConfig>>;
  manifestSnap: AdminUpdateManifestSnapshot | null;
  chainValid: boolean | null;
  hasFirebaseSession: boolean;
  hasUnsavedChanges: boolean;
  canManageConfig: boolean;
  canSendBroadcasts: boolean;
  configSaving: boolean;
  refreshing: boolean;
  onRefreshManifest: () => Promise<void>;
  onSaveFullConfig: () => Promise<void>;
  onQuickApplyConfig: (
    updater: (prev: GlobalAdminConfig) => GlobalAdminConfig,
    successMsg: string
  ) => Promise<void>;
  onJumpToConfigStudio: () => void;
}

const RELEASE_CHECKLIST_KEY = 'mishkah_admin_release_checklist_v1';

interface ManualCheckItem {
  id: string;
  labelAr: string;
  labelFr: string;
  labelEn: string;
}

const MANUAL_CHECKS: ManualCheckItem[] = [
  {
    id: 'qa_rtl',
    labelAr: 'مراجعة التصميم في الوضعين الليلي والنهاري مع دعم RTL',
    labelFr: 'Vérifier le design clair/sombre et la mise en page RTL',
    labelEn: 'Verify dark/light modes and RTL layout alignment',
  },
  {
    id: 'qa_apk',
    labelAr: 'اختبار حزمة APK وOTA على جهاز فعلي أو محاكي',
    labelFr: 'Tester le paquet APK et OTA sur un appareil réel',
    labelEn: 'Smoke-test APK & OTA bundle on a real device',
  },
  {
    id: 'qa_rules',
    labelAr: 'التحقق من نشر قواعد firestore.rules المحدّثة',
    labelFr: 'Confirmer le déploiement des règles firestore.rules',
    labelEn: 'Confirm updated firestore.rules are deployed',
  },
  {
    id: 'qa_backup',
    labelAr: 'أخذ لقطة احتياطية للإعدادات قبل الترقية',
    labelFr: 'Créer un instantané de config avant le déploiement',
    labelEn: 'Save a config snapshot before rolling out',
  },
];

function getVersionRelationBadge(
  current: string,
  target: string | undefined,
  L: (ar: string, fr: string, en: string) => string
): { label: string; tone: string } {
  if (!target) {
    return {
      label: L('غير متوفر', 'Indisponible', 'Unavailable'),
      tone: 'bg-white/10 border-white/15 text-white/60',
    };
  }
  const cmp = compareSemver(current, target);
  if (cmp === 0) {
    return {
      label: L('مطابق للإصدار الحالي', 'À jour', 'Up to date'),
      tone: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200',
    };
  }
  if (cmp < 0) {
    return {
      label: L('تحديث متاح', 'Mise à jour dispo', 'Update available'),
      tone: 'bg-amber-500/20 border-amber-400/40 text-amber-200',
    };
  }
  return {
    label: L('متقدم على المانيفست', 'En avance', 'Ahead of manifest'),
    tone: 'bg-sky-500/15 border-sky-400/35 text-sky-200',
  };
}

export function AdminReleaseCenterStudio({
  L,
  globalConfig,
  setGlobalConfig,
  manifestSnap,
  chainValid,
  hasFirebaseSession,
  hasUnsavedChanges,
  canManageConfig,
  canSendBroadcasts,
  configSaving,
  refreshing,
  onRefreshManifest,
  onSaveFullConfig,
  onQuickApplyConfig,
  onJumpToConfigStudio,
}: AdminReleaseCenterStudioProps) {
  const isLight = useIsLightMode();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [manualChecks, setManualChecks] = useState<Record<string, boolean>>({});
  const [announceVersion, setAnnounceVersion] = useState<string>(
    manifestSnap?.stable?.version || APP_VERSION
  );
  const [announceNotesAr, setAnnounceNotesAr] = useState(
    'تحسينات في الأداء والاستقرار، مع تحديثات تصميم شاملة في لوحة التحكم وتجربة الاستخدام.'
  );
  const [announceNotesFr, setAnnounceNotesFr] = useState(
    'Améliorations de performance, de stabilité et mise à jour complète du tableau de bord.'
  );
  const [announceNotesEn, setAnnounceNotesEn] = useState(
    'Performance and stability improvements alongside a refreshed dashboard design and UX polish.'
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RELEASE_CHECKLIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, boolean>;
        if (parsed && typeof parsed === 'object') {
          setManualChecks(parsed);
        }
      }
    } catch {
      // ignore storage read errors
    }
  }, []);

  useEffect(() => {
    if (manifestSnap?.stable?.version) {
      setAnnounceVersion(manifestSnap.stable.version);
    }
  }, [manifestSnap?.stable?.version]);

  const toggleManualCheck = (id: string) => {
    setManualChecks((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(RELEASE_CHECKLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore storage write errors
      }
      return next;
    });
  };

  const autoChecks = useMemo(
    () => [
      {
        id: 'auto_maint',
        ok: !globalConfig.maintenanceMode,
        label: L('وضع الصيانة مغلق (الموقع متاح للجميع)', 'Maintenance désactivée', 'Maintenance mode is OFF'),
      },
      {
        id: 'auto_chain',
        ok: Boolean(chainValid),
        label: L('سلسلة التدقيق SHA-256 سليمة', 'Chaîne d’audit SHA-256 valide', 'SHA-256 audit chain verified'),
      },
      {
        id: 'auto_manifest',
        ok: Boolean(manifestSnap?.ok),
        label: L('ملف التحديثات (update-manifest.json) محمّل', 'Manifest OTA chargé', 'OTA update manifest loaded'),
      },
      {
        id: 'auto_synced',
        ok: !hasUnsavedChanges,
        label: L('جميع الإعدادات محفوظة ومتزامنة سحابياً', 'Config synchronisée', 'Cloud config has no unsaved edits'),
      },
      {
        id: 'auto_session',
        ok: hasFirebaseSession,
        label: L('جلسة Firebase Auth نشطة وموثقة', 'Session Firebase active', 'Firebase Auth session active'),
      },
    ],
    [globalConfig.maintenanceMode, chainValid, manifestSnap?.ok, hasUnsavedChanges, hasFirebaseSession, L]
  );

  const readinessScore = useMemo(() => {
    const total = autoChecks.length + MANUAL_CHECKS.length;
    const passed =
      autoChecks.filter((c) => c.ok).length +
      MANUAL_CHECKS.filter((c) => Boolean(manualChecks[c.id])).length;
    return total > 0 ? Math.round((passed / total) * 100) : 0;
  }, [autoChecks, manualChecks]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const manifestSummaryText = useMemo(() => {
    const lines = [
      `Mishkah Build: v${APP_VERSION} (code ${APP_VERSION_CODE})`,
      `Stable Channel: ${manifestSnap?.stable ? `v${manifestSnap.stable.version} (code ${manifestSnap.stable.versionCode}) min=${manifestSnap.stable.minSupportedVersion} mandatory=${manifestSnap.stable.mandatory}` : 'unavailable'}`,
      `Beta Channel: ${manifestSnap?.beta ? `v${manifestSnap.beta.version} (code ${manifestSnap.beta.versionCode}) min=${manifestSnap.beta.minSupportedVersion} mandatory=${manifestSnap.beta.mandatory}` : 'unavailable'}`,
      `Version Gate: mode=${globalConfig.minVersionEnforceMode}, minAppVersion=${globalConfig.minAppVersion}`,
      `Manifest Generated: ${manifestSnap?.generatedAt || 'N/A'}`,
    ];
    return lines.join('\n');
  }, [manifestSnap, globalConfig.minVersionEnforceMode, globalConfig.minAppVersion]);

  const buildReleaseBroadcast = (prev: GlobalAdminConfig): GlobalAdminConfig => {
    const ver = announceVersion.trim() || APP_VERSION;
    const safeUrl =
      sanitizeExternalHttpUrl(globalConfig.minVersionUpdateUrl) ||
      sanitizeExternalHttpUrl(manifestSnap?.stable?.androidApkUrl) ||
      '';
    return {
      ...prev,
      broadcastEnabled: true,
      broadcastId: `release-v${ver}-${Date.now()}`,
      broadcastTitle: `مِشكاة v${ver}`,
      broadcastBody: announceNotesAr.trim(),
      broadcastTitleAr: `تحديث مِشكاة الجديد v${ver} متاح الآن!`,
      broadcastTitleFr: `Nouvelle mise à jour Mishkah v${ver} !`,
      broadcastTitleEn: `Mishkah v${ver} Update Is Live!`,
      broadcastBodyAr: announceNotesAr.trim(),
      broadcastBodyFr: announceNotesFr.trim(),
      broadcastBodyEn: announceNotesEn.trim(),
      broadcastSeverity: 'success',
      broadcastStyle: 'floating_banner',
      broadcastIcon: 'gift',
      broadcastBadgeText: `v${ver}`,
      broadcastCtaLabelAr: safeUrl ? 'تحميل التحديث' : 'حسناً',
      broadcastCtaLabelFr: safeUrl ? 'Mettre à jour' : 'OK',
      broadcastCtaLabelEn: safeUrl ? 'Get Update' : 'Got it',
      broadcastCtaAction: safeUrl ? 'external_url' : 'none',
      broadcastCtaTarget: safeUrl,
      broadcastDismissible: true,
      broadcastRequireAcknowledge: false,
      broadcastTargetAudience: 'all',
      broadcastTargetPlatforms: ['web', 'android', 'ios'],
      broadcastTargetLocales: ['ar', 'en', 'fr'],
      broadcastStartAt: Date.now(),
      broadcastExpiresAt: Date.now() + 72 * 60 * 60 * 1000,
    };
  };

  const stableBadge = getVersionRelationBadge(APP_VERSION, manifestSnap?.stable?.version, L);
  const betaBadge = getVersionRelationBadge(APP_VERSION, manifestSnap?.beta?.version, L);

  return (
    <m.div
      key="releases"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18 }}
      className="space-y-5"
    >
      {/* Top Banner */}
      <div className="mishkah-admin-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-br from-emerald-500/[0.10] via-transparent to-sky-500/[0.10]">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
            <Rocket className="w-5 h-5 text-emerald-300" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2 flex-wrap">
              <span>{L('مركز الإصدارات وOTA', 'Centre de Releases & OTA', 'Release & OTA Command Center')}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-black bg-amber-400/20 text-amber-200 border border-amber-300/35">
                v{APP_VERSION} (#{APP_VERSION_CODE})
              </span>
            </h3>
            <p className="text-[11px] text-white/60 mt-0.5">
              {L(
                'فحص قنوات التحديث الحية، التحكم في بوابة الإصدار الإلزامي، وتوليد إعلان الإصدار بثلاث لغات.',
                'Inspectez les canaux OTA, gérez le portail de version et publiez vos annonces de sortie.',
                'Inspect live OTA channels, control version gating, and launch trilingual release announcements.'
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy(manifestSummaryText, 'manifest')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition"
          >
            {copiedKey === 'manifest' ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedKey === 'manifest' ? L('تم النسخ', 'Copié', 'Copied') : L('نسخ الملخص', 'Copier', 'Copy Summary')}
          </button>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void onRefreshManifest()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-xs font-bold text-emerald-100 disabled:opacity-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {L('تحديث القنوات', 'Actualiser', 'Refresh Manifest')}
          </button>
        </div>
      </div>

      {/* Live Version & OTA Manifest Channels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Current Running Build */}
        <div className="mishkah-admin-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-white/60 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-sky-300" />
              {L('الإصدار الحالي بالجلسة', 'Build actuel', 'Running Build')}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-500/15 border border-sky-400/35 text-sky-200">
              LIVE
            </span>
          </div>
          <div className="text-2xl font-black font-mono text-white">v{APP_VERSION}</div>
          <div className="flex items-center justify-between text-[11px] text-white/55 pt-2 border-t border-white/10">
            <span>Version Code</span>
            <span className="font-mono font-bold text-white/85">{APP_VERSION_CODE}</span>
          </div>
        </div>

        {/* Stable Channel */}
        <div className="mishkah-admin-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-white/60 flex items-center gap-1.5">
              <PackageCheck className="w-3.5 h-3.5 text-emerald-300" />
              {L('القناة المستقرة (Stable)', 'Canal Stable', 'Stable Channel')}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${stableBadge.tone}`}>
              {stableBadge.label}
            </span>
          </div>
          {manifestSnap?.stable ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-black font-mono text-emerald-200">
                  v{manifestSnap.stable.version}
                </span>
                <span className="text-[11px] font-mono text-white/55">
                  #{manifestSnap.stable.versionCode}
                </span>
              </div>
              <div className="space-y-1 text-[11px] text-white/60 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span>{L('أدنى إصدار مدعوم', 'Min supporté', 'Min supported')}</span>
                  <span className="font-mono text-white/85">v{manifestSnap.stable.minSupportedVersion}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>{L('تحديث إلزامي؟', 'Obligatoire ?', 'Mandatory?')}</span>
                  <span className={manifestSnap.stable.mandatory ? 'text-rose-300 font-bold' : 'text-white/70'}>
                    {manifestSnap.stable.mandatory ? 'YES' : 'NO'}
                  </span>
                </div>
                {manifestSnap.stable.releasedAt && (
                  <div className="flex items-center justify-between">
                    <span>{L('تاريخ النشر', 'Publié le', 'Released')}</span>
                    <span className="font-mono">{new Date(manifestSnap.stable.releasedAt).toLocaleDateString()}</span>
                  </div>
                )}
                {sanitizeExternalHttpUrl(manifestSnap.stable.androidApkUrl) && (
                  <a
                    href={sanitizeExternalHttpUrl(manifestSnap.stable.androidApkUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 hover:underline"
                  >
                    <Download className="w-3 h-3" />
                    APK
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-white/50 py-3">
              {L('تعذّر قراءة قناة Stable من المانيفست.', 'Canal Stable introuvable.', 'Stable channel data unavailable.')}
            </p>
          )}
        </div>

        {/* Beta Channel */}
        <div className="mishkah-admin-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-white/60 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              {L('القناة التجريبية (Beta)', 'Canal Beta', 'Beta Channel')}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${betaBadge.tone}`}>
              {betaBadge.label}
            </span>
          </div>
          {manifestSnap?.beta ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-black font-mono text-amber-200">
                  v{manifestSnap.beta.version}
                </span>
                <span className="text-[11px] font-mono text-white/55">
                  #{manifestSnap.beta.versionCode}
                </span>
              </div>
              <div className="space-y-1 text-[11px] text-white/60 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span>{L('أدنى إصدار مدعوم', 'Min supporté', 'Min supported')}</span>
                  <span className="font-mono text-white/85">v{manifestSnap.beta.minSupportedVersion}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>{L('تحديث إلزامي؟', 'Obligatoire ?', 'Mandatory?')}</span>
                  <span className={manifestSnap.beta.mandatory ? 'text-rose-300 font-bold' : 'text-white/70'}>
                    {manifestSnap.beta.mandatory ? 'YES' : 'NO'}
                  </span>
                </div>
                {manifestSnap.beta.releasedAt && (
                  <div className="flex items-center justify-between">
                    <span>{L('تاريخ النشر', 'Publié le', 'Released')}</span>
                    <span className="font-mono">{new Date(manifestSnap.beta.releasedAt).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-white/50 py-3">
              {L('لا يوجد إصدار Beta نشط حالياً.', 'Aucune version Beta active.', 'No active Beta channel entry.')}
            </p>
          )}
        </div>
      </div>

      {/* Version Gate Controller + Pre-Release Readiness Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Version Gate Quick Controller */}
        <div className="mishkah-admin-card lg:col-span-7 rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-300" />
                {L('التحكم السريع ببوابة الإصدارات', 'Contrôle du portail de version', 'Version Gate Quick Controller')}
              </h4>
              <p className="text-[11px] text-white/55 mt-0.5">
                {L(
                  'إجبار أو تنبيه المستخدمين ذوي الإصدارات القديمة للترقية الفورية.',
                  'Avertir ou bloquer les versions obsolètes.',
                  'Nudge or hard-block outdated client versions.'
                )}
              </p>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                globalConfig.minVersionEnforceMode === 'hard_block'
                  ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                  : globalConfig.minVersionEnforceMode === 'soft_nudge'
                    ? 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                    : 'bg-white/10 border-white/15 text-white/60'
              }`}
            >
              {globalConfig.minVersionEnforceMode}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-white/70">
                {L('الحد الأدنى للإصدار (SemVer)', 'Version minimale', 'Min App Version')}
              </span>
              <input
                type="text"
                dir="ltr"
                disabled={!canManageConfig}
                value={globalConfig.minAppVersion}
                onChange={(e) =>
                  setGlobalConfig((prev) => ({ ...prev, minAppVersion: e.target.value.trim() }))
                }
                placeholder="7.9.0"
                className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs font-mono text-white disabled:opacity-50"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-bold text-white/70">
                {L('سياسة التطبيق', 'Mode d’application', 'Enforcement Mode')}
              </span>
              <select
                disabled={!canManageConfig}
                value={globalConfig.minVersionEnforceMode}
                onChange={(e) =>
                  setGlobalConfig((prev) => ({
                    ...prev,
                    minVersionEnforceMode: e.target.value as MinVersionEnforceMode,
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-900/90 border border-white/15 text-xs text-white disabled:opacity-50"
              >
                <option value="off">{L('معطّل (Off)', 'Désactivé (Off)', 'Off')}</option>
                <option value="soft_nudge">{L('تنبيه لطيف (Soft Nudge)', 'Rappel doux (Soft Nudge)', 'Soft Nudge')}</option>
                <option value="hard_block">{L('حظر إجباري (Hard Block)', 'Blocage strict (Hard Block)', 'Hard Block')}</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-white/70">
              {L('رابط التحديث (HTTPS)', 'URL de mise à jour', 'Update Download URL')}
            </span>
            <input
              type="url"
              dir="ltr"
              disabled={!canManageConfig}
              value={globalConfig.minVersionUpdateUrl}
              onChange={(e) =>
                setGlobalConfig((prev) => ({ ...prev, minVersionUpdateUrl: e.target.value }))
              }
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs font-mono text-white disabled:opacity-50"
            />
          </label>

          {/* Quick Presets */}
          {canManageConfig && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setGlobalConfig((prev) => ({
                    ...prev,
                    minAppVersion: APP_VERSION,
                    minVersionEnforceMode: prev.minVersionEnforceMode === 'off' ? 'soft_nudge' : prev.minVersionEnforceMode,
                  }))
                }
                className="px-2.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-[11px] font-bold text-sky-100 transition"
              >
                {L(`ضبط على v${APP_VERSION}`, `Utiliser v${APP_VERSION}`, `Set v${APP_VERSION}`)}
              </button>
              {manifestSnap?.stable?.version && (
                <button
                  type="button"
                  onClick={() =>
                    setGlobalConfig((prev) => ({
                      ...prev,
                      minAppVersion: manifestSnap.stable!.version,
                      minVersionUpdateUrl:
                        manifestSnap.stable!.androidApkUrl || prev.minVersionUpdateUrl,
                    }))
                  }
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-[11px] font-bold text-emerald-100 transition"
                >
                  {L(`ضبط على Stable (v${manifestSnap.stable.version})`, `Utiliser Stable`, `Set Stable (v${manifestSnap.stable.version})`)}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setGlobalConfig((prev) => ({ ...prev, minVersionEnforceMode: 'off' }))
                }
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white/80 transition"
              >
                {L('تعطيل البوابة', 'Désactiver', 'Disable Gate')}
              </button>
            </div>
          )}

          {/* Live Outdated Client Preview */}
          <div
            className={`rounded-2xl p-3.5 border flex items-start gap-3 ${
              globalConfig.minVersionEnforceMode === 'hard_block'
                ? 'bg-rose-500/12 border-rose-400/35'
                : globalConfig.minVersionEnforceMode === 'soft_nudge'
                  ? 'bg-amber-500/12 border-amber-400/35'
                  : 'bg-white/[0.03] border-white/10'
            }`}
          >
            {globalConfig.minVersionEnforceMode === 'hard_block' ? (
              <ShieldAlert className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
            ) : globalConfig.minVersionEnforceMode === 'soft_nudge' ? (
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 text-[11px]">
              <p className="font-black text-white">
                {L('معاينة رسالة المستخدمين القدامى', 'Aperçu client obsolète', 'Outdated Client Preview')}
              </p>
              <p className="text-white/70 mt-0.5 leading-relaxed">
                {globalConfig.minVersionEnforceMode === 'off'
                  ? L(
                      'بوابة الإصدار معطلة حالياً؛ جميع الإصدارات تعمل بشكل طبيعي.',
                      'Portail désactivé : toutes les versions fonctionnent librement.',
                      'Version gate is off; all client versions can access the app.'
                    )
                  : globalConfig.minVersionEnforceMode === 'soft_nudge'
                    ? L(
                        `سيظهر شريط تنبيه للمستخدمين دون v${globalConfig.minAppVersion} يدعوهم للتحديث مع إمكانية التخطي.`,
                        `Bannière de rappel pour les versions < v${globalConfig.minAppVersion}.`,
                        `Users below v${globalConfig.minAppVersion} see a dismissible update banner.`
                      )
                    : L(
                        `سيتم حظر الدخول للإصدارات دون v${globalConfig.minAppVersion} حتى يتم التحديث.`,
                        `Accès bloqué pour les versions < v${globalConfig.minAppVersion} jusqu’à mise à jour.`,
                        `Clients below v${globalConfig.minAppVersion} are locked until they update.`
                      )}
              </p>
            </div>
          </div>

          {canManageConfig && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={configSaving}
                onClick={() => void onSaveFullConfig()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-xs hover:brightness-110 disabled:opacity-50 transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {configSaving
                  ? L('جاري الحفظ...', 'Sauvegarde...', 'Saving...')
                  : L('حفظ ونشر سياسة الإصدار', 'Publier la politique', 'Save & Publish Gate')}
              </button>
            </div>
          )}
        </div>

        {/* Pre-Release Readiness Checklist */}
        <div className="mishkah-admin-card lg:col-span-5 rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-emerald-300" />
                {L('جاهزية ما قبل الإطلاق', 'Checklist Pré-Release', 'Pre-Release Readiness')}
              </h4>
              <span
                className={`text-sm font-black font-mono ${
                  readinessScore >= 90
                    ? 'text-emerald-300'
                    : readinessScore >= 60
                      ? 'text-amber-300'
                      : 'text-rose-300'
                }`}
              >
                {readinessScore}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden mishkah-scan-line">
              <m.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: readinessScore / 100 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className={`h-full w-full ltr:origin-left rtl:origin-right rounded-full ${
                  readinessScore >= 90
                    ? 'bg-gradient-to-r from-emerald-400 to-sky-400'
                    : 'bg-gradient-to-r from-amber-400 to-emerald-400'
                }`}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-wider text-white/45">
              {L('فحوصات تلقائية حية', 'Contrôles automatiques', 'Automated Live Checks')}
            </p>
            {autoChecks.map((item) => (
              <div
                key={item.id}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-[11px] font-semibold ${
                  item.ok
                    ? 'bg-emerald-500/10 border-emerald-400/25 text-emerald-100'
                    : 'bg-amber-500/10 border-amber-400/25 text-amber-100'
                }`}
              >
                {item.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                )}
                <span className="truncate">{item.label}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 pt-1 border-t border-white/10">
            <p className="text-[10px] font-black uppercase tracking-wider text-white/45">
              {L('مراجعة المشرف اليدوية', 'Vérification opérateur', 'Operator Checks')}
            </p>
            {MANUAL_CHECKS.map((item) => {
              const checked = Boolean(manualChecks[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleManualCheck(item.id)}
                  className={`w-full text-start flex items-center gap-2 px-2.5 py-2 rounded-xl border text-[11px] font-semibold transition ${
                    checked
                      ? 'bg-emerald-500/12 border-emerald-400/30 text-emerald-100'
                      : isLight
                        ? 'bg-slate-900/[0.04] border-slate-900/10 text-slate-700 hover:bg-slate-900/[0.08]'
                        : 'bg-white/[0.03] border-white/10 text-white/75 hover:bg-white/[0.08]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                      checked
                        ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                        : 'border-white/25'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <span className={checked ? 'line-through opacity-80' : ''}>
                    {L(item.labelAr, item.labelFr, item.labelEn)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* One-Click Trilingual Release Announcement Generator */}
      <div className="mishkah-admin-card rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-sky-300" />
              {L('مولّد إعلان الإصدار ثلاثي اللغات', 'Générateur d’annonce trilingue', 'One-Click Release Announcement')}
            </h4>
            <p className="text-[11px] text-white/55 mt-0.5">
              {L(
                'ينشئ إعلان بث فوري (AR / FR / EN) مرتبط بالإصدار المحدد وينشره للمستخدمين.',
                'Génère et publie une annonce de version AR / FR / EN.',
                'Auto-builds and publishes an AR / FR / EN release broadcast.'
              )}
            </p>
          </div>
          <label className="flex items-center gap-2 text-[11px] font-bold text-white/70">
            <span>{L('الإصدار:', 'Version :', 'Version:')}</span>
            <input
              type="text"
              dir="ltr"
              value={announceVersion}
              onChange={(e) => setAnnounceVersion(e.target.value)}
              className="w-24 px-2.5 py-1 rounded-lg bg-white/5 border border-white/15 font-mono text-xs text-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-white/70">العربية (AR)</span>
            <textarea
              rows={2}
              value={announceNotesAr}
              onChange={(e) => setAnnounceNotesAr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white resize-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-white/70">Français (FR)</span>
            <textarea
              rows={2}
              dir="ltr"
              value={announceNotesFr}
              onChange={(e) => setAnnounceNotesFr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white resize-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-white/70">English (EN)</span>
            <textarea
              rows={2}
              dir="ltr"
              value={announceNotesEn}
              onChange={(e) => setAnnounceNotesEn(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white resize-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setGlobalConfig((prev) => buildReleaseBroadcast(prev));
              onJumpToConfigStudio();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition"
          >
            {L('تخصيص في استوديو البث', 'Personnaliser dans Studio', 'Customize in Broadcast Studio')}
          </button>
          {(canManageConfig || canSendBroadcasts) && (
            <button
              type="button"
              disabled={configSaving}
              onClick={() =>
                void onQuickApplyConfig(
                  buildReleaseBroadcast,
                  L(
                    `تم نشر إعلان الإصدار v${announceVersion.trim() || APP_VERSION} بنجاح ✓`,
                    `Annonce v${announceVersion.trim() || APP_VERSION} publiée ✓`,
                    `Release v${announceVersion.trim() || APP_VERSION} broadcast published ✓`
                  )
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 text-slate-950 font-black text-xs hover:brightness-110 disabled:opacity-50 transition"
            >
              <Megaphone className="w-3.5 h-3.5" />
              {L('نشر الإعلان فوراً', 'Publier maintenant', 'Publish Announcement Live')}
            </button>
          )}
        </div>
      </div>
    </m.div>
  );
}
