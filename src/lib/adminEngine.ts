'use client';

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { getFirebaseClients, isFirebaseConfigured, type MajlisRoom } from '@/lib/firebaseMajlis';
import type { CloudUserProfileDoc, MishkahGoogleUser } from '@/lib/googleAuthEngine';
import { getSetting, setSetting } from '@/lib/offlineStore';
import { compareSemver } from '@/lib/appVersion';

export const ROOT_ADMIN_EMAIL = 'attouabdelkarim2@gmail.com';

export type AdminRoleName = 'root_super_admin' | 'admin' | 'moderator' | 'auditor';

export interface AdminPermissions {
  canManageConfig: boolean;
  canViewUsers: boolean;
  canSendBroadcasts: boolean;
  canViewAuditLogs: boolean;
}

export interface AdminRoleDoc {
  email: string;
  role: 'admin' | 'moderator' | 'auditor';
  active: boolean;
  permissions: AdminPermissions;
  addedBy: string;
  createdAt: number;
  updatedAt: number;
  expiresAt?: number;
  note?: string;
}

export interface AdminAccessStatus {
  isAdmin: boolean;
  isRoot: boolean;
  role: AdminRoleName | null;
  email: string;
  permissions: AdminPermissions;
  serverVerified: boolean;
  verificationMethod: 'RS256_GOOGLE_X509_JWKS' | 'FIREBASE_CLAIMS_ONLY' | 'DENIED';
  authTime?: number;
  tokenExp?: number;
  reason?: string;
}

export type MaintenanceModeType = 'full_lock' | 'graceful_countdown' | 'read_only_banner';
export type MaintenanceTheme = 'amber_gold' | 'emerald_serenity' | 'crimson_emergency' | 'indigo_cosmic';
export type MaintenanceIconType = 'shield' | 'wrench' | 'sparkles' | 'clock' | 'alert';
export type MinVersionEnforceMode = 'off' | 'soft_nudge' | 'hard_block';
export type BroadcastSeverity = 'info' | 'warning' | 'critical' | 'success' | 'celebration';
export type BroadcastStyle = 'floating_banner' | 'modal_card' | 'top_ticker' | 'bottom_toast';
export type BroadcastIconType = 'megaphone' | 'sparkles' | 'bell' | 'gift' | 'shield' | 'flame' | 'info';
export type BroadcastAudience = 'all' | 'authenticated' | 'guests' | 'admins_only';
export type TargetPlatform = 'web' | 'android' | 'ios';
export type TargetLocale = 'ar' | 'en' | 'fr';
export type BroadcastCtaAction = 'none' | 'external_url' | 'open_sheet';

export interface MaintenanceChecklistItem {
  id: string;
  labelAr: string;
  labelEn: string;
  labelFr?: string;
  status: 'done' | 'in_progress' | 'pending';
}

export interface GlobalAdminConfig {
  // Core & Advanced Maintenance Policy
  maintenanceMode: boolean;
  maintenanceModeType: MaintenanceModeType;
  maintenanceTheme: MaintenanceTheme;
  maintenanceIcon: MaintenanceIconType;
  maintenanceTitleAr: string;
  maintenanceTitleEn: string;
  maintenanceTitleFr: string;
  maintenanceMessageAr: string;
  maintenanceMessageEn: string;
  maintenanceMessageFr: string;
  maintenanceScheduledStartAt: number | null;
  maintenanceEstimatedEndAt: number | null;
  maintenanceAutoDisableAtEnd: boolean;
  maintenanceProgressPercent: number | null;
  maintenanceProgressLabelAr: string;
  maintenanceProgressLabelEn: string;
  maintenanceProgressLabelFr: string;
  maintenanceChecklist: MaintenanceChecklistItem[];
  maintenanceAllowAdmins: boolean;
  maintenanceAllowAnonymous: boolean;
  maintenanceAllowedEmails: string[];
  maintenanceAllowOfflineBypass: boolean;
  maintenanceTargetPlatforms: TargetPlatform[];
  maintenanceShowCountdown: boolean;
  maintenanceShowRefreshButton: boolean;
  maintenanceSupportUrl: string;
  maintenanceSupportLabelAr: string;
  maintenanceSupportLabelEn: string;
  maintenanceSupportLabelFr: string;

  // Version Gate
  minAppVersion: string;
  minVersionEnforceMode: MinVersionEnforceMode;
  minVersionUpdateUrl: string;

  // Advanced Broadcast & Announcement Studio
  broadcastEnabled: boolean;
  broadcastId: string;
  broadcastTitle: string;
  broadcastBody: string;
  broadcastTitleAr: string;
  broadcastTitleEn: string;
  broadcastTitleFr: string;
  broadcastBodyAr: string;
  broadcastBodyEn: string;
  broadcastBodyFr: string;
  broadcastSeverity: BroadcastSeverity;
  broadcastStyle: BroadcastStyle;
  broadcastIcon: BroadcastIconType;
  broadcastBadgeText: string;
  broadcastCtaLabelAr: string;
  broadcastCtaLabelEn: string;
  broadcastCtaLabelFr: string;
  broadcastCtaAction: BroadcastCtaAction;
  broadcastCtaTarget: string;
  broadcastStartAt: number | null;
  broadcastExpiresAt: number | null;
  broadcastDismissible: boolean;
  broadcastRequireAcknowledge: boolean;
  broadcastTargetAudience: BroadcastAudience;
  broadcastTargetPlatforms: TargetPlatform[];
  broadcastTargetLocales: TargetLocale[];

  featureFlags: {
    aiCompanionEnabled: boolean;
    liveTajweedEnabled: boolean;
    majlisRoomsEnabled: boolean;
    cloudVaultEnabled: boolean;
    autoUpdatesEnabled: boolean;
  };
  updatedAt: number;
  updatedBy: string;
}

export const DEFAULT_GLOBAL_ADMIN_CONFIG: GlobalAdminConfig = {
  maintenanceMode: false,
  maintenanceModeType: 'full_lock',
  maintenanceTheme: 'amber_gold',
  maintenanceIcon: 'shield',
  maintenanceTitleAr: 'صيانة مجدولة — مِشكاة',
  maintenanceTitleEn: 'Scheduled Maintenance — Mishkah',
  maintenanceTitleFr: 'Maintenance programmée — Mishkah',
  maintenanceMessageAr: 'نقوم حالياً بتحديثات أمنية وصيانة سريعة لتحسين تجربتكم. سنعود قريباً بإذن الله.',
  maintenanceMessageEn: 'Mishkah is undergoing scheduled security & performance maintenance. We will be back shortly.',
  maintenanceMessageFr: 'Mishkah effectue une maintenance de sécurité et de performance. Nous revenons très vite.',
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
  updatedAt: 0,
  updatedBy: ROOT_ADMIN_EMAIL,
};

export interface AdminAuditLogEntry {
  id: string;
  ts: number;
  actorEmail: string;
  actorUid: string;
  action: string;
  target: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
  prevHash: string;
  entryHash: string;
}

export interface ServerTelemetrySnapshot {
  ok: boolean;
  serverTime: number;
  runtime: {
    nodeVersion: string;
    platform: string;
    arch: string;
    uptimeSec: number;
    appVersion: string;
    appVersionCode: number;
  };
  memory: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
    externalMb: number;
  };
  envReadiness: {
    geminiApiConfigured: boolean;
    firebaseConfigured: boolean;
    googleWebClientConfigured: boolean;
    vapidPushConfigured: boolean;
    updateManifestConfigured: boolean;
  };
  securityChecks: {
    rs256JwtVerification: boolean;
    strictCspHeaders: boolean;
    hstsPreload: boolean;
    frameAncestorsNone: boolean;
    zeroTrustAdminRbac: boolean;
  };
}

interface AdminVaultPinRecord {
  enabled: boolean;
  saltB64: string;
  hashB64: string;
  failedAttempts: number;
  lockoutUntilMs: number;
  updatedAt: number;
}

const LOCAL_AUDIT_KEY = 'mishkah_admin_audit_chain_v1';
const ADMIN_PIN_KEY = 'mishkah_admin_elevation_pin_v1';
const GENESIS_HASH = 'MISHKAH_ADMIN_GENESIS_SHA256_0000000000000000';

export function normalizeEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function isRootAdminEmail(email?: string | null): boolean {
  return normalizeEmail(email) === ROOT_ADMIN_EMAIL;
}

export function sanitizeExternalHttpUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function getDefaultRolePermissions(
  role: 'admin' | 'moderator' | 'auditor'
): AdminPermissions {
  if (role === 'admin') {
    return {
      canManageConfig: true,
      canViewUsers: true,
      canSendBroadcasts: true,
      canViewAuditLogs: true,
    };
  }
  if (role === 'moderator') {
    return {
      canManageConfig: false,
      canViewUsers: true,
      canSendBroadcasts: true,
      canViewAuditLogs: false,
    };
  }
  return {
    canManageConfig: false,
    canViewUsers: false,
    canSendBroadcasts: false,
    canViewAuditLogs: true,
  };
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeAuditEntryHash(
  entry: Omit<AdminAuditLogEntry, 'entryHash'>
): Promise<string> {
  const canonical = [
    entry.prevHash,
    entry.id,
    String(entry.ts),
    entry.actorEmail,
    entry.actorUid,
    entry.action,
    entry.target,
    entry.detail,
    entry.severity,
  ].join('|');
  return sha256Hex(canonical);
}

async function deriveAdminPinHash(pin: string, salt: Uint8Array): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBuf = new Uint8Array(salt).buffer;
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuf,
      iterations: 150_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return toBase64(new Uint8Array(bits));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function getAdminElevationPinState(): Promise<{
  enabled: boolean;
  failedAttempts: number;
  lockoutUntilMs: number;
}> {
  const raw = await getSetting<AdminVaultPinRecord | null>(ADMIN_PIN_KEY, null);
  if (!raw || !raw.enabled) {
    return { enabled: false, failedAttempts: 0, lockoutUntilMs: 0 };
  }
  return {
    enabled: true,
    failedAttempts: raw.failedAttempts || 0,
    lockoutUntilMs: raw.lockoutUntilMs || 0,
  };
}

export async function setAdminElevationPin(pin: string): Promise<void> {
  if (!/^\d{6}$/.test(pin)) {
    throw new Error('Admin Vault Passcode must be exactly 6 digits.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hashB64 = await deriveAdminPinHash(pin, salt);
  const record: AdminVaultPinRecord = {
    enabled: true,
    saltB64: toBase64(salt),
    hashB64,
    failedAttempts: 0,
    lockoutUntilMs: 0,
    updatedAt: Date.now(),
  };
  await setSetting(ADMIN_PIN_KEY, record);
}

export async function clearAdminElevationPin(): Promise<void> {
  await setSetting(ADMIN_PIN_KEY, {
    enabled: false,
    saltB64: '',
    hashB64: '',
    failedAttempts: 0,
    lockoutUntilMs: 0,
    updatedAt: Date.now(),
  });
}

export async function verifyAdminElevationPin(
  pin: string
): Promise<{ ok: boolean; lockoutUntilMs?: number; remainingAttempts?: number }> {
  const raw = await getSetting<AdminVaultPinRecord | null>(ADMIN_PIN_KEY, null);
  if (!raw || !raw.enabled) return { ok: true };
  const now = Date.now();
  if (raw.lockoutUntilMs && now < raw.lockoutUntilMs) {
    return { ok: false, lockoutUntilMs: raw.lockoutUntilMs };
  }
  const salt = fromBase64(raw.saltB64);
  const candidate = await deriveAdminPinHash(pin, salt);
  if (constantTimeEqual(candidate, raw.hashB64)) {
    await setSetting(ADMIN_PIN_KEY, {
      ...raw,
      failedAttempts: 0,
      lockoutUntilMs: 0,
    });
    return { ok: true };
  }
  const failed = (raw.failedAttempts || 0) + 1;
  const lockoutMs = failed >= 5 ? now + Math.min(60_000 * Math.pow(2, failed - 5), 1_800_000) : 0;
  await setSetting(ADMIN_PIN_KEY, {
    ...raw,
    failedAttempts: failed,
    lockoutUntilMs: lockoutMs,
  });
  return {
    ok: false,
    lockoutUntilMs: lockoutMs || undefined,
    remainingAttempts: Math.max(0, 5 - failed),
  };
}

export async function getFreshFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const clients = getFirebaseClients();
  if (!clients) return null;
  const current = clients.auth.currentUser;
  if (!current || current.isAnonymous) return null;
  try {
    return await current.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function verifyAdminAccess(
  user: MishkahGoogleUser | null,
  options?: { forceRefreshToken?: boolean }
): Promise<AdminAccessStatus> {
  const denied = (reason: string): AdminAccessStatus => ({
    isAdmin: false,
    isRoot: false,
    role: null,
    email: normalizeEmail(user?.email),
    permissions: {
      canManageConfig: false,
      canViewUsers: false,
      canSendBroadcasts: false,
      canViewAuditLogs: false,
    },
    serverVerified: false,
    verificationMethod: 'DENIED',
    reason,
  });

  if (!user || user.isAnonymous) {
    return denied('Google Sign-In required.');
  }
  if (!user.emailVerified) {
    return denied('Verified Google email required.');
  }

  const email = normalizeEmail(user.email);
  const isRoot = isRootAdminEmail(email);

  // 1. Try cryptographic server-side RS256 verification
  const idToken = await getFreshFirebaseIdToken(Boolean(options?.forceRefreshToken));
  if (idToken) {
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as {
          authorized: boolean;
          admin?: {
            role: AdminRoleName;
            isRoot: boolean;
            authTime?: number;
            exp?: number;
            permissions: AdminPermissions;
          };
        };
        if (data.authorized && data.admin) {
          return {
            isAdmin: true,
            isRoot: data.admin.isRoot,
            role: data.admin.role,
            email,
            permissions: data.admin.permissions,
            serverVerified: true,
            verificationMethod: 'RS256_GOOGLE_X509_JWKS',
            authTime: data.admin.authTime,
            tokenExp: data.admin.exp,
          };
        }
      } else if (res.status === 403 || res.status === 401) {
        return denied('Server rejected administrative authorization.');
      }
    } catch {
      // Offline or Capacitor static build without remote API: fall through to Firestore/claims check
    }
  }

  // 2. Fallback for offline/Capacitor mode: Root email or Firestore admin_roles/{email}
  if (isRoot) {
    return {
      isAdmin: true,
      isRoot: true,
      role: 'root_super_admin',
      email,
      permissions: {
        canManageConfig: true,
        canViewUsers: true,
        canSendBroadcasts: true,
        canViewAuditLogs: true,
      },
      serverVerified: false,
      verificationMethod: 'FIREBASE_CLAIMS_ONLY',
    };
  }

  const clients = getFirebaseClients();
  if (clients && isFirebaseConfigured()) {
    try {
      const snap = await getDoc(doc(clients.db, 'admin_roles', email));
      if (snap.exists()) {
        const data = snap.data() as AdminRoleDoc;
        const notExpired = !data.expiresAt || data.expiresAt > Date.now();
        if (data.active && notExpired) {
          return {
            isAdmin: true,
            isRoot: false,
            role: data.role,
            email,
            permissions: data.permissions,
            serverVerified: false,
            verificationMethod: 'FIREBASE_CLAIMS_ONLY',
          };
        }
      }
    } catch {
      // Ignore
    }
  }

  return denied('Not authorized as Mishkah Admin.');
}

export async function fetchServerAdminTelemetry(): Promise<ServerTelemetrySnapshot | null> {
  const token = await getFreshFirebaseIdToken(false);
  if (!token) return null;
  try {
    const res = await fetch('/api/admin/telemetry', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerTelemetrySnapshot;
  } catch {
    return null;
  }
}

export function normalizeGlobalAdminConfig(raw?: Partial<GlobalAdminConfig> | null): GlobalAdminConfig {
  if (!raw) return DEFAULT_GLOBAL_ADMIN_CONFIG;
  return {
    ...DEFAULT_GLOBAL_ADMIN_CONFIG,
    ...raw,
    maintenanceChecklist: Array.isArray(raw.maintenanceChecklist) ? raw.maintenanceChecklist : [],
    maintenanceAllowedEmails: Array.isArray(raw.maintenanceAllowedEmails) ? raw.maintenanceAllowedEmails : [],
    maintenanceTargetPlatforms:
      Array.isArray(raw.maintenanceTargetPlatforms) && raw.maintenanceTargetPlatforms.length > 0
        ? raw.maintenanceTargetPlatforms
        : DEFAULT_GLOBAL_ADMIN_CONFIG.maintenanceTargetPlatforms,
    broadcastTargetPlatforms:
      Array.isArray(raw.broadcastTargetPlatforms) && raw.broadcastTargetPlatforms.length > 0
        ? raw.broadcastTargetPlatforms
        : DEFAULT_GLOBAL_ADMIN_CONFIG.broadcastTargetPlatforms,
    broadcastTargetLocales:
      Array.isArray(raw.broadcastTargetLocales) && raw.broadcastTargetLocales.length > 0
        ? raw.broadcastTargetLocales
        : DEFAULT_GLOBAL_ADMIN_CONFIG.broadcastTargetLocales,
    featureFlags: {
      ...DEFAULT_GLOBAL_ADMIN_CONFIG.featureFlags,
      ...(raw.featureFlags || {}),
    },
  };
}

export async function fetchGlobalAdminConfig(): Promise<GlobalAdminConfig> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return DEFAULT_GLOBAL_ADMIN_CONFIG;
  }
  try {
    const snap = await getDoc(doc(clients.db, 'admin_config', 'global'));
    if (!snap.exists()) return DEFAULT_GLOBAL_ADMIN_CONFIG;
    return normalizeGlobalAdminConfig(snap.data() as Partial<GlobalAdminConfig>);
  } catch {
    return DEFAULT_GLOBAL_ADMIN_CONFIG;
  }
}

export function subscribeGlobalAdminConfig(
  onUpdate: (config: GlobalAdminConfig) => void
): () => void {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return () => {};
  }
  try {
    return onSnapshot(
      doc(clients.db, 'admin_config', 'global'),
      (snap) => {
        if (snap.exists()) {
          onUpdate(normalizeGlobalAdminConfig(snap.data() as Partial<GlobalAdminConfig>));
        }
      },
      () => {
        // Ignore transient offline listener errors
      }
    );
  } catch {
    return () => {};
  }
}

export interface EvaluatedMaintenanceState {
  isMaintenanceActive: boolean;
  isPreWarning: boolean;
  isReadOnlyBanner: boolean;
  isHardLock: boolean;
  msUntilStart: number | null;
  msUntilEnd: number | null;
  isVersionBlocked: boolean;
  isVersionSoftNudge: boolean;
}

export function evaluateMaintenanceState(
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
  const normalizedEmail = ctx.userEmail ? normalizeEmail(ctx.userEmail) : '';
  const isWhitelistedEmail =
    !!normalizedEmail &&
    (config.maintenanceAllowedEmails || []).some((e) => normalizeEmail(e) === normalizedEmail);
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
    config.maintenanceAutoDisableAtEnd && endAt && now >= endAt
  );
  const scheduledStarted = Boolean(startAt && now >= startAt && !autoEnded);

  const rawActive = (config.maintenanceMode || scheduledStarted) && !autoEnded;
  const isExempt = isAdminExempt || isWhitelistedEmail || isAnonExempt || !platformTargeted;

  const isPreWarning = Boolean(
    !rawActive &&
    !isExempt &&
    config.maintenanceModeType === 'graceful_countdown' &&
    msUntilStart !== null &&
    msUntilStart > 0
  );

  const effectiveActive = rawActive && !isExempt && !(config.maintenanceAllowOfflineBypass && ctx.offlineBypassAccepted);
  const isReadOnlyBanner = effectiveActive && config.maintenanceModeType === 'read_only_banner';
  const isHardLock = effectiveActive && config.maintenanceModeType !== 'read_only_banner';

  const needsUpdate =
    Boolean(config.minAppVersion) &&
    compareSemver(ctx.appVersion, config.minAppVersion) < 0;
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

export function evaluateBroadcastVisibility(
  config: GlobalAdminConfig,
  ctx: {
    isAdmin: boolean;
    isAnonymous?: boolean;
    isAuthenticated?: boolean;
    platform: TargetPlatform;
    locale: TargetLocale;
    now?: number;
  }
): boolean {
  if (!config.broadcastEnabled) return false;
  const hasContent = Boolean(
    config.broadcastTitle ||
    config.broadcastBody ||
    config.broadcastTitleAr ||
    config.broadcastTitleEn ||
    config.broadcastTitleFr ||
    config.broadcastBodyAr ||
    config.broadcastBodyEn ||
    config.broadcastBodyFr
  );
  if (!hasContent) return false;

  const now = ctx.now ?? Date.now();
  if (config.broadcastStartAt && now < config.broadcastStartAt) return false;
  if (config.broadcastExpiresAt && now >= config.broadcastExpiresAt) return false;

  if (config.broadcastTargetPlatforms?.length && !config.broadcastTargetPlatforms.includes(ctx.platform)) {
    return false;
  }
  if (config.broadcastTargetLocales?.length && !config.broadcastTargetLocales.includes(ctx.locale)) {
    return false;
  }

  switch (config.broadcastTargetAudience) {
    case 'admins_only':
      return ctx.isAdmin;
    case 'authenticated':
      return Boolean(ctx.isAuthenticated && !ctx.isAnonymous);
    case 'guests':
      return !ctx.isAuthenticated || Boolean(ctx.isAnonymous);
    case 'all':
    default:
      return true;
  }
}

export async function saveGlobalAdminConfig(
  config: GlobalAdminConfig,
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; error?: string }> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  try {
    const payload: GlobalAdminConfig = {
      ...config,
      updatedAt: Date.now(),
      updatedBy: normalizeEmail(actor.email),
    };
    await setDoc(doc(clients.db, 'admin_config', 'global'), payload, { merge: true });
    await appendAdminAuditLog({
      actor,
      action: 'CONFIG_UPDATED',
      target: 'admin_config/global',
      detail: `maintenance=${payload.maintenanceMode}, broadcast=${payload.broadcastEnabled}, minVer=${payload.minAppVersion}`,
      severity: payload.maintenanceMode || payload.broadcastSeverity === 'critical' ? 'warning' : 'info',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save config' };
  }
}

export async function saveBroadcastOnlyConfig(
  draftConfig: GlobalAdminConfig,
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; merged?: GlobalAdminConfig; error?: string }> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  try {
    const latest = await fetchGlobalAdminConfig();
    const payload: GlobalAdminConfig = {
      ...latest,
      broadcastEnabled: draftConfig.broadcastEnabled,
      broadcastId: draftConfig.broadcastId,
      broadcastTitle: draftConfig.broadcastTitle,
      broadcastBody: draftConfig.broadcastBody,
      broadcastTitleAr: draftConfig.broadcastTitleAr,
      broadcastTitleEn: draftConfig.broadcastTitleEn,
      broadcastTitleFr: draftConfig.broadcastTitleFr,
      broadcastBodyAr: draftConfig.broadcastBodyAr,
      broadcastBodyEn: draftConfig.broadcastBodyEn,
      broadcastBodyFr: draftConfig.broadcastBodyFr,
      broadcastSeverity: draftConfig.broadcastSeverity,
      broadcastStyle: draftConfig.broadcastStyle,
      broadcastIcon: draftConfig.broadcastIcon,
      broadcastBadgeText: draftConfig.broadcastBadgeText,
      broadcastCtaLabelAr: draftConfig.broadcastCtaLabelAr,
      broadcastCtaLabelEn: draftConfig.broadcastCtaLabelEn,
      broadcastCtaLabelFr: draftConfig.broadcastCtaLabelFr,
      broadcastCtaAction: draftConfig.broadcastCtaAction,
      broadcastCtaTarget: draftConfig.broadcastCtaTarget,
      broadcastStartAt: draftConfig.broadcastStartAt,
      broadcastExpiresAt: draftConfig.broadcastExpiresAt,
      broadcastDismissible: draftConfig.broadcastDismissible,
      broadcastRequireAcknowledge: draftConfig.broadcastRequireAcknowledge,
      broadcastTargetAudience: draftConfig.broadcastTargetAudience,
      broadcastTargetPlatforms: draftConfig.broadcastTargetPlatforms,
      broadcastTargetLocales: draftConfig.broadcastTargetLocales,
      updatedAt: Date.now(),
      updatedBy: normalizeEmail(actor.email),
    };
    await setDoc(doc(clients.db, 'admin_config', 'global'), payload, { merge: true });
    await appendAdminAuditLog({
      actor,
      action: 'BROADCAST_UPDATED',
      target: 'admin_config/global',
      detail: `broadcast=${payload.broadcastEnabled}, style=${payload.broadcastStyle}, severity=${payload.broadcastSeverity}`,
      severity: payload.broadcastSeverity === 'critical' ? 'warning' : 'info',
    });
    return { ok: true, merged: payload };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to publish broadcast' };
  }
}

export async function fetchAdminAuditLogs(maxCount = 50): Promise<AdminAuditLogEntry[]> {
  const localLogs = await getSetting<AdminAuditLogEntry[]>(LOCAL_AUDIT_KEY, []);
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return localLogs;
  }
  try {
    const q = query(
      collection(clients.db, 'admin_audit_logs'),
      orderBy('ts', 'desc'),
      limit(Math.min(maxCount, 100))
    );
    const snap = await getDocs(q);
    const remoteLogs = snap.docs.map((d) => d.data() as AdminAuditLogEntry);
    if (remoteLogs.length === 0) return localLogs;
    const byId = new Map<string, AdminAuditLogEntry>();
    for (const entry of remoteLogs) byId.set(entry.id, entry);
    for (const entry of localLogs) {
      if (!byId.has(entry.id)) byId.set(entry.id, entry);
    }
    return Array.from(byId.values())
      .sort((a, b) => b.ts - a.ts)
      .slice(0, Math.min(maxCount, 100));
  } catch {
    return localLogs;
  }
}

export async function appendAdminAuditLog(params: {
  actor: MishkahGoogleUser;
  action: string;
  target: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
}): Promise<AdminAuditLogEntry> {
  const existing = await getSetting<AdminAuditLogEntry[]>(LOCAL_AUDIT_KEY, []);
  let prevHash = existing.length > 0 ? existing[0].entryHash : '';

  const clients = getFirebaseClients();
  if (!prevHash && clients && isFirebaseConfigured()) {
    try {
      const q = query(
        collection(clients.db, 'admin_audit_logs'),
        orderBy('ts', 'desc'),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const latestRemote = snap.docs[0].data() as AdminAuditLogEntry;
        prevHash = latestRemote.entryHash || '';
      }
    } catch {
      // Fallback to genesis hash
    }
  }
  if (!prevHash) prevHash = GENESIS_HASH;

  const id = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const ts = Date.now();
  const base: Omit<AdminAuditLogEntry, 'entryHash'> = {
    id,
    ts,
    actorEmail: normalizeEmail(params.actor.email),
    actorUid: params.actor.uid,
    action: params.action.slice(0, 80),
    target: params.target.slice(0, 160),
    detail: params.detail.slice(0, 1000),
    severity: params.severity,
    prevHash,
  };
  const entryHash = await computeAuditEntryHash(base);
  const fullEntry: AdminAuditLogEntry = { ...base, entryHash };

  const updatedLocal = [fullEntry, ...existing].slice(0, 150);
  await setSetting(LOCAL_AUDIT_KEY, updatedLocal);

  if (clients && isFirebaseConfigured()) {
    try {
      await setDoc(doc(clients.db, 'admin_audit_logs', id), fullEntry);
    } catch {
      // Keep local chain intact even if offline
    }
  }
  return fullEntry;
}

export async function verifyAdminAuditChain(
  entriesNewestFirst: AdminAuditLogEntry[]
): Promise<{ valid: boolean; checked: number; brokenIds: string[]; linkBreaks: number }> {
  const chronological = [...entriesNewestFirst].sort((a, b) => a.ts - b.ts);
  const brokenIds: string[] = [];
  let linkBreaks = 0;
  for (let i = 0; i < chronological.length; i += 1) {
    const entry = chronological[i];
    const expected = await computeAuditEntryHash({
      id: entry.id,
      ts: entry.ts,
      actorEmail: entry.actorEmail,
      actorUid: entry.actorUid,
      action: entry.action,
      target: entry.target,
      detail: entry.detail,
      severity: entry.severity,
      prevHash: entry.prevHash,
    });
    if (expected !== entry.entryHash) {
      brokenIds.push(entry.id);
    }
    if (i > 0 && entry.prevHash !== GENESIS_HASH && entry.prevHash !== chronological[i - 1].entryHash) {
      linkBreaks += 1;
    }
  }
  return {
    valid: brokenIds.length === 0,
    checked: chronological.length,
    brokenIds,
    linkBreaks,
  };
}

export async function fetchAdminUserProfiles(maxCount = 50): Promise<CloudUserProfileDoc[]> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) return [];
  try {
    const q = query(
      collection(clients.db, 'user_profiles'),
      orderBy('updatedAt', 'desc'),
      limit(Math.min(maxCount, 100))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CloudUserProfileDoc);
  } catch {
    return [];
  }
}

export async function fetchAdminMajlisRooms(maxCount = 40): Promise<MajlisRoom[]> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) return [];
  try {
    const q = query(
      collection(clients.db, 'majlis_rooms'),
      orderBy('updatedAt', 'desc'),
      limit(Math.min(maxCount, 100))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as MajlisRoom);
  } catch {
    return [];
  }
}

export async function fetchDelegatedAdminRoles(): Promise<AdminRoleDoc[]> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) return [];
  try {
    const q = query(collection(clients.db, 'admin_roles'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminRoleDoc);
  } catch {
    return [];
  }
}

export async function upsertDelegatedAdminRole(
  roleDoc: Omit<AdminRoleDoc, 'addedBy' | 'createdAt' | 'updatedAt'>,
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; error?: string }> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const email = normalizeEmail(roleDoc.email);
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Invalid email address.' };
  }
  if (email === ROOT_ADMIN_EMAIL) {
    return { ok: false, error: 'Root Super Admin cannot be modified.' };
  }
  try {
    const now = Date.now();
    const docRef = doc(clients.db, 'admin_roles', email);
    const existing = await getDoc(docRef);
    const payload: AdminRoleDoc = {
      email,
      role: roleDoc.role,
      active: roleDoc.active,
      permissions: roleDoc.permissions,
      addedBy: normalizeEmail(actor.email),
      createdAt: existing.exists()
        ? (existing.data() as AdminRoleDoc).createdAt || now
        : now,
      updatedAt: now,
      ...(roleDoc.expiresAt ? { expiresAt: roleDoc.expiresAt } : {}),
      ...(roleDoc.note ? { note: roleDoc.note.slice(0, 160) } : {}),
    };
    await setDoc(docRef, payload);
    await appendAdminAuditLog({
      actor,
      action: existing.exists() ? 'ADMIN_ROLE_UPDATED' : 'ADMIN_ROLE_GRANTED',
      target: `admin_roles/${email}`,
      detail: `role=${payload.role}, active=${payload.active}`,
      severity: 'warning',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update admin role' };
  }
}

export async function revokeDelegatedAdminRole(
  targetEmail: string,
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; error?: string }> {
  const email = normalizeEmail(targetEmail);
  if (email === ROOT_ADMIN_EMAIL) {
    return { ok: false, error: 'Root Super Admin cannot be revoked.' };
  }
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  try {
    await deleteDoc(doc(clients.db, 'admin_roles', email));
    await appendAdminAuditLog({
      actor,
      action: 'ADMIN_ROLE_REVOKED',
      target: `admin_roles/${email}`,
      detail: `Revoked all delegated privileges for ${email}`,
      severity: 'critical',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to revoke role' };
  }
}

export async function deleteAdminMajlisRoom(
  roomId: string,
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; error?: string }> {
  const cleanId = roomId.trim();
  if (!cleanId) return { ok: false, error: 'Invalid room ID.' };
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  try {
    await deleteDoc(doc(clients.db, 'majlis_rooms', cleanId));
    await appendAdminAuditLog({
      actor,
      action: 'MAJLIS_ROOM_DELETED',
      target: `majlis_rooms/${cleanId}`,
      detail: `Admin deleted Majlis room ${cleanId}`,
      severity: 'warning',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to delete Majlis room' };
  }
}

export interface AdminLatencyDiagnostics {
  checkedAt: number;
  apiLatencyMs: number | null;
  apiOk: boolean;
  firestoreLatencyMs: number | null;
  firestoreOk: boolean;
  storageUsedMb: number | null;
  storageQuotaMb: number | null;
  swControlled: boolean;
  online: boolean;
}

export async function runAdminLatencyDiagnostics(): Promise<AdminLatencyDiagnostics> {
  const checkedAt = Date.now();
  let apiLatencyMs: number | null = null;
  let apiOk = false;
  let firestoreLatencyMs: number | null = null;
  let firestoreOk = false;

  const token = await getFreshFirebaseIdToken(false);
  if (token) {
    const t0 = performance.now();
    try {
      const res = await fetch('/api/admin/telemetry', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      apiLatencyMs = Math.round(performance.now() - t0);
      apiOk = res.ok;
    } catch {
      apiLatencyMs = null;
      apiOk = false;
    }
  }

  const clients = getFirebaseClients();
  if (clients && isFirebaseConfigured()) {
    const t1 = performance.now();
    try {
      await getDoc(doc(clients.db, 'admin_config', 'global'));
      firestoreLatencyMs = Math.round(performance.now() - t1);
      firestoreOk = true;
    } catch {
      firestoreLatencyMs = null;
      firestoreOk = false;
    }
  }

  let storageUsedMb: number | null = null;
  let storageQuotaMb: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') {
        storageUsedMb = Math.round((est.usage / (1024 * 1024)) * 100) / 100;
      }
      if (typeof est.quota === 'number') {
        storageQuotaMb = Math.round((est.quota / (1024 * 1024)) * 10) / 10;
      }
    } catch {
      // Ignore storage estimate failure
    }
  }

  const swControlled =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    Boolean(navigator.serviceWorker.controller);

  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;

  return {
    checkedAt,
    apiLatencyMs,
    apiOk,
    firestoreLatencyMs,
    firestoreOk,
    storageUsedMb,
    storageQuotaMb,
    swControlled,
    online,
  };
}

export interface AdminAnalyticsSummary {
  totalTasbih: number;
  avgKhatmahCycle: number;
  active24h: number;
  active7d: number;
  inactive: number;
  platforms: { android: number; ios: number; web: number };
  totalCompletedJuz: number;
  fullKhatmahRooms: number;
  vaultBackupsCount: number;
}

export function computeAdminAnalytics(
  users: CloudUserProfileDoc[],
  majlisRooms: MajlisRoom[],
  now = Date.now()
): AdminAnalyticsSummary {
  let totalTasbih = 0;
  let khatmahSum = 0;
  let active24h = 0;
  let active7d = 0;
  let inactive = 0;
  let vaultBackupsCount = 0;
  const platforms = { android: 0, ios: 0, web: 0 };

  const dayMs = 24 * 60 * 60 * 1000;
  const weekMs = 7 * dayMs;

  for (const u of users) {
    totalTasbih += u.spiritualStats?.totalTasbih ?? 0;
    khatmahSum += u.spiritualStats?.khatmahCycle ?? 1;
    if (u.encryptedVault?.payloadJson) vaultBackupsCount += 1;
    const age = u.updatedAt ? now - u.updatedAt : Infinity;
    if (age <= dayMs) active24h += 1;
    else if (age <= weekMs) active7d += 1;
    else inactive += 1;

    const dev = `${u.lastDeviceLabel || ''} ${u.provider || ''}`.toLowerCase();
    if (dev.includes('android') || dev.includes('apk')) platforms.android += 1;
    else if (dev.includes('ios') || dev.includes('iphone') || dev.includes('ipad')) platforms.ios += 1;
    else platforms.web += 1;
  }

  let totalCompletedJuz = 0;
  let fullKhatmahRooms = 0;
  for (const r of majlisRooms) {
    const entries = Object.values(r.juzStatus || {});
    const done = entries.filter((e) => e.status === 'completed').length;
    totalCompletedJuz += done;
    if (done >= 30) fullKhatmahRooms += 1;
  }

  return {
    totalTasbih,
    avgKhatmahCycle: users.length > 0 ? Math.round((khatmahSum / users.length) * 10) / 10 : 0,
    active24h,
    active7d,
    inactive,
    platforms,
    totalCompletedJuz,
    fullKhatmahRooms,
    vaultBackupsCount,
  };
}

export interface ActivityTimelineBucket {
  label: string;
  dateKey: string;
  userSyncs: number;
  auditEvents: number;
  total: number;
}

export function computeActivityTimeline(
  users: CloudUserProfileDoc[],
  auditLogs: AdminAuditLogEntry[],
  days = 14,
  now = Date.now()
): ActivityTimelineBucket[] {
  const dayMs = 24 * 60 * 60 * 1000;
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const startMs = todayStart.getTime() - (days - 1) * dayMs;

  const buckets: ActivityTimelineBucket[] = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(startMs + i * dayMs);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    buckets.push({ label, dateKey: key, userSyncs: 0, auditEvents: 0, total: 0 });
  }

  const indexByKey = new Map(buckets.map((b, idx) => [b.dateKey, idx]));

  const toKey = (ts?: number) => {
    if (!ts || !Number.isFinite(ts)) return '';
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  for (const u of users) {
    const idx = indexByKey.get(toKey(u.updatedAt));
    if (idx !== undefined) {
      buckets[idx].userSyncs += 1;
      buckets[idx].total += 1;
    }
  }
  for (const log of auditLogs) {
    const idx = indexByKey.get(toKey(log.ts));
    if (idx !== undefined) {
      buckets[idx].auditEvents += 1;
      buckets[idx].total += 1;
    }
  }

  return buckets;
}

function escapeCsvCell(val: unknown): string {
  const raw = val === null || val === undefined ? '' : String(val);
  // Neutralize CSV formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportCsvSafe(
  headers: string[],
  rows: unknown[][],
  filename: string
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  // Prepend UTF-8 BOM so Arabic text opens cleanly in Excel
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface UpdateManifestChannelSnapshot {
  version: string;
  versionCode: number;
  releasedAt: string;
  mandatory: boolean;
  minSupportedVersion: string;
  androidApkUrl?: string;
}

export interface AdminUpdateManifestSnapshot {
  ok: boolean;
  generatedAt?: string;
  stable?: UpdateManifestChannelSnapshot;
  beta?: UpdateManifestChannelSnapshot;
}

export async function fetchUpdateManifestSnapshot(): Promise<AdminUpdateManifestSnapshot> {
  try {
    const res = await fetch('/update-manifest.json', { cache: 'no-store' });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as {
      generatedAt?: string;
      channels?: Record<
        string,
        {
          version?: string;
          versionCode?: number;
          releasedAt?: string;
          mandatory?: boolean;
          minSupportedVersion?: string;
          android?: { apkUrl?: string };
        }
      >;
    };
    const mapChan = (c?: {
      version?: string;
      versionCode?: number;
      releasedAt?: string;
      mandatory?: boolean;
      minSupportedVersion?: string;
      android?: { apkUrl?: string };
    }): UpdateManifestChannelSnapshot | undefined =>
      c?.version
        ? {
            version: c.version,
            versionCode: c.versionCode ?? 0,
            releasedAt: c.releasedAt ?? '',
            mandatory: Boolean(c.mandatory),
            minSupportedVersion: c.minSupportedVersion ?? '5.0.0',
            androidApkUrl: c.android?.apkUrl,
          }
        : undefined;

    return {
      ok: true,
      generatedAt: data.generatedAt,
      stable: mapChan(data.channels?.stable),
      beta: mapChan(data.channels?.beta),
    };
  } catch {
    return { ok: false };
  }
}
