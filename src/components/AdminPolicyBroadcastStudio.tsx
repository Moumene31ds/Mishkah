'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Download,
  Eye,
  GitCompare,
  History,
  Languages,
  Layers,
  ListChecks,
  Lock,
  Megaphone,
  Monitor,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  computeConfigDiff,
  normalizeGlobalAdminConfig,
  type AdminConfigSnapshot,
  type BroadcastAudience,
  type BroadcastCtaAction,
  type BroadcastIconType,
  type BroadcastSeverity,
  type BroadcastStyle,
  type GlobalAdminConfig,
  type MaintenanceChecklistItem,
  type MaintenanceIconType,
  type MaintenanceModeType,
  type MaintenanceTheme,
  type MinVersionEnforceMode,
  type TargetLocale,
  type TargetPlatform,
} from '@/lib/adminEngine';
import { MaintenanceGateOverlay } from '@/components/MaintenanceGateOverlay';
import { GlobalBroadcastOverlay } from '@/components/GlobalBroadcastOverlay';
import { useI18n } from '@/lib/i18n';

export interface AdminFeedbackMessage {
  type: 'success' | 'error';
  text: string;
}

interface AdminPolicyBroadcastStudioProps {
  globalConfig: GlobalAdminConfig;
  setGlobalConfig: React.Dispatch<React.SetStateAction<GlobalAdminConfig>>;
  savedConfig?: GlobalAdminConfig;
  canManageConfig: boolean;
  canSendBroadcasts: boolean;
  hasUnsavedChanges?: boolean;
  configSaving: boolean;
  configFeedback: AdminFeedbackMessage | null;
  onSave: () => void;
  snapshots?: AdminConfigSnapshot[];
  onSaveSnapshot?: (label: string) => Promise<void>;
  onRestoreSnapshot?: (snap: AdminConfigSnapshot) => void;
  onDeleteSnapshot?: (snapshotId: string) => Promise<void>;
}

type StudioSubTab = 'maintenance' | 'broadcast' | 'flags' | 'snapshots';

function toLocalDatetimeValue(ts: number | null | undefined): string {
  if (!ts) return '';
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDatetimeValue(val: string): number | null {
  if (!val) return null;
  const ms = new Date(val).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function GlassToggle({
  checked,
  onChange,
  disabled = false,
  accent = 'emerald',
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  accent?: 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';
}) {
  const activeBg =
    accent === 'rose'
      ? 'bg-rose-500 shadow-[0_0_14px_rgba(244,63,94,0.45)]'
      : accent === 'amber'
        ? 'bg-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.45)]'
        : accent === 'sky'
          ? 'bg-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.45)]'
          : accent === 'violet'
            ? 'bg-violet-400 shadow-[0_0_14px_rgba(167,139,250,0.45)]'
            : 'bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.45)]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      dir="ltr"
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-all duration-200 focus:outline-none disabled:opacity-45 ${
        checked ? `${activeBg} border-white/30` : 'bg-white/10 border-white/15'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function AdminPolicyBroadcastStudio({
  globalConfig,
  setGlobalConfig,
  savedConfig,
  canManageConfig,
  canSendBroadcasts,
  hasUnsavedChanges = false,
  configSaving,
  configFeedback,
  onSave,
  snapshots = [],
  onSaveSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
}: AdminPolicyBroadcastStudioProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [subTab, setSubTab] = useState<StudioSubTab>(() =>
    !canManageConfig && canSendBroadcasts ? 'broadcast' : 'maintenance'
  );
  const [langTab, setLangTab] = useState<'ar' | 'en' | 'fr'>('ar');
  const [bLangTab, setBLangTab] = useState<'ar' | 'en' | 'fr'>('ar');
  const [newWhitelistEmail, setNewWhitelistEmail] = useState('');
  const [newStepAr, setNewStepAr] = useState('');
  const [newStepEn, setNewStepEn] = useState('');
  const [newStepFr, setNewStepFr] = useState('');
  const [showMaintPreview, setShowMaintPreview] = useState(false);
  const [showBroadcastPreview, setShowBroadcastPreview] = useState(true);
  const [previewFrame, setPreviewFrame] = useState<'desktop' | 'mobile'>('desktop');
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [snapshotBusy, setSnapshotBusy] = useState(false);
  const [jsonStatus, setJsonStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!canManageConfig && canSendBroadcasts && subTab !== 'broadcast') {
      setSubTab('broadcast');
    }
  }, [canManageConfig, canSendBroadcasts, subTab]);

  const canEditBroadcast = canManageConfig || canSendBroadcasts;
  const canPublishCurrent =
    subTab === 'broadcast' ? canEditBroadcast : canManageConfig;

  const togglePlatform = (
    field: 'maintenanceTargetPlatforms' | 'broadcastTargetPlatforms',
    platform: TargetPlatform
  ) => {
    setGlobalConfig((c) => {
      const current = c[field] || ['web', 'android', 'ios'];
      const exists = current.includes(platform);
      const next = exists ? current.filter((p) => p !== platform) : [...current, platform];
      return { ...c, [field]: next.length > 0 ? next : [platform] };
    });
  };

  const toggleLocale = (loc: TargetLocale) => {
    setGlobalConfig((c) => {
      const current = c.broadcastTargetLocales || ['ar', 'en', 'fr'];
      const exists = current.includes(loc);
      const next = exists ? current.filter((l) => l !== loc) : [...current, loc];
      return { ...c, broadcastTargetLocales: next.length > 0 ? next : [loc] };
    });
  };

  const applyMaintenancePreset = (preset: 'quick_15m' | 'major_1h' | 'emergency' | 'clear') => {
    if (!canManageConfig) return;
    const now = Date.now();
    if (preset === 'clear') {
      setGlobalConfig((c) => ({
        ...c,
        maintenanceMode: false,
        maintenanceScheduledStartAt: null,
        maintenanceEstimatedEndAt: null,
        maintenanceProgressPercent: null,
        maintenanceChecklist: [],
      }));
      return;
    }
    if (preset === 'quick_15m') {
      setGlobalConfig((c) => ({
        ...c,
        maintenanceMode: true,
        maintenanceModeType: 'full_lock',
        maintenanceTheme: 'amber_gold',
        maintenanceIcon: 'wrench',
        maintenanceTitleAr: 'صيانة سريعة لتحسين الأداء',
        maintenanceTitleEn: 'Quick Performance Maintenance',
        maintenanceTitleFr: 'Maintenance rapide de performance',
        maintenanceMessageAr: 'نقوم بتحديث سريع للخوادم وتحسين سرعة الاستجابة. سنعود خلال دقائق بإذن الله.',
        maintenanceMessageEn: 'We are performing a quick server optimization. Back in a few minutes.',
        maintenanceMessageFr: 'Nous effectuons une optimisation rapide des serveurs. Retour dans quelques minutes.',
        maintenanceScheduledStartAt: null,
        maintenanceEstimatedEndAt: now + 15 * 60 * 1000,
        maintenanceShowCountdown: true,
        maintenanceProgressPercent: 45,
        maintenanceProgressLabelAr: 'تحسين قواعد البيانات...',
        maintenanceProgressLabelEn: 'Optimizing databases...',
        maintenanceProgressLabelFr: 'Optimisation des bases de données...',
      }));
      return;
    }
    if (preset === 'major_1h') {
      setGlobalConfig((c) => ({
        ...c,
        maintenanceMode: true,
        maintenanceModeType: 'full_lock',
        maintenanceTheme: 'indigo_cosmic',
        maintenanceIcon: 'sparkles',
        maintenanceTitleAr: 'ترقية كبرى لمنظومة مِشكاة',
        maintenanceTitleEn: 'Major Mishkah System Upgrade',
        maintenanceTitleFr: 'Mise à niveau majeure de Mishkah',
        maintenanceMessageAr: 'نعمل حالياً على ترقية شاملة لمحرك التجويد والختمة السحابية.',
        maintenanceMessageEn: 'We are upgrading the Tajweed engine and cloud Khatmah infrastructure.',
        maintenanceMessageFr: 'Nous mettons à niveau le moteur Tajweed et l’infrastructure Khatmah.',
        maintenanceEstimatedEndAt: now + 60 * 60 * 1000,
        maintenanceShowCountdown: true,
        maintenanceProgressPercent: 30,
        maintenanceProgressLabelAr: 'ترقية الخزنة السحابية...',
        maintenanceProgressLabelEn: 'Upgrading cloud vault...',
        maintenanceProgressLabelFr: 'Mise à niveau du coffre cloud...',
        maintenanceChecklist: [
          { id: 's1', labelAr: 'النسخ الاحتياطي المشفر', labelEn: 'Encrypted Backup', labelFr: 'Sauvegarde chiffrée', status: 'done' },
          { id: 's2', labelAr: 'تحديث خدمات المزامنة', labelEn: 'Sync Engine Upgrade', labelFr: 'Mise à jour synchro', status: 'in_progress' },
          { id: 's3', labelAr: 'فحص الأمان النهائي', labelEn: 'Final Security Check', labelFr: 'Contrôle sécurité final', status: 'pending' },
        ],
      }));
      return;
    }
    setGlobalConfig((c) => ({
      ...c,
      maintenanceMode: true,
      maintenanceModeType: 'full_lock',
      maintenanceTheme: 'crimson_emergency',
      maintenanceIcon: 'alert',
      maintenanceTitleAr: 'صيانة أمنية طارئة',
      maintenanceTitleEn: 'Emergency Security Maintenance',
      maintenanceTitleFr: 'Maintenance de sécurité d’urgence',
      maintenanceMessageAr: 'تم إيقاف الوصول مؤقتاً لإجراء فحص أمني عاجل وحماية بيانات المستخدمين.',
      maintenanceMessageEn: 'Access is temporarily paused for urgent security hardening.',
      maintenanceMessageFr: 'L’accès est temporairement suspendu pour un renforcement de sécurité urgent.',
      maintenanceEstimatedEndAt: now + 30 * 60 * 1000,
      maintenanceAllowOfflineBypass: true,
    }));
  };

  const applyBroadcastTemplate = (tpl: 'update' | 'celebration' | 'maint_warn' | 'security' | 'clear') => {
    if (!canEditBroadcast) return;
    if (tpl === 'clear') {
      setGlobalConfig((c) => ({
        ...c,
        broadcastEnabled: false,
      }));
      return;
    }
    const newId = `bc-${Date.now()}`;
    if (tpl === 'update') {
      setGlobalConfig((c) => ({
        ...c,
        broadcastEnabled: true,
        broadcastId: newId,
        broadcastSeverity: 'success',
        broadcastStyle: 'floating_banner',
        broadcastIcon: 'sparkles',
        broadcastBadgeText: 'تحديث جديد',
        broadcastTitle: 'إصدار جديد من مِشكاة متاح الآن',
        broadcastBody: 'يتضمن تحسينات في الأداء وميزات جديدة للختمة والتجويد.',
        broadcastTitleAr: 'إصدار جديد من مِشكاة متاح الآن',
        broadcastTitleEn: 'New Mishkah Update Available',
        broadcastTitleFr: 'Nouvelle mise à jour Mishkah disponible',
        broadcastBodyAr: 'يتضمن تحسينات في الأداء وميزات جديدة للختمة والتجويد.',
        broadcastBodyEn: 'Includes performance upgrades and new Khatmah & Tajweed features.',
        broadcastBodyFr: 'Inclut des améliorations de performance et de nouvelles fonctions Khatmah.',
        broadcastCtaAction: 'open_sheet',
        broadcastCtaTarget: 'updates',
        broadcastCtaLabelAr: 'عرض التحديث',
        broadcastCtaLabelEn: 'View Update',
        broadcastCtaLabelFr: 'Voir la mise à jour',
        broadcastDismissible: true,
        broadcastRequireAcknowledge: false,
      }));
    } else if (tpl === 'celebration') {
      setGlobalConfig((c) => ({
        ...c,
        broadcastEnabled: true,
        broadcastId: newId,
        broadcastSeverity: 'celebration',
        broadcastStyle: 'modal_card',
        broadcastIcon: 'gift',
        broadcastBadgeText: 'مبارك',
        broadcastTitle: 'تقبّل الله طاعتكم وختماتكم',
        broadcastBody: 'لا تنسَ وردك اليومي من القرآن الكريم والأذكار.',
        broadcastTitleAr: 'تقبّل الله طاعتكم وختماتكم',
        broadcastTitleEn: 'May Allah Accept Your Worship',
        broadcastTitleFr: 'Qu’Allah accepte vos adorations',
        broadcastBodyAr: 'لا تنسَ وردك اليومي من القرآن الكريم والأذكار.',
        broadcastBodyEn: 'Remember your daily Quran Wird and Adhkar.',
        broadcastBodyFr: 'N’oubliez pas votre lecture quotidienne du Coran et vos Adhkar.',
        broadcastCtaAction: 'open_sheet',
        broadcastCtaTarget: 'quran',
        broadcastCtaLabelAr: 'افتح المصحف',
        broadcastCtaLabelEn: 'Open Quran',
        broadcastCtaLabelFr: 'Ouvrir le Coran',
        broadcastDismissible: true,
        broadcastRequireAcknowledge: false,
      }));
    } else if (tpl === 'maint_warn') {
      setGlobalConfig((c) => ({
        ...c,
        broadcastEnabled: true,
        broadcastId: newId,
        broadcastSeverity: 'warning',
        broadcastStyle: 'top_ticker',
        broadcastIcon: 'bell',
        broadcastBadgeText: 'تنبيه صيانة',
        broadcastTitle: 'صيانة مجدولة قريباً',
        broadcastBody: 'سيتم إجراء تحديث للخوادم خلال الساعات القادمة لمدة 15 دقيقة.',
        broadcastTitleAr: 'صيانة مجدولة قريباً',
        broadcastTitleEn: 'Upcoming Scheduled Maintenance',
        broadcastTitleFr: 'Maintenance programmée prochainement',
        broadcastBodyAr: 'سيتم إجراء تحديث للخوادم خلال الساعات القادمة لمدة 15 دقيقة.',
        broadcastBodyEn: 'Brief 15-minute server maintenance scheduled soon.',
        broadcastBodyFr: 'Brève maintenance serveur de 15 minutes prévue bientôt.',
        broadcastCtaAction: 'none',
        broadcastDismissible: true,
        broadcastRequireAcknowledge: false,
      }));
    } else {
      setGlobalConfig((c) => ({
        ...c,
        broadcastEnabled: true,
        broadcastId: newId,
        broadcastSeverity: 'critical',
        broadcastStyle: 'modal_card',
        broadcastIcon: 'shield',
        broadcastBadgeText: 'تنبيه هام',
        broadcastTitle: 'تنبيه أمني هام للمستخدمين',
        broadcastBody: 'يرجى التأكد من تفعيل المزامنة السحابية وحفظ نسخة احتياطية.',
        broadcastTitleAr: 'تنبيه أمني هام للمستخدمين',
        broadcastTitleEn: 'Important Security Notice',
        broadcastTitleFr: 'Avis de sécurité important',
        broadcastBodyAr: 'يرجى التأكد من تفعيل المزامنة السحابية وحفظ نسخة احتياطية.',
        broadcastBodyEn: 'Please ensure cloud sync and local backup are enabled.',
        broadcastBodyFr: 'Veuillez activer la synchronisation cloud et la sauvegarde locale.',
        broadcastRequireAcknowledge: true,
        broadcastDismissible: false,
      }));
    }
  };

  const addChecklistStep = () => {
    if (!newStepAr.trim() && !newStepEn.trim() && !newStepFr.trim()) return;
    const item: MaintenanceChecklistItem = {
      id: `step-${Date.now()}`,
      labelAr: newStepAr.trim() || newStepEn.trim() || newStepFr.trim(),
      labelEn: newStepEn.trim() || newStepAr.trim() || newStepFr.trim(),
      labelFr: newStepFr.trim() || newStepEn.trim() || newStepAr.trim(),
      status: 'pending',
    };
    setGlobalConfig((c) => ({
      ...c,
      maintenanceChecklist: [...(c.maintenanceChecklist || []), item],
    }));
    setNewStepAr('');
    setNewStepEn('');
    setNewStepFr('');
  };

  const cycleChecklistStatus = (id: string) => {
    const order: MaintenanceChecklistItem['status'][] = ['pending', 'in_progress', 'done'];
    setGlobalConfig((c) => ({
      ...c,
      maintenanceChecklist: (c.maintenanceChecklist || []).map((item) => {
        if (item.id !== id) return item;
        const next = order[(order.indexOf(item.status) + 1) % order.length];
        return { ...item, status: next };
      }),
    }));
  };

  const addWhitelistEmail = () => {
    const clean = newWhitelistEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) return;
    setGlobalConfig((c) => ({
      ...c,
      maintenanceAllowedEmails: Array.from(new Set([...(c.maintenanceAllowedEmails || []), clean])),
    }));
    setNewWhitelistEmail('');
  };

  const inputClass =
    'w-full rounded-xl bg-slate-950/75 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-amber-300/60 transition';

  return (
    <div className="space-y-5">
      {/* Studio Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            {
              id: 'maintenance' as const,
              icon: Shield,
              label: L('استوديو سياسة الصيانة', 'Politique Maintenance', 'Maintenance Studio'),
              badge: globalConfig.maintenanceMode ? 'ACTIVE' : undefined,
              badgeTone: 'rose',
              locked: !canManageConfig,
            },
            {
              id: 'broadcast' as const,
              icon: Megaphone,
              label: L('استوديو البث والإعلانات', 'Studio Annonces', 'Broadcast Studio'),
              badge: globalConfig.broadcastEnabled ? 'LIVE' : undefined,
              badgeTone: 'emerald',
              locked: !canEditBroadcast,
            },
            {
              id: 'flags' as const,
              icon: Sliders,
              label: L('بوابة الإصدار والميزات', 'Version & Flags', 'Version & Feature Flags'),
              locked: !canManageConfig,
            },
            {
              id: 'snapshots' as const,
              icon: History,
              label: L('النسخ والمقارنة', 'Snapshots & Diff', 'Snapshots & Diff'),
              badge: snapshots.length > 0 ? String(snapshots.length) : undefined,
              badgeTone: 'emerald',
              locked: !canManageConfig,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-amber-400/20 to-emerald-400/15 border-amber-300/55 text-amber-100 shadow-[0_4px_20px_rgba(251,191,36,0.12)]'
                    : 'bg-white/[0.03] border-white/10 text-white/65 hover:text-white hover:bg-white/[0.07]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.locked && <Lock className="w-3 h-3 text-white/40" />}
                {item.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[9px] font-black border ${
                      item.badgeTone === 'rose'
                        ? 'bg-rose-500/25 text-rose-200 border-rose-400/45'
                        : 'bg-emerald-500/25 text-emerald-200 border-emerald-400/45'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {hasUnsavedChanges && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-300/40 text-[10px] font-black text-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-ping" />
            {L('تغييرات غير منشورة', 'Modifications non publiées', 'Unsaved Draft')}
          </span>
        )}
      </div>

      {/* Role-scoped Notice if Moderator/Auditor */}
      {!canManageConfig && (
        <div className="rounded-2xl px-4 py-3 bg-sky-500/10 border border-sky-400/30 flex items-center gap-2.5 text-xs text-sky-100">
          <Lock className="w-4 h-4 text-sky-300 shrink-0" />
          <span>
            {canSendBroadcasts
              ? L(
                  'وضع المشرف المحدود: يمكنك تعديل ونشر الإعلانات فقط. سياسات الصيانة والميزات مقفولة للمدير.',
                  'Mode Modérateur : vous pouvez publier des annonces uniquement.',
                  'Scoped Moderator Mode: You can manage & publish Broadcasts. Maintenance & Feature Flags require Admin.'
                )
              : L(
                  'وضع التدقيق للقراءة فقط: لا يمكنك تعديل الإعدادات السحابية.',
                  'Mode lecture seule : aucune modification autorisée.',
                  'Read-Only Auditor Mode: Configuration edits are locked.'
                )}
          </span>
        </div>
      )}

      {/* SUB-TAB 1: MAINTENANCE POLICY STUDIO */}
      {subTab === 'maintenance' && (
        <div className="space-y-4">
          {/* Quick Presets + Master Switch */}
          <div className="rounded-2xl p-4 bg-gradient-to-r from-white/[0.05] to-white/[0.02] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-white/60 me-1">
                {L('قوالب سريعة:', 'Préréglages :', 'Presets:')}
              </span>
              <button
                type="button"
                disabled={!canManageConfig}
                onClick={() => applyMaintenancePreset('quick_15m')}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-300/30 text-[11px] font-bold text-amber-100 disabled:opacity-40 transition"
              >
                {L('صيانة سريعة (15د)', 'Rapide 15m', 'Quick 15m')}
              </button>
              <button
                type="button"
                disabled={!canManageConfig}
                onClick={() => applyMaintenancePreset('major_1h')}
                className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-300/30 text-[11px] font-bold text-indigo-100 disabled:opacity-40 transition"
              >
                {L('ترقية كبرى (1س)', 'Majeure 1h', 'Major 1h')}
              </button>
              <button
                type="button"
                disabled={!canManageConfig}
                onClick={() => applyMaintenancePreset('emergency')}
                className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-300/30 text-[11px] font-bold text-rose-100 disabled:opacity-40 transition"
              >
                {L('طوارئ أمنية', 'Urgence', 'Emergency')}
              </button>
              <button
                type="button"
                disabled={!canManageConfig}
                onClick={() => applyMaintenancePreset('clear')}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white/80 disabled:opacity-40 transition"
              >
                {L('إعادة ضبط', 'Réinitialiser', 'Reset')}
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowMaintPreview((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                  showMaintPreview
                    ? 'bg-sky-500/25 border-sky-400/50 text-sky-100'
                    : 'bg-sky-500/10 hover:bg-sky-500/20 border-sky-400/30 text-sky-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {showMaintPreview ? L('إخفاء المعاينة', 'Masquer', 'Hide Preview') : L('معاينة حية', 'Aperçu', 'Live Preview')}
              </button>
              <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-400/30">
                <span className="text-xs font-black text-rose-100">
                  {L('وضع الصيانة', 'Maintenance', 'Maintenance')}
                </span>
                <GlassToggle
                  checked={globalConfig.maintenanceMode}
                  disabled={!canManageConfig}
                  accent="rose"
                  onChange={(next) => setGlobalConfig((c) => ({ ...c, maintenanceMode: next }))}
                />
              </div>
            </div>
          </div>

          {showMaintPreview && (
            <div className="rounded-2xl p-4 bg-black/40 border border-sky-400/25 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  {L('معاينة حية لشاشة الصيانة كما ستظهر للمستخدم:', 'Aperçu en direct :', 'Live User-Facing Preview:')}
                </p>
                <div className="flex items-center gap-1 bg-white/5 rounded-lg p-0.5 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setPreviewFrame('desktop')}
                    className={`p-1 rounded-md ${previewFrame === 'desktop' ? 'bg-sky-500/25 text-sky-100' : 'text-white/50'}`}
                    title="Desktop frame"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFrame('mobile')}
                    className={`p-1 rounded-md ${previewFrame === 'mobile' ? 'bg-sky-500/25 text-sky-100' : 'text-white/50'}`}
                    title="Mobile frame"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className={previewFrame === 'mobile' ? 'max-w-[360px] mx-auto' : 'w-full'}>
                <MaintenanceGateOverlay
                  config={globalConfig}
                  isAdminUser={false}
                  platform={previewFrame === 'mobile' ? 'android' : 'web'}
                  offlineBypassAccepted={false}
                  onAcceptOfflineBypass={() => {}}
                  onRefreshStatus={() => {}}
                  previewMode
                  previewForceHardLock
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Mode, Theme, Icon & Multilingual Content */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
              <h4 className="text-xs font-black text-amber-200 flex items-center gap-2">
                <Palette className="w-4 h-4" />
                {L('نمط الصيانة والمظهر والمحتوى', 'Mode, Thème & Contenu', 'Mode, Theme & Content')}
              </h4>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['full_lock', L('إغلاق كامل', 'Blocage total', 'Full Lock')],
                    ['graceful_countdown', L('عد تنازلي مسبق', 'Compte à rebours', 'Pre-Countdown')],
                    ['read_only_banner', L('شريط تنبيه', 'Bannière', 'Notice Banner')],
                  ] as [MaintenanceModeType, string][]
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    disabled={!canManageConfig}
                    onClick={() => setGlobalConfig((c) => ({ ...c, maintenanceModeType: m }))}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition ${
                      globalConfig.maintenanceModeType === m
                        ? 'bg-amber-400/20 border-amber-300/60 text-amber-100'
                        : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">{L('السمة اللونية', 'Thème', 'Theme')}</label>
                  <select
                    disabled={!canManageConfig}
                    value={globalConfig.maintenanceTheme}
                    onChange={(e) => setGlobalConfig((c) => ({ ...c, maintenanceTheme: e.target.value as MaintenanceTheme }))}
                    className={inputClass}
                  >
                    <option value="amber_gold">{L('ذهبي دافئ (Amber)', 'Ambre Doré', 'Amber Gold')}</option>
                    <option value="emerald_serenity">{L('زمردي هادئ (Emerald)', 'Émeraude', 'Emerald Serenity')}</option>
                    <option value="crimson_emergency">{L('أحمر طوارئ (Crimson)', 'Urgence Rouge', 'Crimson Emergency')}</option>
                    <option value="indigo_cosmic">{L('نيلي فضائي (Indigo)', 'Indigo Cosmique', 'Indigo Cosmic')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">{L('الأيقونة', 'Icône', 'Icon')}</label>
                  <select
                    disabled={!canManageConfig}
                    value={globalConfig.maintenanceIcon}
                    onChange={(e) => setGlobalConfig((c) => ({ ...c, maintenanceIcon: e.target.value as MaintenanceIconType }))}
                    className={inputClass}
                  >
                    <option value="shield">{L('درع الأمان (Shield)', 'Bouclier', 'Shield')}</option>
                    <option value="wrench">{L('أداة صيانة (Wrench)', 'Clé', 'Wrench')}</option>
                    <option value="sparkles">{L('تحديثات (Sparkles)', 'Étincelles', 'Sparkles')}</option>
                    <option value="clock">{L('ساعة (Clock)', 'Horloge', 'Clock')}</option>
                    <option value="alert">{L('تحذير (Alert)', 'Alerte', 'Alert')}</option>
                  </select>
                </div>
              </div>

              {/* Language Switcher for Title, Message, Support Label */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-white/55 flex items-center gap-1">
                  <Languages className="w-3.5 h-3.5 text-amber-300" />
                  {L('تحرير النصوص حسب اللغة:', 'Langue d’édition :', 'Edit Content Locale:')}
                </span>
                <div className="flex gap-1">
                  {(['ar', 'en', 'fr'] as const).map((lng) => (
                    <button
                      key={lng}
                      type="button"
                      onClick={() => setLangTab(lng)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition ${
                        langTab === lng
                          ? 'bg-amber-400/20 border-amber-300/50 text-amber-100'
                          : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                      }`}
                    >
                      {lng.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                disabled={!canManageConfig}
                dir={langTab === 'ar' ? 'rtl' : 'ltr'}
                value={
                  langTab === 'ar'
                    ? globalConfig.maintenanceTitleAr
                    : langTab === 'fr'
                      ? globalConfig.maintenanceTitleFr
                      : globalConfig.maintenanceTitleEn
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setGlobalConfig((c) => ({
                    ...c,
                    ...(langTab === 'ar'
                      ? { maintenanceTitleAr: val }
                      : langTab === 'fr'
                        ? { maintenanceTitleFr: val }
                        : { maintenanceTitleEn: val }),
                  }));
                }}
                placeholder={L('عنوان شاشة الصيانة...', 'Titre...', 'Maintenance title...')}
                className={inputClass}
              />

              <textarea
                rows={3}
                disabled={!canManageConfig}
                dir={langTab === 'ar' ? 'rtl' : 'ltr'}
                value={
                  langTab === 'ar'
                    ? globalConfig.maintenanceMessageAr
                    : langTab === 'fr'
                      ? globalConfig.maintenanceMessageFr
                      : globalConfig.maintenanceMessageEn
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setGlobalConfig((c) => ({
                    ...c,
                    ...(langTab === 'ar'
                      ? { maintenanceMessageAr: val }
                      : langTab === 'fr'
                        ? { maintenanceMessageFr: val }
                        : { maintenanceMessageEn: val }),
                  }));
                }}
                placeholder={L('رسالة الصيانة التفصيلية...', 'Message...', 'Detailed maintenance message...')}
                className={inputClass}
              />
            </div>

            {/* Scheduling & Countdown */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
              <h4 className="text-xs font-black text-sky-200 flex items-center gap-2">
                <CalendarClock className="w-4 h-4" />
                {L('الجدولة الزمنية والعد التنازلي', 'Planification & Compte à rebours', 'Scheduling & Countdown')}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">
                    {L('بدء مجدول (اختياري)', 'Début planifié', 'Scheduled Start')}
                  </label>
                  <input
                    type="datetime-local"
                    disabled={!canManageConfig}
                    value={toLocalDatetimeValue(globalConfig.maintenanceScheduledStartAt)}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({ ...c, maintenanceScheduledStartAt: fromLocalDatetimeValue(e.target.value) }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">
                    {L('الانتهاء المتوقع (للعد التنازلي)', 'Fin estimée', 'Estimated End')}
                  </label>
                  <input
                    type="datetime-local"
                    disabled={!canManageConfig}
                    value={toLocalDatetimeValue(globalConfig.maintenanceEstimatedEndAt)}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({ ...c, maintenanceEstimatedEndAt: fromLocalDatetimeValue(e.target.value) }))
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[15, 30, 60, 180].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    disabled={!canManageConfig}
                    onClick={() =>
                      setGlobalConfig((c) => ({
                        ...c,
                        maintenanceEstimatedEndAt: Date.now() + mins * 60 * 1000,
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-bold text-white/80 disabled:opacity-40"
                  >
                    +{mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!canManageConfig}
                  onClick={() =>
                    setGlobalConfig((c) => ({
                      ...c,
                      maintenanceScheduledStartAt: null,
                      maintenanceEstimatedEndAt: null,
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-[10px] font-bold text-rose-200 disabled:opacity-40"
                >
                  {L('مسح الأوقات', 'Effacer', 'Clear')}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                {(
                  [
                    ['maintenanceShowCountdown', L('العد التنازلي', 'Chrono', 'Countdown')],
                    ['maintenanceAutoDisableAtEnd', L('إنهاء تلقائي', 'Fin auto', 'Auto-End')],
                    ['maintenanceShowRefreshButton', L('زر الفحص', 'Actualiser', 'Refresh Btn')],
                  ] as const
                ).map(([key, label]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/60 border border-white/10 text-[11px] text-white/85"
                  >
                    <span className="truncate">{label}</span>
                    <GlassToggle
                      checked={Boolean(globalConfig[key])}
                      disabled={!canManageConfig}
                      accent="sky"
                      onChange={(next) => setGlobalConfig((c) => ({ ...c, [key]: next }))}
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <input
                  type="url"
                  disabled={!canManageConfig}
                  value={globalConfig.maintenanceSupportUrl}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, maintenanceSupportUrl: e.target.value }))}
                  placeholder="https://status.example.com"
                  className={inputClass}
                  dir="ltr"
                />
                <input
                  type="text"
                  disabled={!canManageConfig}
                  dir={langTab === 'ar' ? 'rtl' : 'ltr'}
                  value={
                    langTab === 'ar'
                      ? globalConfig.maintenanceSupportLabelAr
                      : langTab === 'fr'
                        ? globalConfig.maintenanceSupportLabelFr
                        : globalConfig.maintenanceSupportLabelEn
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    setGlobalConfig((c) => ({
                      ...c,
                      ...(langTab === 'ar'
                        ? { maintenanceSupportLabelAr: val }
                        : langTab === 'fr'
                          ? { maintenanceSupportLabelFr: val }
                          : { maintenanceSupportLabelEn: val }),
                    }));
                  }}
                  placeholder={L(`نص زر الدعم (${langTab.toUpperCase()})...`, `Label support (${langTab.toUpperCase()})...`, `Support label (${langTab.toUpperCase()})...`)}
                  className={inputClass}
                />
              </div>
            </div>

            {/* Progress Bar & Live Checklist */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-emerald-200 flex items-center gap-2">
                  <ListChecks className="w-4 h-4" />
                  {L('شريط التقدم وقائمة المراحل الحية', 'Progression & Étapes', 'Progress Bar & Live Checklist')}
                </h4>
                <div className="flex items-center gap-2 text-[11px] text-white/75">
                  <span>{L('شريط التقدم', 'Barre', 'Progress')}</span>
                  <GlassToggle
                    checked={globalConfig.maintenanceProgressPercent !== null}
                    disabled={!canManageConfig}
                    accent="emerald"
                    onChange={(next) =>
                      setGlobalConfig((c) => ({ ...c, maintenanceProgressPercent: next ? 50 : null }))
                    }
                  />
                </div>
              </div>

              {globalConfig.maintenanceProgressPercent !== null && (
                <div className="space-y-2 p-3 rounded-xl bg-slate-950/60 border border-white/10">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <input
                      type="text"
                      disabled={!canManageConfig}
                      dir={langTab === 'ar' ? 'rtl' : 'ltr'}
                      value={
                        langTab === 'ar'
                          ? globalConfig.maintenanceProgressLabelAr
                          : langTab === 'fr'
                            ? globalConfig.maintenanceProgressLabelFr
                            : globalConfig.maintenanceProgressLabelEn
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        setGlobalConfig((c) => ({
                          ...c,
                          ...(langTab === 'ar'
                            ? { maintenanceProgressLabelAr: val }
                            : langTab === 'fr'
                              ? { maintenanceProgressLabelFr: val }
                              : { maintenanceProgressLabelEn: val }),
                        }));
                      }}
                      placeholder={`Progress label (${langTab.toUpperCase()})`}
                      className="bg-transparent border-b border-white/15 text-xs text-white focus:outline-none flex-1 pb-0.5"
                    />
                    <span className="font-mono font-black text-emerald-300 shrink-0">
                      {globalConfig.maintenanceProgressPercent}%
                    </span>
                  </div>
                  <input
                    type="range"
                    disabled={!canManageConfig}
                    min={0}
                    max={100}
                    value={globalConfig.maintenanceProgressPercent}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({ ...c, maintenanceProgressPercent: Number(e.target.value) }))
                    }
                    className="w-full accent-emerald-400"
                  />
                </div>
              )}

              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-2">
                  <input
                    type="text"
                    disabled={!canManageConfig}
                    value={newStepAr}
                    onChange={(e) => setNewStepAr(e.target.value)}
                    placeholder={L('مرحلة (AR)...', 'Étape (AR)...', 'Step (AR)...')}
                    className={inputClass}
                  />
                  <input
                    type="text"
                    disabled={!canManageConfig}
                    dir="ltr"
                    value={newStepEn}
                    onChange={(e) => setNewStepEn(e.target.value)}
                    placeholder="Step (EN)..."
                    className={inputClass}
                  />
                  <input
                    type="text"
                    disabled={!canManageConfig}
                    dir="ltr"
                    value={newStepFr}
                    onChange={(e) => setNewStepFr(e.target.value)}
                    placeholder="Étape (FR)..."
                    className={inputClass}
                  />
                  <button
                    type="button"
                    disabled={!canManageConfig}
                    onClick={addChecklistStep}
                    className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-100 text-xs font-bold flex items-center justify-center disabled:opacity-40"
                    aria-label={L('إضافة مرحلة', 'Ajouter étape', 'Add step')}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {(globalConfig.maintenanceChecklist || []).map((step) => (
                    <div
                      key={step.id}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-950/60 border border-white/10 text-xs"
                    >
                      <button
                        type="button"
                        disabled={!canManageConfig}
                        onClick={() => cycleChecklistStatus(step.id)}
                        className="flex items-center gap-2 text-start flex-1 min-w-0"
                        title={L('انقر لتغيير الحالة', 'Cliquer pour changer', 'Click to cycle status')}
                      >
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            step.status === 'done'
                              ? 'bg-emerald-500/25 text-emerald-200'
                              : step.status === 'in_progress'
                                ? 'bg-amber-500/25 text-amber-200'
                                : 'bg-white/10 text-white/60'
                          }`}
                        >
                          {step.status}
                        </span>
                        <span className="truncate text-white/90">
                          {isAr ? step.labelAr : isFr ? step.labelFr || step.labelEn : step.labelEn}
                        </span>
                      </button>
                      {canManageConfig && (
                        <button
                          type="button"
                          onClick={() =>
                            setGlobalConfig((c) => ({
                              ...c,
                              maintenanceChecklist: (c.maintenanceChecklist || []).filter((s) => s.id !== step.id),
                            }))
                          }
                          className="text-rose-300/80 hover:text-rose-200 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Access Control, Platforms & VIP Whitelist */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
              <h4 className="text-xs font-black text-violet-200 flex items-center gap-2">
                <Users className="w-4 h-4" />
                {L('قواعد الاستثناء والمنصات المستهدفة', 'Exceptions & Plateformes', 'Bypass Rules & Target Platforms')}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    ['maintenanceAllowAdmins', L('استثناء المدراء', 'Admins exemptés', 'Allow Admins')],
                    ['maintenanceAllowAnonymous', L('استثناء الضيوف', 'Invités exemptés', 'Allow Guests')],
                    ['maintenanceAllowOfflineBypass', L('الوضع المحلي', 'Hors-ligne', 'Offline Bypass')],
                  ] as const
                ).map(([key, label]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/60 border border-white/10 text-[11px] text-white/85"
                  >
                    <span className="truncate">{label}</span>
                    <GlassToggle
                      checked={Boolean(globalConfig[key])}
                      disabled={!canManageConfig}
                      accent="violet"
                      onChange={(next) => setGlobalConfig((c) => ({ ...c, [key]: next }))}
                    />
                  </div>
                ))}
              </div>

              <div>
                <p className="text-[10px] text-white/60 mb-1.5">
                  {L('المنصات المشمولة بالصيانة:', 'Plateformes ciblées :', 'Targeted Platforms:')}
                </p>
                <div className="flex gap-2">
                  {(['web', 'android', 'ios'] as const).map((plat) => {
                    const active = (globalConfig.maintenanceTargetPlatforms || []).includes(plat);
                    return (
                      <button
                        key={plat}
                        type="button"
                        disabled={!canManageConfig}
                        onClick={() => togglePlatform('maintenanceTargetPlatforms', plat)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border uppercase transition ${
                          active
                            ? 'bg-violet-500/25 border-violet-400/60 text-violet-100'
                            : 'bg-white/5 border-white/10 text-white/50'
                        }`}
                      >
                        {plat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] text-white/60">
                  {L('قائمة البريد المستثناة (مختبري الجودة / VIP):', 'Emails autorisés (VIP/QA) :', 'Whitelisted Emails (VIP / QA):')}
                </p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    disabled={!canManageConfig}
                    value={newWhitelistEmail}
                    onChange={(e) => setNewWhitelistEmail(e.target.value)}
                    placeholder="qa@example.com"
                    className={inputClass}
                    dir="ltr"
                  />
                  <button
                    type="button"
                    disabled={!canManageConfig}
                    onClick={addWhitelistEmail}
                    className="px-3.5 py-2 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/40 text-xs font-bold text-violet-100 shrink-0 disabled:opacity-40"
                  >
                    {L('إضافة', 'Ajouter', 'Add')}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(globalConfig.maintenanceAllowedEmails || []).map((email) => (
                    <span
                      key={email}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] text-white/90"
                    >
                      {email}
                      {canManageConfig && (
                        <button
                          type="button"
                          onClick={() =>
                            setGlobalConfig((c) => ({
                              ...c,
                              maintenanceAllowedEmails: (c.maintenanceAllowedEmails || []).filter((e) => e !== email),
                            }))
                          }
                          className="text-rose-300 hover:text-rose-200"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: BROADCAST & ANNOUNCEMENT STUDIO */}
      {subTab === 'broadcast' && (
        <div className="space-y-4">
          <div className="rounded-2xl p-4 bg-gradient-to-r from-white/[0.05] to-white/[0.02] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-white/60 me-1">
                {L('قوالب جاهزة:', 'Modèles :', 'Templates:')}
              </span>
              <button
                type="button"
                disabled={!canEditBroadcast}
                onClick={() => applyBroadcastTemplate('update')}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-bold text-emerald-100 disabled:opacity-40"
              >
                {L('تحديث جديد', 'Mise à jour', 'New Update')}
              </button>
              <button
                type="button"
                disabled={!canEditBroadcast}
                onClick={() => applyBroadcastTemplate('celebration')}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-[11px] font-bold text-amber-100 disabled:opacity-40"
              >
                {L('تهنئة / موسمية', 'Célébration', 'Celebration')}
              </button>
              <button
                type="button"
                disabled={!canEditBroadcast}
                onClick={() => applyBroadcastTemplate('maint_warn')}
                className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[11px] font-bold text-sky-100 disabled:opacity-40"
              >
                {L('تنبيه صيانة', 'Alerte maint.', 'Maint. Notice')}
              </button>
              <button
                type="button"
                disabled={!canEditBroadcast}
                onClick={() => applyBroadcastTemplate('security')}
                className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-[11px] font-bold text-rose-100 disabled:opacity-40"
              >
                {L('إلزامي / أمني', 'Critique', 'Critical Ack')}
              </button>
              <button
                type="button"
                disabled={!canEditBroadcast}
                onClick={() => applyBroadcastTemplate('clear')}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white/75 disabled:opacity-40"
              >
                {L('إيقاف البث', 'Désactiver', 'Stop Broadcast')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!canEditBroadcast}
                onClick={() =>
                  setGlobalConfig((c) => ({ ...c, broadcastId: `bc-${Date.now()}` }))
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white/85 disabled:opacity-40"
                title={L('يضمن إعادة ظهور الإعلان لمن أغلقه سابقاً', 'Réafficher à tous', 'Force re-show to all users')}
              >
                <RefreshCw className="w-3 h-3" />
                {L('معرّف جديد', 'Nouvel ID', 'New ID')}
              </button>
              <button
                type="button"
                onClick={() => setShowBroadcastPreview((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                  showBroadcastPreview
                    ? 'bg-sky-500/25 border-sky-400/50 text-sky-100'
                    : 'bg-sky-500/10 border-sky-400/30 text-sky-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {showBroadcastPreview ? L('إخفاء المعاينة', 'Masquer', 'Hide') : L('معاينة', 'Aperçu', 'Preview')}
              </button>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30">
                <span className="text-xs font-black text-emerald-100">
                  {L('نشر البث', 'Publier', 'Publish')}
                </span>
                <GlassToggle
                  checked={globalConfig.broadcastEnabled}
                  disabled={!canEditBroadcast}
                  accent="emerald"
                  onChange={(next) => setGlobalConfig((c) => ({ ...c, broadcastEnabled: next }))}
                />
              </div>
            </div>
          </div>

          {showBroadcastPreview && (
            <div className="rounded-2xl p-4 bg-black/40 border border-sky-400/25 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  {L('معاينة حية للإعلان:', 'Aperçu en direct :', 'Live Broadcast Preview:')}
                  <span className="text-white/50 font-mono text-[10px]">({globalConfig.broadcastStyle})</span>
                </p>
                <div className="flex items-center gap-1 bg-white/5 rounded-lg p-0.5 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setPreviewFrame('desktop')}
                    className={`p-1 rounded-md ${previewFrame === 'desktop' ? 'bg-sky-500/25 text-sky-100' : 'text-white/50'}`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFrame('mobile')}
                    className={`p-1 rounded-md ${previewFrame === 'mobile' ? 'bg-sky-500/25 text-sky-100' : 'text-white/50'}`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className={previewFrame === 'mobile' ? 'max-w-[360px] mx-auto' : 'w-full'}>
                <GlobalBroadcastOverlay
                  config={globalConfig}
                  isAdminUser={true}
                  isAuthenticated={true}
                  platform={previewFrame === 'mobile' ? 'android' : 'web'}
                  previewMode
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Style, Severity, Icon & Multilingual Content */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
              <h4 className="text-xs font-black text-sky-200 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                {L('نمط العرض والشدة والمحتوى', 'Style, Gravité & Contenu', 'Display Style, Severity & Content')}
              </h4>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    ['floating_banner', L('بانر عائم', 'Bannière', 'Floating')],
                    ['modal_card', L('بطاقة منبثقة', 'Modale', 'Modal Card')],
                    ['top_ticker', L('شريط علوي', 'Bandeau haut', 'Top Ticker')],
                    ['bottom_toast', L('إشعار سفلي', 'Toast bas', 'Bottom Toast')],
                  ] as [BroadcastStyle, string][]
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    disabled={!canEditBroadcast}
                    onClick={() => setGlobalConfig((c) => ({ ...c, broadcastStyle: st }))}
                    className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border transition ${
                      globalConfig.broadcastStyle === st
                        ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                        : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {(['info', 'success', 'warning', 'critical', 'celebration'] as BroadcastSeverity[]).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    disabled={!canEditBroadcast}
                    onClick={() => setGlobalConfig((c) => ({ ...c, broadcastSeverity: sev }))}
                    className={`py-1.5 px-1.5 rounded-xl text-[10px] font-black border uppercase transition truncate ${
                      globalConfig.broadcastSeverity === sev
                        ? 'bg-amber-400/25 border-amber-300/60 text-amber-100'
                        : 'bg-white/5 border-white/10 text-white/55 hover:text-white'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <select
                  disabled={!canEditBroadcast}
                  value={globalConfig.broadcastIcon}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastIcon: e.target.value as BroadcastIconType }))}
                  className={inputClass}
                >
                  <option value="megaphone">Megaphone</option>
                  <option value="sparkles">Sparkles</option>
                  <option value="bell">Bell</option>
                  <option value="gift">Gift</option>
                  <option value="shield">Shield</option>
                  <option value="flame">Flame</option>
                  <option value="info">Info</option>
                </select>
                <input
                  type="text"
                  disabled={!canEditBroadcast}
                  value={globalConfig.broadcastBadgeText}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastBadgeText: e.target.value }))}
                  placeholder={L('شارة قصيرة (مثلاً: جديد)', 'Badge (ex: Nouveau)', 'Badge text (e.g. NEW)')}
                  className={inputClass}
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[10px] text-white/55 flex items-center gap-1">
                  <Languages className="w-3.5 h-3.5 text-sky-300" />
                  {L('لغة الإعلان:', 'Langue :', 'Broadcast Locale:')}
                </span>
                <div className="flex gap-1">
                  {(['ar', 'en', 'fr'] as const).map((lng) => (
                    <button
                      key={lng}
                      type="button"
                      onClick={() => setBLangTab(lng)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition ${
                        bLangTab === lng
                          ? 'bg-sky-500/25 border-sky-400/50 text-sky-100'
                          : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                      }`}
                    >
                      {lng.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                disabled={!canEditBroadcast}
                dir={bLangTab === 'ar' ? 'rtl' : 'ltr'}
                value={
                  bLangTab === 'ar'
                    ? globalConfig.broadcastTitleAr || globalConfig.broadcastTitle
                    : bLangTab === 'fr'
                      ? globalConfig.broadcastTitleFr
                      : globalConfig.broadcastTitleEn
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setGlobalConfig((c) => ({
                    ...c,
                    ...(bLangTab === 'ar'
                      ? { broadcastTitleAr: val, broadcastTitle: val }
                      : bLangTab === 'fr'
                        ? { broadcastTitleFr: val }
                        : { broadcastTitleEn: val }),
                  }));
                }}
                placeholder={L('عنوان الإعلان...', 'Titre...', 'Announcement title...')}
                className={inputClass}
              />

              <textarea
                rows={3}
                disabled={!canEditBroadcast}
                dir={bLangTab === 'ar' ? 'rtl' : 'ltr'}
                value={
                  bLangTab === 'ar'
                    ? globalConfig.broadcastBodyAr || globalConfig.broadcastBody
                    : bLangTab === 'fr'
                      ? globalConfig.broadcastBodyFr
                      : globalConfig.broadcastBodyEn
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setGlobalConfig((c) => ({
                    ...c,
                    ...(bLangTab === 'ar'
                      ? { broadcastBodyAr: val, broadcastBody: val }
                      : bLangTab === 'fr'
                        ? { broadcastBodyFr: val }
                        : { broadcastBodyEn: val }),
                  }));
                }}
                placeholder={L('نص الإعلان...', 'Message...', 'Announcement body...')}
                className={inputClass}
              />
            </div>

            {/* CTA, Scheduling & Audience Targeting */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
              <h4 className="text-xs font-black text-emerald-200 flex items-center gap-2">
                <Bell className="w-4 h-4" />
                {L('التفاعل والجدولة والاستهداف الدقيق', 'CTA, Planification & Ciblage', 'CTA, Scheduling & Targeting')}
              </h4>

              <div className="p-3 rounded-xl bg-slate-950/60 border border-white/10 space-y-2.5">
                <p className="text-[10px] font-bold text-white/65">{L('زر الإجراء التفاعلي (CTA):', 'Bouton CTA :', 'Interactive CTA Button:')}</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['none', L('بدون زر', 'Aucun', 'None')],
                      ['open_sheet', L('فتح قسم بالتطبيق', 'Ouvrir section', 'Open App Sheet')],
                      ['external_url', L('رابط خارجي', 'Lien externe', 'External URL')],
                    ] as [BroadcastCtaAction, string][]
                  ).map(([act, label]) => (
                    <button
                      key={act}
                      type="button"
                      disabled={!canEditBroadcast}
                      onClick={() => setGlobalConfig((c) => ({ ...c, broadcastCtaAction: act }))}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition ${
                        globalConfig.broadcastCtaAction === act
                          ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                          : 'bg-white/5 border-white/10 text-white/55'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {globalConfig.broadcastCtaAction !== 'none' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {globalConfig.broadcastCtaAction === 'open_sheet' ? (
                      <select
                        disabled={!canEditBroadcast}
                        value={globalConfig.broadcastCtaTarget}
                        onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastCtaTarget: e.target.value }))}
                        className={inputClass}
                      >
                        <option value="">{L('اختر القسم...', 'Choisir...', 'Select Sheet...')}</option>
                        <option value="updates">{L('مركز التحديثات', 'Mises à jour', 'Updates Center')}</option>
                        <option value="quran">{L('المصحف الشريف', 'Coran', 'Quran')}</option>
                        <option value="khatmah">{L('ورد الختمة', 'Khatmah', 'Khatmah')}</option>
                        <option value="hifz">{L('الحفظ والمراجعة', 'Hifz', 'Hifz Studio')}</option>
                        <option value="tajweed">{L('استوديو التجويد', 'Tajweed', 'Tajweed Studio')}</option>
                        <option value="majlis">{L('مجالس الختمة', 'Majlis', 'Majlis Rooms')}</option>
                        <option value="ai">{L('رفيق مِشكاة الذكي', 'Compagnon IA', 'AI Companion')}</option>
                        <option value="worship">{L('العبادات والأذكار', 'Adoration', 'Worship & Athkar')}</option>
                        <option value="qibla">{L('القبلة المعززة', 'Qibla', 'AR Qibla')}</option>
                        <option value="sunnah_manasik">{L('السنن والمناسك', 'Sunnah & Manasik', 'Sunnah & Manasik')}</option>
                        <option value="insights_legacy">{L('الإحصائيات والإرث', 'Statistiques', 'Insights & Legacy')}</option>
                        <option value="night">{L('الليالي المباركة والهجري', 'Calendrier Hijri', 'Night & Hijri')}</option>
                        <option value="google">{L('المزامنة السحابية', 'Synchro Google', 'Google Cloud Sync')}</option>
                        <option value="security">{L('خزنة الأمان', 'Coffre Sécurité', 'Security Vault')}</option>
                      </select>
                    ) : (
                      <input
                        type="url"
                        disabled={!canEditBroadcast}
                        value={globalConfig.broadcastCtaTarget}
                        onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastCtaTarget: e.target.value }))}
                        placeholder="https://..."
                        className={inputClass}
                        dir="ltr"
                      />
                    )}
                    <input
                      type="text"
                      disabled={!canEditBroadcast}
                      dir={bLangTab === 'ar' ? 'rtl' : 'ltr'}
                      value={
                        bLangTab === 'ar'
                          ? globalConfig.broadcastCtaLabelAr
                          : bLangTab === 'fr'
                            ? globalConfig.broadcastCtaLabelFr
                            : globalConfig.broadcastCtaLabelEn
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        setGlobalConfig((c) => ({
                          ...c,
                          ...(bLangTab === 'ar'
                            ? { broadcastCtaLabelAr: val }
                            : bLangTab === 'fr'
                              ? { broadcastCtaLabelFr: val }
                              : { broadcastCtaLabelEn: val }),
                        }));
                      }}
                      placeholder={L(`نص الزر (${bLangTab.toUpperCase()})...`, `Texte bouton (${bLangTab.toUpperCase()})...`, `Button label (${bLangTab.toUpperCase()})...`)}
                      className={inputClass}
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">{L('بدء النشر (اختياري)', 'Début', 'Start At')}</label>
                  <input
                    type="datetime-local"
                    disabled={!canEditBroadcast}
                    value={toLocalDatetimeValue(globalConfig.broadcastStartAt)}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({ ...c, broadcastStartAt: fromLocalDatetimeValue(e.target.value) }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">{L('انتهاء الصلاحية (اختياري)', 'Expiration', 'Expires At')}</label>
                  <input
                    type="datetime-local"
                    disabled={!canEditBroadcast}
                    value={toLocalDatetimeValue(globalConfig.broadcastExpiresAt)}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({ ...c, broadcastExpiresAt: fromLocalDatetimeValue(e.target.value) }))
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-white/10 text-[11px] text-white/85">
                  <span>{L('قابل للإغلاق', 'Fermable', 'Dismissible')}</span>
                  <GlassToggle
                    checked={globalConfig.broadcastDismissible}
                    disabled={!canEditBroadcast}
                    accent="sky"
                    onChange={(next) => setGlobalConfig((c) => ({ ...c, broadcastDismissible: next }))}
                  />
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-white/10 text-[11px] text-white/85">
                  <span>{L('يتطلب تأكيد القراءة', 'Confirmation', 'Require Ack')}</span>
                  <GlassToggle
                    checked={globalConfig.broadcastRequireAcknowledge}
                    disabled={!canEditBroadcast}
                    accent="rose"
                    onChange={(next) => setGlobalConfig((c) => ({ ...c, broadcastRequireAcknowledge: next }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <select
                  disabled={!canEditBroadcast}
                  value={globalConfig.broadcastTargetAudience}
                  onChange={(e) =>
                    setGlobalConfig((c) => ({ ...c, broadcastTargetAudience: e.target.value as BroadcastAudience }))
                  }
                  className={inputClass}
                >
                  <option value="all">{L('الجمهور: جميع المستخدمين', 'Audience : Tous', 'Audience: All Users')}</option>
                  <option value="authenticated">{L('المسجلين بحساب Google فقط', 'Connectés uniquement', 'Authenticated Only')}</option>
                  <option value="guests">{L('الضيوف / غير المسجلين فقط', 'Invités uniquement', 'Guests Only')}</option>
                  <option value="admins_only">{L('المدراء فقط (تجريبي)', 'Admins uniquement', 'Admins Only (Test)')}</option>
                </select>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    {(['web', 'android', 'ios'] as const).map((plat) => (
                      <button
                        key={plat}
                        type="button"
                        disabled={!canEditBroadcast}
                        onClick={() => togglePlatform('broadcastTargetPlatforms', plat)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border uppercase ${
                          (globalConfig.broadcastTargetPlatforms || []).includes(plat)
                            ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                            : 'bg-white/5 border-white/10 text-white/50'
                        }`}
                      >
                        {plat}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    {(['ar', 'en', 'fr'] as const).map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        disabled={!canEditBroadcast}
                        onClick={() => toggleLocale(loc)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border uppercase ${
                          (globalConfig.broadcastTargetLocales || []).includes(loc)
                            ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100'
                            : 'bg-white/5 border-white/10 text-white/50'
                        }`}
                      >
                        {loc}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: VERSION GATE & FEATURE FLAGS */}
      {subTab === 'flags' && (
        <div className="space-y-4">
          <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5">
            <h4 className="text-xs font-black text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              {L('بوابة الإصدار الأدنى (Minimum Version Gate)', 'Version minimale requise', 'Minimum App Version Gate')}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] text-white/60 mb-1">
                  {L('الحد الأدنى للإصدار', 'Version min.', 'Min Version')}
                </label>
                <input
                  type="text"
                  disabled={!canManageConfig}
                  dir="ltr"
                  value={globalConfig.minAppVersion}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, minAppVersion: e.target.value }))}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-white/60 mb-1">
                  {L('سياسة التحديث', 'Politique', 'Enforcement Mode')}
                </label>
                <select
                  disabled={!canManageConfig}
                  value={globalConfig.minVersionEnforceMode}
                  onChange={(e) =>
                    setGlobalConfig((c) => ({ ...c, minVersionEnforceMode: e.target.value as MinVersionEnforceMode }))
                  }
                  className={inputClass}
                >
                  <option value="off">{L('معطّل', 'Désactivé', 'Off')}</option>
                  <option value="soft_nudge">{L('تنبيه لطيف (Soft Nudge)', 'Rappel doux', 'Soft Nudge Banner')}</option>
                  <option value="hard_block">{L('حظر إجباري (Hard Block)', 'Blocage strict', 'Hard Update Gate')}</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-white/60 mb-1">
                  {L('رابط التحديث (اختياري)', 'URL mise à jour', 'Update URL (optional)')}
                </label>
                <input
                  type="url"
                  disabled={!canManageConfig}
                  value={globalConfig.minVersionUpdateUrl}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, minVersionUpdateUrl: e.target.value }))}
                  placeholder="https://..."
                  className={inputClass}
                  dir="ltr"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
            <h4 className="text-xs font-black text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300" />
              {L('مفاتيح الميزات عن بُعد (Feature Flags)', 'Feature Flags', 'Remote Feature Flags')}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(
                [
                  ['aiCompanionEnabled', L('رفيق الذكاء الاصطناعي (Gemini)', 'Compagnon IA', 'AI Companion (Gemini)'), L('تفعيل محادثة الذكاء الاصطناعي وتفسير الآيات.', 'Chat IA Gemini actif.', 'Gemini AI chat & Tafsir assistant.')],
                  ['liveTajweedEnabled', L('التجويد الصوتي المباشر', 'Tajweed Live', 'Live Tajweed Studio'), L('تفعيل تحليل التلاوة الصوتي المباشر.', 'Analyse vocale Tajweed.', 'Real-time voice Tajweed analyzer.')],
                  ['majlisRoomsEnabled', L('مجالس الختمة الجماعية', 'Salons Majlis', 'Majlis Khatmah Rooms'), L('السماح بإنشاء والانضمام لمجالس الختمة.', 'Cercles Majlis en direct.', 'Collaborative Khatmah rooms.')],
                  ['cloudVaultEnabled', L('الخزنة المشفرة السحابية', 'Coffre Cloud', 'Cloud Encrypted Vault'), L('السماح برفع واستعادة النسخ المشفرة.', 'Sauvegarde chiffrée AES.', 'AES-GCM-256 encrypted cloud vault.')],
                  ['autoUpdatesEnabled', L('التحديثات الحية التلقائية', 'Mises à jour Live', 'Live App Updates'), L('فحص وتنبيه التحديثات الجديدة تلقائياً.', 'Vérification auto des Maj.', 'Automatic release update checks.')],
                ] as const
              ).map(([key, label, desc]) => (
                <div
                  key={key}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition ${
                    globalConfig.featureFlags[key]
                      ? 'bg-emerald-500/[0.07] border-emerald-400/30'
                      : 'bg-slate-950/60 border-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{label}</p>
                    <p className="text-[10px] text-white/50 truncate mt-0.5">{desc}</p>
                  </div>
                  <GlassToggle
                    checked={globalConfig.featureFlags[key]}
                    disabled={!canManageConfig}
                    accent="emerald"
                    onChange={(next) =>
                      setGlobalConfig((c) => ({
                        ...c,
                        featureFlags: {
                          ...c.featureFlags,
                          [key]: next,
                        },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: SNAPSHOTS, ROLLBACK, DIFF & JSON BACKUP */}
      {subTab === 'snapshots' && (
        <div className="space-y-4">
          {/* Live Draft vs Published Diff */}
          <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-black text-amber-200 flex items-center gap-2">
                <GitCompare className="w-4 h-4" />
                {L('مقارنة التعديلات قبل النشر (Draft Diff)', 'Diff avant publication', 'Pending Draft vs Live Config Diff')}
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(globalConfig, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `mishkah-admin-config-${Date.now()}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-[11px] font-bold text-sky-100"
                >
                  <Download className="w-3.5 h-3.5" />
                  {L('تصدير JSON', 'Exporter JSON', 'Export Config')}
                </button>
                {canManageConfig && (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-[11px] font-bold text-violet-100 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {L('استيراد JSON', 'Importer JSON', 'Import Config')}
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          try {
                            const parsed = JSON.parse(String(reader.result || '{}')) as Partial<GlobalAdminConfig>;
                            setGlobalConfig(normalizeGlobalAdminConfig(parsed));
                            setJsonStatus(L('تم استيراد الإعدادات إلى المسودة بنجاح ✓ (اضغط نشر لتطبيقها)', 'Config importée dans le brouillon ✓', 'Config imported to draft ✓ — click Publish to apply.'));
                          } catch {
                            setJsonStatus(L('ملف JSON غير صالح.', 'JSON invalide.', 'Invalid JSON config file.'));
                          }
                        };
                        reader.readAsText(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
            {jsonStatus && <p className="text-[11px] font-bold text-emerald-300">{jsonStatus}</p>}
            {(() => {
              const diffs = savedConfig ? computeConfigDiff(globalConfig, savedConfig) : [];
              if (diffs.length === 0) {
                return (
                  <p className="text-xs text-white/55">
                    {L('المسودة متطابقة تماماً مع النسخة المنشورة سحابياً.', 'Aucune différence avec la version publiée.', 'Draft matches live published configuration.')}
                  </p>
                );
              }
              return (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {diffs.map((d) => (
                    <div
                      key={d.key}
                      className="rounded-xl p-2.5 bg-slate-950/70 border border-amber-300/20 text-[11px] space-y-1"
                    >
                      <span className="font-mono font-black text-amber-200">{d.key}</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[10px]">
                        <div className="px-2 py-1 rounded bg-rose-500/10 text-rose-200 truncate">- {d.before}</div>
                        <div className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-200 truncate">+ {d.after}</div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          {/* Save Cloud Snapshot */}
          <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
            <h4 className="text-xs font-black text-emerald-200 flex items-center gap-2">
              <History className="w-4 h-4" />
              {L('نقاط الاستعادة السحابية (Config Snapshots & Rollback)', 'Points de restauration', 'Cloud Config Snapshots & Instant Rollback')}
            </h4>
            {canManageConfig && onSaveSnapshot && (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  maxLength={120}
                  value={snapshotLabel}
                  onChange={(e) => setSnapshotLabel(e.target.value)}
                  placeholder={L('اسم النسخة (مثلاً: قبل صيانة رمضان)...', 'Nom du snapshot...', 'Snapshot label (e.g. Pre-Ramadan stable)...')}
                  className={inputClass}
                />
                <button
                  type="button"
                  disabled={snapshotBusy || !snapshotLabel.trim()}
                  onClick={async () => {
                    if (!snapshotLabel.trim()) return;
                    setSnapshotBusy(true);
                    try {
                      await onSaveSnapshot(snapshotLabel.trim());
                      setSnapshotLabel('');
                    } finally {
                      setSnapshotBusy(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-bold text-emerald-100 whitespace-nowrap disabled:opacity-40"
                >
                  {snapshotBusy ? L('جاري الحفظ...', 'Sauvegarde...', 'Saving...') : L('حفظ نقطة استعادة', 'Créer Snapshot', 'Save Snapshot')}
                </button>
              </div>
            )}

            {snapshots.length === 0 ? (
              <p className="text-xs text-white/55">
                {L('لا توجد نقاط استعادة محفوظة سحابياً بعد.', 'Aucun snapshot enregistré.', 'No cloud config snapshots saved yet.')}
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="rounded-xl p-3 bg-slate-950/65 border border-white/10 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{snap.label}</p>
                      <p className="text-[10px] text-white/50 truncate">
                        {new Date(snap.createdAt).toLocaleString()} • {snap.createdBy} • maint={String(snap.config.maintenanceMode)}, bc={String(snap.config.broadcastEnabled)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {canManageConfig && onRestoreSnapshot && (
                        <button
                          type="button"
                          onClick={() => onRestoreSnapshot(snap)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/35 text-[11px] font-bold text-amber-100"
                        >
                          <RotateCcw className="w-3 h-3" />
                          {L('استعادة للمسودة', 'Restaurer', 'Load Draft')}
                        </button>
                      )}
                      {canManageConfig && onDeleteSnapshot && (
                        <button
                          type="button"
                          onClick={() => void onDeleteSnapshot(snap.id)}
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200"
                          aria-label="Delete snapshot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Save / Publish Footer */}
      <div className="sticky bottom-0 z-10 -mx-3 sm:mx-0 px-3 sm:px-0 py-3 sm:py-0 sm:pt-3 bg-slate-950/90 sm:bg-transparent backdrop-blur-xl sm:backdrop-blur-none border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
        {configFeedback ? (
          <p
            className={`text-xs font-bold px-3 py-1.5 rounded-xl border text-center sm:text-start ${
              configFeedback.type === 'error'
                ? 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
            }`}
          >
            {configFeedback.text}
          </p>
        ) : (
          <span className="hidden sm:inline text-[11px] text-white/50">
            {canPublishCurrent
              ? L('التغييرات تُنشر فورياً لحظياً لجميع الأجهزة المتصلة.', 'Modifications publiées en temps réel.', 'Changes sync live in real time to all connected clients.')
              : L('وضع القراءة فقط — لا تملك صلاحية تعديل هذا القسم.', 'Mode lecture seule.', 'Read-only mode — elevated permission required.')}
          </span>
        )}
        <button
          type="button"
          onClick={onSave}
          disabled={configSaving || !canPublishCurrent}
          className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 text-slate-950 font-black text-xs hover:brightness-110 disabled:opacity-45 transition shadow-[0_8px_28px_rgba(251,191,36,0.22)] flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          {configSaving
            ? L('جاري النشر السحابي...', 'Publication...', 'Publishing...')
            : subTab === 'broadcast' && !canManageConfig
              ? L('نشر الإعلان سحابياً', 'Publier l’annonce', 'Publish Broadcast')
              : L('حفظ ونشر السياسات والإعدادات سحابياً', 'Publier la configuration', 'Publish Global Config')}
        </button>
      </div>
    </div>
  );
}
