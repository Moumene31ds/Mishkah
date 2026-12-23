'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Command,
  Copy,
  Cpu,
  Crown,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  Flame,
  Gauge,
  Globe,
  HardDrive,
  KeyRound,
  Lock,
  Maximize2,
  Megaphone,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PauseCircle,
  Pin,
  PlayCircle,
  Plus,
  Radar,
  Radio,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Square,
  Sun,
  Moon,
  Terminal,
  Trash2,
  Undo2,
  UserCheck,
  UserMinus,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { LiquidGlassSurface } from '@/components/LiquidGlassSurface';
import {
  AdminPolicyBroadcastStudio,
  type AdminFeedbackMessage,
} from '@/components/AdminPolicyBroadcastStudio';
import { AdminIntelligenceStudio } from '@/components/AdminIntelligenceStudio';
import { AdminSiteControlStudio } from '@/components/AdminSiteControlStudio';
import { AdminReleaseCenterStudio } from '@/components/AdminReleaseCenterStudio';
import {
  ActivityPulseChart,
  CommandKpiCard,
  PlatformDonutChart,
  SecurityPostureRing,
} from '@/components/AdminTelemetryCharts';
import {
  bentoItem,
  MISHKAH_SPRINGS,
  staggerContainer,
  useIsLightMode,
} from '@/lib/motionSystem';
import { useI18n } from '@/lib/i18n';
import {
  signInWithGooglePro,
  type CloudUserProfileDoc,
  type MishkahGoogleUser,
  type SyncedDeviceRecord,
} from '@/lib/googleAuthEngine';
import {
  appendAdminAuditLog,
  clearAdminElevationPin,
  computeActivityTimeline,
  computeAdminAnalytics,
  computeDeepAdminAnalytics,
  DEFAULT_GLOBAL_ADMIN_CONFIG,
  deleteAdminConfigSnapshot,
  deleteAdminNote,
  exportCsvSafe,
  fetchAdminAuditLogsResult,
  fetchAdminConfigSnapshots,
  fetchAdminNotes,
  fetchAdminUserDevices,
  fetchAdminUserProfilesResult,
  fetchDelegatedAdminRolesResult,
  fetchGlobalAdminConfig,
  fetchServerAdminTelemetry,
  fetchUpdateManifestSnapshot,
  getAdminElevationPinState,
  getDefaultRolePermissions,
  probeFirestoreAdminHealth,
  ROOT_ADMIN_EMAIL,
  revokeDelegatedAdminRole,
  runAdminLatencyDiagnostics,
  saveAdminConfigSnapshot,
  saveAdminNote,
  saveBroadcastOnlyConfig,
  saveGlobalAdminConfig,
  setAdminElevationPin,
  upsertDelegatedAdminRole,
  verifyAdminAccess,
  verifyAdminAuditChain,
  verifyAdminElevationPin,
  type AdminAccessStatus,
  type AdminAuditLogEntry,
  type AdminConfigSnapshot,
  type AdminFirebaseSessionResult,
  type AdminLatencyDiagnostics,
  type AdminNotePriority,
  type AdminNoteStatus,
  type AdminOperationalNote,
  type AdminRoleDoc,
  type AdminUpdateManifestSnapshot,
  type FirestoreProbeItem,
  type GlobalAdminConfig,
  type ServerTelemetrySnapshot,
} from '@/lib/adminEngine';
import { APP_VERSION, APP_VERSION_CODE, compareSemver } from '@/lib/appVersion';
import { isCapacitorNative, getNativePlatform } from '@/lib/nativeBridge';

type AdminTab = 'overview' | 'site' | 'intelligence' | 'analytics' | 'users' | 'config' | 'releases' | 'ops' | 'rbac' | 'security' | 'system';

const SIDEBAR_COLLAPSED_KEY = 'mishkah_admin_sidebar_collapsed';

function classifyUserEngagement(u: CloudUserProfileDoc): 'power' | 'active' | 'dormant' {
  const tasbih = u.spiritualStats?.totalTasbih ?? 0;
  const streak = u.spiritualStats?.streakDays ?? 0;
  const cycle = u.spiritualStats?.khatmahCycle ?? 1;
  const updatedAt = u.updatedAt ?? 0;
  const ageDays = updatedAt ? (Date.now() - updatedAt) / (24 * 60 * 60 * 1000) : 999;
  if (tasbih >= 500 || streak >= 7 || cycle >= 2) return 'power';
  if (ageDays <= 7) return 'active';
  return 'dormant';
}

interface AdminCommandCenterModalProps {
  open: boolean;
  onClose: () => void;
  googleUser: MishkahGoogleUser | null;
  onUserChanged?: (user: MishkahGoogleUser | null) => void;
  onConfigUpdated?: (config: GlobalAdminConfig) => void;
  themeMode?: 'dark' | 'light';
  onToggleThemeMode?: () => void;
  adminRamadanPreview?: boolean;
  onToggleAdminRamadanPreview?: () => void;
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
  onUserChanged,
  onConfigUpdated,
  themeMode,
  onToggleThemeMode,
  adminRamadanPreview = false,
  onToggleAdminRamadanPreview,
}: AdminCommandCenterModalProps) {
  const { locale } = useI18n();
  const detectedLight = useIsLightMode();
  const isLight = themeMode ? themeMode === 'light' : detectedLight;
  const handleToggleAdminTheme = useCallback(() => {
    if (onToggleThemeMode) {
      onToggleThemeMode();
      return;
    }
    const next = isLight ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.classList.toggle('mishkah-light', next === 'light');
    document.documentElement.style.colorScheme = next;
    try {
      window.localStorage.setItem('mishkah_theme_mode', next);
    } catch {
      // ignore
    }
  }, [onToggleThemeMode, isLight]);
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
  const [pinFeedback, setPinFeedback] = useState<AdminFeedbackMessage | null>(null);

  // Session idle auto-lock timer
  const [sessionSecLeft, setSessionSecLeft] = useState(SESSION_TIMEOUT_SEC);

  // Command Palette (Ctrl/Cmd + K)
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');

  // Data states
  const [loadingData, setLoadingData] = useState(false);
  const [telemetry, setTelemetry] = useState<ServerTelemetrySnapshot | null>(null);
  const [manifestSnap, setManifestSnap] = useState<AdminUpdateManifestSnapshot | null>(null);
  const [globalConfig, setGlobalConfig] = useState<GlobalAdminConfig>(DEFAULT_GLOBAL_ADMIN_CONFIG);
  const [savedConfigSnapshot, setSavedConfigSnapshot] = useState<string>(() =>
    JSON.stringify(DEFAULT_GLOBAL_ADMIN_CONFIG)
  );
  const [configSaving, setConfigSaving] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<AdminFeedbackMessage | null>(null);
  const [quickToast, setQuickToast] = useState<AdminFeedbackMessage | null>(null);

  // Users
  const [users, setUsers] = useState<CloudUserProfileDoc[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | '24h' | '7d' | 'power' | 'dormant' | 'android' | 'ios' | 'web'>('all');
  const [userSort, setUserSort] = useState<'recent' | 'tasbih' | 'khatmah'>('recent');
  const [selectedUser, setSelectedUser] = useState<CloudUserProfileDoc | null>(null);
  const [selectedUserDevices, setSelectedUserDevices] = useState<SyncedDeviceRecord[]>([]);
  const [loadingUserDevices, setLoadingUserDevices] = useState(false);
  const [selectedUserUids, setSelectedUserUids] = useState<string[]>([]);
  const [bulkMode, setBulkMode] = useState(false);

  // Mission-control layout UX
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [refreshingManifest, setRefreshingManifest] = useState(false);

  // Snapshots, Operational Notes, Analytics & Firestore Permissions Health
  const [configSnapshots, setConfigSnapshots] = useState<AdminConfigSnapshot[]>([]);
  const [adminNotes, setAdminNotes] = useState<AdminOperationalNote[]>([]);
  const [opNoteTitle, setOpNoteTitle] = useState('');
  const [opNoteBody, setOpNoteBody] = useState('');
  const [opNotePriority, setOpNotePriority] = useState<AdminNotePriority>('normal');
  const [opNoteSaving, setOpNoteSaving] = useState(false);
  const [leaderboardMode, setLeaderboardMode] = useState<'tasbih' | 'khatmah' | 'streak'>('tasbih');
  const [collectionErrors, setCollectionErrors] = useState<{
    collection: string;
    permissionDenied: boolean;
    message: string;
  }[]>([]);
  const [firestoreHealth, setFirestoreHealth] = useState<{
    session: AdminFirebaseSessionResult;
    probes: FirestoreProbeItem[];
  } | null>(null);
  const [reauthing, setReauthing] = useState(false);
  const [autoRefreshSec, setAutoRefreshSec] = useState<0 | 30 | 60>(0);

  // RBAC & Audit
  const [adminRoles, setAdminRoles] = useState<AdminRoleDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditSeverityFilter, setAuditSeverityFilter] = useState<'all' | 'info' | 'warning' | 'critical'>('all');
  const [auditTimeRange, setAuditTimeRange] = useState<'all' | '24h' | '7d' | '30d'>('all');
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<AdminLatencyDiagnostics | null>(null);
  const [runningDiag, setRunningDiag] = useState(false);
  const [cachePurgeMsg, setCachePurgeMsg] = useState('');
  const [chainVerifyResult, setChainVerifyResult] = useState<{
    valid: boolean;
    checked: number;
    brokenIds: string[];
    linkBreaks?: number;
  } | null>(null);

  // Manual Audit Note
  const [noteAction, setNoteAction] = useState('OPERATOR_INCIDENT_NOTE');
  const [noteSeverity, setNoteSeverity] = useState<'info' | 'warning' | 'critical'>('info');
  const [noteDetail, setNoteDetail] = useState('');
  const [noteFeedback, setNoteFeedback] = useState<AdminFeedbackMessage | null>(null);

  // New / Edit Delegated Admin form
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'moderator' | 'auditor'>('moderator');
  const [newAdminExpiry, setNewAdminExpiry] = useState<'never' | '24h' | '7d' | '30d'>('never');
  const [newAdminNote, setNewAdminNote] = useState('');
  const [newAdminPerms, setNewAdminPerms] = useState(() => getDefaultRolePermissions('moderator'));
  const [rbacFeedback, setRbacFeedback] = useState<AdminFeedbackMessage | null>(null);

  const loggedSessionRef = useRef(false);
  const accessRef = useRef<AdminAccessStatus | null>(null);
  accessRef.current = access;

  const showQuickToast = useCallback((msg: AdminFeedbackMessage) => {
    setQuickToast(msg);
    window.setTimeout(() => {
      setQuickToast((prev) => (prev?.text === msg.text ? null : prev));
    }, 3200);
  }, []);

  const lastAdminActivityRef = useRef<number>(Date.now());

  const resetSessionTimer = useCallback(() => {
    lastAdminActivityRef.current = Date.now();
  }, []);

  const refreshAuditAndChain = useCallback(async () => {
    const res = await fetchAdminAuditLogsResult(100);
    setAuditLogs(res.items);
    setChainVerifyResult(await verifyAdminAuditChain(res.items));
  }, []);

  const loadAllDashboardData = useCallback(
    async (overrideAccess?: AdminAccessStatus | null) => {
      const effAccess = overrideAccess ?? accessRef.current;
      setLoadingData(true);
      try {
        const [tel, cfg, profRes, roleRes, logRes, manifest, snapRes, notesRes, fsHealth] =
          await Promise.all([
            fetchServerAdminTelemetry(),
            fetchGlobalAdminConfig(),
            effAccess?.permissions.canViewUsers !== false
              ? fetchAdminUserProfilesResult(100)
              : Promise.resolve({ items: [], ok: true }),
            effAccess?.isRoot
              ? fetchDelegatedAdminRolesResult()
              : Promise.resolve({ items: [], ok: true }),
            effAccess?.permissions.canViewAuditLogs !== false
              ? fetchAdminAuditLogsResult(100)
              : Promise.resolve({ items: [], ok: true }),
            fetchUpdateManifestSnapshot(),
            fetchAdminConfigSnapshots(25),
            fetchAdminNotes(50),
            probeFirestoreAdminHealth(Boolean(effAccess?.isRoot)),
          ]);

        if (tel) setTelemetry(tel);
        setGlobalConfig(cfg);
        setSavedConfigSnapshot(JSON.stringify(cfg));
        setUsers(profRes.items);
        setAdminRoles(roleRes.items);
        setAuditLogs(logRes.items);
        setManifestSnap(manifest);
        setConfigSnapshots(snapRes.items);
        setAdminNotes(notesRes.items);
        setFirestoreHealth(fsHealth);

        const errs: { collection: string; permissionDenied: boolean; message: string }[] = [];
        const pushErr = (col: string, r: { ok: boolean; permissionDenied?: boolean; error?: string }) => {
          if (!r.ok && r.error) {
            errs.push({
              collection: col,
              permissionDenied: Boolean(r.permissionDenied),
              message: r.error,
            });
          }
        };
        if (effAccess?.permissions.canViewUsers !== false) pushErr('user_profiles', profRes);
        if (effAccess?.isRoot) pushErr('admin_roles', roleRes);
        if (effAccess?.permissions.canViewAuditLogs !== false) pushErr('admin_audit_logs', logRes);
        pushErr('admin_config_snapshots', snapRes);
        pushErr('admin_notes', notesRes);
        setCollectionErrors(errs);

        const chainCheck = await verifyAdminAuditChain(logRes.items);
        setChainVerifyResult(chainCheck);
        setLastSyncedAt(Date.now());
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  // Restore sidebar collapse preference on mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (saved === '1') setSidebarCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleRefreshManifestOnly = useCallback(async () => {
    setRefreshingManifest(true);
    try {
      const man = await fetchUpdateManifestSnapshot();
      setManifestSnap(man);
      showQuickToast({
        type: man.ok ? 'success' : 'error',
        text: man.ok
          ? L('تم تحديث قنوات التحديثات بنجاح ✓', 'Manifest actualisé ✓', 'Update manifest refreshed ✓')
          : L('تعذّر جلب ملف التحديثات.', 'Manifest inaccessible.', 'Failed to fetch update manifest.'),
      });
    } finally {
      setRefreshingManifest(false);
    }
  }, [L, showQuickToast]);

  // Verify Zero-Trust Admin Access + Step-Up PIN State on open
  useEffect(() => {
    if (!open) {
      loggedSessionRef.current = false;
      setPinInput('');
      setPinError('');
      setCmdOpen(false);
      setSelectedUser(null);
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
        void loadAllDashboardData(status);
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
        await loadAllDashboardData(access);
      })();
    }
  }, [open, access, stepUpUnlocked, googleUser, loadAllDashboardData]);

  // Live Auto-Refresh Pulse timer (30s / 60s) — skips when tab is hidden!
  useEffect(() => {
    if (!open || !access?.isAdmin || !stepUpUnlocked || autoRefreshSec === 0) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void loadAllDashboardData(access);
    }, autoRefreshSec * 1000);
    return () => window.clearInterval(id);
  }, [open, access, stepUpUnlocked, autoRefreshSec, loadAllDashboardData]);

  // Coarse 15s auto-lock check (avoids 1-second full-tree re-renders across 4,238 lines!)
  useEffect(() => {
    if (!open || !access?.isAdmin || !stepUpUnlocked) return;
    lastAdminActivityRef.current = Date.now();
    const timer = window.setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - lastAdminActivityRef.current) / 1000);
      const remaining = Math.max(0, SESSION_TIMEOUT_SEC - elapsedSec);
      setSessionSecLeft((prev) => (prev === remaining ? prev : remaining));
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [open, access?.isAdmin, stepUpUnlocked]);

  // Execute lock / close cleanly outside state updater when timer expires
  useEffect(() => {
    if (!open || !access?.isAdmin || !stepUpUnlocked || sessionSecLeft > 0) return;
    if (pinState.enabled) {
      loggedSessionRef.current = false;
      setStepUpUnlocked(false);
    } else {
      onClose();
    }
  }, [open, access?.isAdmin, stepUpUnlocked, sessionSecLeft, pinState.enabled, onClose]);

  // Keyboard shortcuts: Ctrl/Cmd+K for Command Palette, Escape for stacked dismissal, R/F/1-0 quick actions
  useEffect(() => {
    if (!open) return;
    const TAB_SHORTCUTS: AdminTab[] = [
      'overview',
      'site',
      'intelligence',
      'analytics',
      'users',
      'config',
      'releases',
      'ops',
      'rbac',
      'security',
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (access?.isAdmin && stepUpUnlocked) {
          e.preventDefault();
          setCmdOpen((v) => !v);
          setCmdQuery('');
        }
        return;
      }
      if (e.key === 'Escape') {
        if (cmdOpen) {
          e.stopPropagation();
          setCmdOpen(false);
        } else if (selectedUser) {
          e.stopPropagation();
          setSelectedUser(null);
        } else {
          onClose();
        }
        return;
      }
      if (!access?.isAdmin || !stepUpUnlocked || cmdOpen || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'r') {
        e.preventDefault();
        void loadAllDashboardData();
      } else if (key === 'f') {
        e.preventDefault();
        setIsFullscreen((v) => !v);
      } else if (key >= '1' && key <= '9') {
        const idx = Number(key) - 1;
        if (TAB_SHORTCUTS[idx]) {
          e.preventDefault();
          setTab(TAB_SHORTCUTS[idx]);
        }
      } else if (key === '0') {
        e.preventDefault();
        setTab('security');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, access?.isAdmin, stepUpUnlocked, cmdOpen, selectedUser, onClose, loadAllDashboardData]);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(globalConfig) !== savedConfigSnapshot,
    [globalConfig, savedConfigSnapshot]
  );

  const handleLockVaultNow = () => {
    loggedSessionRef.current = false;
    setStepUpUnlocked(false);
    setPinInput('');
    setPinError('');
  };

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
    if (!googleUser || !access) return;
    setConfigSaving(true);
    setConfigFeedback(null);

    if (!access.permissions.canManageConfig && access.permissions.canSendBroadcasts) {
      const res = await saveBroadcastOnlyConfig(globalConfig, googleUser);
      setConfigSaving(false);
      if (res.ok && res.merged) {
        setGlobalConfig(res.merged);
        setSavedConfigSnapshot(JSON.stringify(res.merged));
        setConfigFeedback({
          type: 'success',
          text: L('تم نشر الإعلان سحابياً بنجاح ✓', 'Annonce publiée ✓', 'Broadcast published live ✓'),
        });
        onConfigUpdated?.(res.merged);
        await refreshAuditAndChain();
      } else {
        setConfigFeedback({ type: 'error', text: res.error || 'Failed to publish broadcast' });
      }
      return;
    }

    const res = await saveGlobalAdminConfig(globalConfig, googleUser);
    setConfigSaving(false);
    if (res.ok) {
      setSavedConfigSnapshot(JSON.stringify(globalConfig));
      setConfigFeedback({
        type: 'success',
        text: L('تم حفظ الإعدادات ونشرها سحابياً بنجاح ✓', 'Configuration publiée ✓', 'Config saved & published ✓'),
      });
      onConfigUpdated?.(globalConfig);
      await refreshAuditAndChain();
    } else {
      setConfigFeedback({ type: 'error', text: res.error || 'Error saving configuration' });
    }
  };

  const handleQuickToggleConfig = async (
    updater: (prev: GlobalAdminConfig) => GlobalAdminConfig,
    successLabel?: string
  ) => {
    if (!googleUser) return;
    const canFull = Boolean(access?.permissions.canManageConfig);
    const canBroadcast = Boolean(access?.permissions.canSendBroadcasts);
    if (!canFull && !canBroadcast) return;
    const previous = globalConfig;
    const next = updater(previous);
    setGlobalConfig(next);
    setConfigSaving(true);
    const res = canFull
      ? await saveGlobalAdminConfig(next, googleUser)
      : await saveBroadcastOnlyConfig(next, googleUser);
    setConfigSaving(false);
    if (res.ok) {
      setSavedConfigSnapshot(JSON.stringify(next));
      onConfigUpdated?.(next);
      showQuickToast({
        type: 'success',
        text: successLabel || L('تم التحديث السحابي الفوري ✓', 'Mis à jour ✓', 'Cloud switch updated ✓'),
      });
      await refreshAuditAndChain();
    } else {
      // Revert optimistic state on failure
      setGlobalConfig(previous);
      showQuickToast({
        type: 'error',
        text: res.error || L('فشل الحفظ السحابي — تم التراجع.', 'Échec de mise à jour.', 'Cloud update failed — reverted.'),
      });
    }
  };

  const handleAddDelegatedAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleUser) return;
    setRbacFeedback(null);
    const now = Date.now();
    const expiresAt =
      newAdminExpiry === '24h'
        ? now + 24 * 60 * 60 * 1000
        : newAdminExpiry === '7d'
          ? now + 7 * 24 * 60 * 60 * 1000
          : newAdminExpiry === '30d'
            ? now + 30 * 24 * 60 * 60 * 1000
            : undefined;

    const res = await upsertDelegatedAdminRole(
      {
        email: newAdminEmail,
        role: newAdminRole,
        active: true,
        permissions: newAdminPerms,
        expiresAt,
        note: newAdminNote,
      },
      googleUser
    );
    if (res.ok) {
      setNewAdminEmail('');
      setNewAdminNote('');
      setNewAdminExpiry('never');
      setRbacFeedback({
        type: 'success',
        text: L('تمت إضافة / تحديث الصلاحية بنجاح ✓', 'Rôle enregistré ✓', 'Admin role saved ✓'),
      });
      setAdminRoles((await fetchDelegatedAdminRolesResult()).items);
      await refreshAuditAndChain();
    } else {
      setRbacFeedback({ type: 'error', text: res.error || 'Error updating role' });
    }
  };

  const handleToggleAdminActive = async (roleDoc: AdminRoleDoc) => {
    if (!googleUser) return;
    const res = await upsertDelegatedAdminRole(
      {
        email: roleDoc.email,
        role: roleDoc.role,
        active: !roleDoc.active,
        permissions: roleDoc.permissions,
        expiresAt: roleDoc.expiresAt,
        note: roleDoc.note,
      },
      googleUser
    );
    if (res.ok) {
      setAdminRoles((await fetchDelegatedAdminRolesResult()).items);
      await refreshAuditAndChain();
      showQuickToast({
        type: 'success',
        text: !roleDoc.active
          ? L(`تم تفعيل ${roleDoc.email}`, `${roleDoc.email} activé`, `Activated ${roleDoc.email}`)
          : L(`تم تعليق ${roleDoc.email}`, `${roleDoc.email} suspendu`, `Paused ${roleDoc.email}`),
      });
    } else {
      showQuickToast({ type: 'error', text: res.error || 'Failed to update role status' });
    }
  };

  const handleRevokeAdmin = async (email: string) => {
    if (!googleUser) return;
    const res = await revokeDelegatedAdminRole(email, googleUser);
    if (res.ok) {
      setAdminRoles((await fetchDelegatedAdminRolesResult()).items);
      await refreshAuditAndChain();
      showQuickToast({
        type: 'success',
        text: L(`تم سحب الصلاحية عن ${email}`, `Rôle révoqué`, `Revoked ${email}`),
      });
    } else {
      showQuickToast({ type: 'error', text: res.error || 'Failed to revoke role' });
    }
  };

  const handleConfigureVaultPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinFeedback(null);
    if (!/^\d{6}$/.test(newPinInput)) {
      setPinFeedback({
        type: 'error',
        text: L('يجب أن يتكون الرمز من 6 أرقام بالضبط.', 'Le code doit contenir 6 chiffres.', 'Passcode must be exactly 6 digits.'),
      });
      return;
    }
    if (newPinInput !== newPinConfirm) {
      setPinFeedback({
        type: 'error',
        text: L('الرمزان غير متطابقين.', 'Les codes ne correspondent pas.', 'Passcodes do not match.'),
      });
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
    setPinFeedback({
      type: 'success',
      text: L('تم تفعيل رمز الأمان الثنائي (PBKDF2) بنجاح ✓', 'Code 2FA activé ✓', '2FA Vault Passcode enabled ✓'),
    });
    await refreshAuditAndChain();
  };

  const handleDisableVaultPin = async () => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        L(
          'هل تريد تعطيل رمز الأمان الثنائي (2FA) للوحة الإدارة؟',
          'Désactiver le code 2FA du centre d’administration ?',
          'Disable the Admin 2FA Vault Passcode?'
        )
      )
    ) {
      return;
    }
    const clearRes = await clearAdminElevationPin(pinInput || undefined);
    if (!clearRes.ok) {
      setPinFeedback({
        type: 'error',
        text: clearRes.error || L('أدخل الرمز الحالي أولاً لتعطيل القفل الثنائي.', 'PIN actuel requis.', 'Current PIN required.'),
      });
      return;
    }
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
    setPinFeedback({
      type: 'success',
      text: L('تم تعطيل رمز الأمان الثنائي.', 'Code 2FA désactivé.', '2FA Vault Passcode disabled.'),
    });
    await refreshAuditAndChain();
  };

  const handleAddAuditNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleUser || !noteDetail.trim()) return;
    setNoteFeedback(null);
    await appendAdminAuditLog({
      actor: googleUser,
      action: noteAction.trim() || 'OPERATOR_INCIDENT_NOTE',
      target: 'manual_audit_entry',
      detail: noteDetail.trim(),
      severity: noteSeverity,
    });
    setNoteDetail('');
    setNoteFeedback({
      type: 'success',
      text: L('تم توثيق الملاحظة في سلسلة SHA-256 ✓', 'Entrée ajoutée à la chaîne SHA-256 ✓', 'Logged to SHA-256 chain ✓'),
    });
    await refreshAuditAndChain();
  };

  const handleVerifyChainNow = async () => {
    const res = await verifyAdminAuditChain(auditLogs);
    setChainVerifyResult(res);
  };

  const buildForensicReport = useCallback(
    () => ({
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      appVersionCode: APP_VERSION_CODE,
      rootAdmin: ROOT_ADMIN_EMAIL,
      actor: access?.email,
      verificationMethod: access?.verificationMethod,
      chainIntegrity: chainVerifyResult,
      telemetry,
      globalConfig,
      auditLogs,
    }),
    [access, chainVerifyResult, telemetry, globalConfig, auditLogs]
  );

  const handleExportForensicReport = () => {
    const report = buildForensicReport();
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mishkah-forensic-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyForensicJson = async () => {
    const json = JSON.stringify(buildForensicReport(), null, 2);
    await handleCopyText(json, 'forensic-json');
  };

  const handleExportUsersCsv = () => {
    exportCsvSafe(
      ['UID', 'DisplayName', 'Email', 'Provider', 'Device', 'KhatmahCycle', 'KhatmahPage', 'TotalTasbih', 'StreakDays', 'HasVaultBackup', 'LastSyncISO'],
      filteredUsers.map((u) => [
        u.uid,
        u.displayName,
        u.email || '',
        u.provider,
        u.lastDeviceLabel || '',
        u.spiritualStats?.khatmahCycle ?? 1,
        u.spiritualStats?.khatmahPage ?? 1,
        u.spiritualStats?.totalTasbih ?? 0,
        u.spiritualStats?.streakDays ?? 0,
        u.encryptedVault?.payloadJson ? 'YES' : 'NO',
        u.updatedAt ? new Date(u.updatedAt).toISOString() : '',
      ]),
      `mishkah-users-${Date.now()}.csv`
    );
  };

  const handleExportAuditCsv = () => {
    exportCsvSafe(
      ['ID', 'TimestampISO', 'Severity', 'ActorEmail', 'Action', 'Target', 'Detail', 'EntryHash', 'PrevHash'],
      filteredAuditLogs.map((l) => [
        l.id,
        new Date(l.ts).toISOString(),
        l.severity,
        l.actorEmail,
        l.action,
        l.target,
        l.detail,
        l.entryHash,
        l.prevHash,
      ]),
      `mishkah-audit-chain-${Date.now()}.csv`
    );
  };

  const handleWhitelistUser = async (email?: string) => {
    if (!email || !googleUser || !access?.permissions.canManageConfig) return;
    const clean = email.trim().toLowerCase();
    await handleQuickToggleConfig(
      (c) => ({
        ...c,
        maintenanceAllowedEmails: Array.from(new Set([...(c.maintenanceAllowedEmails || []), clean])),
      }),
      L(`تمت إضافة ${clean} للاستثناءات ✓`, `${clean} ajouté aux exceptions ✓`, `Whitelisted ${clean} ✓`)
    );
  };

  const handleDiscardConfigChanges = () => {
    try {
      const reverted = JSON.parse(savedConfigSnapshot) as GlobalAdminConfig;
      setGlobalConfig(reverted);
      showQuickToast({
        type: 'success',
        text: L('تم التراجع عن التغييرات غير المحفوظة', 'Modifications annulées', 'Unsaved changes discarded'),
      });
    } catch {
      // ignore parse errors
    }
  };

  const toggleUserSelection = (uid: string) => {
    setSelectedUserUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleExportSelectedUsersCsv = (rowsToExport: CloudUserProfileDoc[]) => {
    exportCsvSafe(
      ['UID', 'DisplayName', 'Email', 'EngagementTier', 'Provider', 'Device', 'KhatmahCycle', 'KhatmahPage', 'TotalTasbih', 'StreakDays', 'HasVaultBackup', 'LastSyncISO'],
      rowsToExport.map((u) => [
        u.uid,
        u.displayName,
        u.email || '',
        classifyUserEngagement(u),
        u.provider,
        u.lastDeviceLabel || '',
        u.spiritualStats?.khatmahCycle ?? 1,
        u.spiritualStats?.khatmahPage ?? 1,
        u.spiritualStats?.totalTasbih ?? 0,
        u.spiritualStats?.streakDays ?? 0,
        u.encryptedVault?.payloadJson ? 'YES' : 'NO',
        u.updatedAt ? new Date(u.updatedAt).toISOString() : '',
      ]),
      `mishkah-users-selected-${Date.now()}.csv`
    );
  };

  const handleBulkWhitelistSelected = async (selectedList: CloudUserProfileDoc[]) => {
    if (!googleUser || !access?.permissions.canManageConfig) return;
    const emails = Array.from(
      new Set(
        selectedList
          .map((u) => (u.email || '').trim().toLowerCase())
          .filter(Boolean)
      )
    );
    if (emails.length === 0) {
      showQuickToast({
        type: 'error',
        text: L('لا توجد عناوين بريد للمستخدمين المحددين', 'Aucun e-mail trouvé', 'No emails found in selection'),
      });
      return;
    }
    await handleQuickToggleConfig(
      (c) => ({
        ...c,
        maintenanceAllowedEmails: Array.from(new Set([...(c.maintenanceAllowedEmails || []), ...emails])),
      }),
      L(
        `تمت إضافة ${emails.length} حساب لقائمة VIP ✓`,
        `${emails.length} comptes ajoutés à la whitelist ✓`,
        `Added ${emails.length} emails to VIP whitelist ✓`
      )
    );
    await appendAdminAuditLog({
      actor: googleUser,
      action: 'BULK_VIP_WHITELIST',
      target: 'maintenanceAllowedEmails',
      detail: `Added ${emails.length} emails via bulk user selection`,
      severity: 'info',
    });
    await refreshAuditAndChain();
  };

  const handleRunDiagnostics = async () => {
    setRunningDiag(true);
    try {
      const [res, man] = await Promise.all([
        runAdminLatencyDiagnostics(),
        fetchUpdateManifestSnapshot(),
      ]);
      setDiagnostics(res);
      setManifestSnap(man);
    } finally {
      setRunningDiag(false);
    }
  };

  const handlePurgeRuntimeCaches = async () => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      setCachePurgeMsg(L('Service Worker غير متاح.', 'Service Worker indisponible.', 'Service Worker unavailable.'));
      return;
    }
    const ctrl = navigator.serviceWorker.controller;
    if (!ctrl) {
      setCachePurgeMsg(L('لا يوجد Service Worker نشط حالياً.', 'Aucun Service Worker actif.', 'No active Service Worker controller.'));
      return;
    }
    ctrl.postMessage({ type: 'MISHKAH_PURGE_RUNTIME_CACHES' });
    setCachePurgeMsg(L('تم إرسال أمر تفريغ ذاكرة التخزين المؤقت ✓', 'Caches purgés ✓', 'Runtime caches purge requested ✓'));
  };

  // Fetch real synced devices whenever a user is inspected
  useEffect(() => {
    if (!selectedUser) {
      setSelectedUserDevices([]);
      return;
    }
    let cancelled = false;
    setLoadingUserDevices(true);
    void fetchAdminUserDevices(selectedUser.uid).then((res) => {
      if (!cancelled) {
        setSelectedUserDevices(res.items);
        setLoadingUserDevices(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedUser]);

  const handleRefreshSessionAndReload = async () => {
    setReauthing(true);
    try {
      const [status, pState] = await Promise.all([
        verifyAdminAccess(googleUser, { forceRefreshToken: true }),
        getAdminElevationPinState(),
      ]);
      setAccess(status);
      setPinState(pState);
      if (status.isAdmin) {
        setStepUpUnlocked(!pState.enabled);
        if (!pState.enabled) {
          await loadAllDashboardData(status);
        }
      }
      showQuickToast({
        type: status.isAdmin ? 'success' : 'error',
        text: status.isAdmin
          ? L('تم تحديث التوكن وإعادة المزامنة بنجاح ✓', 'Jeton rafraîchi et synchronisé ✓', 'Firebase token refreshed & synced ✓')
          : status.reason ||
            L('جلسة Firebase غير نشطة — يرجى إعادة تسجيل الدخول بـ Google.', 'Session Firebase inactive — reconnectez Google.', 'Firebase session inactive — please re-sign in with Google.'),
      });
    } finally {
      setReauthing(false);
    }
  };

  const handleForceGoogleReauth = async () => {
    setReauthing(true);
    try {
      const signRes = await signInWithGooglePro({
        locale,
        forceAccountPicker: true,
      });
      if (signRes.ok && signRes.user) {
        onUserChanged?.(signRes.user);
        const [status, pState] = await Promise.all([
          verifyAdminAccess(signRes.user, { forceRefreshToken: true }),
          getAdminElevationPinState(),
        ]);
        setAccess(status);
        setPinState(pState);
        if (status.isAdmin) {
          setStepUpUnlocked(!pState.enabled);
          if (!pState.enabled) {
            await loadAllDashboardData(status);
          }
          showQuickToast({
            type: 'success',
            text: L('تم تجديد مصادقة Google وFirebase بنجاح ✓', 'Authentification renouvelée ✓', 'Google & Firebase session renewed ✓'),
          });
        } else {
          showQuickToast({
            type: 'error',
            text: status.reason || L('هذا الحساب لا يملك صلاحيات الإدارة.', 'Compte non autorisé.', 'Account does not have admin privileges.'),
          });
        }
      } else {
        showQuickToast({
          type: 'error',
          text: signRes.errorMessage || L('تعذر تجديد تسجيل الدخول.', 'Échec de reconnexion.', 'Re-authentication failed.'),
        });
      }
    } finally {
      setReauthing(false);
    }
  };

  const handleSaveSnapshot = async (label: string) => {
    if (!googleUser) return;
    const res = await saveAdminConfigSnapshot(label, globalConfig, googleUser);
    if (res.ok && res.snapshot) {
      setConfigSnapshots((prev) => [res.snapshot!, ...prev]);
      showQuickToast({
        type: 'success',
        text: L('تم حفظ نقطة الاستعادة سحابياً ✓', 'Snapshot enregistré ✓', 'Cloud snapshot saved ✓'),
      });
      await refreshAuditAndChain();
    } else {
      showQuickToast({ type: 'error', text: res.error || 'Failed to save snapshot' });
    }
  };

  const handleRestoreSnapshot = (snap: AdminConfigSnapshot) => {
    setGlobalConfig(snap.config);
    showQuickToast({
      type: 'success',
      text: L(`تم تحميل "${snap.label}" للمسودة — اضغط نشر لتطبيقها`, `"${snap.label}" chargé dans le brouillon`, `Loaded "${snap.label}" to draft — click Publish`),
    });
  };

  const handleDeleteSnapshot = async (snapshotId: string) => {
    if (!googleUser) return;
    const res = await deleteAdminConfigSnapshot(snapshotId, googleUser);
    if (res.ok) {
      setConfigSnapshots((prev) => prev.filter((s) => s.id !== snapshotId));
      await refreshAuditAndChain();
    } else {
      showQuickToast({ type: 'error', text: res.error || 'Failed to delete snapshot' });
    }
  };

  const handleAddOpNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleUser || !opNoteTitle.trim()) return;
    setOpNoteSaving(true);
    try {
      const res = await saveAdminNote(
        {
          title: opNoteTitle,
          body: opNoteBody,
          priority: opNotePriority,
          status: 'open',
          pinned: opNotePriority === 'urgent',
        },
        googleUser
      );
      if (res.ok && res.note) {
        setAdminNotes((prev) => [res.note!, ...prev]);
        setOpNoteTitle('');
        setOpNoteBody('');
        setOpNotePriority('normal');
        showQuickToast({
          type: 'success',
          text: L('تم حفظ المهمة / الملاحظة التشغيلية ✓', 'Note enregistrée ✓', 'Operational note saved ✓'),
        });
        await refreshAuditAndChain();
      } else {
        showQuickToast({ type: 'error', text: res.error || 'Failed to save note' });
      }
    } finally {
      setOpNoteSaving(false);
    }
  };

  const handleCycleOpNoteStatus = async (note: AdminOperationalNote) => {
    if (!googleUser) return;
    const order: AdminNoteStatus[] = ['open', 'in_progress', 'resolved'];
    const nextStatus = order[(order.indexOf(note.status) + 1) % order.length];
    const res = await saveAdminNote({ ...note, status: nextStatus }, googleUser);
    if (res.ok && res.note) {
      setAdminNotes((prev) => prev.map((n) => (n.id === note.id ? res.note! : n)));
    } else {
      showQuickToast({ type: 'error', text: res.error || 'Failed to update note' });
    }
  };

  const handleToggleOpNotePin = async (note: AdminOperationalNote) => {
    if (!googleUser) return;
    const res = await saveAdminNote({ ...note, pinned: !note.pinned }, googleUser);
    if (res.ok && res.note) {
      setAdminNotes((prev) => prev.map((n) => (n.id === note.id ? res.note! : n)));
    }
  };

  const handleDeleteOpNote = async (noteId: string) => {
    if (!googleUser) return;
    const res = await deleteAdminNote(noteId, googleUser);
    if (res.ok) {
      setAdminNotes((prev) => prev.filter((n) => n.id !== noteId));
    } else {
      showQuickToast({ type: 'error', text: res.error || 'Failed to delete note' });
    }
  };

  const securityPostureScore = useMemo(() => {
    let score = 40;
    if (access?.serverVerified) score += 25;
    if (access?.isRoot || access?.isAdmin) score += 10;
    if (pinState.enabled) score += 15;
    if (chainVerifyResult?.valid) score += 10;
    return Math.min(100, score);
  }, [access, pinState.enabled, chainVerifyResult]);

  const savedConfigObj = useMemo<GlobalAdminConfig>(() => {
    try {
      return JSON.parse(savedConfigSnapshot) as GlobalAdminConfig;
    } catch {
      return DEFAULT_GLOBAL_ADMIN_CONFIG;
    }
  }, [savedConfigSnapshot]);

  const analytics = useMemo(() => computeAdminAnalytics(users), [users]);
  const deepAnalytics = useMemo(
    () => computeDeepAdminAnalytics(users),
    [users]
  );
  const activityTimeline = useMemo(
    () => computeActivityTimeline(users, auditLogs, 14),
    [users, auditLogs]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const weekMs = 7 * dayMs;

    const list = users.filter((u) => {
      if (q) {
        const hit =
          (u.displayName || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q) ||
          (u.uid || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (userFilter === '24h') return Boolean(u.updatedAt && now - u.updatedAt <= dayMs);
      if (userFilter === '7d') return Boolean(u.updatedAt && now - u.updatedAt <= weekMs);
      if (userFilter === 'power') return classifyUserEngagement(u) === 'power';
      if (userFilter === 'dormant') return classifyUserEngagement(u) === 'dormant';
      const dev = `${u.lastDeviceLabel || ''} ${u.provider || ''}`.toLowerCase();
      if (userFilter === 'android') return dev.includes('android') || dev.includes('apk');
      if (userFilter === 'ios') return dev.includes('ios') || dev.includes('iphone') || dev.includes('ipad');
      if (userFilter === 'web') return !dev.includes('android') && !dev.includes('apk') && !dev.includes('ios') && !dev.includes('iphone') && !dev.includes('ipad');
      return true;
    });

    return [...list].sort((a, b) => {
      if (userSort === 'tasbih') {
        return (b.spiritualStats?.totalTasbih ?? 0) - (a.spiritualStats?.totalTasbih ?? 0);
      }
      if (userSort === 'khatmah') {
        return (b.spiritualStats?.khatmahCycle ?? 1) - (a.spiritualStats?.khatmahCycle ?? 1);
      }
      return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
    });
  }, [users, userSearch, userFilter, userSort]);

  const userCohortStats = useMemo(() => {
    let powerCount = 0;
    let dormantCount = 0;
    let vaultCount = 0;
    for (const u of users) {
      const tier = classifyUserEngagement(u);
      if (tier === 'power') powerCount += 1;
      if (tier === 'dormant') dormantCount += 1;
      if (u.encryptedVault?.payloadJson) vaultCount += 1;
    }
    const vaultPct = users.length > 0 ? Math.round((vaultCount / users.length) * 100) : 0;
    return { powerCount, dormantCount, vaultCount, vaultPct };
  }, [users]);

  const selectedUsersList = useMemo(
    () => users.filter((u) => selectedUserUids.includes(u.uid)),
    [users, selectedUserUids]
  );

  const auditSeverityCounts = useMemo(() => {
    const counts = { all: auditLogs.length, info: 0, warning: 0, critical: 0 };
    for (const log of auditLogs) {
      counts[log.severity] += 1;
    }
    return counts;
  }, [auditLogs]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    const now = Date.now();
    const rangeMs =
      auditTimeRange === '24h'
        ? 24 * 60 * 60 * 1000
        : auditTimeRange === '7d'
          ? 7 * 24 * 60 * 60 * 1000
          : auditTimeRange === '30d'
            ? 30 * 24 * 60 * 60 * 1000
            : null;
    return auditLogs.filter((log) => {
      if (auditSeverityFilter !== 'all' && log.severity !== auditSeverityFilter) return false;
      if (rangeMs !== null && now - log.ts > rangeMs) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.target.toLowerCase().includes(q) ||
        log.detail.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditSearch, auditSeverityFilter, auditTimeRange]);

  const navItems = useMemo(
    () => [
      {
        id: 'overview' as const,
        icon: Activity,
        label: L('نظرة عامة', 'Vue générale', 'Overview'),
        mobileLabel: L('الرئيسية', 'Accueil', 'Home'),
        group: 'COMMAND',
      },
      {
        id: 'site' as const,
        icon: Globe,
        label: L('التحكم بالموقع والقوالب', 'Contrôle Site & Modèles', 'Site Control & Templates'),
        mobileLabel: L('الموقع', 'Site', 'Site'),
        badge: 'PRO',
        group: 'COMMAND',
      },
      {
        id: 'intelligence' as const,
        icon: Radar,
        label: L('الذكاء والمحاكي', 'Intelligence & Sim', 'Intelligence Studio'),
        mobileLabel: L('الذكاء', 'Intel', 'Intel'),
        badge: 'NEW',
        group: 'COMMAND',
      },
      {
        id: 'analytics' as const,
        icon: BarChart3,
        label: L('التحليلات والترتيب', 'Analytique & Classement', 'Deep Analytics'),
        mobileLabel: L('التحليلات', 'Stats', 'Stats'),
        group: 'COMMAND',
      },
      {
        id: 'users' as const,
        icon: Users,
        label: L('المستخدمون', 'Utilisateurs', 'Users'),
        mobileLabel: L('المستخدمون', 'Profils', 'Users'),
        badge: users.length > 0 ? `${users.length}` : undefined,
        group: 'OPERATIONS',
      },
      {
        id: 'config' as const,
        icon: Sliders,
        label: L('السياسات والبث', 'Config & Annonces', 'Studio & Config'),
        mobileLabel: L('التحكم', 'Config', 'Studio'),
        dot: globalConfig.maintenanceMode ? 'rose' : globalConfig.broadcastEnabled ? 'emerald' : undefined,
        group: 'OPERATIONS',
      },
      {
        id: 'releases' as const,
        icon: Rocket,
        label: L('مركز الإصدارات وOTA', 'Releases & OTA', 'Release Center'),
        mobileLabel: L('الإصدارات', 'OTA', 'Releases'),
        badge: `v${APP_VERSION}`,
        group: 'OPERATIONS',
      },
      {
        id: 'ops' as const,
        icon: ClipboardList,
        label: L('العمليات والمهام', 'Opérations & Notes', 'Ops & Runbook'),
        mobileLabel: L('العمليات', 'Ops', 'Ops'),
        badge:
          adminNotes.filter((n) => n.status !== 'resolved').length > 0
            ? `${adminNotes.filter((n) => n.status !== 'resolved').length}`
            : undefined,
        group: 'OPERATIONS',
      },
      {
        id: 'rbac' as const,
        icon: Crown,
        label: L('صلاحيات المشرفين', 'Rôles RBAC', 'Admin RBAC'),
        mobileLabel: L('المشرفون', 'RBAC', 'RBAC'),
        badge: access?.isRoot && adminRoles.length > 0 ? `${adminRoles.length}` : undefined,
        group: 'SECURITY',
      },
      {
        id: 'security' as const,
        icon: ShieldCheck,
        label: L('الدرع الأمني والتدقيق', 'Sécurité & Audit', 'Security & Audit'),
        mobileLabel: L('الأمان', 'Audit', 'Audit'),
        dot: chainVerifyResult && !chainVerifyResult.valid ? 'rose' : undefined,
        group: 'SECURITY',
      },
      {
        id: 'system' as const,
        icon: Server,
        label: L('فحص النظام والصلاحيات', 'Système & Permissions', 'System & Permissions'),
        mobileLabel: L('النظام', 'Sys', 'System'),
        dot: collectionErrors.some((e) => e.permissionDenied) ? 'rose' : undefined,
        group: 'SECURITY',
      },
    ],
    [
      L,
      users.length,
      globalConfig.maintenanceMode,
      globalConfig.broadcastEnabled,
      adminNotes,
      access?.isRoot,
      adminRoles.length,
      chainVerifyResult,
      collectionErrors,
    ]
  );

  // Command palette items
  const cmdItems = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const actions: {
      id: string;
      label: string;
      hint: string;
      icon: React.ComponentType<{ className?: string }>;
      run: () => void;
    }[] = [
      ...navItems.map((n) => ({
        id: `nav-${n.id}`,
        label: n.label,
        hint: L('انتقال إلى القسم', 'Aller à', 'Jump to tab'),
        icon: n.icon,
        run: () => {
          setTab(n.id);
          setCmdOpen(false);
        },
      })),
      {
        id: 'act-refresh',
        label: L('تحديث كافة البيانات والقياس عن بُعد', 'Actualiser télémétrie', 'Refresh All Telemetry'),
        hint: 'Sync',
        icon: RefreshCw,
        run: () => {
          void loadAllDashboardData();
          setCmdOpen(false);
        },
      },
      {
        id: 'act-reauth',
        label: L('تحديث توكن Firebase وإعادة التحقق من الصلاحيات', 'Rafraîchir jeton Firebase', 'Refresh Firebase Token & Permissions'),
        hint: 'Auth',
        icon: KeyRound,
        run: () => {
          void handleRefreshSessionAndReload();
          setCmdOpen(false);
        },
      },
      {
        id: 'act-diag',
        label: L('تشغيل فحص سرعة الخادم وFirestore', 'Lancer diagnostic réseau', 'Run Live Latency Probe'),
        hint: 'Probe',
        icon: Wifi,
        run: () => {
          setTab('system');
          void handleRunDiagnostics();
          setCmdOpen(false);
        },
      },
      {
        id: 'act-verify-chain',
        label: L('فحص سلامة سلسلة التدقيق SHA-256', 'Vérifier chaîne SHA-256', 'Verify SHA-256 Audit Chain'),
        hint: 'Forensic',
        icon: FileCheck2,
        run: () => {
          setTab('security');
          void handleVerifyChainNow();
          setCmdOpen(false);
        },
      },
      {
        id: 'act-export',
        label: L('تصدير تقرير جنائي JSON', 'Exporter rapport JSON', 'Export Forensic JSON'),
        hint: 'JSON',
        icon: Download,
        run: () => {
          handleExportForensicReport();
          setCmdOpen(false);
        },
      },
      {
        id: 'act-fullscreen',
        label: isFullscreen
          ? L('إلغاء وضع ملء الشاشة', 'Quitter plein écran', 'Exit Fullscreen')
          : L('تفعيل وضع ملء الشاشة', 'Mode plein écran', 'Toggle Fullscreen'),
        hint: 'F',
        icon: isFullscreen ? Minimize2 : Maximize2,
        run: () => {
          setIsFullscreen((v) => !v);
          setCmdOpen(false);
        },
      },
      {
        id: 'act-sidebar',
        label: sidebarCollapsed
          ? L('توسيع الشريط الجانبي', 'Développer le menu', 'Expand Sidebar Rail')
          : L('طي الشريط الجانبي', 'Réduire le menu', 'Collapse Sidebar Rail'),
        hint: 'UI',
        icon: sidebarCollapsed ? PanelLeftOpen : PanelLeftClose,
        run: () => {
          toggleSidebarCollapsed();
          setCmdOpen(false);
        },
      },
      {
        id: 'act-theme',
        label: isLight
          ? L('التبديل إلى الوضع الليلي', 'Passer en mode sombre', 'Switch to Dark Mode')
          : L('التبديل إلى الوضع النهاري', 'Passer en mode clair', 'Switch to Light Mode'),
        hint: 'Theme',
        icon: isLight ? Moon : Sun,
        run: () => {
          handleToggleAdminTheme();
          setCmdOpen(false);
        },
      },
    ];

    if (access?.permissions.canManageConfig) {
      actions.push(
        {
          id: 'act-maint',
          label: globalConfig.maintenanceMode
            ? L('إيقاف وضع الصيانة فوراً', 'Désactiver maintenance', 'Disable Maintenance Mode')
            : L('تفعيل وضع الصيانة فوراً', 'Activer maintenance', 'Enable Maintenance Mode'),
          hint: 'Kill-Switch',
          icon: ShieldAlert,
          run: () => {
            void handleQuickToggleConfig((c) => ({ ...c, maintenanceMode: !c.maintenanceMode }));
            setCmdOpen(false);
          },
        },
        {
          id: 'act-all-clear',
          label: L('استعادة طبيعية (إيقاف الصيانة والبث)', 'Tout rétablir (Maintenance & Annonce OFF)', 'All-Clear Restore (Disable Maint & Broadcast)'),
          hint: 'Playbook',
          icon: CheckCircle2,
          run: () => {
            void handleQuickToggleConfig(
              (c) => ({ ...c, maintenanceMode: false, broadcastEnabled: false }),
              L('تمت استعادة الحالة الطبيعية بنجاح ✓', 'Statut normal rétabli ✓', 'All-clear restore completed ✓')
            );
            setCmdOpen(false);
          },
        }
      );
    }

    if (q) {
      // Also match users and rooms
      for (const u of users.slice(0, 40)) {
        if ((u.displayName || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q)) {
          actions.push({
            id: `u-${u.uid}`,
            label: u.displayName || u.email || u.uid,
            hint: u.email || 'User',
            icon: Users,
            run: () => {
              setTab('users');
              setSelectedUser(u);
              setCmdOpen(false);
            },
          });
        }
      }
    }

    return q
      ? actions.filter((a) => a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q))
      : actions;
  }, [cmdQuery, navItems, access?.permissions.canManageConfig, globalConfig.maintenanceMode, users, L, isFullscreen, sidebarCollapsed, isLight, toggleSidebarCollapsed, handleToggleAdminTheme]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={L('مركز قيادة الإدارة', 'Centre de commande Admin', 'Admin Command Center')}
      className={`mishkah-admin-backdrop fixed inset-0 z-[105] flex items-center justify-center ${
        isFullscreen ? 'p-0' : 'p-0 sm:p-4'
      }`}
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={() => {
        resetSessionTimer();
        onClose();
      }}
      onMouseMove={resetSessionTimer}
      onTouchStart={resetSessionTimer}
      onWheel={resetSessionTimer}
      onScrollCapture={resetSessionTimer}
      onKeyDown={resetSessionTimer}
    >
      <m.div
        initial={{ opacity: 0, scale: 0.96, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 14 }}
        transition={MISHKAH_SPRINGS.sheet}
        onClick={(e) => {
          e.stopPropagation();
          resetSessionTimer();
        }}
        className={`w-full flex flex-col transition-all duration-200 ${
          isFullscreen ? 'max-w-none h-[100dvh]' : 'max-w-[1400px] h-[100dvh] sm:h-[93dvh]'
        }`}
      >
        <div
          className={`mishkah-admin-shell mishkah-surface-adaptive relative flex flex-col h-full overflow-hidden ${
            isFullscreen ? 'rounded-none border-0' : 'rounded-none sm:rounded-[30px] border-0 sm:border'
          }`}
        >
          {/* Architectural Precision Grid + Drifting Ambient Aurora Mesh */}
          <div aria-hidden="true" className="mishkah-admin-grid pointer-events-none absolute inset-0" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="mishkah-aurora-blob absolute -top-32 -start-24 w-96 h-96 rounded-full bg-amber-400/[0.11] blur-3xl" />
            <div className="mishkah-aurora-blob-slow absolute -bottom-36 -end-24 w-[28rem] h-[28rem] rounded-full bg-emerald-400/[0.12] blur-3xl" />
            <div className="mishkah-aurora-blob absolute top-1/3 end-1/4 w-80 h-80 rounded-full bg-sky-400/[0.08] blur-3xl" />
          </div>

          {/* Sovereign Mission-Control Header */}
          <header className="mishkah-admin-header relative z-10 flex items-center justify-between gap-2 px-3.5 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:py-3.5 border-b shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-amber-400/25 via-amber-300/15 to-emerald-500/25 border border-amber-400/45 flex items-center justify-center shrink-0 shadow-[0_0_28px_rgba(251,191,36,0.22)]">
                <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
                <span
                  aria-hidden="true"
                  className="mishkah-beacon-ring absolute -bottom-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 text-emerald-400 ring-2 ring-slate-950/60"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-lg font-black text-white tracking-tight truncate">
                    {L('مركز القيادة السيادي — مِشكاة', 'Commandement Mishkah', 'Mishkah Sovereign Command')}
                  </h2>
                  {access?.isAdmin && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-200 border border-emerald-400/40">
                      <ShieldCheck className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      {access.isRoot ? L('المالك الأعلى', 'ROOT', 'ROOT') : access.role}
                    </span>
                  )}
                  {globalConfig.maintenanceMode && (
                    <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-rose-500/20 text-rose-200 border border-rose-400/40 animate-pulse">
                      {L('صيانة نشطة', 'MAINTENANCE', 'MAINTENANCE ON')}
                    </span>
                  )}
                </div>
                <p className="text-[10px] sm:text-[11px] text-white/60 truncate flex items-center gap-1.5">
                  <span>{access?.email || ROOT_ADMIN_EMAIL}</span>
                  <span>•</span>
                  <span className={access?.serverVerified ? 'text-emerald-300/90 font-semibold' : 'text-amber-300/90 font-semibold'}>
                    {access?.serverVerified
                      ? L('موثق تشفيرياً RS256', 'RS256 Vérifié', 'RS256 Verified')
                      : L('تحقق سحابي/محلي', 'Vérif. Claims', 'Claims Verified')}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Integrated Light/Dark Mode Switcher */}
              <button
                type="button"
                onClick={handleToggleAdminTheme}
                aria-label={isLight ? L('الوضع الليلي', 'Mode sombre', 'Dark Mode') : L('الوضع النهاري', 'Mode clair', 'Light Mode')}
                title={isLight ? L('تبديل إلى الوضع الليلي', 'Passer en mode sombre', 'Switch to Dark Mode') : L('تبديل إلى الوضع النهاري', 'Passer en mode clair', 'Switch to Light Mode')}
                className="p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-amber-300 transition active:scale-95 touch-manipulation"
              >
                {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>

              {access?.isAdmin && stepUpUnlocked && (
                <>
                  {/* Mobile/Tablet Command Palette Trigger */}
                  <button
                    type="button"
                    onClick={() => {
                      setCmdOpen(true);
                      setCmdQuery('');
                    }}
                    className="md:hidden p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-amber-300 transition active:scale-95 touch-manipulation"
                    aria-label={L('أوامر سريعة', 'Commandes rapides', 'Command Palette')}
                    title={L('أوامر سريعة', 'Commandes', 'Palette')}
                  >
                    <Search className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCmdOpen(true);
                      setCmdQuery('');
                    }}
                    className="mishkah-shine-on-hover hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[11px] font-semibold text-white/80 transition"
                    title="Ctrl+K / ⌘K"
                  >
                    <Command className="w-3.5 h-3.5 text-amber-300" />
                    <span>{L('أوامر سريعة', 'Commandes', 'Palette')}</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-black/30 border border-white/10 text-[9px] font-mono text-white/60">
                      ⌘K
                    </kbd>
                  </button>

                  {/* Fullscreen Toggle */}
                  <button
                    type="button"
                    onClick={() => setIsFullscreen((v) => !v)}
                    className="hidden sm:inline-flex p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-white/85 transition active:scale-95 touch-manipulation"
                    title={
                      isFullscreen
                        ? L('إلغاء ملء الشاشة (F)', 'Quitter plein écran (F)', 'Exit Fullscreen (F)')
                        : L('ملء الشاشة (F)', 'Plein écran (F)', 'Fullscreen (F)')
                    }
                    aria-label={L('ملء الشاشة', 'Plein écran', 'Toggle Fullscreen')}
                  >
                    {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>

                  <div
                    className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/15 text-[10px] sm:text-[11px] font-mono text-amber-200"
                    title={L('قفل تلقائي للجلسة', 'Verrouillage auto', 'Auto-lock session timer')}
                  >
                    <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-300" />
                    {formatCountdown(sessionSecLeft)}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setAutoRefreshSec((prev) => (prev === 0 ? 30 : prev === 30 ? 60 : 0))
                    }
                    className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono font-bold transition ${
                      autoRefreshSec > 0
                        ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-white/65'
                    }`}
                    title={L('تحديث تلقائي مباشر للوحة', 'Actualisation automatique', 'Live Auto-Refresh Pulse')}
                  >
                    <Radio className={`w-3 h-3 ${autoRefreshSec > 0 ? 'animate-pulse text-emerald-300' : ''}`} />
                    {autoRefreshSec > 0 ? `LIVE ${autoRefreshSec}s` : L('يدوي', 'Manuel', 'Manual')}
                  </button>

                  <button
                    type="button"
                    onClick={() => void loadAllDashboardData()}
                    disabled={loadingData}
                    className="p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.18] border border-white/15 text-white/85 transition active:scale-95 touch-manipulation"
                    title={L('تحديث فوري', 'Actualiser', 'Refresh telemetry')}
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                  </button>

                  {pinState.enabled && (
                    <button
                      type="button"
                      onClick={handleLockVaultNow}
                      className="p-2 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 transition active:scale-95 touch-manipulation"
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
                className="p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.18] border border-white/15 text-white/85 transition active:scale-95 touch-manipulation"
                aria-label={L('إغلاق', 'Fermer', 'Close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Floating Feedback Toast (anchored cleanly inside modal shell) */}
          <AnimatePresence>
            {quickToast && (
              <m.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute top-16 sm:top-[4.5rem] inset-x-0 z-[140] flex justify-center px-4 pointer-events-none"
              >
                <div
                  className={`px-4 py-2 rounded-2xl border backdrop-blur-2xl text-xs font-bold shadow-2xl ${
                    quickToast.type === 'error'
                      ? 'bg-rose-950/95 border-rose-400/60 text-rose-100'
                      : 'bg-emerald-950/95 border-emerald-400/60 text-emerald-100'
                  }`}
                >
                  {quickToast.text}
                </div>
              </m.div>
            )}
          </AnimatePresence>

          {/* Main Body */}
          {verifying ? (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-20 px-6 text-center gap-4">
              <div className="w-16 h-16 rounded-3xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center shadow-[0_0_40px_rgba(251,191,36,0.2)]">
                <Shield className="w-8 h-8 text-amber-300 animate-pulse" />
              </div>
              <div>
                <p className="text-sm font-black text-white">
                  {L('جاري التحقق التشفيري من الهوية والصلاحيات...', 'Vérification cryptographique...', 'Running Zero-Trust RS256 Verification...')}
                </p>
                <p className="text-xs text-white/60 mt-1">
                  {L('فحص توقيع Google JWT وقاعدة الصلاحيات المحمية', 'Contrôle JWT & RBAC Firestore', 'Validating Firebase ID Token & RBAC Policy')}
                </p>
              </div>
            </div>
          ) : !access?.isAdmin ? (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-12 sm:py-16 px-6 text-center gap-5">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-amber-400/20 to-rose-500/20 border border-amber-300/40 flex items-center justify-center shadow-[0_0_40px_rgba(251,191,36,0.18)]">
                <ShieldAlert className="w-8 h-8 text-amber-200" />
              </div>
              <div className="max-w-md space-y-2.5">
                <h3 className="text-lg font-black text-white">
                  {L('بوابة الدخول الآمن — مركز القيادة', 'Portail sécurisé — Centre Admin', 'Zero-Trust Admin Sign-In Gate')}
                </h3>
                <p className="text-xs text-white/70 leading-relaxed">
                  {L(
                    `هذه اللوحة مخصصة حصرياً للمشرف الأعلى (${ROOT_ADMIN_EMAIL}) والمفوضين المعتمدين ببريد Google موثق.`,
                    `Réservé exclusivement à l'administrateur principal (${ROOT_ADMIN_EMAIL}) et aux admins délégués.`,
                    `Restricted exclusively to the Root Super Admin (${ROOT_ADMIN_EMAIL}) and verified delegated admins.`
                  )}
                </p>

                {/* Live Account & Session Status Card */}
                <div className="mt-3 p-3.5 rounded-2xl bg-white/[0.04] border border-white/12 text-start space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-white/55">{L('الحساب الحالي:', 'Compte actif :', 'Current account:')}</span>
                    <span dir="ltr" className="font-mono font-bold text-amber-100 truncate max-w-[220px]">
                      {access?.tokenEmail || googleUser?.email || L('غير مسجل', 'Non connecté', 'Not signed in')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-white/55">{L('جلسة Firebase:', 'Session Firebase :', 'Firebase session:')}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold text-[10px] border ${
                        access?.hasFirebaseSession
                          ? 'bg-emerald-500/20 border-emerald-300/35 text-emerald-200'
                          : 'bg-rose-500/20 border-rose-300/35 text-rose-200'
                      }`}
                    >
                      {access?.hasFirebaseSession
                        ? L('متصلة ✓', 'Active ✓', 'Connected ✓')
                        : L('غير نشطة / منتهية', 'Inactive / Expirée', 'Inactive / Expired')}
                    </span>
                  </div>
                  {access?.errorCode && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-white/55">{L('رمز التشخيص:', 'Code :', 'Diagnostic code:')}</span>
                      <span dir="ltr" className="font-mono text-[10px] text-rose-300">
                        {access.errorCode}
                      </span>
                    </div>
                  )}
                </div>

                {access?.reason && (
                  <p className="text-[11px] font-mono text-rose-200/95 bg-rose-500/12 border border-rose-400/25 rounded-xl px-3 py-2">
                    {access.reason}
                  </p>
                )}

                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
                  <button
                    type="button"
                    disabled={reauthing}
                    onClick={() => void handleForceGoogleReauth()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg hover:brightness-110 active:scale-[0.98] disabled:opacity-50 transition touch-manipulation"
                  >
                    <RefreshCw className={`w-4 h-4 ${reauthing ? 'animate-spin' : ''}`} />
                    <span>
                      {reauthing
                        ? L('جاري المصادقة...', 'Connexion...', 'Authenticating...')
                        : L('تسجيل الدخول بحساب المشرف عبر Google', 'Connexion Admin avec Google', 'Sign in as Admin with Google')}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={reauthing}
                    onClick={() => void handleRefreshSessionAndReload()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-2xl bg-white/10 hover:bg-white/18 border border-white/20 text-white font-bold text-xs sm:text-sm disabled:opacity-50 transition touch-manipulation"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-300" />
                    <span>{L('إعادة التحقق وتحديث التوكن', 'Revérifier le jeton', 'Re-verify & Refresh Token')}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : !stepUpUnlocked ? (
            /* Step-Up 2FA Vault PIN Gate */
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-14 px-6">
              <form
                onSubmit={handleVerifyPin}
                className="w-full max-w-sm rounded-3xl bg-white/[0.04] border border-amber-300/30 p-6 space-y-4 text-center shadow-2xl backdrop-blur-xl"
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
                  dir="ltr"
                  className="w-full text-center tracking-[0.6em] text-xl font-black py-3 rounded-2xl bg-slate-900/90 border border-white/20 text-amber-200 focus:outline-none focus:border-amber-400"
                />
                {pinError && <p className="text-xs text-rose-300 font-semibold">{pinError}</p>}
                <button
                  type="submit"
                  disabled={pinInput.length !== 6}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-black text-sm disabled:opacity-40 transition hover:brightness-110"
                >
                  {L('فتح مركز القيادة', 'Déverrouiller', 'Unlock Command Center')}
                </button>
              </form>
            </div>
          ) : (
            /* Authenticated Shell: Desktop Sidebar Rail + Tablet Pills + Main Stage + Mobile Dock */
            <div className="relative z-10 flex-1 flex flex-col lg:flex-row min-h-0">
              {/* Desktop Mission-Control Collapsible Sidebar Rail with Morphing Active Pill */}
              <aside
                className={`mishkah-admin-rail hidden lg:flex shrink-0 flex-col justify-between border-e gap-4 overflow-y-auto backdrop-blur-xl transition-all duration-200 ${
                  sidebarCollapsed ? 'lg:w-[76px] p-2.5' : 'lg:w-64 p-4'
                }`}
              >
                <div className="space-y-4">
                  <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-1'}`}>
                    {!sidebarCollapsed && (
                      <span className="text-[10px] font-black tracking-widest text-white/40 uppercase">
                        {L('التنقل', 'NAVIGATION', 'NAVIGATION')}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={toggleSidebarCollapsed}
                      className="p-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-white/70 hover:text-white transition"
                      title={
                        sidebarCollapsed
                          ? L('توسيع القائمة', 'Développer', 'Expand rail')
                          : L('طي القائمة', 'Réduire', 'Collapse rail')
                      }
                      aria-label={L('تبديل عرض الشريط الجانبي', 'Basculer le menu', 'Toggle sidebar rail')}
                    >
                      {sidebarCollapsed ? (
                        <PanelLeftOpen className="w-3.5 h-3.5" />
                      ) : (
                        <PanelLeftClose className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {(['COMMAND', 'OPERATIONS', 'SECURITY'] as const).map((grp) => (
                    <div key={grp} className="space-y-1.5">
                      {!sidebarCollapsed && (
                        <p className="px-2.5 text-[10px] font-black tracking-widest text-white/40 uppercase">
                          {grp === 'COMMAND'
                            ? L('القيادة', 'COMMANDEMENT', 'COMMAND')
                            : grp === 'OPERATIONS'
                              ? L('العمليات', 'OPÉRATIONS', 'OPERATIONS')
                              : L('الأمان والنظام', 'SÉCURITÉ', 'SECURITY')}
                        </p>
                      )}
                      <div className="space-y-1">
                        {navItems
                          .filter((item) => item.group === grp)
                          .map((item) => {
                            const Icon = item.icon;
                            const active = tab === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => setTab(item.id)}
                                title={sidebarCollapsed ? item.label : undefined}
                                className={`relative w-full flex items-center ${
                                  sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2.5 px-3 py-2.5'
                                } rounded-2xl text-xs font-bold transition-colors ${
                                  active
                                    ? 'text-amber-50'
                                    : 'text-white/65 hover:text-white hover:bg-white/[0.05]'
                                }`}
                              >
                                {active && (
                                  <m.span
                                    layoutId="admin-rail-active-pill"
                                    transition={MISHKAH_SPRINGS.dockLens}
                                    className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-r from-amber-400/20 via-amber-300/12 to-emerald-400/18 border border-amber-400/45 shadow-[0_8px_24px_rgba(251,191,36,0.14)]"
                                  />
                                )}
                                <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                                  <Icon className={`w-4 h-4 shrink-0 transition-transform ${active ? 'text-amber-300 scale-110' : ''}`} />
                                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                                </span>
                                {!sidebarCollapsed && (
                                  <span className="relative z-10 flex items-center gap-1.5 shrink-0">
                                    {item.dot && (
                                      <span
                                        className={`w-2 h-2 rounded-full ${
                                          item.dot === 'rose'
                                            ? 'bg-rose-400 animate-pulse'
                                            : 'bg-emerald-400 animate-pulse'
                                        }`}
                                      />
                                    )}
                                    {item.badge && (
                                      <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] font-mono text-white/80">
                                        {item.badge}
                                      </span>
                                    )}
                                  </span>
                                )}
                                {sidebarCollapsed && item.dot && (
                                  <span
                                    className={`absolute top-1.5 end-1.5 z-10 w-1.5 h-1.5 rounded-full ${
                                      item.dot === 'rose'
                                        ? 'bg-rose-400 animate-pulse'
                                        : 'bg-emerald-400 animate-pulse'
                                    }`}
                                  />
                                )}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Sidebar Bottom Mini Identity, Version & Posture Progress Card */}
                {sidebarCollapsed ? (
                  <div
                    className="mishkah-admin-card rounded-2xl p-2 flex flex-col items-center gap-1 text-center"
                    title={`${L('الأمان', 'Sécurité', 'Posture')}: ${securityPostureScore}% • v${APP_VERSION}`}
                  >
                    <span className="text-[11px] font-black text-emerald-300">{securityPostureScore}%</span>
                    <span className="text-[9px] font-mono text-amber-200">v{APP_VERSION}</span>
                  </div>
                ) : (
                  <div className="mishkah-admin-card rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-[10px] text-white/55">
                      <span>{L('الإصدار الحالي', 'Version', 'Build')}</span>
                      <span className="font-mono font-bold text-amber-200">v{APP_VERSION}</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-white/55">
                      <span>{L('صلاحية التعديل', 'Config', 'Config Access')}</span>
                      <span className={access.permissions.canManageConfig ? 'text-emerald-300 font-bold' : 'text-white/60'}>
                        {access.permissions.canManageConfig ? 'RW' : access.permissions.canSendBroadcasts ? 'BC' : 'RO'}
                      </span>
                    </div>
                    <div className="space-y-1 pt-1.5 border-t border-white/10">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-white/55">{L('الأمان', 'Sécurité', 'Posture')}</span>
                        <span className="font-black text-emerald-300">{securityPostureScore}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden mishkah-scan-line">
                        <m.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: securityPostureScore / 100 }}
                          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                          className="h-full w-full ltr:origin-left rtl:origin-right rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </aside>

              {/* Tablet Horizontal Navigation Pills with Morphing Indicator */}
              <div className="hidden sm:flex lg:hidden items-center gap-1.5 px-5 py-2.5 border-b border-white/10 overflow-x-auto no-scrollbar bg-white/[0.02] shrink-0">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                        active ? 'text-amber-100' : 'text-white/70 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {active && (
                        <m.span
                          layoutId="admin-tablet-active-pill"
                          transition={MISHKAH_SPRINGS.dockLens}
                          className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-r from-amber-400/25 to-emerald-400/20 border border-amber-300/45"
                        />
                      )}
                      <Icon className="relative z-10 w-3.5 h-3.5" />
                      <span className="relative z-10">{item.label}</span>
                      {item.dot && (
                        <span
                          className={`relative z-10 w-1.5 h-1.5 rounded-full ${
                            item.dot === 'rose' ? 'bg-rose-400' : 'bg-emerald-400'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Content Stage */}
              <main className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-5">
                {/* Sticky Unsaved Config Changes Banner */}
                <AnimatePresence>
                  {hasUnsavedChanges && (
                    <m.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="sticky top-0 z-20 rounded-2xl p-3 bg-amber-500/20 border border-amber-400/50 backdrop-blur-xl flex flex-wrap items-center justify-between gap-2.5 shadow-lg"
                    >
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-100 min-w-0">
                        <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                        <span className="truncate">
                          {L(
                            'لديك تعديلات غير محفوظة على إعدادات النظام السحابية',
                            'Modifications non publiées en attente',
                            'You have unsaved cloud configuration changes'
                          )}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleDiscardConfigChanges}
                          disabled={configSaving}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white disabled:opacity-50 transition"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          {L('تراجع', 'Annuler', 'Discard')}
                        </button>
                        {(access.permissions.canManageConfig || access.permissions.canSendBroadcasts) && (
                          <button
                            type="button"
                            onClick={() => void handleSaveConfig()}
                            disabled={configSaving}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 text-[11px] font-black hover:brightness-110 disabled:opacity-50 transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {configSaving
                              ? L('جاري الحفظ...', 'Sauvegarde...', 'Saving...')
                              : L('حفظ ونشر الآن', 'Publier', 'Save Changes')}
                          </button>
                        )}
                      </div>
                    </m.div>
                  )}
                </AnimatePresence>

                {/* Firebase Auth Session & Firestore Permission Doctor Banner */}
                {(access.needsReauth || collectionErrors.some((e) => e.permissionDenied)) && (
                  <div className="rounded-2xl p-3.5 sm:p-4 bg-gradient-to-r from-rose-500/20 via-amber-500/15 to-rose-500/10 border border-rose-400/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-black text-rose-100 flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
                        {access.needsReauth
                          ? L(
                              'جلسة Firebase Auth غير نشطة على هذا الجهاز (يسبب خطأ Missing or insufficient permissions)',
                              'Session Firebase Auth inactive sur cet appareil',
                              'Firebase Auth session is not active on this device'
                            )
                          : L(
                              `رُصدت مشكلة صلاحيات Firestore في: ${collectionErrors
                                .filter((e) => e.permissionDenied)
                                .map((e) => e.collection)
                                .join(', ')}`,
                              `Erreur de permissions Firestore détectée (${collectionErrors
                                .filter((e) => e.permissionDenied)
                                .map((e) => e.collection)
                                .join(', ')})`,
                              `Firestore permission issue detected on: ${collectionErrors
                                .filter((e) => e.permissionDenied)
                                .map((e) => e.collection)
                                .join(', ')}`
                            )}
                      </p>
                      <p className="text-[11px] text-white/75 leading-relaxed">
                        {access.needsReauth
                          ? L(
                              'لتنفيذ قراءة وكتابة سحابية في Firestore، أعد تسجيل الدخول بحساب Google الموثق أو حدّث التوكن.',
                              'Reconnectez votre compte Google vérifié pour activer les écritures Firestore.',
                              'Re-sign in with your verified Google account or force-refresh the Firebase ID token.'
                            )
                          : L(
                              'جرّب تحديث التوكن أولاً، وإذا استمرت المشكلة فتأكد من نشر قواعد firestore.rules المحدّثة على مشروع Firebase.',
                              'Rafraîchissez le jeton ou vérifiez le déploiement de firestore.rules.',
                              'Try refreshing your token first; if it persists, deploy the updated firestore.rules to Firebase.'
                            )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={reauthing}
                        onClick={() => void handleRefreshSessionAndReload()}
                        className="px-3 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 text-[11px] font-bold text-amber-100 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 inline me-1 ${reauthing ? 'animate-spin' : ''}`} />
                        {L('تحديث التوكن', 'Rafraîchir', 'Refresh Token')}
                      </button>
                      <button
                        type="button"
                        disabled={reauthing}
                        onClick={() => void handleForceGoogleReauth()}
                        className="px-3 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/45 text-[11px] font-bold text-emerald-100 disabled:opacity-50"
                      >
                        <KeyRound className="w-3.5 h-3.5 inline me-1" />
                        {L('تجديد دخول Google', 'Reconnecter Google', 'Re-Sign In Google')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('system')}
                        className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white"
                      >
                        {L('التشخيص', 'Diagnostic', 'Inspect')}
                      </button>
                    </div>
                  </div>
                )}

                <AnimatePresence mode="wait">
                  {/* ==================== TAB 1: OVERVIEW ==================== */}
                  {tab === 'overview' && (
                    <m.div
                      key="overview"
                      variants={staggerContainer}
                      initial="hidden"
                      animate="visible"
                      exit={{ opacity: 0, y: -8 }}
                      className="space-y-5"
                    >
                      {/* Live Operations Status Strip */}
                      <m.div
                        variants={bentoItem}
                        className="mishkah-admin-card rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          <span className="inline-flex items-center gap-1.5 font-bold text-white/75">
                            <Clock className="w-3.5 h-3.5 text-sky-300" />
                            <span>{L('آخر مزامنة:', 'Synchro :', 'Last sync:')}</span>
                            <span className="font-mono text-white">
                              {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : '—'}
                            </span>
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold border ${
                              collectionErrors.some((e) => e.permissionDenied)
                                ? 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                                : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                            }`}
                          >
                            {collectionErrors.some((e) => e.permissionDenied)
                              ? L('Firestore: تنبيه صلاحيات', 'Firestore : Alerte', 'Firestore: Denied')
                              : L('Firestore: متصل', 'Firestore : OK', 'Firestore: Healthy')}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold border ${
                              chainVerifyResult?.valid
                                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                                : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                            }`}
                          >
                            {chainVerifyResult?.valid
                              ? L('SHA-256: سليم', 'SHA-256 : Valide', 'Audit Chain: OK')
                              : L('SHA-256: قيد الفحص', 'SHA-256 : Check', 'Audit Chain: Check')}
                          </span>
                          {globalConfig.maintenanceMode && (
                            <span className="px-2 py-0.5 rounded-full font-black bg-rose-500/20 border border-rose-400/45 text-rose-200 animate-pulse">
                              {L('الصيانة مفعّلة', 'MAINTENANCE ON', 'MAINTENANCE ON')}
                            </span>
                          )}
                          {globalConfig.broadcastEnabled && (
                            <span className="px-2 py-0.5 rounded-full font-black bg-emerald-500/20 border border-emerald-400/45 text-emerald-200">
                              {L('بث نشط', 'ANNONCE ACTIVE', 'BROADCAST LIVE')}
                            </span>
                          )}
                          {hasUnsavedChanges && (
                            <span className="px-2 py-0.5 rounded-full font-black bg-amber-500/20 border border-amber-400/45 text-amber-200">
                              {L('تغييرات معلّقة', 'Non publié', 'Pending Edits')}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setTab('site')}
                            className={`px-2.5 py-0.5 rounded-full font-black border transition ${
                              globalConfig.siteControl?.ramadanModeOverride === 'force_on'
                                ? 'bg-amber-400/25 border-amber-300/55 text-amber-100'
                                : adminRamadanPreview
                                  ? 'bg-rose-500/20 border-rose-400/45 text-rose-100'
                                  : 'bg-white/5 border-white/15 text-white/70 hover:text-white hover:bg-white/10'
                            }`}
                          >
                            {globalConfig.siteControl?.ramadanModeOverride === 'force_on'
                              ? L('🌙 رمضان: مُفعّل للجميع', '🌙 Ramadan: LIVE', '🌙 Ramadan: LIVE')
                              : adminRamadanPreview
                                ? L('🌙 رمضان: معاينة فقط', '🌙 Ramadan: Aperçu', '🌙 Ramadan: Preview')
                                : L('🌙 رمضان: متوقف (تحكم)', '🌙 Ramadan: Off', '🌙 Ramadan: Off')}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => void loadAllDashboardData()}
                          disabled={loadingData}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-200 hover:underline disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3 h-3 ${loadingData ? 'animate-spin' : ''}`} />
                          {L('تحديث (R)', 'Actualiser (R)', 'Refresh (R)')}
                        </button>
                      </m.div>

                      {/* Top Mission-Control Hero Bento: Radar Shield + 4 Spotlight KPI Cards */}
                      <m.div variants={bentoItem} className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                        {/* Zero-Trust Concentric Radar Shield Card */}
                        <div className="mishkah-admin-card mishkah-card-lift xl:col-span-5 rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-emerald-500/[0.12] via-transparent to-amber-500/[0.10] border-emerald-400/30 flex items-center gap-4">
                          <SecurityPostureRing
                            score={securityPostureScore}
                            label={L('الأمان', 'Sécurité', 'Posture')}
                          />
                          <div className="min-w-0 flex-1 space-y-2.5">
                            <div>
                              <h3 className="text-sm sm:text-base font-black text-white">
                                {L('درع الحماية الصفري', 'Bouclier Zero-Trust', 'Zero-Trust Security Shield')}
                              </h3>
                              <p className="text-[11px] text-white/60 leading-relaxed">
                                {pinState.enabled
                                  ? L('حماية قصوى: RS256 + 2FA PBKDF2 + سلسلة SHA-256', 'Protection maximale active', 'Maximum posture active')
                                  : L('فعّل رمز 2FA للوصول إلى درجة 100%', 'Activez 2FA pour atteindre 100%', 'Enable 2FA Vault PIN for 100%')}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                ['RS256', access.serverVerified],
                                ['2FA PIN', pinState.enabled],
                                ['SHA-256', Boolean(chainVerifyResult?.valid)],
                              ].map(([tag, ok]) => (
                                <span
                                  key={String(tag)}
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                                    ok
                                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                                      : 'bg-white/5 border-white/10 text-white/45'
                                  }`}
                                >
                                  {tag} {ok ? '✓' : '•'}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* 4 Next-Gen Spotlight Bento KPI Cards with Sparklines */}
                        <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <CommandKpiCard
                            label={L('المستخدمون', 'Profils', 'Users')}
                            value={users.length}
                            subtitle={`${analytics.active24h} ${L('نشط/24س', 'actifs/24h', 'active 24h')}`}
                            icon={Users}
                            accent="sky"
                            sparkline={activityTimeline.map((b) => b.userSyncs)}
                          />
                          <CommandKpiCard
                            label={L('الخزنة المشفرة', 'Coffres AES', 'AES Vaults')}
                            value={analytics.vaultBackupsCount}
                            subtitle={L('نسخة سحابية', 'sauvegardes', 'backups')}
                            icon={Lock}
                            accent="emerald"
                            sparkline={activityTimeline.map((b) => b.auditEvents)}
                          />
                          <CommandKpiCard
                            label={L('الخادم', 'Serveur', 'Runtime')}
                            value={telemetry ? `${telemetry.memory.heapUsedMb}` : `v${APP_VERSION}`}
                            suffix={telemetry ? 'M' : ''}
                            subtitle={
                              telemetry
                                ? `${L('تشغيل:', 'Up:', 'Up:')} ${formatDuration(telemetry.runtime.uptimeSec)}`
                                : L('الوضع السحابي', 'Cloud Client', 'Cloud Mode')
                            }
                            icon={Cpu}
                            accent="violet"
                            sparkline={[18, 22, 19, 25, 24, telemetry ? telemetry.memory.heapUsedMb : 26]}
                          />
                        </div>
                      </m.div>

                      {/* Smooth Spline Telemetry Chart + Shimmer Executive Command Matrix */}
                      <m.div variants={bentoItem} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="mishkah-admin-card lg:col-span-2 rounded-3xl p-4 sm:p-5 space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-black text-white flex items-center gap-2">
                                <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                                {L('نبض النشاط والمزامنة (آخر 14 يوماً)', 'Activité & Synchro (14j)', '14-Day Telemetry & Sync Pulse')}
                              </h3>
                              <p className="text-[11px] text-white/55 mt-0.5">
                                {L(
                                  `بيانات حقيقية من ${users.length} مستخدم و${auditLogs.length} سجل تدقيق`,
                                  `Données réelles : ${users.length} profils & ${auditLogs.length} logs`,
                                  `Live buckets from ${users.length} profiles & ${auditLogs.length} audit events`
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

                          <ActivityPulseChart
                            buckets={activityTimeline}
                            syncLabel={L('مزامنة المستخدمين', 'Synchros', 'User Syncs')}
                            auditLabel={L('أحداث التدقيق', 'Audit', 'Audit Events')}
                          />
                        </div>

                        <div className="mishkah-admin-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3">
                          <div className="space-y-2.5">
                            <h3 className="text-sm font-black text-white flex items-center gap-2">
                              <Sparkles className="w-4 h-4 text-amber-300" />
                              {L('أوامر تنفيذية سريعة', 'Actions rapides', 'Command Actions')}
                            </h3>
                            <button
                              type="button"
                              onClick={() => setTab('config')}
                              className="mishkah-shine-on-hover w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-xs font-bold text-amber-100 transition active:scale-[0.99]"
                            >
                              <span className="flex items-center gap-2">
                                <Megaphone className="w-3.5 h-3.5" />
                                {L('استوديو الصيانة والبث', 'Maintenance / Annonce', 'Policy & Broadcast Studio')}
                              </span>
                              <span>→</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTab('security');
                                void handleVerifyChainNow();
                              }}
                              className="mishkah-shine-on-hover w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs font-bold text-emerald-100 transition active:scale-[0.99]"
                            >
                              <span className="flex items-center gap-2">
                                <FileCheck2 className="w-3.5 h-3.5" />
                                {L('فحص سلامة سلسلة SHA-256', 'Vérifier chaîne audit', 'Verify SHA-256 Chain')}
                              </span>
                              <span>→</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTab('system');
                                void handleRunDiagnostics();
                              }}
                              className="mishkah-shine-on-hover w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/30 text-xs font-bold text-violet-100 transition active:scale-[0.99]"
                            >
                              <span className="flex items-center gap-2">
                                <Gauge className="w-3.5 h-3.5" />
                                {L('فحص الخادم والكمون الحي', 'Sonde latence API', 'Run Live Latency Probe')}
                              </span>
                              <span>→</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleExportForensicReport}
                              className="mishkah-shine-on-hover w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-xs font-bold text-sky-100 transition active:scale-[0.99]"
                            >
                              <span className="flex items-center gap-2">
                                <Download className="w-3.5 h-3.5" />
                                {L('تصدير تقرير جنائي JSON', 'Exporter rapport JSON', 'Export Forensic JSON')}
                              </span>
                              <span>↓</span>
                            </button>
                          </div>
                        </div>
                      </m.div>

                      {/* Spiritual Analytics + Platform Donut + Instant Cloud Kill-Switches */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-3xl p-4 sm:p-5 bg-white/[0.03] border border-white/10 space-y-3.5">
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-black text-white flex items-center gap-2">
                              <Sparkles className="w-4 h-4 text-amber-300" />
                              {L('تحليلات التفاعل الروحي', 'Analytique Spirituelle', 'Spiritual Engagement')}
                            </h3>
                            <span className="text-[11px] font-mono text-emerald-300">
                              {analytics.active24h} {L('نشط اليوم', 'actifs 24h', 'active 24h')}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="rounded-2xl p-3 bg-slate-950/60 border border-white/10">
                              <p className="text-base sm:text-lg font-black text-amber-200">
                                {analytics.totalTasbih.toLocaleString()}
                              </p>
                              <p className="text-[10px] text-white/55">{L('إجمالي التسبيح', 'Total Tasbih', 'Total Tasbih')}</p>
                            </div>
                            <div className="rounded-2xl p-3 bg-slate-950/60 border border-white/10">
                              <p className="text-base sm:text-lg font-black text-emerald-200">
                                {analytics.avgKhatmahCycle}
                              </p>
                              <p className="text-[10px] text-white/55">{L('متوسط الختمات', 'Moy. Khatmah', 'Avg Khatmah')}</p>
                            </div>
                            <div className="rounded-2xl p-3 bg-slate-950/60 border border-white/10">
                              <p className="text-base sm:text-lg font-black text-sky-200">
                                {analytics.vaultBackupsCount}
                              </p>
                              <p className="text-[10px] text-white/55">{L('نسخ الخزنة', 'Coffres AES', 'AES Vaults')}</p>
                            </div>
                          </div>

                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center justify-between text-[11px] text-white/65">
                              <span>{L('توزيع نشاط المستخدمين', 'Activité utilisateurs', 'User Activity Breakdown')}</span>
                              <span className="font-mono">
                                {analytics.active24h} / {analytics.active7d} / {analytics.inactive}
                              </span>
                            </div>
                            <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden flex">
                              {users.length > 0 && (
                                <>
                                  <div
                                    className="h-full bg-emerald-400 transition-all"
                                    style={{ width: `${(analytics.active24h / users.length) * 100}%` }}
                                  />
                                  <div
                                    className="h-full bg-amber-400 transition-all"
                                    style={{ width: `${(analytics.active7d / users.length) * 100}%` }}
                                  />
                                  <div
                                    className="h-full bg-white/25 transition-all"
                                    style={{ width: `${(analytics.inactive / users.length) * 100}%` }}
                                  />
                                </>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-[10px] text-white/55">
                              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> 24h</span>
                              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> 7d</span>
                              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-white/30" /> +7d</span>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-3xl p-4 sm:p-5 bg-white/[0.03] border border-white/10 space-y-4">
                          <h3 className="text-sm font-black text-white flex items-center gap-2">
                            <Sliders className="w-4 h-4 text-sky-300" />
                            {L('توزيع المنصات ومفاتيح التحكم الفوري', 'Plateformes & Contrôle Live', 'Platforms & Cloud Kill-Switches')}
                          </h3>

                          <PlatformDonutChart
                            android={analytics.platforms.android}
                            web={analytics.platforms.web}
                            ios={analytics.platforms.ios}
                          />

                          {access.permissions.canManageConfig && (
                            <div className="pt-2 border-t border-white/10 space-y-2">
                              <p className="text-[10px] font-bold text-white/50 uppercase">
                                {L('مفاتيح فورية (حفظ سحابي مباشر)', 'Contrôle rapide en direct', 'Instant Cloud Switches')}
                              </p>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                <button
                                  type="button"
                                  disabled={configSaving}
                                  onClick={() =>
                                    void handleQuickToggleConfig((c) => ({ ...c, maintenanceMode: !c.maintenanceMode }))
                                  }
                                  className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border transition flex items-center justify-between ${
                                    globalConfig.maintenanceMode
                                      ? 'bg-rose-500/25 border-rose-400/50 text-rose-100'
                                      : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                                  }`}
                                >
                                  <span>{L('الصيانة', 'Maint.', 'Maint.')}</span>
                                  <span className="font-mono">{globalConfig.maintenanceMode ? 'ON' : 'OFF'}</span>
                                </button>
                                {(
                                  [
                                    ['aiCompanionEnabled', L('الذكاء', 'IA', 'AI')],
                                    ['cloudVaultEnabled', L('الخزنة', 'Coffre', 'Vault')],
                                    ['autoUpdatesEnabled', L('التحديث', 'Maj', 'Updates')],
                                  ] as const
                                ).map(([flagKey, shortLabel]) => {
                                  const on = globalConfig.featureFlags[flagKey];
                                  return (
                                    <button
                                      key={flagKey}
                                      type="button"
                                      disabled={configSaving}
                                      onClick={() =>
                                        void handleQuickToggleConfig((c) => ({
                                          ...c,
                                          featureFlags: {
                                            ...c.featureFlags,
                                            [flagKey]: !c.featureFlags[flagKey],
                                          },
                                        }))
                                      }
                                      className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border transition flex items-center justify-between ${
                                        on
                                          ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                                          : 'bg-white/5 border-white/10 text-white/45'
                                      }`}
                                    >
                                      <span>{shortLabel}</span>
                                      <span className="font-mono">{on ? 'ON' : 'OFF'}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Quick Emergency Playbooks (for Config Admins) */}
                      {access.permissions.canManageConfig && (
                        <m.div variants={bentoItem} className="mishkah-admin-card rounded-3xl p-4 sm:p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-black text-white flex items-center gap-2">
                              <ShieldAlert className="w-4 h-4 text-rose-300" />
                              {L('أدلة الطوارئ والتدخل السريع', 'Playbooks d’urgence', 'Quick Emergency Playbooks')}
                            </h3>
                            <span className="text-[10px] font-mono text-white/50">
                              {L('تنفيذ فوري وموثق بسجل SHA-256', 'Action immédiate journalisée', 'Instant logged execution')}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                            <button
                              type="button"
                              disabled={configSaving}
                              onClick={() =>
                                void handleQuickToggleConfig(
                                  (c) => ({
                                    ...c,
                                    maintenanceMode: true,
                                    maintenanceModeType: 'full_lock',
                                  }),
                                  L('تم تفعيل قفل الصيانة الطارئ ✓', 'Maintenance d’urgence activée ✓', 'Emergency maintenance lock enabled ✓')
                                )
                              }
                              className="mishkah-shine-on-hover text-start p-3 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 space-y-1 transition disabled:opacity-50"
                            >
                              <div className="flex items-center justify-between">
                                <Lock className="w-4 h-4 text-rose-300" />
                                <span className="text-[9px] font-mono font-black text-rose-200">LOCK</span>
                              </div>
                              <p className="text-xs font-black text-rose-100">
                                {L('قفل الصيانة الطارئ', 'Verrou Maintenance', 'Emergency Lock')}
                              </p>
                              <p className="text-[10px] text-white/60">
                                {L('إيقاف مؤقت كامل للزوار', 'Blocage complet immédiat', 'Full lock for non-admins')}
                              </p>
                            </button>

                            <button
                              type="button"
                              disabled={configSaving}
                              onClick={() =>
                                void handleQuickToggleConfig(
                                  (c) => ({
                                    ...c,
                                    maintenanceMode: false,
                                    broadcastEnabled: false,
                                  }),
                                  L('تمت استعادة الحالة الطبيعية بنجاح ✓', 'Statut normal rétabli ✓', 'All-clear restore completed ✓')
                                )
                              }
                              className="mishkah-shine-on-hover text-start p-3 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 space-y-1 transition disabled:opacity-50"
                            >
                              <div className="flex items-center justify-between">
                                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                                <span className="text-[9px] font-mono font-black text-emerald-200">CLEAR</span>
                              </div>
                              <p className="text-xs font-black text-emerald-100">
                                {L('استعادة الحالة الطبيعية', 'Tout rétablir', 'All-Clear Restore')}
                              </p>
                              <p className="text-[10px] text-white/60">
                                {L('إيقاف الصيانة وإغلاق البث', 'Désactive maint. & annonce', 'Disable maint & broadcast')}
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void handleSaveSnapshot(
                                  `Quick Snapshot ${new Date().toLocaleString()}`
                                )
                              }
                              className="mishkah-shine-on-hover text-start p-3 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 space-y-1 transition"
                            >
                              <div className="flex items-center justify-between">
                                <Database className="w-4 h-4 text-amber-300" />
                                <span className="text-[9px] font-mono font-black text-amber-200">SNAP</span>
                              </div>
                              <p className="text-xs font-black text-amber-100">
                                {L('لقطة احتياطية فورية', 'Snapshot instantané', 'Instant Snapshot')}
                              </p>
                              <p className="text-[10px] text-white/60">
                                {L('حفظ نسخة استعادة للإعدادات', 'Sauvegarde config cloud', 'Save cloud config backup')}
                              </p>
                            </button>

                            <button
                              type="button"
                              onClick={() => setTab('releases')}
                              className="mishkah-shine-on-hover text-start p-3 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 space-y-1 transition"
                            >
                              <div className="flex items-center justify-between">
                                <Rocket className="w-4 h-4 text-sky-300" />
                                <span className="text-[9px] font-mono font-black text-sky-200">v{APP_VERSION}</span>
                              </div>
                              <p className="text-xs font-black text-sky-100">
                                {L('مركز الإصدارات وOTA', 'Centre Releases', 'Open Release Center')}
                              </p>
                              <p className="text-[10px] text-white/60">
                                {L('فحص القنوات وبوابة الإصدار', 'Canaux OTA & version gate', 'OTA channels & gate')}
                              </p>
                            </button>
                          </div>
                        </m.div>
                      )}
                    </m.div>
                  )}

                  {/* ==================== TAB 2: USERS ==================== */}
                  {tab === 'users' && (
                    <m.div
                      key="users"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="space-y-5"
                    >
                      {!access.permissions.canViewUsers ? (
                        <div className="rounded-2xl p-6 bg-rose-500/10 border border-rose-400/30 text-center text-xs text-rose-200">
                          {L('لا تملك صلاحية عرض ملفات المستخدمين.', 'Permission requise pour voir les utilisateurs.', 'Permission required to view user profiles.')}
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <h3 className="text-sm font-black text-white">
                              {L('المستخدمون المزامنون سحابياً', 'Utilisateurs synchronisés', 'Synced Cloud Users')} ({filteredUsers.length})
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                              <input
                                type="search"
                                value={userSearch}
                                onChange={(e) => setUserSearch(e.target.value)}
                                placeholder={L('بحث بالاسم أو البريد أو UID...', 'Rechercher...', 'Search name, email, UID...')}
                                className="flex-1 sm:w-52 px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-amber-300/50"
                              />
                              <select
                                value={userSort}
                                onChange={(e) => setUserSort(e.target.value as 'recent' | 'tasbih' | 'khatmah')}
                                className="px-2.5 py-2 rounded-xl bg-slate-900/90 border border-white/15 text-xs text-white"
                                aria-label="Sort users"
                              >
                                <option value="recent">{L('الأحدث', 'Récent', 'Recent')}</option>
                                <option value="tasbih">{L('التسبيح', 'Tasbih', 'Tasbih')}</option>
                                <option value="khatmah">{L('الختمة', 'Khatmah', 'Khatmah')}</option>
                              </select>
                              <button
                                type="button"
                                onClick={handleExportUsersCsv}
                                disabled={filteredUsers.length === 0}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-100 disabled:opacity-40"
                                title={L('تصدير CSV', 'Exporter CSV', 'Export CSV')}
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">CSV</span>
                              </button>
                            </div>
                          </div>

                          {/* User Cohort Summary Strip */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setUserFilter('all')}
                              className={`text-start mishkah-admin-card rounded-2xl p-3 border transition ${
                                userFilter === 'all' ? 'border-amber-400/50' : ''
                              }`}
                            >
                              <p className="text-[10px] font-bold text-white/55">{L('إجمالي الحسابات', 'Total', 'Total Users')}</p>
                              <p className="text-xl font-black text-white mt-0.5 tabular-nums">{users.length}</p>
                            </button>
                            <button
                              type="button"
                              onClick={() => setUserFilter('24h')}
                              className={`text-start mishkah-admin-card rounded-2xl p-3 border transition ${
                                userFilter === '24h' ? 'border-emerald-400/50' : ''
                              }`}
                            >
                              <p className="text-[10px] font-bold text-white/55">{L('نشط 24 ساعة', 'Actif 24h', 'Active 24h')}</p>
                              <p className="text-xl font-black text-emerald-300 mt-0.5 tabular-nums">{analytics.active24h}</p>
                            </button>
                            <button
                              type="button"
                              onClick={() => setUserFilter('power')}
                              className={`text-start mishkah-admin-card rounded-2xl p-3 border transition ${
                                userFilter === 'power' ? 'border-amber-400/50' : ''
                              }`}
                            >
                              <p className="text-[10px] font-bold text-white/55">{L('مستخدمون متميزون', 'Power Users', 'Power Users')}</p>
                              <p className="text-xl font-black text-amber-300 mt-0.5 tabular-nums">{userCohortStats.powerCount}</p>
                            </button>
                            <div className="mishkah-admin-card rounded-2xl p-3">
                              <p className="text-[10px] font-bold text-white/55">{L('نسبة النسخ المشفر', 'Backup AES', 'Vault Backup')}</p>
                              <p className="text-xl font-black text-sky-300 mt-0.5 tabular-nums">{userCohortStats.vaultPct}%</p>
                            </div>
                          </div>

                          {/* Filter Pills + Bulk Mode Toggle */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                              {(
                                [
                                  ['all', L('الكل', 'Tous', 'All')],
                                  ['24h', L('نشط 24س', 'Actif 24h', '24h Active')],
                                  ['7d', L('نشط 7أ', 'Actif 7j', '7d Active')],
                                  ['power', L('متميزون', 'Actifs+', 'Power')],
                                  ['dormant', L('خاملون', 'Inactifs', 'Dormant')],
                                  ['android', 'Android'],
                                  ['ios', 'iOS'],
                                  ['web', 'Web'],
                                ] as const
                              ).map(([id, label]) => (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => setUserFilter(id)}
                                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition ${
                                    userFilter === id
                                      ? 'bg-amber-400/20 border-amber-300/50 text-amber-100'
                                      : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                                  }`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setBulkMode((v) => !v);
                                if (bulkMode) setSelectedUserUids([]);
                              }}
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition shrink-0 ${
                                bulkMode
                                  ? 'bg-sky-500/20 border-sky-400/45 text-sky-100'
                                  : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                              }`}
                            >
                              <CheckSquare className="w-3.5 h-3.5" />
                              {bulkMode ? L('إنهاء التحديد', 'Terminer', 'Exit Bulk') : L('تحديد متعدد', 'Sélection', 'Bulk Select')}
                            </button>
                          </div>

                          {/* Bulk Selection Action Bar */}
                          {(bulkMode || selectedUserUids.length > 0) && (
                            <div className="rounded-2xl p-3 bg-sky-500/12 border border-sky-400/35 flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-black text-sky-100">
                                  {L(`تم تحديد ${selectedUsersList.length} حساب`, `${selectedUsersList.length} sélectionnés`, `${selectedUsersList.length} selected`)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedUserUids(filteredUsers.map((u) => u.uid))}
                                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white"
                                >
                                  {L('تحديد الكل', 'Tout cocher', 'Select All Filtered')}
                                </button>
                                {selectedUserUids.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedUserUids([])}
                                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white/80"
                                  >
                                    {L('مسح التحديد', 'Effacer', 'Clear')}
                                  </button>
                                )}
                              </div>
                              {selectedUsersList.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleExportSelectedUsersCsv(selectedUsersList)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-[11px] font-bold text-emerald-100"
                                  >
                                    <FileSpreadsheet className="w-3.5 h-3.5" />
                                    CSV
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const emails = Array.from(
                                        new Set(selectedUsersList.map((u) => (u.email || '').trim()).filter(Boolean))
                                      ).join(', ');
                                      void handleCopyText(emails, 'bulk-emails');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white"
                                  >
                                    {copiedId === 'bulk-emails' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                                    {L('نسخ الإيميلات', 'Copier e-mails', 'Copy Emails')}
                                  </button>
                                  {access.permissions.canManageConfig && (
                                    <button
                                      type="button"
                                      disabled={configSaving}
                                      onClick={() => void handleBulkWhitelistSelected(selectedUsersList)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-[11px] font-bold text-amber-100 disabled:opacity-50"
                                    >
                                      <UserCheck className="w-3.5 h-3.5" />
                                      {L('إضافة لقائمة VIP', 'VIP Whitelist', 'Batch VIP Whitelist')}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {filteredUsers.length === 0 ? (
                            <div className="rounded-2xl p-6 bg-white/[0.03] border border-white/10 text-center text-xs text-white/60">
                              {L('لا توجد ملفات مستخدمين مطابقة حالياً.', 'Aucun profil trouvé.', 'No matching synced cloud user profiles found.')}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {filteredUsers.map((u) => {
                                const tier = classifyUserEngagement(u);
                                const isSelected = selectedUserUids.includes(u.uid);
                                return (
                                  <button
                                    key={u.uid}
                                    type="button"
                                    onClick={() => (bulkMode ? toggleUserSelection(u.uid) : setSelectedUser(u))}
                                    className={`text-start rounded-2xl p-3.5 border flex items-center justify-between gap-3 transition touch-manipulation ${
                                      isSelected
                                        ? 'bg-sky-500/15 border-sky-400/50'
                                        : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 hover:border-amber-300/35'
                                    }`}
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      {bulkMode && (
                                        <span className="shrink-0 text-sky-300">
                                          {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 opacity-50" />}
                                        </span>
                                      )}
                                      {u.photoURL ? (
                                        <img
                                          src={u.photoURL}
                                          alt={u.displayName}
                                          referrerPolicy="no-referrer"
                                          className="w-10 h-10 rounded-full object-cover border border-white/25 shrink-0"
                                        />
                                      ) : (
                                        <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-200 font-black text-xs flex items-center justify-center shrink-0">
                                          {(u.displayName || 'M').slice(0, 1).toUpperCase()}
                                        </div>
                                      )}
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <p className="text-xs font-bold text-white truncate">{u.displayName}</p>
                                          {u.encryptedVault?.payloadJson && (
                                            <Lock className="w-3 h-3 text-emerald-300 shrink-0" />
                                          )}
                                          <span
                                            className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase border ${
                                              tier === 'power'
                                                ? 'bg-amber-400/15 border-amber-300/35 text-amber-200'
                                                : tier === 'active'
                                                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                                                  : 'bg-white/5 border-white/10 text-white/45'
                                            }`}
                                          >
                                            {tier === 'power'
                                              ? L('متميز', 'Power', 'Power')
                                              : tier === 'active'
                                                ? L('نشط', 'Actif', 'Active')
                                                : L('خامل', 'Inactif', 'Dormant')}
                                          </span>
                                        </div>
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
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}

                    </m.div>
                  )}

                  {/* ==================== TAB 2: DEEP ANALYTICS & LEADERBOARDS ==================== */}
                  {tab === 'analytics' && (
                    <m.div
                      key="analytics"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="space-y-5"
                    >
                      {/* Retention & Adoption Cohorts */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        {[
                          { label: L('نشط 24 ساعة', 'Actif 24h', '24h Active'), val: deepAnalytics.active24h, tone: 'text-emerald-300' },
                          { label: L('نشط 7 أيام', 'Actif 7j', '7d Active'), val: deepAnalytics.active7d, tone: 'text-sky-300' },
                          { label: L('نشط 30 يوماً', 'Actif 30j', '30d Active'), val: deepAnalytics.active30d, tone: 'text-amber-200' },
                          { label: L('خامل (+30ي)', 'Inactif', 'Dormant'), val: deepAnalytics.dormant, tone: 'text-white/55' },
                          { label: L('تبني الخزنة', 'Coffres AES', 'Vault Adoption'), val: `${deepAnalytics.vaultAdoptionPct}%`, tone: 'text-emerald-200' },
                          { label: L('تفعيل التنبيهات', 'Alertes ON', 'Notifs Active'), val: `${deepAnalytics.notifAdoptionPct}%`, tone: 'text-violet-200' },
                        ].map((card) => (
                          <div key={card.label} className="rounded-2xl p-3.5 bg-white/[0.03] border border-white/10">
                            <p className="text-[10px] text-white/55">{card.label}</p>
                            <p className={`text-xl font-black mt-1 ${card.tone}`}>{card.val}</p>
                          </div>
                        ))}
                      </div>

                      {/* Locale, Prayer Method & Glass Mode */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                        {[
                          { title: L('توزيع اللغات', 'Langues', 'Locales'), items: deepAnalytics.localeBreakdown, accent: 'bg-sky-400' },
                          { title: L('طرق الحساب الفلكي', 'Méthodes Prière', 'Prayer Methods'), items: deepAnalytics.methodBreakdown, accent: 'bg-amber-400' },
                          { title: L('أنماط الزجاج السائل', 'Modes Glass', 'Glass Modes'), items: deepAnalytics.glassBreakdown, accent: 'bg-emerald-400' },
                        ].map((grp) => (
                          <div key={grp.title} className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-2.5">
                            <h3 className="text-xs font-black text-white">{grp.title}</h3>
                            {grp.items.length === 0 ? (
                              <p className="text-[11px] text-white/45">{L('لا توجد بيانات', 'Aucune donnée', 'No data')}</p>
                            ) : (
                              <div className="space-y-2">
                                {grp.items.slice(0, 5).map((item) => {
                                  const pct = users.length > 0 ? Math.round((item.count / users.length) * 100) : 0;
                                  return (
                                    <div key={item.key} className="space-y-1">
                                      <div className="flex justify-between text-[11px]">
                                        <span className="text-white/80 font-mono truncate">{item.key}</span>
                                        <span className="text-white/60 font-mono">{item.count} ({pct}%)</span>
                                      </div>
                                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                                        <div className={`h-full ${grp.accent}`} style={{ width: `${pct}%` }} />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ))}

                      </div>

                      {/* Spiritual Leaderboards */}
                      <div className="rounded-3xl p-4 sm:p-5 bg-white/[0.03] border border-white/10 space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-black text-white flex items-center gap-2">
                            <Award className="w-4 h-4 text-amber-300" />
                            {L('لوحة الصدارة الروحية (أعلى المشاركين)', 'Classement Spirituel', 'Top Spiritual Contributors')}
                          </h3>
                          <div className="flex items-center gap-1.5">
                            {(
                              [
                                ['tasbih', L('التسبيح', 'Tasbih', 'Tasbih')],
                                ['khatmah', L('الختمات', 'Khatmah', 'Khatmahs')],
                                ['streak', L('السلسلة', 'Série', 'Streaks')],
                              ] as const
                            ).map(([mode, lbl]) => (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => setLeaderboardMode(mode)}
                                className={`px-3 py-1 rounded-xl text-[11px] font-bold border transition ${
                                  leaderboardMode === mode
                                    ? 'bg-amber-400/20 border-amber-300/50 text-amber-100'
                                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                        </div>

                        {(() => {
                          const list =
                            leaderboardMode === 'khatmah'
                              ? deepAnalytics.topKhatmahUsers
                              : leaderboardMode === 'streak'
                                ? deepAnalytics.topStreakUsers
                                : deepAnalytics.topTasbihUsers;
                          if (list.length === 0) {
                            return (
                              <p className="text-xs text-white/55 py-4 text-center">
                                {L('لا توجد بيانات مستخدمين متاحة.', 'Aucune donnée.', 'No synced users available.')}
                              </p>
                            );
                          }
                          return (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {list.map((u, idx) => (
                                <button
                                  key={u.uid}
                                  type="button"
                                  onClick={() => setSelectedUser(u)}
                                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-950/65 hover:bg-white/[0.06] border border-white/10 text-start transition"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={`w-7 h-7 rounded-xl font-black text-xs flex items-center justify-center shrink-0 ${
                                        idx === 0
                                          ? 'bg-amber-400/25 text-amber-200 border border-amber-300/50'
                                          : idx === 1
                                            ? 'bg-slate-300/20 text-slate-200 border border-slate-300/40'
                                            : idx === 2
                                              ? 'bg-orange-500/20 text-orange-200 border border-orange-400/40'
                                              : 'bg-white/5 text-white/60'
                                      }`}
                                    >
                                      #{idx + 1}
                                    </span>
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-white truncate">{u.displayName}</p>
                                      <p className="text-[10px] text-white/50 truncate">{u.email || u.uid}</p>
                                    </div>
                                  </div>
                                  <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/30 font-mono text-xs font-black text-emerald-200 shrink-0">
                                    {leaderboardMode === 'khatmah'
                                      ? `${u.spiritualStats?.khatmahCycle ?? 1}×`
                                      : leaderboardMode === 'streak'
                                        ? `${u.spiritualStats?.streakDays ?? 0}d`
                                        : (u.spiritualStats?.totalTasbih ?? 0).toLocaleString()}
                                  </span>
                                </button>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    </m.div>
                  )}

                  {/* ==================== TAB 1A: FULL SITE CONTROL & TEMPLATES STUDIO ==================== */}
                  {tab === 'site' && (
                    <m.div
                      key="site"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                    >
                      <AdminSiteControlStudio
                        L={L}
                        globalConfig={globalConfig}
                        setGlobalConfig={setGlobalConfig}
                        canManageConfig={access.permissions.canManageConfig}
                        canSendBroadcasts={access.permissions.canSendBroadcasts}
                        configSaving={configSaving}
                        onSaveFullConfig={handleSaveConfig}
                        onQuickApplyConfig={handleQuickToggleConfig}
                        onJumpToConfigStudio={() => setTab('config')}
                        adminRamadanPreview={adminRamadanPreview}
                        onToggleAdminRamadanPreview={onToggleAdminRamadanPreview}
                      />
                    </m.div>
                  )}

                  {/* ==================== TAB 1B: INTELLIGENCE, SIMULATOR & EXECUTIVE REPORT ==================== */}
                  {tab === 'intelligence' && (
                    <m.div
                      key="intelligence"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                    >
                      <AdminIntelligenceStudio
                        L={L}
                        locale={locale}
                        users={users}
                        globalConfig={globalConfig}
                        auditLogs={auditLogs}
                        adminNotes={adminNotes}
                        chainValid={chainVerifyResult ? chainVerifyResult.valid : null}
                        canManageConfig={access.permissions.canManageConfig}
                        canSendBroadcasts={access.permissions.canSendBroadcasts}
                        configSaving={configSaving}
                        onApplyConfigPatch={handleQuickToggleConfig}
                        onJumpToTab={(targetTab) => setTab(targetTab)}
                      />
                    </m.div>
                  )}

                  {/* ==================== TAB 1C: RELEASE & OTA COMMAND CENTER ==================== */}
                  {tab === 'releases' && (
                    <AdminReleaseCenterStudio
                      L={L}
                      globalConfig={globalConfig}
                      setGlobalConfig={setGlobalConfig}
                      manifestSnap={manifestSnap}
                      chainValid={chainVerifyResult ? chainVerifyResult.valid : null}
                      hasFirebaseSession={Boolean(access.hasFirebaseSession)}
                      hasUnsavedChanges={hasUnsavedChanges}
                      canManageConfig={access.permissions.canManageConfig}
                      canSendBroadcasts={access.permissions.canSendBroadcasts}
                      configSaving={configSaving}
                      refreshing={refreshingManifest}
                      onRefreshManifest={handleRefreshManifestOnly}
                      onSaveFullConfig={handleSaveConfig}
                      onQuickApplyConfig={handleQuickToggleConfig}
                      onJumpToConfigStudio={() => setTab('config')}
                    />
                  )}

                  {/* ==================== TAB 3: REMOTE CONFIG & BROADCASTS ==================== */}
                  {tab === 'config' && (
                    <m.div
                      key="config"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                    >
                      <AdminPolicyBroadcastStudio
                        globalConfig={globalConfig}
                        setGlobalConfig={setGlobalConfig}
                        savedConfig={savedConfigObj}
                        canManageConfig={access.permissions.canManageConfig}
                        canSendBroadcasts={access.permissions.canSendBroadcasts}
                        hasUnsavedChanges={hasUnsavedChanges}
                        configSaving={configSaving}
                        configFeedback={configFeedback}
                        onSave={handleSaveConfig}
                        snapshots={configSnapshots}
                        onSaveSnapshot={handleSaveSnapshot}
                        onRestoreSnapshot={handleRestoreSnapshot}
                        onDeleteSnapshot={handleDeleteSnapshot}
                      />
                    </m.div>
                  )}

                  {/* ==================== TAB 3B: OPERATIONS HUB & SHARED NOTES ==================== */}
                  {tab === 'ops' && (
                    <m.div
                      key="ops"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="space-y-5"
                    >
                      {/* Emergency Command Matrix */}
                      {access.permissions.canManageConfig && (
                        <div className="rounded-2xl p-4 bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-emerald-500/10 border border-white/15 space-y-3">
                          <h3 className="text-sm font-black text-white flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 text-amber-300" />
                            {L('مصفوفة التدخل السريع للطوارئ', 'Matrice d’intervention rapide', 'Emergency Operations Matrix')}
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <button
                              type="button"
                              disabled={configSaving}
                              onClick={() =>
                                void handleQuickToggleConfig(
                                  (c) => ({
                                    ...c,
                                    maintenanceMode: false,
                                    broadcastEnabled: false,
                                    featureFlags: {
                                      aiCompanionEnabled: true,
                                      liveTajweedEnabled: true,
                                      cloudVaultEnabled: true,
                                      autoUpdatesEnabled: true,
                                    },
                                  }),
                                  L('تمت استعادة الوضع الطبيعي بالكامل ✓', 'État normal restauré ✓', 'All systems restored to normal ✓')
                                )
                              }
                              className="p-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-start space-y-1 transition"
                            >
                              <p className="text-xs font-black text-emerald-100">{L('وضع التشغيل الكامل', 'Tout activer', 'All Systems Green')}</p>
                              <p className="text-[10px] text-white/60">{L('إيقاف الصيانة وتفعيل كافة الميزات.', 'Désactive maint. & active tout.', 'Disable maintenance & enable all flags.')}</p>
                            </button>
                            <button
                              type="button"
                              disabled={configSaving}
                              onClick={() =>
                                void handleQuickToggleConfig(
                                  (c) => ({
                                    ...c,
                                    maintenanceMode: true,
                                    maintenanceModeType: 'read_only_banner',
                                    maintenanceTheme: 'amber_gold',
                                  }),
                                  L('تم تفعيل شريط التنبيه فقط ✓', 'Bannière lecture seule active ✓', 'Read-only notice banner enabled ✓')
                                )
                              }
                              className="p-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-start space-y-1 transition"
                            >
                              <p className="text-xs font-black text-amber-100">{L('تنبيه صيانة غير معطّل', 'Bannière préventive', 'Soft Read-Only Banner')}</p>
                              <p className="text-[10px] text-white/60">{L('تنبيه المستخدمين دون قفل التطبيق.', 'Avertir sans bloquer.', 'Warn users without locking app.')}</p>
                            </button>
                            <button
                              type="button"
                              disabled={configSaving}
                              onClick={() =>
                                void handleQuickToggleConfig(
                                  (c) => ({
                                    ...c,
                                    maintenanceMode: true,
                                    maintenanceModeType: 'full_lock',
                                    maintenanceTheme: 'crimson_emergency',
                                    maintenanceIcon: 'alert',
                                  }),
                                  L('تم تفعيل الإغلاق الأمني الفوري!', 'Verrouillage d’urgence actif !', 'Emergency full lock enabled!')
                                )
                              }
                              className="p-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/45 text-start space-y-1 transition"
                            >
                              <p className="text-xs font-black text-rose-100">{L('قفل طوارئ فوري', 'Verrouillage d’urgence', 'Emergency Hard Lock')}</p>
                              <p className="text-[10px] text-white/60">{L('حجب فوري للجميع ما عدا المدراء.', 'Bloque tout sauf admins.', 'Immediate gate except admins.')}</p>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Shared Admin Operational Notes / Incident Board */}
                      <form
                        onSubmit={handleAddOpNote}
                        className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3"
                      >
                        <h3 className="text-sm font-black text-white flex items-center gap-2">
                          <ClipboardList className="w-4 h-4 text-sky-300" />
                          {L('لوحة مهام وملاحظات المشرفين السحابية', 'Notes & Tâches Opérationnelles', 'Shared Admin Operations & Incident Board')}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                          <input
                            type="text"
                            maxLength={160}
                            value={opNoteTitle}
                            onChange={(e) => setOpNoteTitle(e.target.value)}
                            placeholder={L('عنوان المهمة أو الملاحظة...', 'Titre de la note...', 'Task or incident title...')}
                            className="sm:col-span-3 rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                          />
                          <select
                            value={opNotePriority}
                            onChange={(e) => setOpNotePriority(e.target.value as AdminNotePriority)}
                            className="rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                          >
                            <option value="low">{L('منخفضة (Low)', 'Faible', 'Low')}</option>
                            <option value="normal">{L('عادية (Normal)', 'Normal', 'Normal')}</option>
                            <option value="high">{L('عالية (High)', 'Haute', 'High')}</option>
                            <option value="urgent">{L('عاجلة (Urgent)', 'Urgent', 'Urgent')}</option>
                          </select>
                        </div>
                        <textarea
                          rows={2}
                          maxLength={2000}
                          value={opNoteBody}
                          onChange={(e) => setOpNoteBody(e.target.value)}
                          placeholder={L('تفاصيل المتابعة أو خطوات الحل...', 'Détails...', 'Operational context, checklist, or incident follow-up...')}
                          className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={opNoteSaving || !opNoteTitle.trim()}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-bold text-sky-100 disabled:opacity-45"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {opNoteSaving ? L('جاري الحفظ...', 'Sauvegarde...', 'Saving...') : L('إضافة للوحة العمليات', 'Ajouter', 'Add Operational Note')}
                          </button>
                        </div>
                      </form>

                      <div className="space-y-2.5">
                        {adminNotes.length === 0 ? (
                          <div className="rounded-2xl p-6 bg-white/[0.03] border border-white/10 text-center text-xs text-white/55">
                            {L('لا توجد ملاحظات أو مهام تشغيلية مسجلة بعد.', 'Aucune note enregistrée.', 'No operational notes logged yet.')}
                          </div>
                        ) : (
                          [...adminNotes]
                            .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
                            .map((note) => (
                              <div
                                key={note.id}
                                className={`rounded-2xl p-3.5 border space-y-2 ${
                                  note.pinned
                                    ? 'bg-amber-500/[0.07] border-amber-300/40'
                                    : 'bg-white/[0.03] border-white/10'
                                }`}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {note.pinned && <Pin className="w-3 h-3 text-amber-300 shrink-0" />}
                                      <p className="text-xs font-black text-white">{note.title}</p>
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${
                                          note.priority === 'urgent'
                                            ? 'bg-rose-500/25 text-rose-200 border-rose-400/45'
                                            : note.priority === 'high'
                                              ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                                              : 'bg-white/10 text-white/70 border-white/15'
                                        }`}
                                      >
                                        {note.priority}
                                      </span>
                                    </div>
                                    {note.body && (
                                      <p className="text-[11px] text-white/70 whitespace-pre-line">{note.body}</p>
                                    )}
                                    <p className="text-[10px] text-white/45">
                                      {note.authorEmail} • {new Date(note.updatedAt).toLocaleString()}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => void handleCycleOpNoteStatus(note)}
                                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border ${
                                        note.status === 'resolved'
                                          ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                                          : note.status === 'in_progress'
                                            ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                                            : 'bg-sky-500/20 text-sky-200 border-sky-400/40'
                                      }`}
                                      title={L('انقر لتغيير الحالة', 'Changer statut', 'Cycle status')}
                                    >
                                      {note.status}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleOpNotePin(note)}
                                      className={`p-1.5 rounded-lg border ${
                                        note.pinned
                                          ? 'bg-amber-400/20 border-amber-300/45 text-amber-200'
                                          : 'bg-white/5 border-white/10 text-white/55'
                                      }`}
                                      title={L('تثبيت', 'Épingler', 'Pin')}
                                    >
                                      <Pin className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteOpNote(note.id)}
                                      className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200"
                                      title={L('حذف', 'Supprimer', 'Delete')}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))
                        )}
                      </div>
                    </m.div>
                  )}

                  {/* ==================== TAB 4: RBAC & ADMIN ROLES ==================== */}
                  {tab === 'rbac' && (
                    <m.div
                      key="rbac"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="space-y-5"
                    >
                      {/* Root Super Admin Card */}
                      <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-amber-500/15 via-emerald-500/10 to-transparent border border-amber-300/40 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/50 flex items-center justify-center">
                            <Crown className="w-5 h-5 text-amber-300" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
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

                      {!access.isRoot ? (
                        <div className="rounded-2xl p-6 bg-white/[0.03] border border-white/10 text-center space-y-2">
                          <Lock className="w-6 h-6 text-amber-300 mx-auto" />
                          <p className="text-xs font-bold text-white">
                            {L(
                              'إدارة قائمة المشرفين المفوضين محصورة في المالك الأعلى (Root Super Admin) فقط.',
                              'La gestion des rôles RBAC est réservée au Root Super Admin.',
                              'Delegated Admin RBAC management is restricted exclusively to the Root Super Admin.'
                            )}
                          </p>
                        </div>
                      ) : (
                        <>
                          {/* Delegate New / Update Admin Form */}
                          <form
                            onSubmit={handleAddDelegatedAdmin}
                            className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3.5"
                          >
                            <h3 className="text-sm font-black text-white flex items-center gap-2">
                              <Plus className="w-4 h-4 text-emerald-300" />
                              {L('تفويض أو تعديل مشرف إضافي', 'Déléguer / Modifier un administrateur', 'Grant or Update Delegated Admin')}
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                              <input
                                type="email"
                                required
                                dir="ltr"
                                value={newAdminEmail}
                                onChange={(e) => setNewAdminEmail(e.target.value)}
                                placeholder="email@gmail.com"
                                className="sm:col-span-2 rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                              />
                              <select
                                value={newAdminRole}
                                onChange={(e) => {
                                  const nextRole = e.target.value as 'admin' | 'moderator' | 'auditor';
                                  setNewAdminRole(nextRole);
                                  setNewAdminPerms(getDefaultRolePermissions(nextRole));
                                }}
                                className="rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                              >
                                <option value="admin">Admin</option>
                                <option value="moderator">Moderator</option>
                                <option value="auditor">Auditor (Read-Only)</option>
                              </select>
                              <select
                                value={newAdminExpiry}
                                onChange={(e) =>
                                  setNewAdminExpiry(e.target.value as 'never' | '24h' | '7d' | '30d')
                                }
                                className="rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                              >
                                <option value="never">{L('دائم (بلا انتهاء)', 'Permanent', 'No Expiration')}</option>
                                <option value="24h">{L('مؤقت: 24 ساعة', 'Temporaire : 24h', 'Expires in 24h')}</option>
                                <option value="7d">{L('مؤقت: 7 أيام', 'Temporaire : 7j', 'Expires in 7 days')}</option>
                                <option value="30d">{L('مؤقت: 30 يوماً', 'Temporaire : 30j', 'Expires in 30 days')}</option>
                              </select>
                            </div>

                            <input
                              type="text"
                              value={newAdminNote}
                              onChange={(e) => setNewAdminNote(e.target.value)}
                              placeholder={L('ملاحظة سبب التفويض (اختياري)...', 'Note...', 'Delegation note (optional)...')}
                              className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                            />

                            <div className="flex flex-wrap gap-3 pt-1">
                              {(
                                [
                                  ['canManageConfig', L('تعديل الإعدادات والصيانة', 'Config & Maint.', 'Manage Config')],
                                  ['canViewUsers', L('عرض المستخدمين', 'Utilisateurs', 'View Users')],
                                  ['canSendBroadcasts', L('إرسال الإعلانات', 'Annonces', 'Send Broadcasts')],
                                  ['canViewAuditLogs', L('قراءة سجل التدقيق', 'Audit', 'View Audit Logs')],
                                ] as const
                              ).map(([k, label]) => (
                                <label key={k} className="inline-flex items-center gap-1.5 text-xs text-white/80 cursor-pointer">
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

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              {rbacFeedback ? (
                                <span
                                  className={`text-xs font-bold ${
                                    rbacFeedback.type === 'error' ? 'text-rose-300' : 'text-emerald-300'
                                  }`}
                                >
                                  {rbacFeedback.text}
                                </span>
                              ) : (
                                <span />
                              )}
                              <button
                                type="submit"
                                className="px-4 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/40 text-xs font-bold text-emerald-100 transition"
                              >
                                {L('منح / حفظ الصلاحية', 'Enregistrer le rôle', 'Grant / Save Access')}
                              </button>
                            </div>
                          </form>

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
                                {adminRoles.map((r) => {
                                  const isExpired = Boolean(r.expiresAt && Date.now() > r.expiresAt);
                                  return (
                                    <div
                                      key={r.email}
                                      className="rounded-2xl p-3.5 bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                                    >
                                      <div className="space-y-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <p className="text-xs font-bold text-white">{r.email}</p>
                                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-sky-500/20 text-sky-200 border border-sky-400/30 uppercase font-black">
                                            {r.role}
                                          </span>
                                          <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                              r.active && !isExpired
                                                ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/35'
                                                : 'bg-rose-500/15 text-rose-200 border-rose-400/35'
                                            }`}
                                          >
                                            {isExpired
                                              ? L('منتهي الصلاحية', 'Expiré', 'Expired')
                                              : r.active
                                                ? L('نشط', 'Actif', 'Active')
                                                : L('معلّق', 'Suspendu', 'Paused')}
                                          </span>
                                        </div>
                                        <p className="text-[11px] text-white/55">
                                          {L('أضيف بواسطة:', 'Par:', 'By:')} {r.addedBy}
                                          {r.expiresAt ? ` • ${L('ينتهي:', 'Exp:', 'Exp:')} ${new Date(r.expiresAt).toLocaleDateString()}` : ''}
                                          {r.note ? ` • ${r.note}` : ''}
                                        </p>
                                        <div className="flex flex-wrap gap-1 pt-0.5">
                                          {r.permissions.canManageConfig && (
                                            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] text-white/75">Config</span>
                                          )}
                                          {r.permissions.canViewUsers && (
                                            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] text-white/75">Users</span>
                                          )}
                                          {r.permissions.canSendBroadcasts && (
                                            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] text-white/75">Broadcast</span>
                                          )}
                                          {r.permissions.canViewAuditLogs && (
                                            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] text-white/75">Audit</span>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setNewAdminEmail(r.email);
                                            setNewAdminRole(r.role);
                                            setNewAdminPerms(r.permissions);
                                            setNewAdminNote(r.note || '');
                                          }}
                                          className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white transition"
                                        >
                                          {L('تعديل', 'Éditer', 'Edit')}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void handleToggleAdminActive(r)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/35 text-[11px] font-bold text-amber-100 transition"
                                        >
                                          {r.active ? <PauseCircle className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                                          {r.active ? L('تعليق', 'Pause', 'Pause') : L('تفعيل', 'Activer', 'Activate')}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void handleRevokeAdmin(r.email)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-[11px] font-bold text-rose-100 transition"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          {L('سحب', 'Révoquer', 'Revoke')}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </m.div>
                  )}

                  {/* ==================== TAB 5: SECURITY & AUDIT ==================== */}
                  {tab === 'security' && (
                    <m.div
                      key="security"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="space-y-5"
                    >
                      {/* 2FA Step-Up Vault PIN Configuration */}
                      <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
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

                        <form onSubmit={handleConfigureVaultPin} className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-2.5">
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            dir="ltr"
                            value={newPinInput}
                            onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder={L('رمز جديد (6 أرقام)', 'Nouveau code (6 chiffres)', 'New 6-digit PIN')}
                            className="w-full sm:w-44 rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                          />
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            dir="ltr"
                            value={newPinConfirm}
                            onChange={(e) => setNewPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder={L('تأكيد الرمز', 'Confirmer', 'Confirm PIN')}
                            className="w-full sm:w-44 rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-amber-400/25 hover:bg-amber-400/35 border border-amber-300/40 text-xs font-bold text-amber-100 transition"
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
                          </div>
                        </form>
                        {pinFeedback && (
                          <p
                            className={`text-xs font-semibold ${
                              pinFeedback.type === 'error' ? 'text-rose-300' : 'text-emerald-300'
                            }`}
                          >
                            {pinFeedback.text}
                          </p>
                        )}

                        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="text-white/60">
                            {L('الوقت المتبقي للجلسة:', 'Session restante:', 'Session time left:')}{' '}
                            <strong className="font-mono text-amber-200">{formatCountdown(sessionSecLeft)}</strong>
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={resetSessionTimer}
                              className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold"
                            >
                              {L('تمديد +15د', 'Prolonger +15m', 'Extend +15m')}
                            </button>
                            <button
                              type="button"
                              onClick={() => void verifyAdminAccess(googleUser, { forceRefreshToken: true }).then(setAccess)}
                              className="px-3 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-100 font-bold"
                            >
                              {L('تجديد التوكن', 'Rafraîchir Token', 'Refresh Token')}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Manual Forensic Incident Note */}
                      <form
                        onSubmit={handleAddAuditNote}
                        className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-2.5"
                      >
                        <h3 className="text-xs font-black text-sky-200 flex items-center gap-2">
                          <Terminal className="w-4 h-4" />
                          {L('إضافة ملاحظة / حدث يدوي إلى سجل التدقيق SHA-256', 'Ajouter note d’audit manuelle', 'Append Forensic Operator Note')}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={noteAction}
                            onChange={(e) => setNoteAction(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_'))}
                            placeholder="ACTION_CODE"
                            className="rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs font-mono text-white"
                          />
                          <select
                            value={noteSeverity}
                            onChange={(e) => setNoteSeverity(e.target.value as 'info' | 'warning' | 'critical')}
                            className="rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                          >
                            <option value="info">INFO</option>
                            <option value="warning">WARNING</option>
                            <option value="critical">CRITICAL</option>
                          </select>
                          <input
                            type="text"
                            value={noteDetail}
                            onChange={(e) => setNoteDetail(e.target.value)}
                            placeholder={L('تفاصيل الحدث أو الملاحظة...', 'Détails de l’incident...', 'Incident or operator note details...')}
                            className="sm:col-span-2 rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 text-xs text-white"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          {noteFeedback ? (
                            <span
                              className={`text-xs font-semibold ${
                                noteFeedback.type === 'error' ? 'text-rose-300' : 'text-emerald-300'
                              }`}
                            >
                              {noteFeedback.text}
                            </span>
                          ) : (
                            <span />
                          )}
                          <button
                            type="submit"
                            disabled={!noteDetail.trim()}
                            className="px-4 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-xs font-bold text-sky-100 disabled:opacity-40"
                          >
                            {L('توثيق بالسلسلة', 'Signer & Enregistrer', 'Sign & Append')}
                          </button>
                        </div>
                      </form>

                      {/* Forensic Hash-Chained Audit Log */}
                      <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleVerifyChainNow()}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-bold text-emerald-100"
                            >
                              {L('فحص السلسلة', 'Vérifier', 'Verify')}
                            </button>
                            <button
                              type="button"
                              onClick={handleExportAuditCsv}
                              disabled={filteredAuditLogs.length === 0}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white disabled:opacity-40"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              CSV
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopyForensicJson()}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-xs font-bold text-sky-100"
                            >
                              {copiedId === 'forensic-json' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                              {copiedId === 'forensic-json' ? L('تم النسخ', 'Copié', 'Copied') : 'JSON'}
                            </button>
                            <button
                              type="button"
                              onClick={handleExportForensicReport}
                              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white"
                            >
                              <Download className="w-3.5 h-3.5 inline me-1" />
                              {L('تصدير', 'Exporter', 'Export')}
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="search"
                              value={auditSearch}
                              onChange={(e) => setAuditSearch(e.target.value)}
                              placeholder={L('تصفية السجل بالحدث أو البريد...', 'Filtrer les logs...', 'Filter logs by action, actor, target...')}
                              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950/80 border border-white/15 text-xs text-white placeholder:text-white/40"
                            />
                            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                              {(['all', 'info', 'warning', 'critical'] as const).map((sev) => (
                                <button
                                  key={sev}
                                  type="button"
                                  onClick={() => setAuditSeverityFilter(sev)}
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border flex items-center gap-1 shrink-0 ${
                                    auditSeverityFilter === sev
                                      ? 'bg-amber-400/20 border-amber-300/50 text-amber-100'
                                      : 'bg-white/5 border-white/10 text-white/60'
                                  }`}
                                >
                                  <span>{sev}</span>
                                  <span className="font-mono opacity-80">{auditSeverityCounts[sev]}</span>
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Time Range Filter Pills */}
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                            <span className="text-[10px] font-bold text-white/45 shrink-0">
                              {L('المدة:', 'Période :', 'Range:')}
                            </span>
                            {(
                              [
                                ['all', L('الكل', 'Tout', 'All')],
                                ['24h', L('آخر 24س', '24h', '24h')],
                                ['7d', L('آخر 7 أيام', '7j', '7d')],
                                ['30d', L('آخر 30 يوماً', '30j', '30d')],
                              ] as const
                            ).map(([id, label]) => (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setAuditTimeRange(id)}
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 transition ${
                                  auditTimeRange === id
                                    ? 'bg-sky-500/20 border-sky-400/45 text-sky-100'
                                    : 'bg-white/5 border-white/10 text-white/55 hover:text-white'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {!access.permissions.canViewAuditLogs ? (
                          <p className="text-xs text-rose-200 py-4 text-center">
                            {L('لا تملك صلاحية قراءة سجل التدقيق.', 'Permission requise pour lire l’audit.', 'Permission required to view audit logs.')}
                          </p>
                        ) : (
                          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                            {filteredAuditLogs.map((log) => {
                              const expanded = expandedAuditId === log.id;
                              return (
                                <div
                                  key={log.id}
                                  className="rounded-xl bg-slate-950/70 border border-white/10 overflow-hidden transition"
                                >
                                  <button
                                    type="button"
                                    onClick={() => setExpandedAuditId(expanded ? null : log.id)}
                                    className="w-full text-start p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-white/[0.04] transition"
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
                                        <span className="text-[10px] text-white/45 truncate">• {log.actorEmail}</span>
                                      </div>
                                      <p className="text-[11px] text-white/65 break-words">{log.detail}</p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <div className="text-end font-mono text-[10px] text-white/45">
                                        <p>{new Date(log.ts).toLocaleString()}</p>
                                        <p className="text-emerald-300/80">#{log.entryHash.slice(0, 12)}…</p>
                                      </div>
                                      {expanded ? (
                                        <ChevronUp className="w-4 h-4 text-white/50" />
                                      ) : (
                                        <ChevronDown className="w-4 h-4 text-white/50" />
                                      )}
                                    </div>
                                  </button>

                                  {expanded && (
                                    <div className="px-3 pb-3 pt-2 border-t border-white/10 space-y-2 text-[10px] font-mono bg-black/20">
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                        <div>
                                          <span className="text-white/45">ID: </span>
                                          <span className="text-white/85 break-all">{log.id}</span>
                                        </div>
                                        <div>
                                          <span className="text-white/45">ISO: </span>
                                          <span className="text-white/85">{new Date(log.ts).toISOString()}</span>
                                        </div>
                                        <div className="sm:col-span-2">
                                          <span className="text-white/45">Actor UID: </span>
                                          <span className="text-white/85 break-all">{log.actorUid}</span>
                                        </div>
                                        <div className="sm:col-span-2">
                                          <span className="text-white/45">prevHash: </span>
                                          <span className="text-amber-200/90 break-all">{log.prevHash}</span>
                                        </div>
                                        <div className="sm:col-span-2">
                                          <span className="text-white/45">entryHash: </span>
                                          <span className="text-emerald-300 break-all">{log.entryHash}</span>
                                        </div>
                                      </div>
                                      <div className="flex justify-end">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleCopyText(JSON.stringify(log, null, 2), `audit-${log.id}`)
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 font-sans font-bold text-[10px] text-white"
                                        >
                                          {copiedId === `audit-${log.id}` ? (
                                            <Check className="w-3 h-3 text-emerald-300" />
                                          ) : (
                                            <Copy className="w-3 h-3" />
                                          )}
                                          {copiedId === `audit-${log.id}`
                                            ? L('تم النسخ', 'Copié', 'Copied')
                                            : L('نسخ JSON', 'Copier JSON', 'Copy JSON')}
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </m.div>
                  )}

                  {/* ==================== TAB 6: SYSTEM & API DIAGNOSTICS ==================== */}
                  {tab === 'system' && (
                    <m.div
                      key="system"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.16 }}
                      className="space-y-5"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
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
                                      ok ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-white/50'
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

                        <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
                          <h3 className="text-sm font-black text-white flex items-center gap-2">
                            <Database className="w-4 h-4 text-emerald-300" />
                            {L('معلومات البناء والمنصة', 'Plateforme & Sécurité', 'Platform & Security Stack')}
                          </h3>
                          <div className="space-y-2 text-xs">
                            <div className="flex justify-between px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10">
                              <span className="text-white/70">{L('إصدار مشكاة', 'Version Mishkah', 'Mishkah Version')}</span>
                              <span className="font-mono font-bold text-amber-200">v{APP_VERSION} ({APP_VERSION_CODE})</span>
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
                              <span className="text-white/70">RSS / Heap</span>
                              <span className="font-mono text-white">
                                {telemetry ? `${telemetry.memory.rssMb} MB / ${telemetry.memory.heapUsedMb} MB` : 'N/A'}
                              </span>
                            </div>
                            <div className="flex justify-between px-3 py-2 rounded-xl bg-slate-950/60 border border-white/10">
                              <span className="text-white/70">{L('بوابة الإصدار', 'Version Gate', 'Version Gate')}</span>
                              <span className="font-mono text-emerald-200">
                                min v{globalConfig.minAppVersion} ({compareSemver(APP_VERSION, globalConfig.minAppVersion) >= 0 ? 'OK' : 'UPDATE'})
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Release & Update Manifest Inspector */}
                      <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-black text-white flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-amber-300" />
                            {L('فحص بيان الإصدارات والتحديثات الحية', 'Manifeste des mises à jour', 'Release & Live Update Manifest')}
                          </h3>
                          {!isCapacitorNative() && (
                            <button
                              type="button"
                              onClick={() => void handlePurgeRuntimeCaches()}
                              className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-[11px] font-bold text-rose-100"
                            >
                              {L('تفريغ كاش Service Worker', 'Purger cache SW', 'Purge SW Runtime Caches')}
                            </button>
                          )}
                        </div>
                        {cachePurgeMsg && <p className="text-xs text-emerald-300 font-semibold">{cachePurgeMsg}</p>}
                        {manifestSnap?.ok ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            {(['stable', 'beta'] as const).map((ch) => {
                              const info = manifestSnap[ch];
                              return (
                                <div
                                  key={ch}
                                  className="rounded-xl p-3 bg-slate-950/60 border border-white/10 space-y-1.5"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-black uppercase text-amber-200">{ch}</span>
                                    <span className="font-mono text-emerald-300">
                                      {info ? `v${info.version} (${info.versionCode})` : 'N/A'}
                                    </span>
                                  </div>
                                  {info && (
                                    <>
                                      <p className="text-[11px] text-white/55">
                                        Min Supported: v{info.minSupportedVersion} •{' '}
                                        {info.mandatory ? 'Mandatory' : 'Optional'}
                                      </p>
                                      {info.androidApkUrl && (
                                        <a
                                          href={info.androidApkUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:underline"
                                        >
                                          <ExternalLink className="w-3 h-3" />
                                          APK Release Link
                                        </a>
                                      )}
                                    </>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-xs text-white/55">
                            {L('تعذر قراءة /update-manifest.json', 'Manifeste indisponible', 'Unable to load /update-manifest.json')}
                          </p>
                        )}
                      </div>

                      {/* Live Latency, Network & Storage Diagnostics */}
                      <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-black text-white flex items-center gap-2">
                              <Gauge className="w-4 h-4 text-amber-300" />
                              {L('فحص زمن الاستجابة والتخزين المحلي الحي', 'Diagnostics Latence & Stockage', 'Live Latency & Storage Diagnostics')}
                            </h3>
                            <p className="text-[11px] text-white/60">
                              {L('قياس فعلي لزمن اتصال الخادم وFirestore ومساحة التخزين.', 'Mesure en direct API, Firestore et stockage.', 'Measure real-time API, Firestore & client storage.')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleRunDiagnostics()}
                            disabled={runningDiag}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-bold text-amber-100 disabled:opacity-50"
                          >
                            <Wifi className={`w-3.5 h-3.5 ${runningDiag ? 'animate-pulse' : ''}`} />
                            {runningDiag ? L('جاري الفحص...', 'Test...', 'Testing...') : L('تشغيل الفحص الحي', 'Lancer diagnostic', 'Run Live Probe')}
                          </button>
                        </div>

                        {diagnostics && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                            <div className="rounded-xl p-3 bg-slate-950/60 border border-white/10">
                              <p className="text-[10px] text-white/55">API /telemetry</p>
                              <p className={`text-sm font-black font-mono mt-0.5 ${diagnostics.apiOk ? 'text-emerald-300' : 'text-amber-200'}`}>
                                {diagnostics.apiLatencyMs !== null ? `${diagnostics.apiLatencyMs} ms` : 'Static/Offline'}
                              </p>
                            </div>
                            <div className="rounded-xl p-3 bg-slate-950/60 border border-white/10">
                              <p className="text-[10px] text-white/55">Firestore Read</p>
                              <p className={`text-sm font-black font-mono mt-0.5 ${diagnostics.firestoreOk ? 'text-emerald-300' : 'text-rose-300'}`}>
                                {diagnostics.firestoreLatencyMs !== null ? `${diagnostics.firestoreLatencyMs} ms` : 'Error'}
                              </p>
                            </div>
                            <div className="rounded-xl p-3 bg-slate-950/60 border border-white/10">
                              <p className="text-[10px] text-white/55 flex items-center gap-1"><HardDrive className="w-3 h-3" /> {L('التخزين المحلي', 'Stockage', 'Storage')}</p>
                              <p className="text-sm font-black font-mono text-sky-200 mt-0.5">
                                {diagnostics.storageUsedMb !== null ? `${diagnostics.storageUsedMb} MB` : 'N/A'}
                              </p>
                            </div>
                            <div className="rounded-xl p-3 bg-slate-950/60 border border-white/10">
                              <p className="text-[10px] text-white/55">Service Worker</p>
                              <p className={`text-sm font-black font-mono mt-0.5 ${diagnostics.swControlled ? 'text-emerald-300' : 'text-white/60'}`}>
                                {diagnostics.swControlled ? 'Active ✓' : 'Uncontrolled'}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Firestore Session & Permissions Matrix */}
                      <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-black text-white flex items-center gap-2">
                              <ShieldCheck className="w-4 h-4 text-emerald-300" />
                              {L('فحص صلاحيات Firestore وجلسة Firebase Auth', 'Matrice des permissions Firestore', 'Firestore Permissions & Session Matrix')}
                            </h3>
                            <p className="text-[11px] text-white/60">
                              {firestoreHealth?.session.ok
                                ? `UID: ${firestoreHealth.session.uid} • Token: ${firestoreHealth.session.tokenEmail} • Provider: ${firestoreHealth.session.signInProvider}`
                                : firestoreHealth?.session.message || L('جلسة Firebase Auth غير نشطة.', 'Session Firebase inactive.', 'Firebase session inactive.')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={reauthing}
                              onClick={() => void handleRefreshSessionAndReload()}
                              className="px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/35 text-[11px] font-bold text-amber-100"
                            >
                              {L('تحديث التوكن', 'Rafraîchir Token', 'Refresh Token')}
                            </button>
                            <button
                              type="button"
                              disabled={reauthing}
                              onClick={() => void handleForceGoogleReauth()}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[11px] font-bold text-emerald-100"
                            >
                              {L('تجديد Google', 'Reconnecter', 'Re-Auth Google')}
                            </button>
                          </div>
                        </div>

                        {firestoreHealth && firestoreHealth.probes.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                            {firestoreHealth.probes.map((p) => (
                              <div
                                key={p.collection}
                                className={`rounded-xl p-2.5 border flex items-center justify-between gap-2 ${
                                  p.ok
                                    ? 'bg-emerald-500/10 border-emerald-400/30'
                                    : 'bg-rose-500/10 border-rose-400/35'
                                }`}
                                title={p.error || 'OK'}
                              >
                                <span className="font-mono text-[11px] text-white truncate">{p.collection}</span>
                                <span
                                  className={`text-[10px] font-black font-mono shrink-0 ${
                                    p.ok ? 'text-emerald-300' : 'text-rose-300'
                                  }`}
                                >
                                  {p.ok ? `OK (${p.latencyMs}ms)` : p.permissionDenied ? 'DENIED' : 'ERR'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </m.div>
                  )}
                </AnimatePresence>
              </main>

              {/* Mobile Bottom Tab Bar (Light/Dark Adaptive + Morphing Indicator) */}
              <nav className="mishkah-admin-header sm:hidden shrink-0 border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`relative flex flex-col items-center justify-center gap-0.5 min-w-[60px] px-2 py-1.5 rounded-xl text-[10px] font-bold transition touch-manipulation shrink-0 ${
                        active
                          ? 'text-amber-200'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      {active && (
                        <m.span
                          layoutId="admin-mobile-active-pill"
                          transition={MISHKAH_SPRINGS.dockLens}
                          className="pointer-events-none absolute inset-0 rounded-xl bg-amber-400/20 border border-amber-300/40"
                        />
                      )}
                      <Icon className="relative z-10 w-4 h-4" />
                      <span className="relative z-10 truncate max-w-full">{item.mobileLabel}</span>
                      {item.dot && (
                        <span
                          className={`absolute top-1 end-2 w-1.5 h-1.5 rounded-full ${
                            item.dot === 'rose' ? 'bg-rose-400' : 'bg-emerald-400'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          )}
        </div>

        {/* ==================== COMMAND PALETTE (Ctrl/Cmd+K) ==================== */}
        <AnimatePresence>
          {cmdOpen && (
            <div
              className="mishkah-admin-backdrop fixed inset-0 z-[135] flex items-start justify-center pt-16 sm:pt-24 px-4"
              onClick={() => setCmdOpen(false)}
            >
              <m.div
                initial={{ opacity: 0, scale: 0.94, y: -12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -10 }}
                transition={MISHKAH_SPRINGS.tactile}
                onClick={(e) => e.stopPropagation()}
                className="mishkah-admin-shell mishkah-surface-adaptive w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden"
              >
                <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/10">
                  <Search className="w-4 h-4 text-amber-300 shrink-0" />
                  <input
                    type="text"
                    autoFocus
                    value={cmdQuery}
                    onChange={(e) => setCmdQuery(e.target.value)}
                    placeholder={L('اكتب أمراً أو اسم مستخدم...', 'Rechercher commande ou profil...', 'Type a command or user...')}
                    className="flex-1 bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setCmdOpen(false)}
                    className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono text-white/60"
                  >
                    ESC
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto p-2 space-y-1">
                  {cmdItems.length === 0 ? (
                    <p className="py-6 text-center text-xs text-white/50">
                      {L('لا توجد نتائج مطابقة', 'Aucun résultat', 'No matching commands')}
                    </p>
                  ) : (
                    cmdItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={item.run}
                          className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl hover:bg-white/10 text-start transition"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 text-amber-300 shrink-0" />
                            <span className="text-xs font-bold text-white truncate">{item.label}</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-mono text-white/55 shrink-0">
                            {item.hint}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </m.div>
            </div>
          )}
        </AnimatePresence>

        {/* ==================== USER INSPECTOR DRAWER ==================== */}
        {selectedUser && (
          <div
            className="mishkah-admin-backdrop fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setSelectedUser(null)}
          >
            <div
              className="mishkah-admin-shell mishkah-surface-adaptive w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl max-h-[88dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {selectedUser.photoURL ? (
                    <img
                      src={selectedUser.photoURL}
                      alt={selectedUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover border border-amber-300/40 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-200 font-black flex items-center justify-center shrink-0">
                      {(selectedUser.displayName || 'M').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h4 className="text-sm font-black text-white truncate">{selectedUser.displayName}</h4>
                    <p className="text-xs text-white/60 truncate">{selectedUser.email || selectedUser.uid}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="p-2 rounded-full bg-white/10 text-white/80"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl p-2.5 bg-white/[0.04] border border-white/10">
                  <p className="text-[10px] text-white/55">{L('الختمة / الصفحة', 'Khatmah / Page', 'Khatmah / Page')}</p>
                  <p className="font-black text-amber-200 text-sm">
                    {selectedUser.spiritualStats?.khatmahCycle ?? 1} / p.{selectedUser.spiritualStats?.khatmahPage ?? 1}
                  </p>
                </div>
                <div className="rounded-xl p-2.5 bg-white/[0.04] border border-white/10">
                  <p className="text-[10px] text-white/55">{L('إجمالي التسبيح', 'Total Tasbih', 'Total Tasbih')}</p>
                  <p className="font-black text-emerald-200 text-sm">{selectedUser.spiritualStats?.totalTasbih ?? 0}</p>
                </div>
                <div className="rounded-xl p-2.5 bg-white/[0.04] border border-white/10">
                  <p className="text-[10px] text-white/55">{L('سلسلة الأيام', 'Série jours', 'Streak Days')}</p>
                  <p className="font-black text-sky-200 text-sm">{selectedUser.spiritualStats?.streakDays ?? 0}d</p>
                </div>
                <div className="rounded-xl p-2.5 bg-white/[0.04] border border-white/10">
                  <p className="text-[10px] text-white/55">{L('صلوات اليوم / العلامات', 'Prières / Signets', 'Prayers / Bookmarks')}</p>
                  <p className="font-semibold text-white">
                    {selectedUser.spiritualStats?.todayPrayersCount ?? 0} / {selectedUser.spiritualStats?.bookmarksCount ?? 0}
                  </p>
                </div>
                <div className="rounded-xl p-2.5 bg-white/[0.04] border border-white/10">
                  <p className="text-[10px] text-white/55">{L('الجهاز / المزوّد', 'Appareil', 'Device / Provider')}</p>
                  <p className="font-semibold text-white truncate">{selectedUser.lastDeviceLabel || selectedUser.provider}</p>
                </div>
                <div className="rounded-xl p-2.5 bg-white/[0.04] border border-white/10">
                  <p className="text-[10px] text-white/55">{L('آخر مزامنة', 'Dernière synchro', 'Last Sync')}</p>
                  <p className="font-semibold text-white truncate">
                    {selectedUser.updatedAt ? new Date(selectedUser.updatedAt).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
              </div>

              {/* Cloud Preferences & Encrypted Vault Info */}
              <div className="rounded-2xl p-3 bg-white/[0.03] border border-white/10 space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-white/60">{L('الخزنة السحابية المشفرة (AES-GCM)', 'Coffre Cloud AES', 'Encrypted Cloud Vault')}</span>
                  <span className={selectedUser.encryptedVault?.payloadJson ? 'text-emerald-300 font-bold' : 'text-white/45'}>
                    {selectedUser.encryptedVault?.payloadJson
                      ? `${Math.round((selectedUser.encryptedVault.byteSize ?? 0) / 1024)} KB • ${
                          selectedUser.encryptedVault.updatedAt
                            ? new Date(selectedUser.encryptedVault.updatedAt).toLocaleDateString()
                            : 'Active'
                        }`
                      : L('غير محفوظة', 'Aucune', 'No backup')}
                  </span>
                </div>
                {selectedUser.preferences && (
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
                    {selectedUser.preferences.locale && (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-white/80">Locale: {selectedUser.preferences.locale}</span>
                    )}
                    {selectedUser.preferences.method && (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-white/80">Method: {selectedUser.preferences.method}</span>
                    )}
                    {selectedUser.preferences.glassMode && (
                      <span className="px-2 py-0.5 rounded bg-white/10 text-white/80">Glass: {selectedUser.preferences.glassMode}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Synced Cloud Devices */}
              <div className="rounded-2xl p-3 bg-white/[0.03] border border-white/10 space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-white/75 font-bold flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-sky-300" />
                    {L('الأجهزة المتصلة بالمزامنة', 'Appareils synchronisés', 'Synced Devices')}
                  </span>
                  <span className="text-white/50 font-mono">
                    {loadingUserDevices ? '...' : selectedUserDevices.length}
                  </span>
                </div>
                {loadingUserDevices ? (
                  <p className="text-white/45">{L('جاري تحميل الأجهزة...', 'Chargement...', 'Loading devices...')}</p>
                ) : selectedUserDevices.length === 0 ? (
                  <p className="text-white/45">{L('لا توجد أجهزة مسجلة في السحابة.', 'Aucun appareil enregistré.', 'No synced devices recorded.')}</p>
                ) : (
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {selectedUserDevices.map((dev) => (
                      <div
                        key={dev.deviceId}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/60 border border-white/10"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">{dev.label}</p>
                          <p className="text-[10px] text-white/50">
                            {dev.platform} {dev.isFoldable ? `• Foldable (${dev.posture || 'flat'})` : ''}
                          </p>
                        </div>
                        <span className="text-[10px] text-white/50 font-mono shrink-0">
                          {dev.lastSeen ? new Date(dev.lastSeen).toLocaleDateString() : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyText(selectedUser.uid, 'user-uid')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
                >
                  {copiedId === 'user-uid' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === 'user-uid' ? L('تم نسخ UID', 'UID Copié', 'UID Copied') : L('نسخ UID', 'Copier UID', 'Copy UID')}
                </button>
                {selectedUser.email && access?.permissions.canManageConfig && (
                  <button
                    type="button"
                    onClick={() => void handleWhitelistUser(selectedUser.email)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-xs font-bold text-emerald-100"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {L('استثناء بالصيانة', 'Exempter Maint.', 'VIP Whitelist')}
                  </button>
                )}
                {selectedUser.email && access?.isRoot && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewAdminEmail(selectedUser.email || '');
                      setSelectedUser(null);
                      setTab('rbac');
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-bold text-amber-100"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    {L('تفويض صلاحية مشرف لهذا الحساب', 'Déléguer rôle Admin', 'Delegate Admin Role')}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

      </m.div>
    </div>
  );
});
