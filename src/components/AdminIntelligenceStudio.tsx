'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileCode2,
  FileText,
  Flame,
  Gauge,
  Megaphone,
  Play,
  Printer,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  computeConfigDiff,
  evaluateBroadcastVisibility,
  evaluateMaintenanceState,
  exportCsvSafe,
  normalizeGlobalAdminConfig,
  type AdminAuditLogEntry,
  type AdminOperationalNote,
  type ConfigDiffItem,
  type GlobalAdminConfig,
  type TargetLocale,
  type TargetPlatform,
} from '@/lib/adminEngine';
import type { CloudUserProfileDoc } from '@/lib/googleAuthEngine';
import type { MajlisRoom } from '@/lib/firebaseMajlis';
import { APP_VERSION, compareSemver } from '@/lib/appVersion';

interface AdminIntelligenceStudioProps {
  L: (ar: string, fr: string, en: string) => string;
  locale: string;
  users: CloudUserProfileDoc[];
  majlisRooms: MajlisRoom[];
  globalConfig: GlobalAdminConfig;
  auditLogs: AdminAuditLogEntry[];
  adminNotes: AdminOperationalNote[];
  chainValid: boolean | null;
  canManageConfig: boolean;
  canSendBroadcasts: boolean;
  configSaving: boolean;
  onApplyConfigPatch: (
    updater: (prev: GlobalAdminConfig) => GlobalAdminConfig,
    successMsg: string
  ) => Promise<void>;
  onDeleteMajlisRoom?: (roomId: string) => Promise<void>;
  onJumpToTab?: (tab: 'overview' | 'analytics' | 'users' | 'config' | 'ops' | 'rbac' | 'security' | 'system') => void;
}

type SubPanel = 'radar' | 'simulator' | 'templates' | 'json_diff' | 'report';

interface BroadcastTemplate {
  id: string;
  emoji: string;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  badge: string;
  severity: GlobalAdminConfig['broadcastSeverity'];
  style: GlobalAdminConfig['broadcastStyle'];
  icon: GlobalAdminConfig['broadcastIcon'];
  titleAr: string;
  titleFr: string;
  titleEn: string;
  bodyAr: string;
  bodyFr: string;
  bodyEn: string;
  ctaLabelAr: string;
  ctaLabelFr: string;
  ctaLabelEn: string;
  ctaAction: GlobalAdminConfig['broadcastCtaAction'];
  ctaTarget: string;
}

const BROADCAST_TEMPLATES: BroadcastTemplate[] = [
  {
    id: 'friday_kahf',
    emoji: '🕌',
    labelAr: 'تذكير يوم الجمعة وسورة الكهف',
    labelFr: 'Rappel Vendredi & Sourate Al-Kahf',
    labelEn: 'Friday & Surah Al-Kahf Reminder',
    badge: 'جمعة مباركة',
    severity: 'celebration',
    style: 'floating_banner',
    icon: 'sparkles',
    titleAr: 'جمعة مباركة — نور ما بين الجمعتين',
    titleFr: 'Jumu’ah Moubarak — Sourate Al-Kahf',
    titleEn: 'Blessed Friday — Light Between Two Fridays',
    bodyAr: 'لا تنسَ قراءة سورة الكهف والإكثار من الصلاة على النبي ﷺ وساعة الاستجابة قبل المغرب.',
    bodyFr: 'N’oubliez pas de réciter Sourate Al-Kahf et de multiplier les prières sur le Prophète ﷺ.',
    bodyEn: 'Remember to read Surah Al-Kahf, send abundant salawat upon the Prophet ﷺ, and make dua before Maghrib.',
    ctaLabelAr: 'افتح المصحف الآن',
    ctaLabelFr: 'Ouvrir le Coran',
    ctaLabelEn: 'Open Quran',
    ctaAction: 'open_sheet',
    ctaTarget: 'quran',
  },
  {
    id: 'update_available',
    emoji: '🚀',
    labelAr: 'إعلان توفر تحديث جديد لمشكاة',
    labelFr: 'Annonce nouvelle mise à jour Mishkah',
    labelEn: 'New Mishkah Release Announcement',
    badge: `v${APP_VERSION}`,
    severity: 'success',
    style: 'floating_banner',
    icon: 'gift',
    titleAr: `تحديث مِشكاة الجديد v${APP_VERSION} متاح الآن!`,
    titleFr: `Nouvelle mise à jour Mishkah v${APP_VERSION} disponible !`,
    titleEn: `Mishkah v${APP_VERSION} Is Now Available!`,
    bodyAr: 'استمتع بتحسينات جديدة في الأداء، العدسة السائلة، ومزايا العبادة اليومية. قم بالتحديث الآن للحصول على أفضل تجربة.',
    bodyFr: 'Profitez des nouvelles améliorations de performance, de la lentille liquide et des outils d’adoration.',
    bodyEn: 'Enjoy enhanced Liquid Glass visuals, faster performance, and refined worship tools. Update now!',
    ctaLabelAr: 'مركز التحديثات',
    ctaLabelFr: 'Centre de mises à jour',
    ctaLabelEn: 'Open Updates',
    ctaAction: 'open_sheet',
    ctaTarget: 'updates',
  },
  {
    id: 'majlis_khatmah',
    emoji: '📖',
    labelAr: 'دعوة جماعية لمجالس الختمة',
    labelFr: 'Invitation aux Salons Majlis',
    labelEn: 'Community Khatmah Majlis Invite',
    badge: 'ختمة جماعية',
    severity: 'info',
    style: 'top_ticker',
    icon: 'megaphone',
    titleAr: 'شاركنا أجر الختمة الجماعية في مجالس مِشكاة',
    titleFr: 'Rejoignez une Khatmah collective dans Majlis',
    titleEn: 'Join a Live Community Khatmah in Majlis',
    bodyAr: 'احجز جزءك الآن وشارك إخوانك ختم القرآن الكريم مباشرة في مجالس مشكاة الحية.',
    bodyFr: 'Réservez votre Juz dès maintenant et complétez le Coran ensemble en direct.',
    bodyEn: 'Claim your Juz now and recite together with the community in Mishkah Majlis rooms.',
    ctaLabelAr: 'دخول المجالس',
    ctaLabelFr: 'Ouvrir Majlis',
    ctaLabelEn: 'Open Majlis',
    ctaAction: 'open_sheet',
    ctaTarget: 'majlis',
  },
  {
    id: 'planned_maintenance',
    emoji: '🛠️',
    labelAr: 'تنبيه صيانة مجدولة مسبقاً',
    labelFr: 'Préavis de maintenance planifiée',
    labelEn: 'Scheduled Maintenance Notice',
    badge: 'تنبيه صيانة',
    severity: 'warning',
    style: 'top_ticker',
    icon: 'shield',
    titleAr: 'صيانة وقائية قصيرة لتحسين المزامنة السحابية',
    titleFr: 'Courte maintenance préventive prévue',
    titleEn: 'Brief Preventive Cloud Maintenance Ahead',
    bodyAr: 'ستبقى أذكارك والمصحف ومواقيت الصلاة تعمل بدون إنترنت بشكل طبيعي تماماً أثناء الصيانة.',
    bodyFr: 'Le Coran, les horaires de prière et les adhkar resteront 100 % disponibles hors ligne.',
    bodyEn: 'Quran, prayer times, and adhkar remain 100% functional offline during the brief cloud maintenance.',
    ctaLabelAr: '',
    ctaLabelFr: '',
    ctaLabelEn: '',
    ctaAction: 'none',
    ctaTarget: '',
  },
];

export const AdminIntelligenceStudio = React.memo(function AdminIntelligenceStudio({
  L,
  locale,
  users,
  majlisRooms,
  globalConfig,
  auditLogs,
  adminNotes,
  chainValid,
  canManageConfig,
  canSendBroadcasts,
  configSaving,
  onApplyConfigPatch,
  onDeleteMajlisRoom,
  onJumpToTab,
}: AdminIntelligenceStudioProps) {
  const [subPanel, setSubPanel] = useState<SubPanel>('radar');

  // Simulator state
  const [simPlatform, setSimPlatform] = useState<TargetPlatform>('android');
  const [simLocale, setSimLocale] = useState<TargetLocale>('ar');
  const [simVersion, setSimVersion] = useState<string>(APP_VERSION);
  const [simRole, setSimRole] = useState<'guest' | 'user' | 'admin'>('user');
  const [simEmail, setSimEmail] = useState<string>('user@example.com');
  const [simOfflineBypass, setSimOfflineBypass] = useState<boolean>(false);

  // Version gate impact calculator
  const [targetMinVersion, setTargetMinVersion] = useState<string>(globalConfig.minAppVersion || APP_VERSION);

  useEffect(() => {
    setTargetMinVersion(globalConfig.minAppVersion || APP_VERSION);
  }, [globalConfig.minAppVersion]);

  // JSON config import/diff state
  const [jsonDraft, setJsonDraft] = useState<string>('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonDiffPreview, setJsonDiffPreview] = useState<ConfigDiffItem[] | null>(null);
  const [parsedImportConfig, setParsedImportConfig] = useState<GlobalAdminConfig | null>(null);

  // Action feedback
  const [copiedReport, setCopiedReport] = useState(false);
  const [cleaningRoomId, setCleaningRoomId] = useState<string | null>(null);

  const [nowMs] = useState<number>(() => Date.now());
  const dayMs = 86_400_000;

  // ==================== 1. HEALTH SCORE & ANOMALY RADAR ====================
  const intelligence = useMemo(() => {
    const totalUsers = users.length;
    const active7d = users.filter((u) => nowMs - (u.updatedAt || 0) <= 7 * dayMs);
    const dormant14d = users.filter((u) => {
      const last = u.updatedAt || 0;
      return last > 0 && nowMs - last > 14 * dayMs;
    });

    // Locale & Device adoption breakdown
    const localeCounts = new Map<string, number>();
    let vaultEnabledCount = 0;
    for (const u of users) {
      const loc = (u.preferences?.locale || 'ar').trim() || 'ar';
      localeCounts.set(loc, (localeCounts.get(loc) || 0) + 1);
      if (u.encryptedVault?.payloadJson) vaultEnabledCount++;
    }
    const localeDistribution = Array.from(localeCounts.entries())
      .map(([loc, count]) => ({
        locale: loc,
        count,
        pct: totalUsers > 0 ? Math.round((count / totalUsers) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Stale Majlis rooms (updated > 14 days ago or 0 juz claimed & > 3 days old)
    const staleRooms = majlisRooms.filter((r) => {
      const updated = r.updatedAt || r.createdAt || 0;
      const ageDays = updated > 0 ? (nowMs - updated) / dayMs : 0;
      const claimedCount = Object.values(r.juzStatus || {}).filter((j) => j.status !== 'available').length;
      return ageDays > 14 || (claimedCount === 0 && ageDays > 3);
    });

    // Urgent unresolved ops notes
    const urgentOpenNotes = adminNotes.filter(
      (n) => n.status !== 'resolved' && (n.priority === 'urgent' || n.priority === 'high')
    );

    // Power users (top tasbih / khatmah)
    const powerUsers = [...users]
      .filter((u) => (u.spiritualStats?.totalTasbih || 0) >= 300 || (u.spiritualStats?.khatmahPage || 0) >= 50)
      .sort((a, b) => (b.spiritualStats?.totalTasbih || 0) - (a.spiritualStats?.totalTasbih || 0))
      .slice(0, 6);

    // 5-Dimension Weighted Health Score (0-100)
    const securityScore = chainValid === false ? 35 : chainValid === true ? 100 : 82;
    const engagementScore =
      totalUsers === 0 ? 75 : Math.min(100, Math.round((active7d.length / totalUsers) * 100 * 1.25));
    const vaultScore =
      totalUsers === 0 ? 90 : Math.min(100, Math.max(45, Math.round((vaultEnabledCount / totalUsers) * 100) + 35));
    const configScore =
      globalConfig.maintenanceMode && globalConfig.maintenanceModeType === 'full_lock'
        ? 60
        : globalConfig.broadcastEnabled && globalConfig.broadcastExpiresAt && globalConfig.broadcastExpiresAt < nowMs
          ? 75
          : 96;
    const opsScore = Math.max(30, 100 - urgentOpenNotes.length * 18 - Math.min(25, staleRooms.length * 5));

    const overallScore = Math.round(
      securityScore * 0.25 +
        engagementScore * 0.22 +
        vaultScore * 0.18 +
        configScore * 0.17 +
        opsScore * 0.18
    );

    const anomalies: Array<{
      id: string;
      severity: 'critical' | 'warning' | 'info';
      title: string;
      detail: string;
      actionLabel?: string;
      onAction?: () => void;
    }> = [];

    if (chainValid === false) {
      anomalies.push({
        id: 'audit-chain-broken',
        severity: 'critical',
        title: L('تحذير: كسر في سلسلة التدقيق SHA-256', 'Alerte : Chaîne SHA-256 rompue', 'Critical: SHA-256 Audit Chain Mismatch'),
        detail: L('يجب مراجعة سجل التدقيق الأمني فوراً للتحقق من سلامة السجلات.', 'Vérifiez immédiatement le journal d’audit.', 'Inspect the Security & Audit tab immediately.'),
        actionLabel: L('فحص الأمان', 'Voir Audit', 'Open Security'),
        onAction: () => onJumpToTab?.('security'),
      });
    }

    if (urgentOpenNotes.length > 0) {
      anomalies.push({
        id: 'urgent-ops-notes',
        severity: 'warning',
        title: L(
          `${urgentOpenNotes.length} مهام تشغيلية عاجلة/عالية مفتوحة`,
          `${urgentOpenNotes.length} notes urgentes ouvertes`,
          `${urgentOpenNotes.length} High/Urgent Ops Notes Open`
        ),
        detail: urgentOpenNotes[0]?.title || '',
        actionLabel: L('لوحة العمليات', 'Ouvrir Ops', 'Open Ops Hub'),
        onAction: () => onJumpToTab?.('ops'),
      });
    }

    if (dormant14d.length > 0) {
      anomalies.push({
        id: 'dormant-users',
        severity: 'info',
        title: L(
          `${dormant14d.length} مستخدم غير نشط منذ +14 يوماً (مؤشر تسرب)`,
          `${dormant14d.length} utilisateurs inactifs (> 14j)`,
          `${dormant14d.length} Dormant Users (14+ Days Inactive)`
        ),
        detail: L(
          'يمكنك تصدير القائمة أو إرسال بث تذكيري لطيف لتشجيع العودة.',
          'Exportez la liste ou lancez une annonce de réengagement.',
          'Export this cohort or launch a gentle re-engagement broadcast.'
        ),
        actionLabel: L('تصدير CSV', 'Exporter CSV', 'Export CSV'),
        onAction: () => {
          exportCsvSafe(
            ['uid', 'email', 'displayName', 'lastDeviceLabel', 'updatedAt', 'totalTasbih'],
            dormant14d.map((u) => [
              u.uid,
              u.email || '',
              u.displayName || '',
              u.lastDeviceLabel || '',
              u.updatedAt ? new Date(u.updatedAt).toISOString() : '',
              u.spiritualStats?.totalTasbih || 0,
            ]),
            `mishkah-dormant-users-${new Date().toISOString().slice(0, 10)}.csv`
          );
        },
      });
    }

    if (staleRooms.length > 0) {
      anomalies.push({
        id: 'stale-rooms',
        severity: 'info',
        title: L(
          `${staleRooms.length} مجالس ختمة خاملة أو فارغة قابلة للتنظيف`,
          `${staleRooms.length} salons Majlis inactifs à nettoyer`,
          `${staleRooms.length} Stale / Empty Majlis Rooms Detected`
        ),
        detail: L(
          'مجالس لم تُحدَّث منذ أسبوعين أو فارغة منذ أكثر من 3 أيام.',
          'Salons sans activité depuis 14j ou vides depuis 3j.',
          'Rooms inactive for 14+ days or empty for 3+ days.'
        ),
      });
    }

    if (
      globalConfig.broadcastEnabled &&
      globalConfig.broadcastExpiresAt &&
      globalConfig.broadcastExpiresAt < nowMs
    ) {
      anomalies.push({
        id: 'expired-broadcast',
        severity: 'warning',
        title: L('يوجد بث عام مفعّل لكن وقت انتهائه قد مضى', 'Annonce active mais expirée', 'Active Broadcast Has Passed Its Expiry Time'),
        detail: L('يُنصح بإيقاف البث المنتهي أو تحديث تاريخ انتهائه.', 'Désactivez ou mettez à jour la date d’expiration.', 'Disable the expired broadcast or extend its expiry.'),
        actionLabel: L('إعدادات البث', 'Ouvrir Studio', 'Open Studio'),
        onAction: () => onJumpToTab?.('config'),
      });
    }

    return {
      totalUsers,
      active7dCount: active7d.length,
      dormant14d,
      vaultEnabledCount,
      localeDistribution,
      staleRooms,
      urgentOpenNotes,
      powerUsers,
      dimensions: [
        { key: 'security', label: L('الأمان والتدقيق', 'Sécurité', 'Security'), score: securityScore, color: 'text-emerald-300', bar: 'bg-emerald-400' },
        { key: 'engagement', label: L('تفاعل المستخدمين', 'Engagement', 'Engagement'), score: engagementScore, color: 'text-sky-300', bar: 'bg-sky-400' },
        { key: 'vault', label: L('تبنّي الخزنة السحابية', 'Adoption Coffre', 'Cloud Vault Adoption'), score: vaultScore, color: 'text-amber-300', bar: 'bg-amber-400' },
        { key: 'config', label: L('نظافة الإعدادات', 'Config', 'Config Hygiene'), score: configScore, color: 'text-violet-300', bar: 'bg-violet-400' },
        { key: 'ops', label: L('العمليات والمجالس', 'Opérations', 'Ops Health'), score: opsScore, color: 'text-teal-300', bar: 'bg-teal-400' },
      ],
      overallScore,
      anomalies,
    };
  }, [users, majlisRooms, globalConfig, adminNotes, chainValid, nowMs, L, onJumpToTab]);

  // ==================== 2. LIVE POLICY & BROADCAST SIMULATOR ====================
  const simResult = useMemo(() => {
    const isAdmin = simRole === 'admin';
    const isAnonymous = simRole === 'guest';
    const isAuthenticated = simRole !== 'guest';

    const maint = evaluateMaintenanceState(globalConfig, {
      isAdmin,
      userEmail: isAnonymous ? null : simEmail,
      isAnonymous,
      platform: simPlatform,
      appVersion: simVersion,
      offlineBypassAccepted: simOfflineBypass,
    });

    const broadcastVisible = evaluateBroadcastVisibility(globalConfig, {
      isAdmin,
      isAnonymous,
      isAuthenticated,
      platform: simPlatform,
      locale: simLocale,
    });

    return { maint, broadcastVisible };
  }, [globalConfig, simRole, simEmail, simPlatform, simVersion, simOfflineBypass, simLocale]);

  // ==================== 3. VERSION GATE IMPACT CALCULATOR ====================
  const versionImpact = useMemo(() => {
    const cleanTarget = targetMinVersion.trim() || APP_VERSION;
    const isCurrentAllowed = compareSemver(APP_VERSION, cleanTarget) >= 0;
    return {
      cleanTarget,
      isCurrentAllowed,
    };
  }, [targetMinVersion]);

  // ==================== 4. EXECUTIVE REPORT BUILDER ====================
  const executiveMarkdown = useMemo(() => {
    const dateStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const totalTasbih = users.reduce((acc, u) => acc + (u.spiritualStats?.totalTasbih || 0), 0);
    const topLocales = intelligence.localeDistribution
      .slice(0, 5)
      .map((l) => `- \`${l.locale}\`: **${l.count}** (${l.pct}%)`)
      .join('\n');
    const anomalyLines =
      intelligence.anomalies.length === 0
        ? `- ${L('لا توجد شذوذات أو تنبيهات حرجة حالياً ✓', 'Aucune anomalie critique ✓', 'No critical anomalies detected ✓')}`
        : intelligence.anomalies.map((a) => `- **[${a.severity.toUpperCase()}]** ${a.title} — ${a.detail}`).join('\n');

    return `# ${L('التقرير التنفيذي لمنظومة مِشكاة', 'Rapport Exécutif Mishkah', 'Mishkah Executive Operations Report')}

- **${L('التاريخ', 'Date', 'Generated')}**: \`${dateStr} UTC\`
- **${L('الإصدار الحالي', 'Version', 'Current Build')}**: \`v${APP_VERSION}\`
- **${L('مؤشر صحة المنظومة', 'Score de Santé', 'System Health Score')}**: **${intelligence.overallScore}/100**

## 1. ${L('المؤشرات الرئيسية (KPIs)', 'Indicateurs Clés', 'Key Metrics')}
| ${L('المؤشر', 'Métrique', 'Metric')} | ${L('القيمة', 'Valeur', 'Value')} |
| --- | --- |
| ${L('إجمالي المستخدمين السحابيين', 'Utilisateurs Cloud', 'Total Cloud Users')} | ${intelligence.totalUsers} |
| ${L('النشطون (آخر 7 أيام)', 'Actifs (7j)', 'Active Users (7d)')} | ${intelligence.active7dCount} |
| ${L('الخاملون (+14 يوماً)', 'Inactifs (+14j)', 'Dormant Users (14d+)')} | ${intelligence.dormant14d.length} |
| ${L('الخزنة المشفرة المفعّلة', 'Coffre Chiffré Actif', 'Encrypted Vault Enabled')} | ${intelligence.vaultEnabledCount} |
| ${L('إجمالي التسبيحات المسجلة', 'Total Tasbih', 'Total Recorded Tasbih')} | ${totalTasbih.toLocaleString()} |
| ${L('مجالس الختمة الحية', 'Salons Majlis', 'Live Majlis Rooms')} | ${majlisRooms.length} |
| ${L('سجلات التدقيق الأمني', 'Logs d’Audit', 'Security Audit Logs')} | ${auditLogs.length} |
| ${L('سلسلة SHA-256', 'Chaîne SHA-256', 'SHA-256 Audit Chain')} | ${chainValid === true ? 'VERIFIED ✓' : chainValid === false ? 'MISMATCH ⚠️' : 'NOT RUN'} |

## 2. ${L('توزيع اللغات بين المستخدمين', 'Répartition des Langues', 'User Locale Distribution')}
${topLocales || '- N/A'}

## 3. ${L('رادار التنبيهات والشذوذ', 'Radar d’Anomalies', 'Anomaly & Risk Radar')}
${anomalyLines}

## 4. ${L('الحالة التشغيلية الحالية', 'État Opérationnel', 'Active Policy State')}
- **Maintenance Mode**: \`${globalConfig.maintenanceMode ? `${globalConfig.maintenanceModeType}` : 'OFF'}\`
- **Global Broadcast**: \`${globalConfig.broadcastEnabled ? `${globalConfig.broadcastSeverity} (${globalConfig.broadcastStyle})` : 'OFF'}\`
- **Min App Version Gate**: \`v${globalConfig.minAppVersion} (${globalConfig.minVersionEnforceMode})\`
`;
  }, [intelligence, users, majlisRooms.length, auditLogs.length, chainValid, globalConfig, L]);

  // Handlers
  const handleValidateJsonDraft = () => {
    setJsonError(null);
    setJsonDiffPreview(null);
    setParsedImportConfig(null);
    try {
      const parsed = JSON.parse(jsonDraft) as Partial<GlobalAdminConfig>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error(L('يجب أن يكون الملف كائن JSON صالحاً.', 'JSON doit être un objet.', 'JSON must be a valid object.'));
      }
      const normalized = normalizeGlobalAdminConfig(parsed);
      const diffs = computeConfigDiff(normalized, globalConfig);
      setParsedImportConfig(normalized);
      setJsonDiffPreview(diffs);
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : String(e));
    }
  };

  const handleExportCurrentConfigJson = () => {
    const blob = new Blob([JSON.stringify(globalConfig, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mishkah-admin-config-v${APP_VERSION}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(executiveMarkdown);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadReport = () => {
    const blob = new Blob([executiveMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mishkah-executive-report-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintReport = () => {
    if (typeof window === 'undefined') return;
    const w = window.open('', '_blank', 'width=860,height=900');
    if (!w) return;
    try {
      w.opener = null;
    } catch {
      // ignore read-only opener
    }
    const escaped = executiveMarkdown
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
    w.document.open();
    w.document.write(
      `<!doctype html><html dir="${locale === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>Mishkah Executive Report</title><style>body{font-family:system-ui,sans-serif;padding:32px;line-height:1.7;color:#0f172a;max-width:820px;margin:auto}pre{white-space:pre-wrap;font-family:inherit;font-size:14px;background:#f8fafc;padding:24px;border-radius:16px;border:1px solid #e2e8f0}</style></head><body><pre>${escaped}</pre></body></html>`
    );
    w.document.close();
    w.focus();
    setTimeout(() => {
      try {
        w.print();
      } catch {
        // ignore print dialog cancel
      }
    }, 150);
  };

  const handleLaunchTemplate = async (tpl: BroadcastTemplate) => {
    await onApplyConfigPatch(
      (c) => ({
        ...c,
        broadcastEnabled: true,
        broadcastId: `tpl-${tpl.id}-${Date.now()}`,
        broadcastSeverity: tpl.severity,
        broadcastStyle: tpl.style,
        broadcastIcon: tpl.icon,
        broadcastBadgeText: tpl.badge,
        broadcastTitle: tpl.titleAr,
        broadcastBody: tpl.bodyAr,
        broadcastTitleAr: tpl.titleAr,
        broadcastTitleFr: tpl.titleFr,
        broadcastTitleEn: tpl.titleEn,
        broadcastBodyAr: tpl.bodyAr,
        broadcastBodyFr: tpl.bodyFr,
        broadcastBodyEn: tpl.bodyEn,
        broadcastCtaLabelAr: tpl.ctaLabelAr,
        broadcastCtaLabelFr: tpl.ctaLabelFr,
        broadcastCtaLabelEn: tpl.ctaLabelEn,
        broadcastCtaAction: tpl.ctaAction,
        broadcastCtaTarget: tpl.ctaTarget,
        broadcastStartAt: null,
        broadcastExpiresAt: Date.now() + 24 * 3600 * 1000,
        broadcastDismissible: true,
      }),
      L(`تم إطلاق قالب البث "${tpl.labelAr}" بنجاح ✓`, `Modèle "${tpl.labelFr}" publié ✓`, `Broadcast template "${tpl.labelEn}" launched ✓`)
    );
  };

  const scoreTone =
    intelligence.overallScore >= 85
      ? 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15'
      : intelligence.overallScore >= 65
        ? 'text-amber-300 border-amber-400/40 bg-amber-500/15'
        : 'text-rose-300 border-rose-400/40 bg-rose-500/15';

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-slate-950/60 border border-white/10">
        {(
          [
            ['radar', Radar, L('رادار الصحة والشذوذ', 'Radar & Anomalies', 'Health & Anomaly Radar')],
            ['simulator', Play, L('محاكي السياسات والبث', 'Simulateur Politiques', 'Live Policy Simulator')],
            ['templates', Megaphone, L('قوالب البث والأوضاع الذكية', 'Modèles & Préréglages', 'Templates & Presets')],
            ['json_diff', FileCode2, L('استيراد/تصدير JSON والمقارنة', 'JSON Import & Diff', 'Config JSON & Diff')],
            ['report', FileText, L('التقرير التنفيذي والطباعة', 'Rapport Exécutif', 'Executive Report')],
          ] as const
        ).map(([id, Icon, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubPanel(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
              subPanel === id
                ? 'bg-gradient-to-r from-amber-400/25 to-sky-400/20 border border-amber-300/45 text-white shadow'
                : 'text-white/65 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* ==================== SUB-PANEL 1: HEALTH & ANOMALY RADAR ==================== */}
      {subPanel === 'radar' && (
        <div className="space-y-5">
          {/* Health Score Hero + 5-Axis Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4 rounded-2xl p-5 bg-gradient-to-br from-slate-900/90 to-slate-950/90 border border-white/12 flex flex-col items-center justify-center text-center gap-3">
              <div className={`w-28 h-28 rounded-full border-4 flex flex-col items-center justify-center ${scoreTone}`}>
                <span className="text-3xl font-black font-mono">{intelligence.overallScore}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">/ 100</span>
              </div>
              <div>
                <h3 className="text-sm font-black text-white flex items-center justify-center gap-1.5">
                  <Gauge className="w-4 h-4 text-amber-300" />
                  {L('مؤشر صحة منظومة مِشكاة', 'Score de Santé Mishkah', 'Mishkah System Health Score')}
                </h3>
                <p className="text-[11px] text-white/60 mt-1">
                  {intelligence.overallScore >= 85
                    ? L('المنظومة تعمل بكفاءة عالية واستقرار ممتاز.', 'Système stable et performant.', 'All subsystems operating at peak readiness.')
                    : intelligence.overallScore >= 65
                      ? L('الأداء جيد مع وجود نقاط يُنصح بتحسينها أدناه.', 'Bon état, quelques actions recommandées.', 'Good health with actionable items below.')
                      : L('يتطلب تدخلاً إدارياً سريعاً لمعالجة التنبيهات.', 'Intervention rapide recommandée.', 'Immediate admin attention recommended.')}
                </p>
              </div>
            </div>

            <div className="lg:col-span-8 rounded-2xl p-5 bg-white/[0.03] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-sky-300" />
                  {L('التقييم متعدد المحاور (5 أبعاد)', 'Évaluation Multi-Axes (5 Dimensions)', '5-Dimension Readiness Breakdown')}
                </h3>
                <span className="text-[11px] font-mono text-white/55">
                  {intelligence.totalUsers} {L('مستخدم', 'utilisateurs', 'users')} • {majlisRooms.length} {L('مجلس', 'salons', 'rooms')}
                </span>
              </div>
              <div className="space-y-3">
                {intelligence.dimensions.map((d) => (
                  <div key={d.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white/85">{d.label}</span>
                      <span className={`font-mono font-bold ${d.color}`}>{d.score}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${d.bar}`}
                        style={{ width: `${Math.max(4, Math.min(100, d.score))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Automated Anomaly & Risk Radar */}
          <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Radar className="w-4 h-4 text-amber-300" />
                {L('رادار الشذوذ والتسرب التلقائي', 'Radar d’Anomalies & Rétention', 'Automated Anomaly & Churn Radar')}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-white/75">
                {intelligence.anomalies.length} {L('تنبيه', 'alerte(s)', 'alert(s)')}
              </span>
            </div>

            {intelligence.anomalies.length === 0 ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/30 flex items-center gap-3 text-xs text-emerald-100">
                <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                <span>
                  {L(
                    'ممتاز! لم يرصد الرادار أي شذوذات أمنية أو غرف خاملة أو مشاكل إعدادات حالياً.',
                    'Parfait ! Aucune anomalie détectée sur le système.',
                    'All clear! Zero anomalies, stale rooms, or configuration warnings detected.'
                  )}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {intelligence.anomalies.map((a) => (
                  <div
                    key={a.id}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                      a.severity === 'critical'
                        ? 'bg-rose-500/15 border-rose-400/40'
                        : a.severity === 'warning'
                          ? 'bg-amber-500/12 border-amber-400/35'
                          : 'bg-sky-500/10 border-sky-400/30'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 ${
                            a.severity === 'critical'
                              ? 'text-rose-300'
                              : a.severity === 'warning'
                                ? 'text-amber-300'
                                : 'text-sky-300'
                          }`}
                        />
                        <span className="text-xs font-black text-white">{a.title}</span>
                      </div>
                      <p className="text-[11px] text-white/70 leading-relaxed">{a.detail}</p>
                    </div>
                    {a.actionLabel && a.onAction && (
                      <button
                        type="button"
                        onClick={a.onAction}
                        className="self-start px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white transition"
                      >
                        {a.actionLabel}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Stale Majlis Rooms Quick Cleanup + Version Gate Impact Calculator */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Version Gate Impact Calculator */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-violet-300" />
                {L('حاسبة تأثير بوابة الإصدار الأدنى', 'Calculateur d’Impact Version Min', 'Version-Gate Impact Calculator')}
              </h3>
              <p className="text-[11px] text-white/60">
                {L(
                  'احسب عدد المستخدمين الذين سيُطلب منهم التحديث قبل رفع الحد الأدنى للإصدار.',
                  'Estimez combien d’utilisateurs seront impactés avant d’augmenter minAppVersion.',
                  'Preview how many users would be nudged or blocked before raising minAppVersion.'
                )}
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={targetMinVersion}
                  onChange={(e) => setTargetMinVersion(e.target.value)}
                  placeholder="6.8.0"
                  className="flex-1 rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs font-mono text-white"
                />
                {canManageConfig && (
                  <button
                    type="button"
                    disabled={configSaving}
                    onClick={() =>
                      void onApplyConfigPatch(
                        (c) => ({ ...c, minAppVersion: versionImpact.cleanTarget }),
                        L(`تم تحديث minAppVersion إلى v${versionImpact.cleanTarget} ✓`, `minAppVersion mis à jour ✓`, `minAppVersion updated to v${versionImpact.cleanTarget} ✓`)
                      )
                    }
                    className="px-3 py-2 rounded-xl bg-violet-500/25 hover:bg-violet-500/35 border border-violet-300/40 text-xs font-bold text-violet-100 transition disabled:opacity-50"
                  >
                    {L('تطبيق الآن', 'Appliquer', 'Apply')}
                  </button>
                )}
              </div>
              <div className="p-3 rounded-xl bg-slate-950/60 border border-white/10 flex items-center justify-between text-xs">
                <span className="text-white/75">
                  {L(`حالة الإصدار الحالي v${APP_VERSION}:`, `Statut v${APP_VERSION} :`, `Current v${APP_VERSION} Status:`)}
                </span>
                <span className={`font-mono font-black ${versionImpact.isCurrentAllowed ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {versionImpact.isCurrentAllowed
                    ? L('مسموح ✓', 'Autorisé ✓', 'Allowed ✓')
                    : L('سيُطلب التحديث ⚠️', 'MAJ requise ⚠️', 'Update Required ⚠️')}
                </span>
              </div>
              {/* Locale distribution pills */}
              <div className="flex flex-wrap gap-1.5">
                {intelligence.localeDistribution.slice(0, 8).map((l) => (
                  <span
                    key={l.locale}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-mono border bg-white/5 border-white/15 text-white/75"
                  >
                    {l.locale.toUpperCase()}: {l.count} ({l.pct}%)
                  </span>
                ))}
              </div>
            </div>

            {/* Stale Majlis Rooms Cleanup */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-rose-300" />
                  {L('تنظيف مجالس الختمة الخاملة', 'Nettoyage Salons Majlis Inactifs', 'Stale Majlis Rooms Cleanup')}
                </h3>
                <span className="text-[11px] font-mono text-white/55">{intelligence.staleRooms.length}</span>
              </div>
              {intelligence.staleRooms.length === 0 ? (
                <p className="text-xs text-emerald-200/80 py-4 text-center">
                  {L('جميع مجالس الختمة نشطة وحديثة ✓', 'Tous les salons sont actifs ✓', 'All Majlis rooms are active and healthy ✓')}
                </p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pe-1">
                  {intelligence.staleRooms.slice(0, 12).map((room) => (
                    <div
                      key={room.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">{room.title || room.id}</p>
                        <p className="text-[10px] text-white/50 font-mono">
                          {room.id} • {room.updatedAt ? new Date(room.updatedAt).toLocaleDateString() : 'N/A'}
                        </p>
                      </div>
                      {onDeleteMajlisRoom && (
                        <button
                          type="button"
                          disabled={cleaningRoomId === room.id}
                          onClick={async () => {
                            setCleaningRoomId(room.id);
                            try {
                              await onDeleteMajlisRoom(room.id);
                            } finally {
                              setCleaningRoomId(null);
                            }
                          }}
                          className="shrink-0 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/35 text-[10px] font-bold text-rose-100 disabled:opacity-50"
                        >
                          {cleaningRoomId === room.id ? '...' : L('حذف', 'Supprimer', 'Delete')}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Power Users / Spiritual Ambassadors */}
          {intelligence.powerUsers.length > 0 && (
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-300" />
                {L('سفراء مِشكاة الأكثر تفاعلاً', 'Ambassadeurs les Plus Actifs', 'Top Spiritual Ambassadors')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {intelligence.powerUsers.map((u, idx) => (
                  <div
                    key={u.uid}
                    className="p-3 rounded-xl bg-slate-950/60 border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        #{idx + 1} {u.displayName || u.email || u.uid.slice(0, 8)}
                      </p>
                      <p className="text-[10px] text-white/55 truncate">{u.email || '—'}</p>
                    </div>
                    <div className="text-end shrink-0 font-mono">
                      <p className="text-amber-200 font-bold">{(u.spiritualStats?.totalTasbih || 0).toLocaleString()}</p>
                      <p className="text-[10px] text-emerald-300">p.{u.spiritualStats?.khatmahPage || 1}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-PANEL 2: LIVE POLICY & BROADCAST SIMULATOR ==================== */}
      {subPanel === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Play className="w-4 h-4 text-emerald-300" />
              {L('إعدادات المستخدم الافتراضي للمحاكاة', 'Profil Utilisateur Simulé', 'Simulated Client Profile')}
            </h3>
            <p className="text-[11px] text-white/60">
              {L(
                'اختبر فوراً كيف سيتفاعل التطبيق مع سياسة الصيانة وبوابة الإصدار والبث العام لأي مستخدم.',
                'Testez en direct le comportement de la maintenance, du blocage de version et des annonces.',
                'Instantly evaluate real maintenance, version-gate, and broadcast rules for any user profile.'
              )}
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="text-white/70 font-semibold">{L('المنصة', 'Plateforme', 'Platform')}</span>
                <select
                  value={simPlatform}
                  onChange={(e) => setSimPlatform(e.target.value as TargetPlatform)}
                  className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                >
                  <option value="android">Android</option>
                  <option value="ios">iOS</option>
                  <option value="web">Web</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-white/70 font-semibold">{L('اللغة', 'Langue', 'Locale')}</span>
                <select
                  value={simLocale}
                  onChange={(e) => setSimLocale(e.target.value as TargetLocale)}
                  className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                >
                  <option value="ar">العربية (ar)</option>
                  <option value="fr">Français (fr)</option>
                  <option value="en">English (en)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-white/70 font-semibold">{L('إصدار التطبيق', 'Version App', 'App Version')}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={simVersion}
                  onChange={(e) => setSimVersion(e.target.value)}
                  className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 font-mono text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="text-white/70 font-semibold">{L('نوع الحساب', 'Rôle', 'User Role')}</span>
                <select
                  value={simRole}
                  onChange={(e) => setSimRole(e.target.value as 'guest' | 'user' | 'admin')}
                  className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-white"
                >
                  <option value="guest">{L('زائر (غير مسجل)', 'Invité', 'Guest')}</option>
                  <option value="user">{L('مستخدم مسجل', 'Utilisateur', 'Signed-in User')}</option>
                  <option value="admin">{L('مشرف / مدير', 'Admin', 'Admin')}</option>
                </select>
              </label>
            </div>

            {simRole !== 'guest' && (
              <label className="block space-y-1 text-xs">
                <span className="text-white/70 font-semibold">{L('البريد الإلكتروني (لاختبار القائمة البيضاء)', 'E-mail (test liste blanche)', 'Email (Whitelist Test)')}</span>
                <input
                  type="email"
                  dir="ltr"
                  value={simEmail}
                  onChange={(e) => setSimEmail(e.target.value)}
                  className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 font-mono text-white"
                />
              </label>
            )}

            <label className="flex items-center gap-2 text-xs text-white/80 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={simOfflineBypass}
                onChange={(e) => setSimOfflineBypass(e.target.checked)}
                className="rounded border-white/30 bg-slate-950"
              />
              <span>{L('المستخدم فعّل خيار التجاوز أوفلاين', 'Contournement hors-ligne accepté', 'User accepted offline bypass')}</span>
            </label>
          </div>

          <div className="lg:col-span-7 rounded-2xl p-5 bg-gradient-to-br from-slate-900/90 to-slate-950/90 border border-white/12 space-y-4">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-300" />
              {L('نتيجة المحاكاة الحية', 'Verdict de Simulation en Direct', 'Live Policy Evaluation Verdict')}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div
                className={`p-3.5 rounded-xl border space-y-1 ${
                  simResult.maint.isHardLock
                    ? 'bg-rose-500/20 border-rose-400/45 text-rose-100'
                    : simResult.maint.isReadOnlyBanner
                      ? 'bg-amber-500/20 border-amber-400/45 text-amber-100'
                      : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                }`}
              >
                <p className="text-[10px] uppercase tracking-wider opacity-75">{L('حالة بوابة الصيانة', 'Portail Maintenance', 'Maintenance Gate')}</p>
                <p className="text-sm font-black">
                  {simResult.maint.isHardLock
                    ? L('🔒 محجوب (قفل كامل)', '🔒 Bloqué (Verrouillage)', '🔒 Hard Locked')
                    : simResult.maint.isReadOnlyBanner
                      ? L('⚠️ شريط تنبيه فقط', '⚠️ Bannière lecture seule', '⚠️ Read-Only Banner')
                      : simResult.maint.isPreWarning
                        ? L('⏳ تحذير عد تنازلي', '⏳ Préavis compte à rebours', '⏳ Pre-Warning Countdown')
                        : L('✅ دخول طبيعي مفتوح', '✅ Accès normal', '✅ Normal Access')}
                </p>
              </div>

              <div
                className={`p-3.5 rounded-xl border space-y-1 ${
                  simResult.maint.isVersionBlocked
                    ? 'bg-rose-500/20 border-rose-400/45 text-rose-100'
                    : simResult.maint.isVersionSoftNudge
                      ? 'bg-amber-500/20 border-amber-400/45 text-amber-100'
                      : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                }`}
              >
                <p className="text-[10px] uppercase tracking-wider opacity-75">{L('بوابة الإصدار', 'Portail Version', 'Version Gate')}</p>
                <p className="text-sm font-black">
                  {simResult.maint.isVersionBlocked
                    ? L('⛔ تحديث إجباري', '⛔ Mise à jour forcée', '⛔ Hard Update Block')
                    : simResult.maint.isVersionSoftNudge
                      ? L('🔔 تذكير تحديث لطيف', '🔔 Rappel de mise à jour', '🔔 Soft Update Nudge')
                      : L('✅ الإصدار متوافق', '✅ Version compatible', '✅ Version Allowed')}
                </p>
              </div>

              <div
                className={`sm:col-span-2 p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  simResult.broadcastVisible
                    ? 'bg-sky-500/15 border-sky-400/40 text-sky-100'
                    : 'bg-white/[0.04] border-white/10 text-white/60'
                }`}
              >
                <div>
                  <p className="text-[10px] uppercase tracking-wider opacity-75">{L('ظهور البث العام', 'Visibilité Annonce', 'Global Broadcast Visibility')}</p>
                  <p className="text-sm font-black">
                    {simResult.broadcastVisible
                      ? L(`📢 سيظهر البث (${globalConfig.broadcastStyle})`, `📢 Annonce visible (${globalConfig.broadcastStyle})`, `📢 Broadcast Visible (${globalConfig.broadcastStyle})`)
                      : L('🔇 البث مخفي لهذا المستخدم', '🔇 Annonce masquée', '🔇 Broadcast Hidden for This User')}
                  </p>
                </div>
                {simResult.broadcastVisible && (
                  <span className="px-2.5 py-1 rounded-full bg-white/10 text-[10px] font-bold">
                    {globalConfig.broadcastSeverity}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-PANEL 3: BROADCAST TEMPLATES & SMART PRESETS ==================== */}
      {subPanel === 'templates' && (
        <div className="space-y-5">
          <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-300" />
              {L('قوالب البث الفوري الجاهزة (بنقرة واحدة)', 'Modèles d’Annonces en Un Clic', 'One-Click Broadcast Templates')}
            </h3>
            <p className="text-[11px] text-white/60">
              {L(
                'أطلق إعلاناً متعدد اللغات (عربي/فرنسي/إنجليزي) بمدة 24 ساعة وزر انتقال مباشر لقسم التطبيق.',
                'Publiez instantanément une annonce multilingue (AR/FR/EN) valable 24h avec bouton d’action.',
                'Launch a polished multilingual (AR/FR/EN) 24-hour broadcast with deep-link CTA in one click.'
              )}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {BROADCAST_TEMPLATES.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-4 rounded-xl bg-slate-950/60 border border-white/10 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-white">
                        {tpl.emoji} {L(tpl.labelAr, tpl.labelFr, tpl.labelEn)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-amber-200">
                        {tpl.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/70 leading-relaxed">
                      {L(tpl.bodyAr, tpl.bodyFr, tpl.bodyEn)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canSendBroadcasts || configSaving}
                    onClick={() => void handleLaunchTemplate(tpl)}
                    className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-bold text-amber-100 transition disabled:opacity-45"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    {L('نشر هذا القالب الآن', 'Publier maintenant', 'Launch Template Now')}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Smart Operational Presets */}
          {canManageConfig && (
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-300" />
                {L('أوضاع التشغيل الذكية (Smart Presets)', 'Préréglages Opérationnels', 'Smart Operational Presets')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  disabled={configSaving}
                  onClick={() =>
                    void onApplyConfigPatch(
                      (c) => ({
                        ...c,
                        maintenanceMode: false,
                        minVersionEnforceMode: 'soft_nudge',
                        featureFlags: {
                          ...c.featureFlags,
                          aiCompanionEnabled: true,
                          majlisRoomsEnabled: true,
                          cloudVaultEnabled: true,
                          autoUpdatesEnabled: true,
                        },
                      }),
                      L('تم تفعيل وضع ذروة رمضان والعبادة ✓', 'Mode Pic Ramadan activé ✓', 'Peak Worship / Ramadan preset applied ✓')
                    )
                  }
                  className="p-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-start space-y-1 transition"
                >
                  <p className="text-xs font-black text-emerald-100">🌙 {L('وضع ذروة المواسم ورمضان', 'Mode Ramadan / Pic', 'Peak Season / Ramadan')}</p>
                  <p className="text-[10px] text-white/65">{L('تفعيل جميع الخدمات مع تذكير لطيف للتحديث فقط.', 'Tout actif avec rappel doux.', 'All features active + soft update nudge only.')}</p>
                </button>

                <button
                  type="button"
                  disabled={configSaving}
                  onClick={() =>
                    void onApplyConfigPatch(
                      (c) => ({
                        ...c,
                        featureFlags: {
                          ...c.featureFlags,
                          aiCompanionEnabled: false,
                          majlisRoomsEnabled: true,
                          cloudVaultEnabled: true,
                          autoUpdatesEnabled: true,
                        },
                      }),
                      L('تم تفعيل وضع توفير الموارد (إيقاف AI مؤقتاً) ✓', 'Mode Économie activé ✓', 'Quota-Saver mode applied (AI paused) ✓')
                    )
                  }
                  className="p-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-start space-y-1 transition"
                >
                  <p className="text-xs font-black text-amber-100">⚡ {L('وضع توفير حصة الخادم', 'Mode Économie Quota', 'Server Quota-Saver')}</p>
                  <p className="text-[10px] text-white/65">{L('إيقاف المساعد الذكي مؤقتاً مع إبقاء المجالس والمزامنة.', 'Pause IA, garde Majlis & Cloud.', 'Pauses AI Companion while keeping Majlis & Sync.')}</p>
                </button>

                <button
                  type="button"
                  disabled={configSaving}
                  onClick={() =>
                    void onApplyConfigPatch(
                      (c) => ({
                        ...c,
                        broadcastEnabled: false,
                      }),
                      L('تم إيقاف البث العام فوراً ✓', 'Annonce désactivée ✓', 'Global broadcast silenced ✓')
                    )
                  }
                  className="p-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-start space-y-1 transition"
                >
                  <p className="text-xs font-black text-white">🔇 {L('كتم البث العام فوراً', 'Couper l’Annonce', 'Silence Broadcast')}</p>
                  <p className="text-[10px] text-white/65">{L('إخفاء أي شريط إعلاني عن جميع المستخدمين حالاً.', 'Masque immédiatement toute bannière.', 'Immediately hides any active broadcast banner.')}</p>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-PANEL 4: JSON CONFIG IMPORT / EXPORT & DIFF ==================== */}
      {subPanel === 'json_diff' && (
        <div className="space-y-4">
          <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-sky-300" />
                {L('نسخ احتياطي واستيراد الإعدادات السحابية (JSON)', 'Export / Import Config JSON', 'Cloud Config JSON Backup & Diff Importer')}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setJsonDraft(JSON.stringify(globalConfig, null, 2))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-[11px] font-bold text-white"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {L('تحميل الإعداد الحالي', 'Charger actuel', 'Load Current')}
                </button>
                <button
                  type="button"
                  onClick={handleExportCurrentConfigJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-[11px] font-bold text-emerald-100"
                >
                  <Download className="w-3.5 h-3.5" />
                  {L('تصدير JSON', 'Exporter JSON', 'Export JSON')}
                </button>
              </div>
            </div>

            <textarea
              dir="ltr"
              rows={9}
              value={jsonDraft}
              onChange={(e) => {
                setJsonDraft(e.target.value);
                setParsedImportConfig(null);
                setJsonDiffPreview(null);
                setJsonError(null);
              }}
              placeholder='{"maintenanceMode": false, "minAppVersion": "6.8.0", ...}'
              className="w-full rounded-xl bg-slate-950/85 border border-white/15 p-3 font-mono text-[11px] text-emerald-100 focus:outline-none focus:border-sky-400/60"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleValidateJsonDraft}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/40 text-xs font-bold text-sky-100"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                {L('فحص ومقارنة الفروقات (Diff)', 'Valider & Comparer (Diff)', 'Validate & Preview Diff')}
              </button>

              {parsedImportConfig && canManageConfig && (
                <button
                  type="button"
                  disabled={configSaving}
                  onClick={() =>
                    void onApplyConfigPatch(
                      () => parsedImportConfig,
                      L('تم استيراد وتطبيق إعدادات JSON بنجاح ✓', 'Configuration JSON importée ✓', 'JSON configuration imported & applied ✓')
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/45 text-xs font-bold text-amber-100 disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {L('تطبيق الإعدادات المستوردة', 'Appliquer JSON', 'Apply Imported Config')}
                </button>
              )}
            </div>

            {jsonError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 font-mono">
                {jsonError}
              </div>
            )}

            {jsonDiffPreview && (
              <div className="rounded-xl bg-slate-950/70 border border-white/10 p-3 space-y-2">
                <p className="text-xs font-bold text-white">
                  {jsonDiffPreview.length === 0
                    ? L('لا توجد فروقات مقارنة بالإعدادات الحالية.', 'Aucune différence détectée.', 'No differences compared to live config.')
                    : L(`تم رصد ${jsonDiffPreview.length} تغيير قبل التطبيق:`, `${jsonDiffPreview.length} modification(s) détectée(s) :`, `${jsonDiffPreview.length} change(s) detected:`)}
                </p>
                {jsonDiffPreview.slice(0, 15).map((d) => (
                  <div key={d.key} className="text-[11px] font-mono flex flex-wrap items-center gap-2 border-t border-white/5 pt-1.5">
                    <span className="text-amber-300 font-bold">{d.key}</span>
                    <span className="text-rose-300/80 line-through">{d.before}</span>
                    <span className="text-white/40">→</span>
                    <span className="text-emerald-300">{d.after}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SUB-PANEL 5: EXECUTIVE REPORT BUILDER ==================== */}
      {subPanel === 'report' && (
        <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-300" />
              {L('مولّد التقرير التنفيذي القابل للطباعة والمشاركة', 'Générateur de Rapport Exécutif', 'Printable Executive Report Builder')}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyReport()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white"
              >
                {copiedReport ? <ClipboardCheck className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedReport ? L('تم النسخ ✓', 'Copié ✓', 'Copied ✓') : L('نسخ Markdown', 'Copier MD', 'Copy Markdown')}
              </button>
              <button
                type="button"
                onClick={handleDownloadReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-xs font-bold text-sky-100"
              >
                <Download className="w-3.5 h-3.5" />
                {L('تنزيل .md', 'Télécharger .md', 'Download .md')}
              </button>
              <button
                type="button"
                onClick={handlePrintReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-bold text-amber-100"
              >
                <Printer className="w-3.5 h-3.5" />
                {L('طباعة / PDF', 'Imprimer / PDF', 'Print / Save PDF')}
              </button>
            </div>
          </div>

          <pre className="w-full max-h-[420px] overflow-auto rounded-xl bg-slate-950/85 border border-white/10 p-4 text-xs text-white/85 whitespace-pre-wrap leading-relaxed font-mono">
            {executiveMarkdown}
          </pre>
        </div>
      )}
    </div>
  );
});
