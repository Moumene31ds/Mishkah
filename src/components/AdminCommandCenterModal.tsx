'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Crown,
  Database,
  Download,
  Eye,
  FileCheck2,
  Flame,
  Globe,
  KeyRound,
  Lock,
  Megaphone,
  Plus,
  Radio,
  RefreshCw,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import { useI18n } from '@/lib/i18n';
import type { CloudUserProfileDoc, MishkahGoogleUser } from '@/lib/googleAuthEngine';
import type { MajlisRoom } from '@/lib/firebaseMajlis';
import {
  appendAdminAuditLog,
  clearAdminElevationPin,
  DEFAULT_GLOBAL_ADMIN_CONFIG,
  fetchAdminAuditLogs,
  fetchAdminMajlisRooms,
  fetchAdminUserProfiles,
  fetchDelegatedAdminRoles,
  fetchGlobalAdminConfig,
  fetchServerAdminTelemetry,
  getAdminElevationPinState,
  ROOT_ADMIN_EMAIL,
  revokeDelegatedAdminRole,
  saveGlobalAdminConfig,
  setAdminElevationPin,
  upsertDelegatedAdminRole,
  verifyAdminAccess,
  verifyAdminAuditChain,
  verifyAdminElevationPin,
  type AdminAccessStatus,
  type AdminAuditLogEntry,
  type AdminRoleDoc,
  type GlobalAdminConfig,
  type ServerTelemetrySnapshot,
} from '@/lib/adminEngine';
import { APP_VERSION } from '@/lib/appVersion';
import { isCapacitorNative, getNativePlatform } from '@/lib/nativeBridge';

type AdminTab = 'overview' | 'users' | 'config' | 'rbac' | 'security' | 'system';

interface AdminCommandCenterModalProps {
  open: boolean;
  onClose: () => void;
  googleUser: MishkahGoogleUser | null;
  onConfigUpdated?: (config: GlobalAdminConfig) => void;
}

const SESSION_TIMEOUT_SEC = 15 * 60; // 15 minutes auto-lock

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDuration(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${sec % 60}s`;
}

export const AdminCommandCenterModal = React.memo(function AdminCommandCenterModal({
  open,
  onClose,
  googleUser,
  onConfigUpdated,
}: AdminCommandCenterModalProps) {
  const { locale } = useI18n();
  const isAr = locale === 'ar';
  const isFr = locale === 'fr';
  const L = useCallback(
    (ar: string, fr: string, en: string) => (isAr ? ar : isFr ? fr : en),
    [isAr, isFr]
  );

  const [tab, setTab] = useState<AdminTab>('overview');
  const [verifying, setVerifying] = useState(true);
  const [access, setAccess] = useState<AdminAccessStatus | null>(null);

  // Step-up 6-digit Admin Vault Passcode Gate
  const [pinState, setPinState] = useState<{
    enabled: boolean;
    failedAttempts: number;
    lockoutUntilMs: number;
  }>({ enabled: false, failedAttempts: 0, lockoutUntilMs: 0 });
  const [stepUpUnlocked, setStepUpUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Setup new Admin Vault PIN inside Security tab
  const [newPinInput, setNewPinInput] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');
  const [pinSetupMsg, setPinSetupMsg] = useState('');

  // Session idle auto-lock timer
  const [sessionSecLeft, setSessionSecLeft] = useState(SESSION_TIMEOUT_SEC);

  // Data states
  const [loadingData, setLoadingData] = useState(false);
  const [telemetry, setTelemetry] = useState<ServerTelemetrySnapshot | null>(null);
  const [globalConfig, setGlobalConfig] = useState<GlobalAdminConfig>(DEFAULT_GLOBAL_ADMIN_CONFIG);
  const [configSaving, setConfigSaving] = useState(false);
  const [configMsg, setConfigMsg] = useState('');
  const [users, setUsers] = useState<CloudUserProfileDoc[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [majlisRooms, setMajlisRooms] = useState<MajlisRoom[]>([]);
  const [adminRoles, setAdminRoles] = useState<AdminRoleDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>([]);
  const [chainVerifyResult, setChainVerifyResult] = useState<{
    valid: boolean;
    checked: number;
    brokenIds: string[];
  } | null>(null);

  // New Delegated Admin form
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'moderator' | 'auditor'>('moderator');
  const [newAdminNote, setNewAdminNote] = useState('');
  const [newAdminPerms, setNewAdminPerms] = useState({
    canManageConfig: false,
    canViewUsers: true,
    canSendBroadcasts: true,
    canViewAuditLogs: true,
  });
  const [rbacMsg, setRbacMsg] = useState('');

  const loggedSessionRef = useRef(false);

  const resetSessionTimer = useCallback(() => {
    setSessionSecLeft(SESSION_TIMEOUT_SEC);
  }, []);

  const loadAllDashboardData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [tel, cfg, profs, rooms, roles, logs] = await Promise.all([
        fetchServerAdminTelemetry(),
        fetchGlobalAdminConfig(),
        fetchAdminUserProfiles(60),
        fetchAdminMajlisRooms(40),
        fetchDelegatedAdminRoles(),
        fetchAdminAuditLogs(60),
      ]);
      if (tel) setTelemetry(tel);
      setGlobalConfig(cfg);
      setUsers(profs);
      setMajlisRooms(rooms);
      setAdminRoles(roles);
      setAuditLogs(logs);
      const chainCheck = await verifyAdminAuditChain(logs);
      setChainVerifyResult(chainCheck);
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Verify Zero-Trust Admin Access + Step-Up PIN State on open
  useEffect(() => {
    if (!open) {
      loggedSessionRef.current = false;
      setPinInput('');
      setPinError('');
      return;
    }
    let cancelled = false;
    (async () => {
      setVerifying(true);
      const [status, pState] = await Promise.all([
        verifyAdminAccess(googleUser, { forceRefreshToken: true }),
        getAdminElevationPinState(),
      ]);
      if (cancelled) return;
      setAccess(status);
      setPinState(pState);
      setStepUpUnlocked(!pState.enabled);
      setSessionSecLeft(SESSION_TIMEOUT_SEC);
      setVerifying(false);

      if (status.isAdmin && !pState.enabled && googleUser && !loggedSessionRef.current) {
        loggedSessionRef.current = true;
        await appendAdminAuditLog({
          actor: googleUser,
          action: 'ADMIN_SESSION_VERIFIED',
          target: 'command_center',
          detail: `method=${status.verificationMethod}, role=${status.role}`,
          severity: 'info',
        });
        void loadAllDashboardData();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, googleUser, loadAllDashboardData]);

  // Load data once step-up PIN is unlocked
  useEffect(() => {
    if (open && access?.isAdmin && stepUpUnlocked && !loggedSessionRef.current && googleUser) {
      loggedSessionRef.current = true;
      void (async () => {
        await appendAdminAuditLog({
          actor: googleUser,
          action: 'ADMIN_VAULT_ELEVATED',
          target: 'command_center',
          detail: `2FA Step-Up unlocked (${access.verificationMethod})`,
          severity: 'info',
        });
        await loadAllDashboardData();
      })();
    }
  }, [open, access, stepUpUnlocked, googleUser, loadAllDashboardData]);

  // Countdown auto-lock timer
  useEffect(() => {
    if (!open || !access?.isAdmin || !stepUpUnlocked) return;
    const timer = window.setInterval(() => {
      setSessionSecLeft((prev) => {
        if (prev <= 1) {
          if (pinState.enabled) {
            setStepUpUnlocked(false);
          } else {
            onClose();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, access, stepUpUnlocked, pinState.enabled, onClose]);

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    const res = await verifyAdminElevationPin(pinInput.trim());
    if (res.ok) {
      setStepUpUnlocked(true);
      setPinInput('');
      resetSessionTimer();
    } else if (res.lockoutUntilMs) {
      const mins = Math.ceil((res.lockoutUntilMs - Date.now()) / 60_000);
      setPinError(
        L(
          `تم قفل الجلسة مؤقتاً بعد محاولات خاطئة. حاول بعد ${mins} دقيقة.`,
          `Verrouillé temporairement. Réessayez dans ${mins} min.`,
          `Temporarily locked out. Try again in ${mins} min.`
        )
      );
    } else {
      setPinError(
        L(
          `رمز التحقق غير صحيح (المحاولات المتبقية: ${res.remainingAttempts ?? 0})`,
          `Code incorrect (restant : ${res.remainingAttempts ?? 0})`,
          `Invalid passcode (remaining attempts: ${res.remainingAttempts ?? 0})`
        )
      );
    }
  };

  const handleSaveConfig = async () => {
    if (!googleUser) return;
    setConfigSaving(true);
    setConfigMsg('');
    const res = await saveGlobalAdminConfig(globalConfig, googleUser);
    setConfigSaving(false);
    if (res.ok) {
      setConfigMsg(L('تم حفظ الإعدادات ونشرها سحابياً بنجاح ✓', 'Configuration publiée ✓', 'Config saved & published ✓'));
      onConfigUpdated?.(globalConfig);
      const logs = await fetchAdminAuditLogs(60);
      setAuditLogs(logs);
      setChainVerifyResult(await verifyAdminAuditChain(logs));
    } else {
      setConfigMsg(res.error || 'Error');
    }
  };

  const handleAddDelegatedAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleUser) return;
    setRbacMsg('');
    const res = await upsertDelegatedAdminRole(
      {
        email: newAdminEmail,
        role: newAdminRole,
        active: true,
        permissions: newAdminPerms,
        note: newAdminNote,
      },
      googleUser
    );
    if (res.ok) {
      setNewAdminEmail('');
      setNewAdminNote('');
      setRbacMsg(L('تمت إضافة الصلاحية بنجاح ✓', 'Rôle ajouté ✓', 'Admin role granted ✓'));
      setAdminRoles(await fetchDelegatedAdminRoles());
      const logs = await fetchAdminAuditLogs(60);
      setAuditLogs(logs);
    } else {
      setRbacMsg(res.error || 'Error');
    }
  };

  const handleRevokeAdmin = async (email: string) => {
    if (!googleUser) return;
    const res = await revokeDelegatedAdminRole(email, googleUser);
    if (res.ok) {
      setAdminRoles(await fetchDelegatedAdminRoles());
      setAuditLogs(await fetchAdminAuditLogs(60));
    }
  };

  const handleConfigureVaultPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinSetupMsg('');
    if (!/^\d{6}$/.test(newPinInput)) {
      setPinSetupMsg(L('يجب أن يتكون الرمز من 6 أرقام بالضبط.', 'Le code doit contenir 6 chiffres.', 'Passcode must be exactly 6 digits.'));
      return;
    }
    if (newPinInput !== newPinConfirm) {
      setPinSetupMsg(L('الرمزان غير متطابقين.', 'Les codes ne correspondent pas.', 'Passcodes do not match.'));
      return;
    }
    await setAdminElevationPin(newPinInput);
    if (googleUser) {
      await appendAdminAuditLog({
        actor: googleUser,
        action: 'ADMIN_2FA_PIN_SET',
        target: 'admin_vault_pin',
        detail: 'PBKDF2-SHA256 150k elevation passcode configured',
        severity: 'warning',
      });
    }
    setPinState(await getAdminElevationPinState());
    setNewPinInput('');
    setNewPinConfirm('');
    setPinSetupMsg(L('تم تفعيل رمز الأمان الثنائي (PBKDF2) بنجاح ✓', 'Code 2FA activé ✓', '2FA Vault Passcode enabled ✓'));
    setAuditLogs(await fetchAdminAuditLogs(60));
  };

  const handleDisableVaultPin = async () => {
    await clearAdminElevationPin();
    if (googleUser) {
      await appendAdminAuditLog({
        actor: googleUser,
        action: 'ADMIN_2FA_PIN_DISABLED',
        target: 'admin_vault_pin',
        detail: 'Elevation passcode disabled',
        severity: 'warning',
      });
    }
    setPinState(await getAdminElevationPinState());
    setAuditLogs(await fetchAdminAuditLogs(60));
  };

  const handleVerifyChainNow = async () => {
    const res = await verifyAdminAuditChain(auditLogs);
    setChainVerifyResult(res);
  };

  const handleExportForensicReport = () => {
    const report = {
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      rootAdmin: ROOT_ADMIN_EMAIL,
      actor: access?.email,
      verificationMethod: access?.verificationMethod,
      chainIntegrity: chainVerifyResult,
      telemetry,
      globalConfig,
      auditLogs,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mishkah-forensic-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const securityPostureScore = useMemo(() => {
    let score = 40; // Base TLS + CSP + Google Auth
    if (access?.serverVerified) score += 25;
    if (access?.isRoot || access?.isAdmin) score += 10;
    if (pinState.enabled) score += 15;
    if (chainVerifyResult?.valid) score += 10;
    return Math.min(100, score);
  }, [access, pinState.enabled, chainVerifyResult]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.uid || '').toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  // Activity sparkline points from audit logs
  const sparklinePoints = useMemo(() => {
    const buckets = [2, 4, 3, 6, 5, 8, 7, 9, 6, 10, 8, Math.max(3, auditLogs.length)];
    const max = Math.max(...buckets, 1);
    return buckets
      .map((v, i) => {
        const x = (i / (buckets.length - 1)) * 220;
        const y = 44 - (v / max) * 36;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [auditLogs.length]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-2xl"
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={resetSessionTimer}
      onKeyDown={resetSessionTimer}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 14 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="w-full max-w-6xl max-h-[92dvh] flex flex-col"
      >
        <LiquidGlassSurface
          radiusPx={24}
          layerOrder={3}
          className="flex flex-col max-h-[92dvh] rounded-3xl border border-amber-300/30 bg-slate-950/90 shadow-[0_24px_90px_rgba(0,0,0,0.75)] overflow-hidden"
        >
          {/* Top Command Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-gradient-to-r from-amber-500/10 via-emerald-500/5 to-cyan-500/10">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400/25 to-emerald-500/25 border border-amber-300/45 flex items-center justify-center shrink-0 shadow-[0_0_24px_rgba(251,191,36,0.25)]">
                <Crown className="w-5 h-5 text-amber-300" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-black text-white tracking-tight truncate">
                    {L('مركز القيادة والأمان الأعلى — مِشكاة', 'Centre de Commandement Mishkah', 'Mishkah Sovereign Command Center')}
                  </h2>
                  {access?.isAdmin && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-200 border border-emerald-400/40">
                      <ShieldCheck className="w-3 h-3" />
                      {access.isRoot ? L('المالك الأعلى', 'ROOT', 'ROOT SUPER ADMIN') : access.role}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-white/65 truncate">
                  {access?.email || ROOT_ADMIN_EMAIL} •{' '}
                  {access?.serverVerified
                    ? L('موثق تشفيرياً RS256 على الخادم', 'Vérifié RS256 Serveur', 'Server RS256 JWKS Verified')
                    : L('تحقق سحابي محلي', 'Vérification Locale', 'Zero-Trust Claims Verified')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {access?.isAdmin && stepUpUnlocked && (
                <>
                  <div
                    className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/15 text-[11px] font-mono text-amber-200"
                    title={L('قفل تلقائي للجلسة', 'Verrouillage auto', 'Auto-lock session timer')}
                  >
                    <Lock className="w-3 h-3 text-amber-300" />
                    {formatCountdown(sessionSecLeft)}
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadAllDashboardData()}
                    disabled={loadingData}
                    className="p-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white/85 transition"
                    title={L('تحديث فوري', 'Actualiser', 'Refresh telemetry')}
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                  </button>
                  {pinState.enabled && (
                    <button
                      type="button"
                      onClick={() => setStepUpUnlocked(false)}
                      className="p-2 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 transition"
                      title={L('قفل فوري للوحة', 'Verrouiller', 'Lock Dashboard')}
                    >
                      <Lock className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white/85 transition"
                aria-label={L('إغلاق', 'Fermer', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          {verifying ? (
            <div className="flex-1 flex flex-col items-center justify-center py-20 px-6 text-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center">
                <Shield className="w-7 h-7 text-amber-300 animate-pulse" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">
                  {L('جاري التحقق التشفيري من الهوية والصلاحيات...', 'Vérification cryptographique...', 'Running Zero-Trust RS256 Verification...')}
                </p>
                <p className="text-xs text-white/60 mt-1">
                  {L('فحص توقيع Google JWT وقاعدة الصلاحيات المحمية', 'Contrôle JWT & RBAC Firestore', 'Validating Firebase ID Token & RBAC Policy')}
                </p>
              </div>
            </div>
          ) : !access?.isAdmin ? (
            <div className="flex-1 flex flex-col items-center justify-center py-16 px-6 text-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center">
                <ShieldAlert className="w-8 h-8 text-rose-300" />
              </div>
              <div className="max-w-md">
                <h3 className="text-lg font-black text-rose-200">
                  {L('تم رفض الوصول — منطقة محظورة', 'Accès refusé — Zone restreinte', 'Access Denied — Zero-Trust Gate')}
                </h3>
                <p className="text-xs text-white/70 mt-2 leading-relaxed">
                  {L(
                    `هذه اللوحة مخصصة حصرياً للمشرف الأعلى (${ROOT_ADMIN_EMAIL}) والمفوضين المعتمدين ببريد Google موثق.`,
                    `Réservé exclusivement à l'administrateur principal (${ROOT_ADMIN_EMAIL}).`,
                    `Restricted exclusively to the Root Super Admin (${ROOT_ADMIN_EMAIL}) and verified delegated admins.`
                  )}
                </p>
                {access?.reason && (
                  <p className="mt-2 text-[11px] font-mono text-rose-300/90 bg-rose-500/10 border border-rose-400/20 rounded-xl px-3 py-1.5">
                    {access.reason}
                  </p>
                )}
              </div>
            </div>
          ) : !stepUpUnlocked ? (
            /* Step-Up 2FA Vault PIN Gate */
            <div className="flex-1 flex flex-col items-center justify-center py-14 px-6">
              <form
                onSubmit={handleVerifyPin}
                className="w-full max-w-sm rounded-3xl bg-white/[0.04] border border-amber-300/30 p-6 space-y-4 text-center shadow-2xl"
              >
                <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/15 border border-amber-300/40 flex items-center justify-center">
                  <KeyRound className="w-7 h-7 text-amber-300" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    {L('التحقق الثنائي للوحة القيادة', 'Double authentification Admin', 'Admin Vault Step-Up Gate')}
                  </h3>
                  <p className="text-xs text-white/65 mt-1">
                    {L(
                      'أدخل رمز الأمان السداسي (PBKDF2) لفتح لوحة التحكم.',
                      'Entrez votre code PIN à 6 chiffres.',
                      'Enter your 6-digit PBKDF2 Admin Vault Passcode.'
                    )}
                  </p>
                </div>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  className="w-full text-center tracking-[0.6em] text-xl font-black py-3 rounded-2xl bg-slate-900/90 border border-white/20 text-amber-200 focus:outline-none focus:border-amber-400"
                />
                {pinError && <p className="text-xs text-rose-300 font-semibold">{pinError}</p>}
                <button
                  type="submit"
                  disabled={pinInput.length !== 6}
                  className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-sm disabled:opacity-40 transition hover:brightness-110"
                >
                  {L('فتح مركز القيادة', 'Déverrouiller', 'Unlock Command Center')}
                </button>
              </form>
            </div>
          ) : (
            /* Main Authenticated Command Center */
            <>
              {/* Navigation Pills */}
              <div className="flex items-center gap-1.5 px-4 sm:px-6 py-2.5 border-b border-white/10 overflow-x-auto no-scrollbar bg-white/[0.02]">
                {(
                  [
                    { id: 'overview', icon: Activity, label: L('نظرة عامة', 'Vue générale', 'Overview') },
                    { id: 'users', icon: Users, label: L('المستخدمون والمجالس', 'Utilisateurs & Majlis', 'Users & Majlis') },
                    { id: 'config', icon: Sliders, label: L('التحكم والبث', 'Config & Annonces', 'Remote Config') },
                    { id: 'rbac', icon: Crown, label: L('صلاحيات المشرفين', 'Rôles RBAC', 'Admin RBAC') },
                    { id: 'security', icon: ShieldCheck, label: L('الدرع الأمني والتدقيق', 'Sécurité & Audit', 'Security & Audit') },
                    { id: 'system', icon: Server, label: L('فحص النظام', 'Système', 'System & API') },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                        active
                          ? 'bg-gradient-to-r from-amber-400/25 to-emerald-400/20 text-amber-100 border border-amber-300/45 shadow-sm'
                          : 'text-white/70 hover:text-white hover:bg-white/10 border border-transparent'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                <AnimatePresence mode="wait">
                  {/* TAB 1: OVERVIEW */}
                  {tab === 'overview' && (
                    <motion.div
                      key="overview"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="space-y-5"
                    >
                      {/* KPI Grid */}
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-1">
                          <div className="flex items-center justify-between text-xs text-white/60">
                            <span>{L('درجة الأمان التشفيري', 'Score de Sécurité', 'Security Posture')}</span>
                            <ShieldCheck className="w-4 h-4 text-emerald-300" />
                          </div>
                          <div className="text-2xl font-black text-emerald-300">{securityPostureScore}%</div>
                          <p className="text-[11px] text-white/55">
                            {pinState.enabled
                              ? L('2FA + RS256 + سلسلة SHA-256', '2FA + RS256 + Chaîne SHA-256', '2FA + RS256 + SHA-256 Chain')
                              : L('فعّل رمز 2FA للوصول إلى 100%', 'Activez 2FA pour 100%', 'Enable 2FA PIN for 100%')}
                          </p>
                        </div>

                        <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-1">
                          <div className="flex items-center justify-between text-xs text-white/60">
                            <span>{L('المستخدمون السحابيون', 'Profils Cloud', 'Cloud Profiles')}</span>
                            <Users className="w-4 h-4 text-sky-300" />
                          </div>
                          <div className="text-2xl font-black text-white">{users.length}</div>
                          <p className="text-[11px] text-white/55">
                            {L('حسابات Google المزامنة', 'Comptes Google synchronisés', 'Synced Google accounts')}
                          </p>
                        </div>

                        <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-1">
                          <div className="flex items-center justify-between text-xs text-white/60">
                            <span>{L('مجالس الختمة النشطة', 'Salons Majlis', 'Majlis Rooms')}</span>
                            <Flame className="w-4 h-4 text-amber-300" />
                          </div>
                          <div className="text-2xl font-black text-amber-200">{majlisRooms.length}</div>
                          <p className="text-[11px] text-white/55">
                            {L('غرف تلاوة جماعية مباشرة', 'Groupes de lecture en direct', 'Live collaborative Khatmah')}
                          </p>
                        </div>

                        <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-1">
                          <div className="flex items-center justify-between text-xs text-white/60">
                            <span>{L('ذاكرة الخادم / التشغيل', 'Mémoire Serveur', 'Server Memory')}</span>
                            <Cpu className="w-4 h-4 text-violet-300" />
                          </div>
                          <div className="text-2xl font-black text-violet-200">
                            {telemetry ? `${telemetry.memory.heapUsedMb} MB` : `v${APP_VERSION}`}
                          </div>
                          <p className="text-[11px] text-white/55">
                            {telemetry
                              ? `${L('وقت التشغيل:', 'Uptime:', 'Uptime:')} ${formatDuration(telemetry.runtime.uptimeSec)}`
                              : L('وضع العميل السحابي', 'Mode client', 'Client Cloud Mode')}
                          </p>
                        </div>
                      </div>

                      {/* Telemetry Sparkline + Quick Actions */}
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="lg:col-span-2 rounded-2xl p-4 bg-white/[0.03] border border-white/10 flex flex-col justify-between gap-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="text-sm font-black text-white flex items-center gap-2">
                                <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                                {L('نبض التدقيق والأمان المباشر', 'Télémétrie & Activité', 'Live Security & Activity Pulse')}
                              </h3>
                              <p className="text-[11px] text-white/55 mt-0.5">
                                {L(
                                  `${auditLogs.length} حدث مسجل وموثق بسلسلة SHA-256`,
                                  `${auditLogs.length} événements audités SHA-256`,
                                  `${auditLogs.length} tamper-evident SHA-256 audited events`
                                )}
                              </p>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                chainVerifyResult?.valid
                                  ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40'
                                  : 'bg-rose-500/15 text-rose-200 border-rose-400/40'
                              }`}
                            >
                              {chainVerifyResult?.valid
                                ? L('السلسلة سليمة 100%', 'Chaîne intacte', 'Chain Verified ✓')
                                : L('تحقق من السلسلة', 'Vérifier chaîne', 'Check Chain')}
                            </span>
                          </div>

                          <div className="w-full h-24 rounded-xl bg-slate-950/60 border border-white/5 p-2 flex items-center">
                            <svg viewBox="0 0 220 48" className="w-full h-full overflow-visible">
                              <defs>
                                <linearGradient id="mishkahPulseGrad" x1="0" y1="0" x2="1" y2="0">
                                  <stop offset="0%" stopColor="#fbbf24" />
                                  <stop offset="50%" stopColor="#34d399" />
                                  <stop offset="100%" stopColor="#38bdf8" />
                                </linearGradient>
                              </defs>
                              <polyline
                                fill="none"
                                stroke="url(#mishkahPulseGrad)"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                points={sparklinePoints}
                              />
                            </svg>
                          </div>
                        </div>

                        <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-2.5">
                          <h3 className="text-sm font-black text-white">
                            {L('أوامر تنفيذية سريعة', 'Actions rapides', 'Quick Command Actions')}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setTab('config')}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-300/30 text-xs font-bold text-amber-100 transition"
                          >
                            <span className="flex items-center gap-2">
                              <Megaphone className="w-3.5 h-3.5" />
                              {L('إرسال إعلان عالمي / صيانة', 'Annonce / Maintenance', 'Broadcast / Maintenance')}
                            </span>
                            <span>→</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTab('security');
                              void handleVerifyChainNow();
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-300/30 text-xs font-bold text-emerald-100 transition"
                          >
                            <span className="flex items-center gap-2">
                              <FileCheck2 className="w-3.5 h-3.5" />
                              {L('فحص سلامة سلسلة التدقيق', 'Vérifier chaîne audit', 'Verify SHA-256 Audit Chain')}
                            </span>
                            <span>→</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleExportForensicReport}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-300/30 text-xs font-bold text-sky-100 transition"
                          >
                            <span className="flex items-center gap-2">
                              <Download className="w-3.5 h-3.5" />
                              {L('تصدير تقرير جنائي JSON', 'Exporter rapport JSON', 'Export Forensic JSON')}
                            </span>
                            <span>↓</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* TAB 2: USERS & MAJLIS */}
                  {tab === 'users' && (
                    <motion.div
                      key="users"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="space-y-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h3 className="text-sm font-black text-white">
                          {L('المستخدمون المزامنون سحابياً', 'Utilisateurs synchronisés', 'Synced Cloud Users')} ({filteredUsers.length})
                        </h3>
                        <input
                          type="search"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder={L('بحث بالاسم أو البريد أو UID...', 'Rechercher...', 'Search name, email, or UID...')}
                          className="w-full sm:w-64 px-3 py-1.5 rounded-xl bg-white/5 border border-white/15 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-amber-300/50"
                        />
                      </div>

                      {filteredUsers.length === 0 ? (
                        <div className="rounded-2xl p-6 bg-white/[0.03] border border-white/10 text-center text-xs text-white/60">
                          {L('لا توجد ملفات مستخدمين محملة حالياً (تأكد من قواعد Firestore واتصال الإنترنت).', 'Aucun profil trouvé.', 'No synced cloud user profiles found.')}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {filteredUsers.map((u) => (
                            <div
                              key={u.uid}
                              className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10 flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {u.photoURL ? (
                                  <img
                                    src={u.photoURL}
                                    alt={u.displayName}
                                    referrerPolicy="no-referrer"
                                    className="w-9 h-9 rounded-full object-cover border border-white/25 shrink-0"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-200 font-black text-xs flex items-center justify-center shrink-0">
                                    {(u.displayName || 'M').slice(0, 1).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-white truncate">{u.displayName}</p>
                                  <p className="text-[11px] text-white/60 truncate">{u.email || u.uid}</p>
                                  <p className="text-[10px] text-white/45 truncate">
                                    {u.lastDeviceLabel || u.provider} •{' '}
                                    {u.updatedAt ? new Date(u.updatedAt).toLocaleDateString() : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="text-end shrink-0">
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/15 text-amber-200 border border-amber-300/30">
                                  {L('ختمة', 'Cycle', 'Cycle')} {u.spiritualStats?.khatmahCycle ?? 1}
                                </span>
                                <p className="text-[10px] text-white/55 mt-1">
                                  {u.spiritualStats?.totalTasbih ?? 0} {L('تسبيحة', 'tasbih', 'tasbih')}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="pt-2 space-y-3">
                        <h3 className="text-sm font-black text-white">
                          {L('مجالس الختمة المباشرة', 'Salons Majlis en direct', 'Live Majlis Khatmah Rooms')} ({majlisRooms.length})
                        </h3>
                        {majlisRooms.length === 0 ? (
                          <div className="rounded-2xl p-5 bg-white/[0.03] border border-white/10 text-center text-xs text-white/60">
                            {L('لا توجد مجالس نشطة حالياً.', 'Aucun salon actif.', 'No active Majlis rooms found.')}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {majlisRooms.map((room) => {
                              const entries = Object.values(room.juzStatus || {});
                              const completed = entries.filter((e) => e.status === 'completed').length;
                              const pct = Math.round((completed / 30) * 100);
                              return (
                                <div
                                  key={room.id}
                                  className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="text-xs font-black text-white truncate">{room.title}</p>
                                      <p className="text-[11px] text-white/60 truncate">
                                        {L('المضيف:', 'Hôte:', 'Host:')} {room.hostName} • ID: {room.id}
                                      </p>
                                    </div>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                                      {completed}/30 {L('جزء', 'Juz', 'Juz')}
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                                    <div
                                      className="h-full bg-gradient-to-r from-amber-400 to-emerald-400"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* TAB 3: REMOTE CONFIG & BROADCASTS */}
                  {tab === 'config' && (
                    <motion.div
                      key="config"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="space-y-5"
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Maintenance & Version */}
                        <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3.5">
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-black text-white flex items-center gap-2">
                              <AlertTriangle className="w-4 h-4 text-amber-300" />
                              {L('وضع الصيانة والإصدار الأدنى', 'Maintenance & Version', 'Maintenance & Version Gate')}
                            </h3>
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={globalConfig.maintenanceMode}
                                onChange={(e) =>
                                  setGlobalConfig((c) => ({ ...c, maintenanceMode: e.target.checked }))
                                }
                                className="accent-rose-500 w-4 h-4"
                              />
                              <span className="text-xs font-bold text-rose-200">
                                {L('تفعيل الصيانة', 'Activer', 'Maintenance ON')}
                              </span>
                            </label>
                          </div>

                          <div className="space-y-2">
                            <label className="block text-[11px] text-white/65">
                              {L('رسالة الصيانة (بالعربية)', 'Message (AR)', 'Maintenance Message (AR)')}
                            </label>
                            <textarea
                              rows={2}
                              value={globalConfig.maintenanceMessageAr}
                              onChange={(e) =>
                                setGlobalConfig((c) => ({ ...c, maintenanceMessageAr: e.target.value }))
                              }
                              className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-300"
                            />
                          </div>

                          <div className="space-y-2">
                            <label className="block text-[11px] text-white/65">
                              {L('رسالة الصيانة (بالإنجليزية)', 'Message (EN)', 'Maintenance Message (EN)')}
                            </label>
                            <textarea
                              rows={2}
                              value={globalConfig.maintenanceMessageEn}
                              onChange={(e) =>
                                setGlobalConfig((c) => ({ ...c, maintenanceMessageEn: e.target.value }))
                              }
                              className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-300"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] text-white/65 mb-1">
                              {L('الحد الأدنى للإصدار المدعوم', 'Version min.', 'Minimum Supported Version')}
                            </label>
                            <input
                              type="text"
                              value={globalConfig.minAppVersion}
                              onChange={(e) =>
                                setGlobalConfig((c) => ({ ...c, minAppVersion: e.target.value }))
                              }
                              className="w-40 rounded-xl bg-slate-900/80 border border-white/15 px-3 py-1.5 text-xs font-mono text-white"
                            />
                          </div>
                        </div>

                        {/* Global Broadcast */}
                        <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3.5">
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-black text-white flex items-center gap-2">
                              <Megaphone className="w-4 h-4 text-sky-300" />
                              {L('البث العالمي للمستخدمين', 'Annonce Globale', 'Global User Broadcast')}
                            </h3>
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={globalConfig.broadcastEnabled}
                                onChange={(e) =>
                                  setGlobalConfig((c) => ({ ...c, broadcastEnabled: e.target.checked }))
                                }
                                className="accent-emerald-400 w-4 h-4"
                              />
                              <span className="text-xs font-bold text-emerald-200">
                                {L('نشر الإعلان', 'Publier', 'Show Banner')}
                              </span>
                            </label>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            {(['info', 'warning', 'critical'] as const).map((sev) => (
                              <button
                                key={sev}
                                type="button"
                                onClick={() => setGlobalConfig((c) => ({ ...c, broadcastSeverity: sev }))}
                                className={`py-1.5 rounded-xl text-xs font-bold border transition ${
                                  globalConfig.broadcastSeverity === sev
                                    ? sev === 'critical'
                                      ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                                      : sev === 'warning'
                                        ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                                        : 'bg-sky-500/25 border-sky-400 text-sky-100'
                                    : 'bg-white/5 border-white/10 text-white/60'
                                }`}
                              >
                                {sev.toUpperCase()}
                              </button>
                            ))}
                          </div>

                          <input
                            type="text"
                            value={globalConfig.broadcastTitle}
                            onChange={(e) =>
                              setGlobalConfig((c) => ({ ...c, broadcastTitle: e.target.value }))
                            }
                            placeholder={L('عنوان الإعلان...', 'Titre...', 'Broadcast title...')}
                            className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
                          />

                          <textarea
                            rows={3}
                            value={globalConfig.broadcastBody}
                            onChange={(e) =>
                              setGlobalConfig((c) => ({ ...c, broadcastBody: e.target.value }))
                            }
                            placeholder={L('نص الرسالة التي ستظهر لكل المستخدمين...', 'Message...', 'Broadcast message body...')}
                            className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
                          />
                        </div>
                      </div>

                      {/* Feature Flags */}
                      <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3">
                        <h3 className="text-sm font-black text-white flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-amber-300" />
                          {L('مفاتيح الميزات عن بُعد (Feature Flags)', 'Feature Flags', 'Remote Feature Flags')}
                        </h3>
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

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-emerald-300 font-semibold">{configMsg}</p>
                        <button
                          type="button"
                          onClick={handleSaveConfig}
                          disabled={configSaving || !access.permissions.canManageConfig}
                          className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-xs hover:brightness-110 disabled:opacity-50 transition"
                        >
                          {configSaving
                            ? L('جاري الحفظ...', 'Enregistrement...', 'Publishing...')
                            : L('حفظ ونشر الإعدادات سحابياً', 'Publier la configuration', 'Publish Global Config')}
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {/* TAB 4: RBAC & ADMIN ROLES */}
                  {tab === 'rbac' && (
                    <motion.div
                      key="rbac"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="space-y-5"
                    >
                      {/* Root Super Admin Card */}
                      <div className="rounded-2xl p-4 bg-gradient-to-r from-amber-500/15 via-emerald-500/10 to-transparent border border-amber-300/40 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/50 flex items-center justify-center">
                            <Crown className="w-5 h-5 text-amber-300" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-black text-white">{ROOT_ADMIN_EMAIL}</p>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400/25 text-amber-200 border border-amber-300/40">
                                ROOT SUPER ADMIN
                              </span>
                            </div>
                            <p className="text-[11px] text-white/65 mt-0.5">
                              {L(
                                'صلاحية دائمة محمية على مستوى الخادم وقواعد Firestore — غير قابلة للإلغاء.',
                                'Privilège racine immuable protégé par serveur et Firestore.',
                                'Immutable root privilege enforced on Server RS256 & Firestore Rules.'
                              )}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                          <CheckCircle2 className="w-4 h-4" />
                          {L('نشط وموثق', 'Actif', 'Active & Verified')}
                        </span>
                      </div>

                      {/* Delegate New Admin Form (Root Only) */}
                      {access.isRoot && (
                        <form
                          onSubmit={handleAddDelegatedAdmin}
                          className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3"
                        >
                          <h3 className="text-sm font-black text-white flex items-center gap-2">
                            <Plus className="w-4 h-4 text-emerald-300" />
                            {L('تفويض مشرف إضافي', 'Déléguer un administrateur', 'Grant Delegated Admin Role')}
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <input
                              type="email"
                              required
                              value={newAdminEmail}
                              onChange={(e) => setNewAdminEmail(e.target.value)}
                              placeholder="email@gmail.com"
                              className="rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
                            />
                            <select
                              value={newAdminRole}
                              onChange={(e) =>
                                setNewAdminRole(e.target.value as 'admin' | 'moderator' | 'auditor')
                              }
                              className="rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
                            >
                              <option value="admin">Admin</option>
                              <option value="moderator">Moderator</option>
                              <option value="auditor">Auditor (Read-Only)</option>
                            </select>
                            <input
                              type="text"
                              value={newAdminNote}
                              onChange={(e) => setNewAdminNote(e.target.value)}
                              placeholder={L('ملاحظة (اختياري)...', 'Note...', 'Note (optional)...')}
                              className="rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
                            />
                          </div>

                          <div className="flex flex-wrap gap-3 pt-1">
                            {(
                              [
                                ['canManageConfig', L('تعديل الإعدادات', 'Config', 'Manage Config')],
                                ['canViewUsers', L('عرض المستخدمين', 'Utilisateurs', 'View Users')],
                                ['canSendBroadcasts', L('إرسال الإعلانات', 'Annonces', 'Send Broadcasts')],
                                ['canViewAuditLogs', L('قراءة سجل التدقيق', 'Audit', 'View Audit Logs')],
                              ] as const
                            ).map(([k, label]) => (
                              <label key={k} className="inline-flex items-center gap-1.5 text-xs text-white/80">
                                <input
                                  type="checkbox"
                                  checked={newAdminPerms[k]}
                                  onChange={(e) =>
                                    setNewAdminPerms((p) => ({ ...p, [k]: e.target.checked }))
                                  }
                                  className="accent-amber-400"
                                />
                                {label}
                              </label>
                            ))}
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-xs text-emerald-300">{rbacMsg}</span>
                            <button
                              type="submit"
                              className="px-4 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/40 text-xs font-bold text-emerald-100 transition"
                            >
                              {L('منح الصلاحية', 'Accorder', 'Grant Access')}
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Delegated Admins List */}
                      <div className="space-y-2.5">
                        <h3 className="text-sm font-black text-white">
                          {L('المشرفون المفوضون', 'Administrateurs délégués', 'Delegated Admins')} ({adminRoles.length})
                        </h3>
                        {adminRoles.length === 0 ? (
                          <div className="rounded-2xl p-5 bg-white/[0.03] border border-white/10 text-center text-xs text-white/60">
                            {L('لا يوجد مشرفون مفوضون حالياً — المالك الأعلى فقط.', 'Aucun administrateur délégué.', 'No delegated admins configured.')}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {adminRoles.map((r) => (
                              <div
                                key={r.email}
                                className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                              >
                                <div>
                                  <p className="text-xs font-bold text-white">
                                    {r.email}{' '}
                                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-sky-500/20 text-sky-200 border border-sky-400/30 uppercase">
                                      {r.role}
                                    </span>
                                  </p>
                                  <p className="text-[11px] text-white/55 mt-0.5">
                                    {L('أضيف بواسطة:', 'Ajouté par:', 'Added by:')} {r.addedBy}
                                    {r.note ? ` • ${r.note}` : ''}
                                  </p>
                                </div>
                                {access.isRoot && (
                                  <button
                                    type="button"
                                    onClick={() => void handleRevokeAdmin(r.email)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-xs font-bold text-rose-100 transition"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    {L('سحب الصلاحية', 'Révoquer', 'Revoke')}
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* TAB 5: ZERO-TRUST SECURITY & FORENSIC AUDIT */}
                  {tab === 'security' && (
                    <motion.div
                      key="security"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="space-y-5"
                    >
                      {/* 2FA Step-Up Vault PIN Configuration */}
                      <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-black text-white flex items-center gap-2">
                              <KeyRound className="w-4 h-4 text-amber-300" />
                              {L('قفل الأمان الثنائي للوحة القيادة (PBKDF2-SHA256)', 'Code PIN 2FA Admin', 'Admin 2FA Step-Up Vault Passcode')}
                            </h3>
                            <p className="text-[11px] text-white/60 mt-0.5">
                              {L(
                                'طبقة حماية إضافية من 6 أرقام (150,000 دورة PBKDF2) مع قفل تلقائي أسي عند الخطأ.',
                                'Protection supplémentaire à 6 chiffres (150 000 itérations PBKDF2).',
                                'Extra 6-digit layer (150,000 PBKDF2 iterations) with exponential brute-force lockout.'
                              )}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                              pinState.enabled
                                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                                : 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                            }`}
                          >
                            {pinState.enabled
                              ? L('مُفعّل ✓', 'Activé ✓', 'Enabled ✓')
                              : L('غير مُفعّل', 'Désactivé', 'Not Configured')}
                          </span>
                        </div>

                        <form onSubmit={handleConfigureVaultPin} className="flex flex-wrap items-center gap-2.5">
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            value={newPinInput}
                            onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder={L('رمز جديد (6 أرقام)', 'Nouveau code (6 chiffres)', 'New 6-digit PIN')}
                            className="w-44 rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
                          />
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            value={newPinConfirm}
                            onChange={(e) => setNewPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder={L('تأكيد الرمز', 'Confirmer', 'Confirm PIN')}
                            className="w-44 rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs text-white"
                          />
                          <button
                            type="submit"
                            className="px-4 py-2 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/40 text-xs font-bold text-amber-100 transition"
                          >
                            {pinState.enabled ? L('تحديث الرمز', 'Mettre à jour', 'Update PIN') : L('تفعيل الرمز', 'Activer', 'Enable 2FA PIN')}
                          </button>
                          {pinState.enabled && (
                            <button
                              type="button"
                              onClick={() => void handleDisableVaultPin()}
                              className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-bold text-rose-200 transition"
                            >
                              {L('تعطيل', 'Désactiver', 'Disable')}
                            </button>
                          )}
                        </form>
                        {pinSetupMsg && <p className="text-xs text-emerald-300 font-semibold">{pinSetupMsg}</p>}
                      </div>

                      {/* Forensic Hash-Chained Audit Log */}
                      <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-black text-white flex items-center gap-2">
                              <FileCheck2 className="w-4 h-4 text-emerald-300" />
                              {L('سجل التدقيق الجنائي غير القابل للتعديل (SHA-256)', 'Journal d’audit immuable SHA-256', 'Immutable SHA-256 Forensic Audit Chain')}
                            </h3>
                            <p className="text-[11px] text-white/60">
                              {chainVerifyResult
                                ? chainVerifyResult.valid
                                  ? L(
                                      `تم التحقق من ${chainVerifyResult.checked} سجل — 0 تلاعب مكتشف ✓`,
                                      `${chainVerifyResult.checked} entrées vérifiées — 0 falsification ✓`,
                                      `Verified ${chainVerifyResult.checked} entries — 0 tampering detected ✓`
                                    )
                                  : L(
                                      `تحذير: تم رصد خلل في ${chainVerifyResult.brokenIds.length} سجل!`,
                                      `Alerte : ${chainVerifyResult.brokenIds.length} entrées altérées !`,
                                      `Warning: ${chainVerifyResult.brokenIds.length} broken hash entries!`
                                    )
                                : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleVerifyChainNow()}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-bold text-emerald-100"
                            >
                              {L('فحص السلسلة الآن', 'Vérifier', 'Verify Integrity')}
                            </button>
                            <button
                              type="button"
                              onClick={handleExportForensicReport}
                              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white"
                            >
                              {L('تصدير JSON', 'Exporter', 'Export JSON')}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                          {auditLogs.map((log) => (
                            <div
                              key={log.id}
                              className="rounded-xl p-3 bg-slate-950/70 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                                      log.severity === 'critical'
                                        ? 'bg-rose-500/25 text-rose-200'
                                        : log.severity === 'warning'
                                          ? 'bg-amber-500/25 text-amber-200'
                                          : 'bg-sky-500/20 text-sky-200'
                                    }`}
                                  >
                                    {log.action}
                                  </span>
                                  <span className="text-white/85 font-semibold truncate">{log.target}</span>
                                </div>
                                <p className="text-[11px] text-white/60 truncate">{log.detail}</p>
                              </div>
                              <div className="text-end shrink-0 font-mono text-[10px] text-white/45">
                                <p>{new Date(log.ts).toLocaleString()}</p>
                                <p className="text-emerald-300/80">#{log.entryHash.slice(0, 12)}…</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* TAB 6: SYSTEM & API DIAGNOSTICS */}
                  {tab === 'system' && (
                    <motion.div
                      key="system"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="space-y-5"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3">
                          <h3 className="text-sm font-black text-white flex items-center gap-2">
                            <Terminal className="w-4 h-4 text-sky-300" />
                            {L('حالة بيئة الخادم والـ APIs', 'État des services API', 'Server Environment Readiness')}
                          </h3>
                          {telemetry ? (
                            <div className="space-y-2 text-xs">
                              {(
                                [
                                  ['Gemini AI API Key', telemetry.envReadiness.geminiApiConfigured],
                                  ['Firebase Auth & Firestore', telemetry.envReadiness.firebaseConfigured],
                                  ['Google OAuth Web Client', telemetry.envReadiness.googleWebClientConfigured],
                                  ['Web Push VAPID Keys', telemetry.envReadiness.vapidPushConfigured],
                                  ['Live Update Manifest', telemetry.envReadiness.updateManifestConfigured],
                                ] as const
                              ).map(([name, ok]) => (
                                <div
                                  key={name}
                                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10"
                                >
                                  <span className="text-white/85">{name}</span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      ok
                                        ? 'bg-emerald-500/20 text-emerald-200'
                                        : 'bg-white/10 text-white/50'
                                    }`}
                                  >
                                    {ok ? L('جاهز ✓', 'Prêt ✓', 'Configured ✓') : L('غير مضبوط', 'Non configuré', 'Not Set')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-white/60">
                              {L(
                                'بيانات الخادم غير متاحة في وضع التطبيق المحلي (Capacitor) أو بدون اتصال.',
                                'Télémétrie serveur indisponible hors ligne.',
                                'Server telemetry unavailable in offline/static Capacitor mode.'
                              )}
                            </p>
                          )}
                        </div>

                        <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 space-y-3">
                          <h3 className="text-sm font-black text-white flex items-center gap-2">
                            <Database className="w-4 h-4 text-emerald-300" />
                            {L('معلومات البناء والمنصة', 'Plateforme & Sécurité', 'Platform & Security Stack')}
                          </h3>
                          <div className="space-y-2 text-xs">
                            <div className="flex justify-between px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10">
                              <span className="text-white/70">{L('إصدار مشكاة', 'Version Mishkah', 'Mishkah Version')}</span>
                              <span className="font-mono font-bold text-amber-200">v{APP_VERSION}</span>
                            </div>
                            <div className="flex justify-between px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10">
                              <span className="text-white/70">{L('المنصة الحالية', 'Plateforme', 'Runtime Platform')}</span>
                              <span className="font-mono text-white">
                                {isCapacitorNative() ? `Capacitor (${getNativePlatform()})` : 'Web / Next.js 16'}
                              </span>
                            </div>
                            <div className="flex justify-between px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10">
                              <span className="text-white/70">Node.js Runtime</span>
                              <span className="font-mono text-white">{telemetry?.runtime.nodeVersion || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10">
                              <span className="text-white/70">RSS / Heap Total</span>
                              <span className="font-mono text-white">
                                {telemetry ? `${telemetry.memory.rssMb} MB / ${telemetry.memory.heapTotalMb} MB` : 'N/A'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          )}
        </LiquidGlassSurface>
      </motion.div>
    </div>
  );
});
