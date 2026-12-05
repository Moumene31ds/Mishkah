'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Gift,
  Info,
  Layers,
  ListChecks,
  Megaphone,
  Palette,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import {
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

interface AdminPolicyBroadcastStudioProps {
  globalConfig: GlobalAdminConfig;
  setGlobalConfig: React.Dispatch<React.SetStateAction<GlobalAdminConfig>>;
  canManageConfig: boolean;
  configSaving: boolean;
  configMsg: string;
  onSave: () => void;
}

type StudioSubTab = 'maintenance' | 'broadcast' | 'flags';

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

export function AdminPolicyBroadcastStudio({
  globalConfig,
  setGlobalConfig,
  canManageConfig,
  configSaving,
  configMsg,
  onSave,
}: AdminPolicyBroadcastStudioProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en);

  const [subTab, setSubTab] = useState<StudioSubTab>('maintenance');
  const [langTab, setLangTab] = useState<'ar' | 'en' | 'fr'>('ar');
  const [bLangTab, setBLangTab] = useState<'ar' | 'en' | 'fr'>('ar');
  const [newWhitelistEmail, setNewWhitelistEmail] = useState('');
  const [newStepAr, setNewStepAr] = useState('');
  const [newStepEn, setNewStepEn] = useState('');
  const [showMaintPreview, setShowMaintPreview] = useState(false);
  const [showBroadcastPreview, setShowBroadcastPreview] = useState(true);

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
        maintenanceMessageAr: 'نقوم بتحديث سريع للخوادم وتحسين سرعة الاستجابة. سنعود خلال دقائق بإذن الله.',
        maintenanceMessageEn: 'We are performing a quick server optimization. Back in a few minutes.',
        maintenanceScheduledStartAt: null,
        maintenanceEstimatedEndAt: now + 15 * 60 * 1000,
        maintenanceShowCountdown: true,
        maintenanceProgressPercent: 45,
        maintenanceProgressLabelAr: 'تحسين قواعد البيانات...',
        maintenanceProgressLabelEn: 'Optimizing databases...',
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
        maintenanceMessageAr: 'نعمل حالياً على ترقية شاملة لمحرك التجويد والختمة السحابية.',
        maintenanceMessageEn: 'We are upgrading the Tajweed engine and cloud Khatmah infrastructure.',
        maintenanceEstimatedEndAt: now + 60 * 60 * 1000,
        maintenanceShowCountdown: true,
        maintenanceProgressPercent: 30,
        maintenanceProgressLabelAr: 'ترقية الخزنة السحابية...',
        maintenanceProgressLabelEn: 'Upgrading cloud vault...',
        maintenanceChecklist: [
          { id: 's1', labelAr: 'النسخ الاحتياطي المشفر', labelEn: 'Encrypted Backup', status: 'done' },
          { id: 's2', labelAr: 'تحديث خدمات المزامنة', labelEn: 'Sync Engine Upgrade', status: 'in_progress' },
          { id: 's3', labelAr: 'فحص الأمان النهائي', labelEn: 'Final Security Check', status: 'pending' },
        ],
      }));
      return;
    }
    // emergency
    setGlobalConfig((c) => ({
      ...c,
      maintenanceMode: true,
      maintenanceModeType: 'full_lock',
      maintenanceTheme: 'crimson_emergency',
      maintenanceIcon: 'alert',
      maintenanceTitleAr: 'صيانة أمنية طارئة',
      maintenanceTitleEn: 'Emergency Security Maintenance',
      maintenanceMessageAr: 'تم إيقاف الوصول مؤقتاً لإجراء فحص أمني عاجل وحماية بيانات المستخدمين.',
      maintenanceMessageEn: 'Access is temporarily paused for urgent security hardening.',
      maintenanceEstimatedEndAt: now + 30 * 60 * 1000,
      maintenanceAllowOfflineBypass: true,
    }));
  };

  const applyBroadcastTemplate = (tpl: 'update' | 'celebration' | 'maint_warn' | 'security') => {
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
        broadcastBodyAr: 'يتضمن تحسينات في الأداء وميزات جديدة للختمة والتجويد.',
        broadcastBodyEn: 'Includes performance upgrades and new Khatmah & Tajweed features.',
        broadcastCtaAction: 'open_sheet',
        broadcastCtaTarget: 'updates',
        broadcastCtaLabelAr: 'عرض التحديث',
        broadcastCtaLabelEn: 'View Update',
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
        broadcastBodyAr: 'لا تنسَ وردك اليومي من القرآن الكريم والأذكار.',
        broadcastBodyEn: 'Remember your daily Quran Wird and Adhkar.',
        broadcastCtaAction: 'open_sheet',
        broadcastCtaTarget: 'quran',
        broadcastCtaLabelAr: 'افتح المصحف',
        broadcastCtaLabelEn: 'Open Quran',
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
        broadcastBodyAr: 'سيتم إجراء تحديث للخوادم خلال الساعات القادمة لمدة 15 دقيقة.',
        broadcastBodyEn: 'Brief 15-minute server maintenance scheduled soon.',
        broadcastCtaAction: 'none',
        broadcastDismissible: true,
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
        broadcastBodyAr: 'يرجى التأكد من تفعيل المزامنة السحابية وحفظ نسخة احتياطية.',
        broadcastBodyEn: 'Please ensure cloud sync and local backup are enabled.',
        broadcastRequireAcknowledge: true,
        broadcastDismissible: false,
      }));
    }
  };

  const addChecklistStep = () => {
    if (!newStepAr.trim() && !newStepEn.trim()) return;
    const item: MaintenanceChecklistItem = {
      id: `step-${Date.now()}`,
      labelAr: newStepAr.trim() || newStepEn.trim(),
      labelEn: newStepEn.trim() || newStepAr.trim(),
      status: 'pending',
    };
    setGlobalConfig((c) => ({
      ...c,
      maintenanceChecklist: [...(c.maintenanceChecklist || []), item],
    }));
    setNewStepAr('');
    setNewStepEn('');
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

  return (
    <div className="space-y-5">
      {/* Sub-navigation inside Studio */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex flex-wrap gap-1.5">
          {[
            {
              id: 'maintenance' as const,
              icon: Shield,
              label: L('استوديو سياسة الصيانة', 'Politique de Maintenance', 'Maintenance Policy Studio'),
              badge: globalConfig.maintenanceMode ? 'ON' : undefined,
            },
            {
              id: 'broadcast' as const,
              icon: Megaphone,
              label: L('استوديو نشر الإعلانات', 'Studio Annonces', 'Broadcast Studio'),
              badge: globalConfig.broadcastEnabled ? 'LIVE' : undefined,
            },
            {
              id: 'flags' as const,
              icon: Sliders,
              label: L('بوابة الإصدار والميزات', 'Version & Flags', 'Version Gate & Flags'),
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                  active
                    ? 'bg-amber-400/20 border-amber-300/60 text-amber-100'
                    : 'bg-white/[0.04] border-white/10 text-white/65 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-400/25 text-emerald-200 border border-emerald-400/40">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: MAINTENANCE POLICY STUDIO */}
      {subTab === 'maintenance' && (
        <div className="space-y-4">
          {/* Quick Presets + Master Toggle */}
          <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-white/70">
                {L('قوالب صيانة سريعة:', 'Préréglages :', 'Quick Presets:')}
              </span>
              <button
                type="button"
                onClick={() => applyMaintenancePreset('quick_15m')}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-300/30 text-[11px] font-bold text-amber-100"
              >
                {L('صيانة سريعة (15د)', 'Rapide 15m', 'Quick 15m')}
              </button>
              <button
                type="button"
                onClick={() => applyMaintenancePreset('major_1h')}
                className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-300/30 text-[11px] font-bold text-indigo-100"
              >
                {L('ترقية كبرى (1س)', 'Majeure 1h', 'Major 1h')}
              </button>
              <button
                type="button"
                onClick={() => applyMaintenancePreset('emergency')}
                className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-300/30 text-[11px] font-bold text-rose-100"
              >
                {L('طوارئ', 'Urgence', 'Emergency')}
              </button>
              <button
                type="button"
                onClick={() => applyMaintenancePreset('clear')}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white/80"
              >
                {L('إيقاف وإعادة ضبط', 'Réinitialiser', 'Reset / Off')}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowMaintPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-bold text-sky-100"
              >
                <Eye className="w-3.5 h-3.5" />
                {showMaintPreview ? L('إخفاء المعاينة', 'Masquer aperçu', 'Hide Preview') : L('معاينة حية', 'Aperçu live', 'Live Preview')}
              </button>
              <label className="inline-flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-400/35">
                <input
                  type="checkbox"
                  checked={globalConfig.maintenanceMode}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, maintenanceMode: e.target.checked }))}
                  className="accent-rose-500 w-4 h-4"
                />
                <span className="text-xs font-black text-rose-100">
                  {L('تفعيل الصيانة الآن', 'Activer maintenant', 'Maintenance ON')}
                </span>
              </label>
            </div>
          </div>

          {showMaintPreview && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                {L('معاينة حية لشاشة الصيانة كما ستظهر للمستخدم:', 'Aperçu en direct :', 'Live User-Facing Preview:')}
              </p>
              <MaintenanceGateOverlay
                config={globalConfig}
                isAdminUser={false}
                platform="web"
                offlineBypassAccepted={false}
                onAcceptOfflineBypass={() => {}}
                onRefreshStatus={() => {}}
                previewMode
                previewForceHardLock
              />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Mode, Theme, Icon & Content */}
            <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3.5">
              <h4 className="text-xs font-black text-amber-200 flex items-center gap-2">
                <Palette className="w-4 h-4" />
                {L('نمط الصيانة والمظهر والمحتوى', 'Mode, Thème & Contenu', 'Mode, Theme & Content')}
              </h4>

              {/* Mode Type */}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['full_lock', L('إغلاق كامل', 'Blocage total', 'Full Lock')],
                    ['graceful_countdown', L('عد تنازلي مسبق', 'Compte à rebours', 'Pre-Countdown')],
                    ['read_only_banner', L('شريط تنبيه فقط', 'Bannière lecture', 'Notice Banner')],
                  ] as [MaintenanceModeType, string][]
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setGlobalConfig((c) => ({ ...c, maintenanceModeType: m }))}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition ${
                      globalConfig.maintenanceModeType === m
                        ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                        : 'bg-white/5 border-white/10 text-white/60'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Theme & Icon */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">{L('السمة اللونية', 'Thème', 'Theme')}</label>
                  <select
                    value={globalConfig.maintenanceTheme}
                    onChange={(e) => setGlobalConfig((c) => ({ ...c, maintenanceTheme: e.target.value as MaintenanceTheme }))}
                    className="w-full rounded-xl bg-slate-900/90 border border-white/15 px-2.5 py-2 text-xs text-white"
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
                    value={globalConfig.maintenanceIcon}
                    onChange={(e) => setGlobalConfig((c) => ({ ...c, maintenanceIcon: e.target.value as MaintenanceIconType }))}
                    className="w-full rounded-xl bg-slate-900/90 border border-white/15 px-2.5 py-2 text-xs text-white"
                  >
                    <option value="shield">{L('درع الأمان (Shield)', 'Bouclier', 'Shield')}</option>
                    <option value="wrench">{L('أداة صيانة (Wrench)', 'Clé', 'Wrench')}</option>
                    <option value="sparkles">{L('تحديثات (Sparkles)', 'Étincelles', 'Sparkles')}</option>
                    <option value="clock">{L('ساعة (Clock)', 'Horloge', 'Clock')}</option>
                    <option value="alert">{L('تحذير (Alert)', 'Alerte', 'Alert')}</option>
                  </select>
                </div>
              </div>

              {/* Language Tabs for Title & Message */}
              <div className="flex gap-1.5 pt-1">
                {(['ar', 'en', 'fr'] as const).map((lng) => (
                  <button
                    key={lng}
                    type="button"
                    onClick={() => setLangTab(lng)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      langTab === lng ? 'bg-white/15 border-white/40 text-white' : 'bg-white/5 border-white/10 text-white/50'
                    }`}
                  >
                    {lng.toUpperCase()}
                  </button>
                ))}
              </div>

              <input
                type="text"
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
                className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
              />

              <textarea
                rows={3}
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
                className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
              />
            </div>

            {/* Scheduling & Countdown */}
            <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3.5">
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
                    value={toLocalDatetimeValue(globalConfig.maintenanceScheduledStartAt)}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({ ...c, maintenanceScheduledStartAt: fromLocalDatetimeValue(e.target.value) }))
                    }
                    className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">
                    {L('الانتهاء المتوقع (للعد التنازلي)', 'Fin estimée', 'Estimated End')}
                  </label>
                  <input
                    type="datetime-local"
                    value={toLocalDatetimeValue(globalConfig.maintenanceEstimatedEndAt)}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({ ...c, maintenanceEstimatedEndAt: fromLocalDatetimeValue(e.target.value) }))
                    }
                    className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[15, 30, 60, 180].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      setGlobalConfig((c) => ({
                        ...c,
                        maintenanceEstimatedEndAt: Date.now() + mins * 60 * 1000,
                      }))
                    }
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-bold text-white/80"
                  >
                    +{mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setGlobalConfig((c) => ({
                      ...c,
                      maintenanceScheduledStartAt: null,
                      maintenanceEstimatedEndAt: null,
                    }))
                  }
                  className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-[10px] font-bold text-rose-200"
                >
                  {L('مسح الأوقات', 'Effacer', 'Clear')}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                {[
                  ['maintenanceShowCountdown', L('عرض العد التنازلي', 'Afficher chrono', 'Show Countdown')],
                  ['maintenanceAutoDisableAtEnd', L('إنهاء تلقائي عند الموعد', 'Fin auto', 'Auto-End')],
                  ['maintenanceShowRefreshButton', L('زر فحص الحالة', 'Bouton actualiser', 'Refresh Button')],
                ].map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/60 border border-white/10 text-[11px] text-white/85 cursor-pointer"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(globalConfig[key as keyof GlobalAdminConfig])}
                      onChange={(e) => setGlobalConfig((c) => ({ ...c, [key]: e.target.checked }))}
                      className="accent-amber-400 w-3.5 h-3.5"
                    />
                  </label>
                ))}
              </div>

              {/* Support URL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <input
                  type="url"
                  value={globalConfig.maintenanceSupportUrl}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, maintenanceSupportUrl: e.target.value }))}
                  placeholder="https://status.example.com"
                  className="rounded-xl bg-slate-900/80 border border-white/15 px-3 py-1.5 text-xs text-white"
                  dir="ltr"
                />
                <input
                  type="text"
                  value={isAr ? globalConfig.maintenanceSupportLabelAr : globalConfig.maintenanceSupportLabelEn}
                  onChange={(e) =>
                    setGlobalConfig((c) => ({
                      ...c,
                      ...(isAr ? { maintenanceSupportLabelAr: e.target.value } : { maintenanceSupportLabelEn: e.target.value }),
                    }))
                  }
                  placeholder={L('نص زر الدعم...', 'Label support...', 'Support button label...')}
                  className="rounded-xl bg-slate-900/80 border border-white/15 px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            {/* Progress Bar & Live Checklist */}
            <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-emerald-200 flex items-center gap-2">
                  <ListChecks className="w-4 h-4" />
                  {L('شريط التقدم وقائمة المراحل الحية', 'Progression & Étapes', 'Progress Bar & Live Checklist')}
                </h4>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-white/75 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={globalConfig.maintenanceProgressPercent !== null}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({
                        ...c,
                        maintenanceProgressPercent: e.target.checked ? 50 : null,
                      }))
                    }
                    className="accent-emerald-400"
                  />
                  {L('تفعيل شريط التقدم', 'Barre progression', 'Progress Bar')}
                </label>
              </div>

              {globalConfig.maintenanceProgressPercent !== null && (
                <div className="space-y-2 p-3 rounded-xl bg-slate-900/60 border border-white/10">
                  <div className="flex items-center justify-between text-xs">
                    <input
                      type="text"
                      value={isAr ? globalConfig.maintenanceProgressLabelAr : globalConfig.maintenanceProgressLabelEn}
                      onChange={(e) =>
                        setGlobalConfig((c) => ({
                          ...c,
                          ...(isAr
                            ? { maintenanceProgressLabelAr: e.target.value }
                            : { maintenanceProgressLabelEn: e.target.value }),
                        }))
                      }
                      className="bg-transparent border-b border-white/15 text-xs text-white focus:outline-none w-2/3"
                    />
                    <span className="font-mono font-black text-emerald-300">
                      {globalConfig.maintenanceProgressPercent}%
                    </span>
                  </div>
                  <input
                    type="range"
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

              {/* Checklist Builder */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newStepAr}
                    onChange={(e) => setNewStepAr(e.target.value)}
                    placeholder={L('مرحلة جديدة (عربي)...', 'Étape (AR)...', 'Step (AR)...')}
                    className="flex-1 rounded-xl bg-slate-900/80 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={newStepEn}
                    onChange={(e) => setNewStepEn(e.target.value)}
                    placeholder="Step (EN)..."
                    className="flex-1 rounded-xl bg-slate-900/80 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={addChecklistStep}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 text-xs font-bold"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {(globalConfig.maintenanceChecklist || []).map((step) => (
                    <div
                      key={step.id}
                      className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-900/60 border border-white/10 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => cycleChecklistStatus(step.id)}
                        className="flex items-center gap-2 text-start flex-1 min-w-0"
                        title={L('انقر لتغيير الحالة', 'Cliquer pour changer', 'Click to cycle status')}
                      >
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            step.status === 'done'
                              ? 'bg-emerald-500/25 text-emerald-200'
                              : step.status === 'in_progress'
                                ? 'bg-amber-500/25 text-amber-200'
                                : 'bg-white/10 text-white/60'
                          }`}
                        >
                          {step.status}
                        </span>
                        <span className="truncate text-white/90">{isAr ? step.labelAr : step.labelEn}</span>
                      </button>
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
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Access Control, Platforms & VIP Whitelist */}
            <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3.5">
              <h4 className="text-xs font-black text-violet-200 flex items-center gap-2">
                <Users className="w-4 h-4" />
                {L('قواعد الاستثناء والمنصات المستهدفة', 'Exceptions & Plateformes', 'Bypass Rules & Target Platforms')}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  ['maintenanceAllowAdmins', L('استثناء المدراء', 'Admins exemptés', 'Allow Admins')],
                  ['maintenanceAllowAnonymous', L('استثناء الضيوف', 'Invités exemptés', 'Allow Guests')],
                  ['maintenanceAllowOfflineBypass', L('سماح بالوضع المحلي', 'Mode hors-ligne', 'Offline Bypass')],
                ].map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/60 border border-white/10 text-[11px] text-white/85 cursor-pointer"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(globalConfig[key as keyof GlobalAdminConfig])}
                      onChange={(e) => setGlobalConfig((c) => ({ ...c, [key]: e.target.checked }))}
                      className="accent-violet-400 w-3.5 h-3.5"
                    />
                  </label>
                ))}
              </div>

              {/* Platforms */}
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
                        onClick={() => togglePlatform('maintenanceTargetPlatforms', plat)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold border uppercase ${
                          active
                            ? 'bg-violet-500/25 border-violet-400 text-violet-100'
                            : 'bg-white/5 border-white/10 text-white/50'
                        }`}
                      >
                        {plat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* VIP Whitelist Emails */}
              <div className="space-y-2">
                <p className="text-[10px] text-white/60">
                  {L('قائمة البريد المستثناة (مختبري الجودة / VIP):', 'Emails autorisés (VIP/QA) :', 'Whitelisted Emails (VIP / QA):')}
                </p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={newWhitelistEmail}
                    onChange={(e) => setNewWhitelistEmail(e.target.value)}
                    placeholder="qa@example.com"
                    className="flex-1 rounded-xl bg-slate-900/80 border border-white/15 px-3 py-1.5 text-xs text-white"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={addWhitelistEmail}
                    className="px-3 py-1.5 rounded-xl bg-violet-500/20 border border-violet-400/40 text-xs font-bold text-violet-100"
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
          {/* Templates + Master Toggle */}
          <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-white/70">
                {L('قوالب إعلان جاهزة:', 'Modèles :', 'Templates:')}
              </span>
              <button
                type="button"
                onClick={() => applyBroadcastTemplate('update')}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-100"
              >
                {L('تحديث جديد', 'Mise à jour', 'New Update')}
              </button>
              <button
                type="button"
                onClick={() => applyBroadcastTemplate('celebration')}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-[11px] font-bold text-amber-100"
              >
                {L('تهنئة / موسمية', 'Célébration', 'Celebration')}
              </button>
              <button
                type="button"
                onClick={() => applyBroadcastTemplate('maint_warn')}
                className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-400/30 text-[11px] font-bold text-sky-100"
              >
                {L('تنبيه صيانة', 'Alerte maint.', 'Maint. Notice')}
              </button>
              <button
                type="button"
                onClick={() => applyBroadcastTemplate('security')}
                className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-[11px] font-bold text-rose-100"
              >
                {L('إلزامي / أمني', 'Critique', 'Critical Ack')}
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setGlobalConfig((c) => ({ ...c, broadcastId: `bc-${Date.now()}` }))
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white/85"
                title={L('يضمن إعادة ظهور الإعلان لمن أغلقه سابقاً', 'Réafficher à tous', 'Force re-show to all users')}
              >
                <RefreshCw className="w-3 h-3" />
                {L('معرّف جديد', 'Nouvel ID', 'New ID')}
              </button>
              <button
                type="button"
                onClick={() => setShowBroadcastPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-400/35 text-xs font-bold text-sky-100"
              >
                <Eye className="w-3.5 h-3.5" />
                {showBroadcastPreview ? L('إخفاء المعاينة', 'Masquer', 'Hide') : L('معاينة', 'Aperçu', 'Preview')}
              </button>
              <label className="inline-flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35">
                <input
                  type="checkbox"
                  checked={globalConfig.broadcastEnabled}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastEnabled: e.target.checked }))}
                  className="accent-emerald-400 w-4 h-4"
                />
                <span className="text-xs font-black text-emerald-100">
                  {L('نشر الإعلان', 'Publier', 'Publish')}
                </span>
              </label>
            </div>
          </div>

          {showBroadcastPreview && (
            <div className="rounded-2xl p-4 bg-black/30 border border-white/10 space-y-2">
              <p className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                {L('معاينة حية للإعلان:', 'Aperçu en direct :', 'Live Broadcast Preview:')}
                <span className="text-white/50 font-mono text-[10px]">({globalConfig.broadcastStyle})</span>
              </p>
              <GlobalBroadcastOverlay
                config={globalConfig}
                isAdminUser={true}
                isAuthenticated={true}
                platform="web"
                previewMode
              />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Style, Severity, Icon & Multilingual Content */}
            <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3.5">
              <h4 className="text-xs font-black text-sky-200 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                {L('نمط العرض والشدة والمحتوى', 'Style, Gravité & Contenu', 'Display Style, Severity & Content')}
              </h4>

              {/* 4 Display Styles */}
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
                    onClick={() => setGlobalConfig((c) => ({ ...c, broadcastStyle: st }))}
                    className={`py-1.5 px-2 rounded-xl text-[11px] font-bold border transition ${
                      globalConfig.broadcastStyle === st
                        ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                        : 'bg-white/5 border-white/10 text-white/60'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* 5 Severities */}
              <div className="grid grid-cols-5 gap-1.5">
                {(['info', 'success', 'warning', 'critical', 'celebration'] as BroadcastSeverity[]).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setGlobalConfig((c) => ({ ...c, broadcastSeverity: sev }))}
                    className={`py-1.5 rounded-xl text-[10px] font-black border uppercase transition ${
                      globalConfig.broadcastSeverity === sev
                        ? 'bg-amber-400/25 border-amber-300 text-amber-100'
                        : 'bg-white/5 border-white/10 text-white/55'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>

              {/* Icon & Badge */}
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={globalConfig.broadcastIcon}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastIcon: e.target.value as BroadcastIconType }))}
                  className="rounded-xl bg-slate-900/90 border border-white/15 px-2.5 py-2 text-xs text-white"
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
                  value={globalConfig.broadcastBadgeText}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastBadgeText: e.target.value }))}
                  placeholder={L('شارة قصيرة (مثلاً: جديد)', 'Badge (ex: Nouveau)', 'Badge text (e.g. NEW)')}
                  className="rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
                />
              </div>

              {/* Multilingual Content */}
              <div className="flex gap-1.5">
                {(['ar', 'en', 'fr'] as const).map((lng) => (
                  <button
                    key={lng}
                    type="button"
                    onClick={() => setBLangTab(lng)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      bLangTab === lng ? 'bg-white/15 border-white/40 text-white' : 'bg-white/5 border-white/10 text-white/50'
                    }`}
                  >
                    {lng.toUpperCase()}
                  </button>
                ))}
              </div>

              <input
                type="text"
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
                className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
              />

              <textarea
                rows={3}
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
                className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
              />
            </div>

            {/* CTA, Scheduling & Audience Targeting */}
            <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3.5">
              <h4 className="text-xs font-black text-emerald-200 flex items-center gap-2">
                <Bell className="w-4 h-4" />
                {L('التفاعل والجدولة والاستهداف الدقيق', 'CTA, Planification & Ciblage', 'CTA, Scheduling & Targeting')}
              </h4>

              {/* CTA Builder */}
              <div className="p-3 rounded-xl bg-slate-900/60 border border-white/10 space-y-2">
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
                      onClick={() => setGlobalConfig((c) => ({ ...c, broadcastCtaAction: act }))}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border ${
                        globalConfig.broadcastCtaAction === act
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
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
                        value={globalConfig.broadcastCtaTarget}
                        onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastCtaTarget: e.target.value }))}
                        className="rounded-xl bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="">{L('اختر القسم...', 'Choisir...', 'Select Sheet...')}</option>
                        <option value="updates">{L('مركز التحديثات', 'Mises à jour', 'Updates Center')}</option>
                        <option value="quran">{L('المصحف الشريف', 'Coran', 'Quran')}</option>
                        <option value="khatmah">{L('ورد الختمة', 'Khatmah', 'Khatmah')}</option>
                        <option value="hifz">{L('الحفظ والمراجعة', 'Hifz', 'Hifz')}</option>
                        <option value="ai">{L('رفيق مِشكاة الذكي', 'Compagnon IA', 'AI Companion')}</option>
                        <option value="worship">{L('العبادات والأذكار', 'Adoration', 'Worship')}</option>
                        <option value="qibla">{L('القبلة', 'Qibla', 'Qibla')}</option>
                      </select>
                    ) : (
                      <input
                        type="url"
                        value={globalConfig.broadcastCtaTarget}
                        onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastCtaTarget: e.target.value }))}
                        placeholder="https://..."
                        className="rounded-xl bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                        dir="ltr"
                      />
                    )}
                    <input
                      type="text"
                      value={isAr ? globalConfig.broadcastCtaLabelAr : globalConfig.broadcastCtaLabelEn}
                      onChange={(e) =>
                        setGlobalConfig((c) => ({
                          ...c,
                          ...(isAr ? { broadcastCtaLabelAr: e.target.value } : { broadcastCtaLabelEn: e.target.value }),
                        }))
                      }
                      placeholder={L('نص الزر...', 'Texte bouton...', 'Button label...')}
                      className="rounded-xl bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                )}
              </div>

              {/* Scheduling */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">{L('بدء النشر (اختياري)', 'Début', 'Start At')}</label>
                  <input
                    type="datetime-local"
                    value={toLocalDatetimeValue(globalConfig.broadcastStartAt)}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({ ...c, broadcastStartAt: fromLocalDatetimeValue(e.target.value) }))
                    }
                    className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/60 mb-1">{L('انتهاء الصلاحية (اختياري)', 'Expiration', 'Expires At')}</label>
                  <input
                    type="datetime-local"
                    value={toLocalDatetimeValue(globalConfig.broadcastExpiresAt)}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({ ...c, broadcastExpiresAt: fromLocalDatetimeValue(e.target.value) }))
                    }
                    className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>

              {/* Dismiss & Acknowledge */}
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 border border-white/10 text-[11px] text-white/85 cursor-pointer">
                  <span>{L('قابل للإغلاق', 'Fermable', 'Dismissible')}</span>
                  <input
                    type="checkbox"
                    checked={globalConfig.broadcastDismissible}
                    onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastDismissible: e.target.checked }))}
                    className="accent-sky-400"
                  />
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 border border-white/10 text-[11px] text-white/85 cursor-pointer">
                  <span>{L('يتطلب تأكيد القراءة', 'Confirmation requise', 'Require Ack')}</span>
                  <input
                    type="checkbox"
                    checked={globalConfig.broadcastRequireAcknowledge}
                    onChange={(e) => setGlobalConfig((c) => ({ ...c, broadcastRequireAcknowledge: e.target.checked }))}
                    className="accent-rose-400"
                  />
                </label>
              </div>

              {/* Audience, Platforms, Locales */}
              <div className="space-y-2">
                <select
                  value={globalConfig.broadcastTargetAudience}
                  onChange={(e) =>
                    setGlobalConfig((c) => ({ ...c, broadcastTargetAudience: e.target.value as BroadcastAudience }))
                  }
                  className="w-full rounded-xl bg-slate-900/90 border border-white/15 px-2.5 py-1.5 text-xs text-white"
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
                        onClick={() => togglePlatform('broadcastTargetPlatforms', plat)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border uppercase ${
                          (globalConfig.broadcastTargetPlatforms || []).includes(plat)
                            ? 'bg-sky-500/25 border-sky-400 text-sky-100'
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
                        onClick={() => toggleLocale(loc)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border uppercase ${
                          (globalConfig.broadcastTargetLocales || []).includes(loc)
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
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
          <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3.5">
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
                  value={globalConfig.minAppVersion}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, minAppVersion: e.target.value }))}
                  className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-white/60 mb-1">
                  {L('سياسة التحديث', 'Politique', 'Enforcement Mode')}
                </label>
                <select
                  value={globalConfig.minVersionEnforceMode}
                  onChange={(e) =>
                    setGlobalConfig((c) => ({ ...c, minVersionEnforceMode: e.target.value as MinVersionEnforceMode }))
                  }
                  className="w-full rounded-xl bg-slate-900/90 border border-white/15 px-3 py-2 text-xs text-white"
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
                  value={globalConfig.minVersionUpdateUrl}
                  onChange={(e) => setGlobalConfig((c) => ({ ...c, minVersionUpdateUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
                  dir="ltr"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3">
            <h4 className="text-xs font-black text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300" />
              {L('مفاتيح الميزات عن بُعد (Feature Flags)', 'Feature Flags', 'Remote Feature Flags')}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(
                [
                  ['aiCompanionEnabled', L('رفيق الذكاء الاصطناعي (Gemini)', 'Compagnon IA', 'AI Companion (Gemini)')],
                  ['liveTajweedEnabled', L('التجويد الصوتي المباشر', 'Tajweed Live', 'Live Tajweed Studio')],
                  ['majlisRoomsEnabled', L('مجالس الختمة الجماعية', 'Salons Majlis', 'Majlis Khatmah Rooms')],
                  ['cloudVaultEnabled', L('الخزنة المشفرة السحابية', 'Coffre Cloud', 'Cloud Encrypted Vault')],
                  ['autoUpdatesEnabled', L('التحديثات الحية التلقائية', 'Mises à jour Live', 'Live App Updates')],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-white/10 cursor-pointer hover:border-white/25"
                >
                  <span className="text-xs font-semibold text-white/90">{label}</span>
                  <input
                    type="checkbox"
                    checked={globalConfig.featureFlags[key]}
                    onChange={(e) =>
                      setGlobalConfig((c) => ({
                        ...c,
                        featureFlags: {
                          ...c.featureFlags,
                          [key]: e.target.checked,
                        },
                      }))
                    }
                    className="accent-emerald-400 w-4 h-4"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Save / Publish Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
        <p className="text-xs text-emerald-300 font-semibold">{configMsg}</p>
        <button
          type="button"
          onClick={onSave}
          disabled={configSaving || !canManageConfig}
          className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-xs hover:brightness-110 disabled:opacity-50 transition"
        >
          {configSaving
            ? L('جاري الحفظ...', 'Enregistrement...', 'Publishing...')
            : L('حفظ ونشر السياسات والإعدادات سحابياً', 'Publier la configuration', 'Publish Global Config')}
        </button>
      </div>
    </div>
  );
}
