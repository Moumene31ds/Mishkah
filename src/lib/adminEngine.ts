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
  runTransaction,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { isCapacitorNative } from '@/lib/nativeBridge';
import {
  getFirebaseClients,
  isFirebaseConfigured,
  type JuzEntry,
  type MajlisParticipant,
  type MajlisRoom,
} from '@/lib/firebaseMajlis';
import type {
  CloudUserProfileDoc,
  MishkahGoogleUser,
  SyncedDeviceRecord,
} from '@/lib/googleAuthEngine';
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
  hasFirebaseSession?: boolean;
  needsReauth?: boolean;
  tokenEmail?: string;
  signInProvider?: string;
  firebaseUid?: string;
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

export interface SiteControlConfig {
  // Live Branding & Header Identity
  brandTitleAr: string;
  brandTitleEn: string;
  brandTitleFr: string;
  brandSubtitleAr: string;
  brandSubtitleEn: string;
  brandSubtitleFr: string;
  seasonalBadgeText: string;

  // Visual Atmosphere & Glass Engine Override
  forceGlassMode: 'auto' | 'clear' | 'tinted';
  forceThemePhase: 'auto' | 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'tahajjud';
  accentColorOverride: '' | 'gold' | 'emerald' | 'sky' | 'violet' | 'rose';
  enableLiquidAnimations: boolean;

  // Granular Module & Navigation Kill-Switches
  quranEnabled: boolean;
  hifzEnabled: boolean;
  khatmahEnabled: boolean;
  qiblaEnabled: boolean;
  worshipEnabled: boolean;
  muezzinEnabled: boolean;
  sunnahEnabled: boolean;
  insightsEnabled: boolean;
  nightHijriEnabled: boolean;
  backdropStudioEnabled: boolean;
  googleSyncEnabled: boolean;
  spotlightEnabled: boolean;
  tasbihEnabled: boolean;
  showBottomDock: boolean;
  showDailyReflection: boolean;
  showPrayerStrip: boolean;

  // Live Spiritual CMS & Global Dhikr
  customReflectionAr: string;
  customReflectionEn: string;
  customReflectionFr: string;
  featuredDhikrAr: string;
  featuredDhikrTarget: number;
  ramadanModeOverride: 'auto' | 'force_on' | 'force_off';
  hijriGlobalOffset: number;

  // Access, Policy & Footer Notice
  allowGuestAccess: boolean;
  allowMajlisCreation: boolean;
  supportUrl: string;
  footerNoticeAr: string;
  footerNoticeEn: string;
  footerNoticeFr: string;
}

export const DEFAULT_SITE_CONTROL_CONFIG: SiteControlConfig = {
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
  maintenanceAllowedEmailHashes?: string[];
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
  siteControl: SiteControlConfig;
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
  siteControl: { ...DEFAULT_SITE_CONTROL_CONFIG },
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

export async function clearAdminElevationPin(currentPin?: string): Promise<{ ok: boolean; error?: string }> {
  const existing = await getSetting<AdminVaultPinRecord | null>(ADMIN_PIN_KEY, null);
  if (existing && existing.enabled) {
    if (!currentPin) {
      return { ok: false, error: 'CURRENT_PIN_REQUIRED' };
    }
    const verified = await verifyAdminElevationPin(currentPin);
    if (!verified.ok) {
      return { ok: false, error: verified.lockoutUntilMs ? 'LOCKED_OUT' : 'INVALID_CURRENT_PIN' };
    }
  }
  await setSetting(ADMIN_PIN_KEY, {
    enabled: false,
    saltB64: '',
    hashB64: '',
    failedAttempts: 0,
    lockoutUntilMs: 0,
    updatedAt: Date.now(),
  });
  return { ok: true };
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

export function resolveAdminApiUrl(path: string): string | null {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (isCapacitorNative()) {
    return base ? `${base}${path.startsWith('/') ? path : `/${path}`}` : null;
  }
  if (!base) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export interface AdminFirebaseSessionResult {
  ok: boolean;
  uid: string;
  email: string;
  tokenEmail: string;
  token: string;
  emailVerified: boolean;
  signInProvider: string;
  authTimeSec?: number;
  expSec?: number;
  code?: 'FIREBASE_NOT_CONFIGURED' | 'NO_FIREBASE_USER' | 'ANONYMOUS_USER' | 'EMAIL_UNVERIFIED' | 'TOKEN_FAILED';
  message?: string;
}

export function translateFirestoreAdminError(err: unknown, fallback = 'Firestore operation failed'): string {
  const code = String((err as { code?: string })?.code || '').toLowerCase();
  const rawMsg = err instanceof Error ? err.message : String(err || fallback);
  const lower = rawMsg.toLowerCase();
  if (code.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'Missing or insufficient permissions (Firestore Rules rejected this operation — verify Google sign-in token refresh, delegated admin role, or deploy latest firestore.rules).';
  }
  if (code.includes('unauthenticated') || lower.includes('unauthenticated')) {
    return 'Firebase authentication session is missing or expired — please re-authenticate with Google.';
  }
  if (code.includes('unavailable') || lower.includes('offline')) {
    return 'Firestore is currently unreachable (offline or network blocked).';
  }
  return rawMsg || fallback;
}

export async function ensureAdminFirebaseSession(
  forceRefresh = false
): Promise<AdminFirebaseSessionResult> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return {
      ok: false,
      uid: '',
      email: '',
      tokenEmail: '',
      token: '',
      emailVerified: false,
      signInProvider: 'none',
      code: 'FIREBASE_NOT_CONFIGURED',
      message: 'Firebase is not configured.',
    };
  }

  // Wait for Firebase Auth persistence hydration before inspecting currentUser
  try {
    if (typeof clients.auth.authStateReady === 'function') {
      await clients.auth.authStateReady();
    }
  } catch {
    // Ignore authStateReady errors and inspect currentUser directly
  }

  const current = clients.auth.currentUser;
  if (!current) {
    return {
      ok: false,
      uid: '',
      email: '',
      tokenEmail: '',
      token: '',
      emailVerified: false,
      signInProvider: 'none',
      code: 'NO_FIREBASE_USER',
      message: 'No active Firebase Auth session on this device. Please sign in with Google again.',
    };
  }

  if (current.isAnonymous) {
    return {
      ok: false,
      uid: current.uid,
      email: '',
      tokenEmail: '',
      token: '',
      emailVerified: false,
      signInProvider: 'anonymous',
      code: 'ANONYMOUS_USER',
      message: 'Active Firebase session is anonymous. Please sign in with your verified Google account.',
    };
  }

  try {
    let tokenResult = await current.getIdTokenResult(forceRefresh);
    const fbClaims = tokenResult.claims?.firebase as
      | { sign_in_provider?: string; identities?: Record<string, unknown> }
      | undefined;
    // If user just linked Google from anonymous, force a token refresh so claims update
    if (!forceRefresh && fbClaims?.sign_in_provider === 'anonymous') {
      await current.reload().catch(() => {});
      tokenResult = await current.getIdTokenResult(true);
    }

    const updatedFbClaims = tokenResult.claims?.firebase as
      | { sign_in_provider?: string; identities?: Record<string, unknown> }
      | undefined;
    const rawTokenEmail =
      (typeof tokenResult.claims?.email === 'string' && tokenResult.claims.email) ||
      current.email ||
      current.providerData?.find((p) => p.email)?.email ||
      '';
    const emailVerified =
      tokenResult.claims?.email_verified === true || Boolean(current.emailVerified);
    const signInProvider =
      updatedFbClaims?.sign_in_provider || tokenResult.signInProvider || 'google.com';
    const authTimeSec = tokenResult.authTime
      ? Math.floor(new Date(tokenResult.authTime).getTime() / 1000)
      : undefined;
    const expSec = tokenResult.expirationTime
      ? Math.floor(new Date(tokenResult.expirationTime).getTime() / 1000)
      : undefined;

    if (!rawTokenEmail || !emailVerified) {
      return {
        ok: false,
        uid: current.uid,
        email: normalizeEmail(rawTokenEmail),
        tokenEmail: rawTokenEmail,
        token: tokenResult.token,
        emailVerified,
        signInProvider,
        authTimeSec,
        expSec,
        code: 'EMAIL_UNVERIFIED',
        message: 'Verified Google email claim is missing from Firebase ID token.',
      };
    }

    return {
      ok: true,
      uid: current.uid,
      email: normalizeEmail(rawTokenEmail),
      tokenEmail: rawTokenEmail,
      token: tokenResult.token,
      emailVerified,
      signInProvider,
      authTimeSec,
      expSec,
    };
  } catch (err) {
    return {
      ok: false,
      uid: current.uid,
      email: normalizeEmail(current.email),
      tokenEmail: current.email || '',
      token: '',
      emailVerified: Boolean(current.emailVerified),
      signInProvider: 'unknown',
      code: 'TOKEN_FAILED',
      message: err instanceof Error ? err.message : 'Failed to obtain Firebase ID token.',
    };
  }
}

export async function getFreshFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const session = await ensureAdminFirebaseSession(forceRefresh);
  return session.ok ? session.token : null;
}

export async function verifyAdminAccess(
  user: MishkahGoogleUser | null,
  options?: { forceRefreshToken?: boolean }
): Promise<AdminAccessStatus> {
  const denied = (reason: string, extra?: Partial<AdminAccessStatus>): AdminAccessStatus => ({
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
    hasFirebaseSession: false,
    needsReauth: false,
    reason,
    ...extra,
  });

  if (!user || user.isAnonymous) {
    return denied('Google Sign-In required.');
  }

  const session = await ensureAdminFirebaseSession(Boolean(options?.forceRefreshToken));
  // Never trust localStorage cached user.email / user.emailVerified without a live Firebase Auth session
  if (!session.ok || !session.emailVerified || !session.email) {
    return denied(session.message || 'Active verified Firebase Google session required.', {
      hasFirebaseSession: session.ok,
      needsReauth: true,
    });
  }

  const email = session.email;
  const isRoot = isRootAdminEmail(email);

  // 1. Try cryptographic server-side RS256 verification
  const verifyUrl = resolveAdminApiUrl('/api/admin/verify');
  let serverReachable = false;
  if (verifyUrl && session.token) {
    try {
      const res = await fetch(verifyUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.token}`,
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
      });
      serverReachable = true;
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
            hasFirebaseSession: true,
            needsReauth: false,
            tokenEmail: session.tokenEmail,
            signInProvider: session.signInProvider,
            firebaseUid: session.uid,
            authTime: data.admin.authTime ?? session.authTimeSec,
            tokenExp: data.admin.exp ?? session.expSec,
          };
        }
      } else if (res.status === 403 || res.status === 401 || res.status === 429 || res.status >= 500) {
        return denied(
          res.status === 429
            ? 'Rate limited by admin verification server.'
            : 'Server rejected administrative authorization.',
          {
            hasFirebaseSession: true,
            tokenEmail: session.tokenEmail,
          }
        );
      }
    } catch {
      // Offline or Capacitor static build without reachable remote API: fall through to live Firebase claims/Firestore check
    }
  }

  // 2. Offline / Capacitor fallback ONLY when verification API is unavailable/unreachable AND live Firebase token is verified
  if (!serverReachable && isRoot) {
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
      hasFirebaseSession: true,
      needsReauth: false,
      tokenEmail: session.tokenEmail,
      signInProvider: session.signInProvider,
      firebaseUid: session.uid,
      authTime: session.authTimeSec,
      tokenExp: session.expSec,
    };
  }

  const clients = getFirebaseClients();
  if (!serverReachable && clients && isFirebaseConfigured()) {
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
            hasFirebaseSession: true,
            needsReauth: false,
            tokenEmail: session.tokenEmail,
            signInProvider: session.signInProvider,
            firebaseUid: session.uid,
            authTime: session.authTimeSec,
            tokenExp: session.expSec,
          };
        }
      }
    } catch {
      // Ignore
    }
  }

  return denied('Not authorized as Mishkah Admin.', {
    hasFirebaseSession: true,
    needsReauth: false,
  });
}

export async function fetchServerAdminTelemetry(): Promise<ServerTelemetrySnapshot | null> {
  const telemetryUrl = resolveAdminApiUrl('/api/admin/telemetry');
  if (!telemetryUrl) return null;
  const token = await getFreshFirebaseIdToken(false);
  if (!token) return null;
  try {
    const res = await fetch(telemetryUrl, {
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
    siteControl: {
      ...DEFAULT_SITE_CONTROL_CONFIG,
      ...(raw.siteControl || {}),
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

function generateSecureSuffix(bytes = 6): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(bytes);
    crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Date.now().toString(36);
}

/**
 * Pure SHA-256 hex digest (sync helper via WebCrypto cache or subtle fallback) is async in browsers,
 * so adminEngine caches email hashes computed when evaluateMaintenanceState runs or via hashEmailSha256Hex.
 */
export async function hashEmailSha256Hex(email: string): Promise<string> {
  const normalized = normalizeEmail(email);
  if (!normalized || typeof crypto === 'undefined' || !crypto.subtle) return '';
  const data = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function evaluateMaintenanceState(
  config: GlobalAdminConfig,
  ctx: {
    isAdmin: boolean;
    userEmail?: string | null;
    userEmailSha256?: string | null;
    isAnonymous?: boolean;
    platform: TargetPlatform;
    appVersion: string;
    offlineBypassAccepted?: boolean;
    now?: number;
  }
): EvaluatedMaintenanceState {
  const now = ctx.now ?? Date.now();
  const normalizedEmail = ctx.userEmail ? normalizeEmail(ctx.userEmail) : '';
  const normalizedHash = ctx.userEmailSha256 ? ctx.userEmailSha256.trim().toLowerCase() : '';
  const isWhitelistedEmail =
    (!!normalizedEmail &&
      (config.maintenanceAllowedEmails || []).some((e) => normalizeEmail(e) === normalizedEmail)) ||
    (!!normalizedHash &&
      (config.maintenanceAllowedEmailHashes || []).some((h) => h.trim().toLowerCase() === normalizedHash));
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

  // If graceful_countdown is scheduled in the future, show pre-warning countdown instead of immediately hard-locking
  const rawActive =
    !isGracefulWaitingForStart &&
    ((config.maintenanceMode && !autoEnded) || scheduledStarted);
  const isExempt = isAdminExempt || isWhitelistedEmail || isAnonExempt || !platformTargeted;

  const isPreWarning = Boolean(
    !rawActive &&
    !isExempt &&
    isGracefulWaitingForStart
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

export interface AdminCollectionResult<T> {
  items: T[];
  ok: boolean;
  permissionDenied?: boolean;
  error?: string;
}

function isPermissionDeniedError(err: unknown): boolean {
  const code = String((err as { code?: string })?.code || '').toLowerCase();
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err || '').toLowerCase();
  return code.includes('permission-denied') || msg.includes('missing or insufficient permissions');
}

export function sanitizeGlobalAdminConfigForFirestore(
  config: GlobalAdminConfig,
  actorTokenEmail: string
): GlobalAdminConfig {
  const norm = normalizeGlobalAdminConfig(config);
  const cleanStr = (val: unknown, max: number) => String(val ?? '').slice(0, max);
  const cleanNullableTs = (val: unknown): number | null =>
    typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.round(val) : null;

  const validPlatforms: TargetPlatform[] = ['web', 'android', 'ios'];
  const validLocales: TargetLocale[] = ['ar', 'en', 'fr'];

  const maintPlatforms = (norm.maintenanceTargetPlatforms || []).filter((p): p is TargetPlatform =>
    validPlatforms.includes(p)
  );
  const bcPlatforms = (norm.broadcastTargetPlatforms || []).filter((p): p is TargetPlatform =>
    validPlatforms.includes(p)
  );
  const bcLocales = (norm.broadcastTargetLocales || []).filter((l): l is TargetLocale =>
    validLocales.includes(l)
  );

  const checklist: MaintenanceChecklistItem[] = (norm.maintenanceChecklist || [])
    .slice(0, 20)
    .map((item, idx) => ({
      id: cleanStr(item?.id || `step-${idx + 1}`, 64) || `step-${idx + 1}`,
      labelAr: cleanStr(item?.labelAr, 200),
      labelEn: cleanStr(item?.labelEn, 200),
      ...(item?.labelFr ? { labelFr: cleanStr(item.labelFr, 200) } : {}),
      status:
        item?.status === 'done' || item?.status === 'in_progress' || item?.status === 'pending'
          ? item.status
          : 'pending',
    }));

  const allowedEmails = Array.from(
    new Set(
      (norm.maintenanceAllowedEmails || [])
        .map((e) => normalizeEmail(String(e)))
        .filter((e) => e.length >= 3 && e.length <= 160)
    )
  ).slice(0, 50);

  const progress =
    typeof norm.maintenanceProgressPercent === 'number' &&
    Number.isFinite(norm.maintenanceProgressPercent)
      ? Math.max(0, Math.min(100, Math.round(norm.maintenanceProgressPercent)))
      : null;

  return {
    maintenanceMode: Boolean(norm.maintenanceMode),
    maintenanceModeType:
      norm.maintenanceModeType === 'graceful_countdown' || norm.maintenanceModeType === 'read_only_banner'
        ? norm.maintenanceModeType
        : 'full_lock',
    maintenanceTheme:
      norm.maintenanceTheme === 'emerald_serenity' ||
      norm.maintenanceTheme === 'crimson_emergency' ||
      norm.maintenanceTheme === 'indigo_cosmic'
        ? norm.maintenanceTheme
        : 'amber_gold',
    maintenanceIcon:
      norm.maintenanceIcon === 'wrench' ||
      norm.maintenanceIcon === 'sparkles' ||
      norm.maintenanceIcon === 'clock' ||
      norm.maintenanceIcon === 'alert'
        ? norm.maintenanceIcon
        : 'shield',
    maintenanceTitleAr: cleanStr(norm.maintenanceTitleAr, 200),
    maintenanceTitleEn: cleanStr(norm.maintenanceTitleEn, 200),
    maintenanceTitleFr: cleanStr(norm.maintenanceTitleFr, 200),
    maintenanceMessageAr: cleanStr(norm.maintenanceMessageAr, 1000),
    maintenanceMessageEn: cleanStr(norm.maintenanceMessageEn, 1000),
    maintenanceMessageFr: cleanStr(norm.maintenanceMessageFr, 1000),
    maintenanceScheduledStartAt: cleanNullableTs(norm.maintenanceScheduledStartAt),
    maintenanceEstimatedEndAt: cleanNullableTs(norm.maintenanceEstimatedEndAt),
    maintenanceAutoDisableAtEnd: Boolean(norm.maintenanceAutoDisableAtEnd),
    maintenanceProgressPercent: progress,
    maintenanceProgressLabelAr: cleanStr(norm.maintenanceProgressLabelAr, 200),
    maintenanceProgressLabelEn: cleanStr(norm.maintenanceProgressLabelEn, 200),
    maintenanceProgressLabelFr: cleanStr(norm.maintenanceProgressLabelFr, 200),
    maintenanceChecklist: checklist,
    maintenanceAllowAdmins: Boolean(norm.maintenanceAllowAdmins),
    maintenanceAllowAnonymous: Boolean(norm.maintenanceAllowAnonymous),
    maintenanceAllowedEmails: allowedEmails,
    ...(Array.isArray(norm.maintenanceAllowedEmailHashes)
      ? {
          maintenanceAllowedEmailHashes: Array.from(
            new Set(
              norm.maintenanceAllowedEmailHashes
                .map((h) => String(h).trim().toLowerCase())
                .filter((h) => /^[0-9a-f]{64}$/.test(h))
            )
          ).slice(0, 50),
        }
      : {}),
    maintenanceAllowOfflineBypass: Boolean(norm.maintenanceAllowOfflineBypass),
    maintenanceTargetPlatforms: maintPlatforms.length > 0 ? maintPlatforms.slice(0, 5) : ['web', 'android', 'ios'],
    maintenanceShowCountdown: Boolean(norm.maintenanceShowCountdown),
    maintenanceShowRefreshButton: Boolean(norm.maintenanceShowRefreshButton),
    maintenanceSupportUrl: cleanStr(sanitizeExternalHttpUrl(norm.maintenanceSupportUrl), 500),
    maintenanceSupportLabelAr: cleanStr(norm.maintenanceSupportLabelAr, 120),
    maintenanceSupportLabelEn: cleanStr(norm.maintenanceSupportLabelEn, 120),
    maintenanceSupportLabelFr: cleanStr(norm.maintenanceSupportLabelFr, 120),

    minAppVersion: cleanStr(norm.minAppVersion || '5.0.0', 24),
    minVersionEnforceMode:
      norm.minVersionEnforceMode === 'soft_nudge' || norm.minVersionEnforceMode === 'hard_block'
        ? norm.minVersionEnforceMode
        : 'off',
    minVersionUpdateUrl: cleanStr(sanitizeExternalHttpUrl(norm.minVersionUpdateUrl), 500),

    broadcastEnabled: Boolean(norm.broadcastEnabled),
    broadcastId: cleanStr(norm.broadcastId || 'default-broadcast', 120),
    broadcastTitle: cleanStr(norm.broadcastTitle, 200),
    broadcastBody: cleanStr(norm.broadcastBody, 1500),
    broadcastTitleAr: cleanStr(norm.broadcastTitleAr, 200),
    broadcastTitleEn: cleanStr(norm.broadcastTitleEn, 200),
    broadcastTitleFr: cleanStr(norm.broadcastTitleFr, 200),
    broadcastBodyAr: cleanStr(norm.broadcastBodyAr, 1500),
    broadcastBodyEn: cleanStr(norm.broadcastBodyEn, 1500),
    broadcastBodyFr: cleanStr(norm.broadcastBodyFr, 1500),
    broadcastSeverity:
      norm.broadcastSeverity === 'warning' ||
      norm.broadcastSeverity === 'critical' ||
      norm.broadcastSeverity === 'success' ||
      norm.broadcastSeverity === 'celebration'
        ? norm.broadcastSeverity
        : 'info',
    broadcastStyle:
      norm.broadcastStyle === 'modal_card' ||
      norm.broadcastStyle === 'top_ticker' ||
      norm.broadcastStyle === 'bottom_toast'
        ? norm.broadcastStyle
        : 'floating_banner',
    broadcastIcon:
      norm.broadcastIcon === 'sparkles' ||
      norm.broadcastIcon === 'bell' ||
      norm.broadcastIcon === 'gift' ||
      norm.broadcastIcon === 'shield' ||
      norm.broadcastIcon === 'flame' ||
      norm.broadcastIcon === 'info'
        ? norm.broadcastIcon
        : 'megaphone',
    broadcastBadgeText: cleanStr(norm.broadcastBadgeText, 80),
    broadcastCtaLabelAr: cleanStr(norm.broadcastCtaLabelAr, 100),
    broadcastCtaLabelEn: cleanStr(norm.broadcastCtaLabelEn, 100),
    broadcastCtaLabelFr: cleanStr(norm.broadcastCtaLabelFr, 100),
    broadcastCtaAction:
      norm.broadcastCtaAction === 'external_url' || norm.broadcastCtaAction === 'open_sheet'
        ? norm.broadcastCtaAction
        : 'none',
    broadcastCtaTarget:
      norm.broadcastCtaAction === 'external_url'
        ? cleanStr(sanitizeExternalHttpUrl(norm.broadcastCtaTarget), 500)
        : cleanStr(norm.broadcastCtaTarget, 500),
    broadcastStartAt: cleanNullableTs(norm.broadcastStartAt),
    broadcastExpiresAt: cleanNullableTs(norm.broadcastExpiresAt),
    broadcastDismissible: Boolean(norm.broadcastDismissible),
    broadcastRequireAcknowledge: Boolean(norm.broadcastRequireAcknowledge),
    broadcastTargetAudience:
      norm.broadcastTargetAudience === 'authenticated' ||
      norm.broadcastTargetAudience === 'guests' ||
      norm.broadcastTargetAudience === 'admins_only'
        ? norm.broadcastTargetAudience
        : 'all',
    broadcastTargetPlatforms: bcPlatforms.length > 0 ? bcPlatforms.slice(0, 5) : ['web', 'android', 'ios'],
    broadcastTargetLocales: bcLocales.length > 0 ? bcLocales.slice(0, 5) : ['ar', 'en', 'fr'],

    featureFlags: {
      aiCompanionEnabled: Boolean(norm.featureFlags.aiCompanionEnabled),
      liveTajweedEnabled: Boolean(norm.featureFlags.liveTajweedEnabled),
      majlisRoomsEnabled: Boolean(norm.featureFlags.majlisRoomsEnabled),
      cloudVaultEnabled: Boolean(norm.featureFlags.cloudVaultEnabled),
      autoUpdatesEnabled: Boolean(norm.featureFlags.autoUpdatesEnabled),
    },
    siteControl: {
      brandTitleAr: cleanStr(norm.siteControl.brandTitleAr, 80),
      brandTitleEn: cleanStr(norm.siteControl.brandTitleEn, 80),
      brandTitleFr: cleanStr(norm.siteControl.brandTitleFr, 80),
      brandSubtitleAr: cleanStr(norm.siteControl.brandSubtitleAr, 160),
      brandSubtitleEn: cleanStr(norm.siteControl.brandSubtitleEn, 160),
      brandSubtitleFr: cleanStr(norm.siteControl.brandSubtitleFr, 160),
      seasonalBadgeText: cleanStr(norm.siteControl.seasonalBadgeText, 64),

      forceGlassMode:
        norm.siteControl.forceGlassMode === 'clear' || norm.siteControl.forceGlassMode === 'tinted'
          ? norm.siteControl.forceGlassMode
          : 'auto',
      forceThemePhase:
        norm.siteControl.forceThemePhase === 'fajr' ||
        norm.siteControl.forceThemePhase === 'dhuhr' ||
        norm.siteControl.forceThemePhase === 'asr' ||
        norm.siteControl.forceThemePhase === 'maghrib' ||
        norm.siteControl.forceThemePhase === 'isha' ||
        norm.siteControl.forceThemePhase === 'tahajjud'
          ? norm.siteControl.forceThemePhase
          : 'auto',
      accentColorOverride:
        norm.siteControl.accentColorOverride === 'gold' ||
        norm.siteControl.accentColorOverride === 'emerald' ||
        norm.siteControl.accentColorOverride === 'sky' ||
        norm.siteControl.accentColorOverride === 'violet' ||
        norm.siteControl.accentColorOverride === 'rose'
          ? norm.siteControl.accentColorOverride
          : '',
      enableLiquidAnimations: Boolean(norm.siteControl.enableLiquidAnimations),

      quranEnabled: Boolean(norm.siteControl.quranEnabled),
      hifzEnabled: Boolean(norm.siteControl.hifzEnabled),
      khatmahEnabled: Boolean(norm.siteControl.khatmahEnabled),
      qiblaEnabled: Boolean(norm.siteControl.qiblaEnabled),
      worshipEnabled: Boolean(norm.siteControl.worshipEnabled),
      muezzinEnabled: Boolean(norm.siteControl.muezzinEnabled),
      sunnahEnabled: Boolean(norm.siteControl.sunnahEnabled),
      insightsEnabled: Boolean(norm.siteControl.insightsEnabled),
      nightHijriEnabled: Boolean(norm.siteControl.nightHijriEnabled),
      backdropStudioEnabled: Boolean(norm.siteControl.backdropStudioEnabled),
      googleSyncEnabled: Boolean(norm.siteControl.googleSyncEnabled),
      spotlightEnabled: Boolean(norm.siteControl.spotlightEnabled),
      tasbihEnabled: Boolean(norm.siteControl.tasbihEnabled),
      showBottomDock: Boolean(norm.siteControl.showBottomDock),
      showDailyReflection: Boolean(norm.siteControl.showDailyReflection),
      showPrayerStrip: Boolean(norm.siteControl.showPrayerStrip),

      customReflectionAr: cleanStr(norm.siteControl.customReflectionAr, 360),
      customReflectionEn: cleanStr(norm.siteControl.customReflectionEn, 360),
      customReflectionFr: cleanStr(norm.siteControl.customReflectionFr, 360),
      featuredDhikrAr: cleanStr(norm.siteControl.featuredDhikrAr, 140),
      featuredDhikrTarget: Math.max(1, Math.min(1000, Math.round(Number(norm.siteControl.featuredDhikrTarget) || 33))),
      ramadanModeOverride:
        norm.siteControl.ramadanModeOverride === 'force_on' ||
        norm.siteControl.ramadanModeOverride === 'force_off'
          ? norm.siteControl.ramadanModeOverride
          : 'auto',
      hijriGlobalOffset: Math.max(-2, Math.min(2, Math.round(Number(norm.siteControl.hijriGlobalOffset) || 0))),

      allowGuestAccess: Boolean(norm.siteControl.allowGuestAccess),
      allowMajlisCreation: Boolean(norm.siteControl.allowMajlisCreation),
      supportUrl: cleanStr(sanitizeExternalHttpUrl(norm.siteControl.supportUrl), 512),
      footerNoticeAr: cleanStr(norm.siteControl.footerNoticeAr, 220),
      footerNoticeEn: cleanStr(norm.siteControl.footerNoticeEn, 220),
      footerNoticeFr: cleanStr(norm.siteControl.footerNoticeFr, 220),
    },
    updatedAt: Date.now(),
    updatedBy: actorTokenEmail,
  };
}

export async function saveGlobalAdminConfig(
  config: GlobalAdminConfig,
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; saved?: GlobalAdminConfig; error?: string }> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
  }

  const writeAttempt = async (tokenEmail: string) => {
    const payload = sanitizeGlobalAdminConfigForFirestore(config, tokenEmail);
    // Full document write (not merge: true) guarantees no stale legacy keys fail hasOnlyAllowedFields
    await setDoc(doc(clients.db, 'admin_config', 'global'), payload);
    return payload;
  };

  try {
    let payload: GlobalAdminConfig;
    try {
      payload = await writeAttempt(session.tokenEmail);
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        const refreshed = await ensureAdminFirebaseSession(true);
        if (!refreshed.ok) throw err;
        payload = await writeAttempt(refreshed.tokenEmail);
      } else {
        throw err;
      }
    }
    await appendAdminAuditLog({
      actor,
      action: 'CONFIG_UPDATED',
      target: 'admin_config/global',
      detail: `maintenance=${payload.maintenanceMode}, broadcast=${payload.broadcastEnabled}, minVer=${payload.minAppVersion}`,
      severity: payload.maintenanceMode || payload.broadcastSeverity === 'critical' ? 'warning' : 'info',
    });
    return { ok: true, saved: payload };
  } catch (err) {
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to save config') };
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
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
  }

  const buildPayload = (latest: GlobalAdminConfig, tokenEmail: string): GlobalAdminConfig =>
    sanitizeGlobalAdminConfigForFirestore(
      {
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
      },
      tokenEmail
    );

  const runBroadcastTx = async (tokenEmail: string): Promise<GlobalAdminConfig> => {
    const configRef = doc(clients.db, 'admin_config', 'global');
    return runTransaction(clients.db, async (tx) => {
      const snap = await tx.get(configRef);
      const latest = snap.exists()
        ? normalizeGlobalAdminConfig(snap.data() as Partial<GlobalAdminConfig>)
        : DEFAULT_GLOBAL_ADMIN_CONFIG;
      const payload = buildPayload(latest, tokenEmail);
      tx.set(configRef, payload);
      return payload;
    });
  };

  try {
    let payload: GlobalAdminConfig;
    try {
      payload = await runBroadcastTx(session.tokenEmail);
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        const refreshed = await ensureAdminFirebaseSession(true);
        if (!refreshed.ok) throw err;
        payload = await runBroadcastTx(refreshed.tokenEmail);
      } else {
        throw err;
      }
    }
    await appendAdminAuditLog({
      actor,
      action: 'BROADCAST_UPDATED',
      target: 'admin_config/global',
      detail: `broadcast=${payload.broadcastEnabled}, style=${payload.broadcastStyle}, severity=${payload.broadcastSeverity}`,
      severity: payload.broadcastSeverity === 'critical' ? 'warning' : 'info',
    });
    return { ok: true, merged: payload };
  } catch (err) {
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to publish broadcast') };
  }
}

export async function fetchAdminAuditLogsResult(
  maxCount = 50
): Promise<AdminCollectionResult<AdminAuditLogEntry>> {
  const localLogs = await getSetting<AdminAuditLogEntry[]>(LOCAL_AUDIT_KEY, []);
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { items: localLogs, ok: true };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return {
      items: localLogs,
      ok: false,
      permissionDenied: true,
      error: session.message,
    };
  }
  try {
    const q = query(
      collection(clients.db, 'admin_audit_logs'),
      orderBy('ts', 'desc'),
      limit(Math.min(maxCount, 100))
    );
    const snap = await getDocs(q);
    const remoteLogs = snap.docs.map((d) => d.data() as AdminAuditLogEntry);
    const byId = new Map<string, AdminAuditLogEntry>();
    for (const entry of remoteLogs) byId.set(entry.id, entry);
    for (const entry of localLogs) {
      if (!byId.has(entry.id)) byId.set(entry.id, entry);
    }
    const merged = Array.from(byId.values())
      .sort((a, b) => b.ts - a.ts)
      .slice(0, Math.min(maxCount, 100));
    return { items: merged, ok: true };
  } catch (err) {
    return {
      items: localLogs,
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: translateFirestoreAdminError(err, 'Failed to read admin audit logs'),
    };
  }
}

export async function fetchAdminAuditLogs(maxCount = 50): Promise<AdminAuditLogEntry[]> {
  const res = await fetchAdminAuditLogsResult(maxCount);
  return res.items;
}

export async function appendAdminAuditLog(params: {
  actor: MishkahGoogleUser;
  action: string;
  target: string;
  detail: string;
  severity: 'info' | 'warning' | 'critical';
}): Promise<AdminAuditLogEntry> {
  const existing = await getSetting<AdminAuditLogEntry[]>(LOCAL_AUDIT_KEY, []);
  let prevHash = '';

  const clients = getFirebaseClients();
  const session = clients && isFirebaseConfigured() ? await ensureAdminFirebaseSession(false) : null;

  // Prefer remote Firestore chain head first so multi-admin / multi-device logs never fork permanently
  if (clients && session?.ok) {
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
      // Fall back to local chain head
    }
  }
  if (!prevHash && existing.length > 0) {
    prevHash = existing[0].entryHash || '';
  }
  if (!prevHash) prevHash = GENESIS_HASH;

  const id = `adm_${Date.now()}_${generateSecureSuffix(6)}`;
  const ts = Date.now();
  const actorEmail = session?.ok ? session.tokenEmail : normalizeEmail(params.actor.email);
  const actorUid = session?.ok ? session.uid : params.actor.uid;

  const base: Omit<AdminAuditLogEntry, 'entryHash'> = {
    id,
    ts,
    actorEmail,
    actorUid,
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

  if (clients && isFirebaseConfigured() && session?.ok) {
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
    valid: brokenIds.length === 0 && linkBreaks === 0,
    checked: chronological.length,
    brokenIds,
    linkBreaks,
  };
}

export async function fetchAdminUserProfilesResult(
  maxCount = 100
): Promise<AdminCollectionResult<CloudUserProfileDoc>> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) return { items: [], ok: false, error: 'Firebase not configured.' };
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { items: [], ok: false, permissionDenied: true, error: session.message };
  }
  try {
    const q = query(
      collection(clients.db, 'user_profiles'),
      orderBy('updatedAt', 'desc'),
      limit(Math.min(maxCount, 100))
    );
    const snap = await getDocs(q);
    return { items: snap.docs.map((d) => d.data() as CloudUserProfileDoc), ok: true };
  } catch (err) {
    return {
      items: [],
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: translateFirestoreAdminError(err, 'Failed to load user profiles'),
    };
  }
}

export async function fetchAdminUserProfiles(maxCount = 50): Promise<CloudUserProfileDoc[]> {
  const res = await fetchAdminUserProfilesResult(maxCount);
  return res.items;
}

export async function fetchAdminUserDevices(
  userId: string
): Promise<AdminCollectionResult<SyncedDeviceRecord>> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured() || !userId) {
    return { items: [], ok: false };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { items: [], ok: false, permissionDenied: true, error: session.message };
  }
  try {
    const q = query(
      collection(clients.db, 'user_profiles', userId, 'devices'),
      orderBy('lastSeen', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return { items: snap.docs.map((d) => d.data() as SyncedDeviceRecord), ok: true };
  } catch (err) {
    return {
      items: [],
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: translateFirestoreAdminError(err, 'Failed to load user devices'),
    };
  }
}

export async function fetchAdminMajlisRoomsResult(
  maxCount = 60
): Promise<AdminCollectionResult<MajlisRoom>> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) return { items: [], ok: false, error: 'Firebase not configured.' };
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { items: [], ok: false, permissionDenied: true, error: session.message };
  }
  try {
    const q = query(
      collection(clients.db, 'majlis_rooms'),
      orderBy('updatedAt', 'desc'),
      limit(Math.min(maxCount, 100))
    );
    const snap = await getDocs(q);
    return { items: snap.docs.map((d) => d.data() as MajlisRoom), ok: true };
  } catch (err) {
    return {
      items: [],
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: translateFirestoreAdminError(err, 'Failed to load Majlis rooms'),
    };
  }
}

export async function fetchAdminMajlisRooms(maxCount = 40): Promise<MajlisRoom[]> {
  const res = await fetchAdminMajlisRoomsResult(maxCount);
  return res.items;
}

export async function fetchAdminRoomParticipants(
  roomId: string
): Promise<AdminCollectionResult<MajlisParticipant>> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured() || !roomId) {
    return { items: [], ok: false };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { items: [], ok: false, permissionDenied: true, error: session.message };
  }
  try {
    const q = query(
      collection(clients.db, 'majlis_rooms', roomId, 'participants'),
      limit(50)
    );
    const snap = await getDocs(q);
    return {
      items: snap.docs
        .map((d) => d.data() as MajlisParticipant)
        .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0)),
      ok: true,
    };
  } catch (err) {
    return {
      items: [],
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: translateFirestoreAdminError(err, 'Failed to load participants'),
    };
  }
}

export async function moderateAdminMajlisRoom(
  roomId: string,
  updates: {
    title?: string;
    khatmahCycle?: number;
    juzStatus?: Record<string, JuzEntry>;
  },
  actor: MishkahGoogleUser,
  auditReason: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanId = roomId.trim();
  if (!cleanId) return { ok: false, error: 'Invalid room ID.' };
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
  }

  const patch: Record<string, unknown> = {
    updatedAt: Date.now(),
  };
  if (typeof updates.title === 'string' && updates.title.trim()) {
    patch.title = updates.title.trim().slice(0, 80);
  }
  if (typeof updates.khatmahCycle === 'number' && updates.khatmahCycle >= 1) {
    patch.khatmahCycle = Math.min(100000, Math.round(updates.khatmahCycle));
  }
  if (updates.juzStatus) {
    patch.juzStatus = updates.juzStatus;
  }

  try {
    try {
      await updateDoc(doc(clients.db, 'majlis_rooms', cleanId), patch);
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        const refreshed = await ensureAdminFirebaseSession(true);
        if (!refreshed.ok) throw err;
        await updateDoc(doc(clients.db, 'majlis_rooms', cleanId), patch);
      } else {
        throw err;
      }
    }
    await appendAdminAuditLog({
      actor,
      action: 'MAJLIS_ROOM_MODERATED',
      target: `majlis_rooms/${cleanId}`,
      detail: auditReason.slice(0, 300),
      severity: 'warning',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to moderate Majlis room') };
  }
}

export async function removeAdminMajlisParticipant(
  roomId: string,
  participantId: string,
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; error?: string }> {
  const cleanRoom = roomId.trim();
  const cleanPart = participantId.trim();
  if (!cleanRoom || !cleanPart) return { ok: false, error: 'Invalid participant or room ID.' };
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
  }
  try {
    await deleteDoc(doc(clients.db, 'majlis_rooms', cleanRoom, 'participants', cleanPart));
    await appendAdminAuditLog({
      actor,
      action: 'MAJLIS_PARTICIPANT_REMOVED',
      target: `majlis_rooms/${cleanRoom}/participants/${cleanPart}`,
      detail: `Removed participant ${cleanPart} from room ${cleanRoom}`,
      severity: 'warning',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to remove participant') };
  }
}

export async function fetchDelegatedAdminRolesResult(): Promise<AdminCollectionResult<AdminRoleDoc>> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) return { items: [], ok: false, error: 'Firebase not configured.' };
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { items: [], ok: false, permissionDenied: true, error: session.message };
  }
  try {
    const q = query(collection(clients.db, 'admin_roles'), limit(50));
    const snap = await getDocs(q);
    return { items: snap.docs.map((d) => d.data() as AdminRoleDoc), ok: true };
  } catch (err) {
    return {
      items: [],
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: translateFirestoreAdminError(err, 'Failed to load delegated admin roles'),
    };
  }
}

export async function fetchDelegatedAdminRoles(): Promise<AdminRoleDoc[]> {
  const res = await fetchDelegatedAdminRolesResult();
  return res.items;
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
  if (!email || email.length < 5 || email.length > 160 || !/^[^@\s/]+@[^@\s/]+\.[^@\s/]{2,}$/.test(email)) {
    return { ok: false, error: 'Invalid email address.' };
  }
  if (email === ROOT_ADMIN_EMAIL) {
    return { ok: false, error: 'Root Super Admin cannot be modified.' };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
  }

  const doUpsert = async (addedByEmail: string) => {
    const now = Date.now();
    const docRef = doc(clients.db, 'admin_roles', email);
    const existing = await getDoc(docRef);
    const payload: AdminRoleDoc = {
      email,
      role: roleDoc.role,
      active: roleDoc.active,
      permissions: {
        canManageConfig: Boolean(roleDoc.permissions.canManageConfig),
        canViewUsers: Boolean(roleDoc.permissions.canViewUsers),
        canSendBroadcasts: Boolean(roleDoc.permissions.canSendBroadcasts),
        canViewAuditLogs: Boolean(roleDoc.permissions.canViewAuditLogs),
      },
      addedBy: addedByEmail,
      createdAt: existing.exists()
        ? (existing.data() as AdminRoleDoc).createdAt || now
        : now,
      updatedAt: now,
      ...(roleDoc.expiresAt ? { expiresAt: roleDoc.expiresAt } : {}),
      ...(roleDoc.note ? { note: roleDoc.note.slice(0, 160) } : {}),
    };
    await setDoc(docRef, payload);
    return { existed: existing.exists(), payload };
  };

  try {
    let result: { existed: boolean; payload: AdminRoleDoc };
    try {
      result = await doUpsert(session.tokenEmail);
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        const refreshed = await ensureAdminFirebaseSession(true);
        if (!refreshed.ok) throw err;
        result = await doUpsert(refreshed.tokenEmail);
      } else {
        throw err;
      }
    }
    await appendAdminAuditLog({
      actor,
      action: result.existed ? 'ADMIN_ROLE_UPDATED' : 'ADMIN_ROLE_GRANTED',
      target: `admin_roles/${email}`,
      detail: `role=${result.payload.role}, active=${result.payload.active}`,
      severity: 'warning',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to update admin role') };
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
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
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
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to revoke role') };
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
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
  }
  try {
    // Delete participant subcollection docs in bounded batches before deleting room document
    for (let i = 0; i < 10; i += 1) {
      const pSnap = await getDocs(
        query(collection(clients.db, 'majlis_rooms', cleanId, 'participants'), limit(50))
      );
      if (pSnap.empty) break;
      await Promise.all(pSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
      if (pSnap.size < 50) break;
    }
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
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to delete Majlis room') };
  }
}

// ==================== CONFIG SNAPSHOTS & ROLLBACK ====================

export interface AdminConfigSnapshot {
  id: string;
  label: string;
  createdAt: number;
  createdBy: string;
  config: GlobalAdminConfig;
}

export async function fetchAdminConfigSnapshots(
  maxCount = 25
): Promise<AdminCollectionResult<AdminConfigSnapshot>> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) return { items: [], ok: false };
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) return { items: [], ok: false, permissionDenied: true, error: session.message };
  try {
    const q = query(
      collection(clients.db, 'admin_config_snapshots'),
      orderBy('createdAt', 'desc'),
      limit(Math.min(maxCount, 50))
    );
    const snap = await getDocs(q);
    return { items: snap.docs.map((d) => d.data() as AdminConfigSnapshot), ok: true };
  } catch (err) {
    return {
      items: [],
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: translateFirestoreAdminError(err, 'Failed to load config snapshots'),
    };
  }
}

export async function saveAdminConfigSnapshot(
  label: string,
  config: GlobalAdminConfig,
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; snapshot?: AdminConfigSnapshot; error?: string }> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
  }
  const cleanLabel = label.trim().slice(0, 120);
  if (!cleanLabel) return { ok: false, error: 'Snapshot label is required.' };
  const id = `snap_${Date.now()}_${generateSecureSuffix(5)}`;
  const snapshot: AdminConfigSnapshot = {
    id,
    label: cleanLabel,
    createdAt: Date.now(),
    createdBy: session.tokenEmail,
    config: sanitizeGlobalAdminConfigForFirestore(config, session.tokenEmail),
  };
  try {
    await setDoc(doc(clients.db, 'admin_config_snapshots', id), snapshot);
    await appendAdminAuditLog({
      actor,
      action: 'CONFIG_SNAPSHOT_SAVED',
      target: `admin_config_snapshots/${id}`,
      detail: `Saved snapshot "${cleanLabel}"`,
      severity: 'info',
    });
    return { ok: true, snapshot };
  } catch (err) {
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to save snapshot') };
  }
}

export async function deleteAdminConfigSnapshot(
  snapshotId: string,
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; error?: string }> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
  }
  try {
    await deleteDoc(doc(clients.db, 'admin_config_snapshots', snapshotId));
    await appendAdminAuditLog({
      actor,
      action: 'CONFIG_SNAPSHOT_DELETED',
      target: `admin_config_snapshots/${snapshotId}`,
      detail: `Deleted config snapshot ${snapshotId}`,
      severity: 'info',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to delete snapshot') };
  }
}

// ==================== SHARED ADMIN OPERATIONS NOTES ====================

export type AdminNotePriority = 'low' | 'normal' | 'high' | 'urgent';
export type AdminNoteStatus = 'open' | 'in_progress' | 'resolved';

export interface AdminOperationalNote {
  id: string;
  title: string;
  body: string;
  priority: AdminNotePriority;
  status: AdminNoteStatus;
  pinned: boolean;
  authorEmail: string;
  createdAt: number;
  updatedAt: number;
}

export async function fetchAdminNotes(
  maxCount = 50
): Promise<AdminCollectionResult<AdminOperationalNote>> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) return { items: [], ok: false };
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) return { items: [], ok: false, permissionDenied: true, error: session.message };
  try {
    const q = query(
      collection(clients.db, 'admin_notes'),
      orderBy('updatedAt', 'desc'),
      limit(Math.min(maxCount, 50))
    );
    const snap = await getDocs(q);
    return { items: snap.docs.map((d) => d.data() as AdminOperationalNote), ok: true };
  } catch (err) {
    return {
      items: [],
      ok: false,
      permissionDenied: isPermissionDeniedError(err),
      error: translateFirestoreAdminError(err, 'Failed to load admin notes'),
    };
  }
}

export async function saveAdminNote(
  note: {
    id?: string;
    title: string;
    body: string;
    priority: AdminNotePriority;
    status: AdminNoteStatus;
    pinned: boolean;
    createdAt?: number;
    authorEmail?: string;
  },
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; note?: AdminOperationalNote; error?: string }> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
  }
  const title = note.title.trim().slice(0, 160);
  if (!title) return { ok: false, error: 'Note title is required.' };
  const now = Date.now();
  const id = note.id || `note_${now}_${generateSecureSuffix(5)}`;
  const payload: AdminOperationalNote = {
    id,
    title,
    body: note.body.trim().slice(0, 2000),
    priority: note.priority,
    status: note.status,
    pinned: Boolean(note.pinned),
    authorEmail: note.authorEmail || session.tokenEmail,
    createdAt: note.createdAt || now,
    updatedAt: now,
  };
  try {
    const noteRef = doc(clients.db, 'admin_notes', id);
    if (note.id) {
      await updateDoc(noteRef, {
        title: payload.title,
        body: payload.body,
        priority: payload.priority,
        status: payload.status,
        pinned: payload.pinned,
        updatedAt: payload.updatedAt,
      });
    } else {
      await setDoc(noteRef, payload);
    }
    await appendAdminAuditLog({
      actor,
      action: note.id ? 'ADMIN_NOTE_UPDATED' : 'ADMIN_NOTE_CREATED',
      target: `admin_notes/${id}`,
      detail: `${payload.priority.toUpperCase()} [${payload.status}] ${payload.title}`,
      severity: payload.priority === 'urgent' ? 'warning' : 'info',
    });
    return { ok: true, note: payload };
  } catch (err) {
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to save operational note') };
  }
}

export async function deleteAdminNote(
  noteId: string,
  actor: MishkahGoogleUser
): Promise<{ ok: boolean; error?: string }> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { ok: false, error: 'Firebase is not configured.' };
  }
  const session = await ensureAdminFirebaseSession(false);
  if (!session.ok) {
    return { ok: false, error: session.message || 'Firebase auth session is missing.' };
  }
  try {
    await deleteDoc(doc(clients.db, 'admin_notes', noteId));
    await appendAdminAuditLog({
      actor,
      action: 'ADMIN_NOTE_DELETED',
      target: `admin_notes/${noteId}`,
      detail: `Deleted operational note ${noteId}`,
      severity: 'info',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: translateFirestoreAdminError(err, 'Failed to delete note') };
  }
}

// ==================== FIRESTORE HEALTH MATRIX & DIFF & DEEP ANALYTICS ====================

export interface FirestoreProbeItem {
  collection: string;
  ok: boolean;
  permissionDenied: boolean;
  latencyMs: number;
  error?: string;
}

export async function probeFirestoreAdminHealth(isRoot = false): Promise<{
  session: AdminFirebaseSessionResult;
  probes: FirestoreProbeItem[];
}> {
  const session = await ensureAdminFirebaseSession(false);
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return { session, probes: [] };
  }

  const runProbe = async (col: string, fn: () => Promise<unknown>): Promise<FirestoreProbeItem> => {
    const t0 = performance.now();
    try {
      await fn();
      return {
        collection: col,
        ok: true,
        permissionDenied: false,
        latencyMs: Math.round(performance.now() - t0),
      };
    } catch (err) {
      return {
        collection: col,
        ok: false,
        permissionDenied: isPermissionDeniedError(err),
        latencyMs: Math.round(performance.now() - t0),
        error: translateFirestoreAdminError(err),
      };
    }
  };

  const probes = await Promise.all([
    runProbe('admin_config', () => getDoc(doc(clients.db, 'admin_config', 'global'))),
    runProbe('user_profiles', () =>
      getDocs(query(collection(clients.db, 'user_profiles'), limit(1)))
    ),
    runProbe('majlis_rooms', () =>
      getDocs(query(collection(clients.db, 'majlis_rooms'), limit(1)))
    ),
    runProbe('admin_roles', () =>
      isRoot
        ? getDocs(query(collection(clients.db, 'admin_roles'), limit(1)))
        : session.email
          ? getDoc(doc(clients.db, 'admin_roles', session.email))
          : Promise.resolve(null)
    ),
    runProbe('admin_audit_logs', () =>
      getDocs(query(collection(clients.db, 'admin_audit_logs'), limit(1)))
    ),
    runProbe('admin_config_snapshots', () =>
      getDocs(query(collection(clients.db, 'admin_config_snapshots'), limit(1)))
    ),
    runProbe('admin_notes', () =>
      getDocs(query(collection(clients.db, 'admin_notes'), limit(1)))
    ),
  ]);

  return { session, probes };
}

export interface ConfigDiffItem {
  key: string;
  before: string;
  after: string;
}

export function computeConfigDiff(
  draft: GlobalAdminConfig,
  saved: GlobalAdminConfig
): ConfigDiffItem[] {
  const diffs: ConfigDiffItem[] = [];
  const keys = Object.keys(DEFAULT_GLOBAL_ADMIN_CONFIG) as (keyof GlobalAdminConfig)[];
  for (const k of keys) {
    if (k === 'updatedAt' || k === 'updatedBy') continue;
    const a = JSON.stringify(saved[k]);
    const b = JSON.stringify(draft[k]);
    if (a !== b) {
      diffs.push({
        key: String(k),
        before: a.length > 90 ? `${a.slice(0, 87)}...` : a,
        after: b.length > 90 ? `${b.slice(0, 87)}...` : b,
      });
    }
  }
  return diffs;
}

export interface DeepAdminAnalytics {
  active24h: number;
  active7d: number;
  active30d: number;
  dormant: number;
  vaultAdoptionPct: number;
  notifAdoptionPct: number;
  localeBreakdown: { key: string; count: number }[];
  methodBreakdown: { key: string; count: number }[];
  glassBreakdown: { key: string; count: number }[];
  topTasbihUsers: CloudUserProfileDoc[];
  topKhatmahUsers: CloudUserProfileDoc[];
  topStreakUsers: CloudUserProfileDoc[];
  majlisHealth: {
    completed: number;
    inProgress: number;
    empty: number;
    avgCompletionPct: number;
  };
}

export function computeDeepAdminAnalytics(
  users: CloudUserProfileDoc[],
  majlisRooms: MajlisRoom[],
  now = Date.now()
): DeepAdminAnalytics {
  const dayMs = 24 * 60 * 60 * 1000;
  let active24h = 0;
  let active7d = 0;
  let active30d = 0;
  let dormant = 0;
  let vaults = 0;
  let notifs = 0;

  const locales = new Map<string, number>();
  const methods = new Map<string, number>();
  const glasses = new Map<string, number>();

  for (const u of users) {
    const age = u.updatedAt ? now - u.updatedAt : Infinity;
    if (age <= dayMs) active24h += 1;
    else if (age <= 7 * dayMs) active7d += 1;
    else if (age <= 30 * dayMs) active30d += 1;
    else dormant += 1;

    if (u.encryptedVault?.payloadJson) vaults += 1;
    if (u.preferences?.notificationsJson) notifs += 1;

    const loc = u.preferences?.locale || 'unknown';
    locales.set(loc, (locales.get(loc) || 0) + 1);

    const meth = u.preferences?.method || 'default';
    methods.set(meth, (methods.get(meth) || 0) + 1);

    const gls = u.preferences?.glassMode || 'standard';
    glasses.set(gls, (glasses.get(gls) || 0) + 1);
  }

  const toSortedList = (m: Map<string, number>) =>
    Array.from(m.entries())
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count);

  const topTasbihUsers = [...users]
    .sort((a, b) => (b.spiritualStats?.totalTasbih ?? 0) - (a.spiritualStats?.totalTasbih ?? 0))
    .slice(0, 8);

  const topKhatmahUsers = [...users]
    .sort((a, b) => (b.spiritualStats?.khatmahCycle ?? 1) - (a.spiritualStats?.khatmahCycle ?? 1))
    .slice(0, 8);

  const topStreakUsers = [...users]
    .sort((a, b) => (b.spiritualStats?.streakDays ?? 0) - (a.spiritualStats?.streakDays ?? 0))
    .slice(0, 8);

  let completed = 0;
  let inProgress = 0;
  let empty = 0;
  let pctSum = 0;

  for (const r of majlisRooms) {
    const done = Object.values(r.juzStatus || {}).filter((e) => e.status === 'completed').length;
    const pct = Math.round((done / 30) * 100);
    pctSum += pct;
    if (done >= 30) completed += 1;
    else if (done > 0 || Object.values(r.juzStatus || {}).some((e) => e.status === 'reading')) inProgress += 1;
    else empty += 1;
  }

  return {
    active24h,
    active7d,
    active30d,
    dormant,
    vaultAdoptionPct: users.length > 0 ? Math.round((vaults / users.length) * 100) : 0,
    notifAdoptionPct: users.length > 0 ? Math.round((notifs / users.length) * 100) : 0,
    localeBreakdown: toSortedList(locales),
    methodBreakdown: toSortedList(methods),
    glassBreakdown: toSortedList(glasses),
    topTasbihUsers,
    topKhatmahUsers,
    topStreakUsers,
    majlisHealth: {
      completed,
      inProgress,
      empty,
      avgCompletionPct: majlisRooms.length > 0 ? Math.round(pctSum / majlisRooms.length) : 0,
    },
  };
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
  const telemetryProbeUrl = resolveAdminApiUrl('/api/admin/telemetry');
  if (token && telemetryProbeUrl) {
    const t0 = performance.now();
    try {
      const res = await fetch(telemetryProbeUrl, {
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
  // Neutralize CSV formula injection (=, +, -, @, leading whitespace + formula, tab, CR, LF)
  const safe = /^[\s]*[=+\-@]|^[\t\r\n]/.test(raw) ? `'${raw}` : raw;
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
  setTimeout(() => URL.revokeObjectURL(url), 1500);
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
    const manifestUrl =
      process.env.NEXT_PUBLIC_UPDATE_MANIFEST_URL?.trim() ||
      resolveAdminApiUrl('/update-manifest.json') ||
      '/update-manifest.json';
    const res = await fetch(manifestUrl, { cache: 'no-store' });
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
