'use client';

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { getFirebaseClients, isFirebaseConfigured, type MajlisRoom } from '@/lib/firebaseMajlis';
import type { CloudUserProfileDoc, MishkahGoogleUser } from '@/lib/googleAuthEngine';
import { getSetting, setSetting } from '@/lib/offlineStore';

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

export interface GlobalAdminConfig {
  maintenanceMode: boolean;
  maintenanceMessageAr: string;
  maintenanceMessageEn: string;
  broadcastEnabled: boolean;
  broadcastTitle: string;
  broadcastBody: string;
  broadcastSeverity: 'info' | 'warning' | 'critical';
  minAppVersion: string;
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
  maintenanceMessageAr: 'نقوم حالياً بتحديثات أمنية وصيانة سريعة لتحسين تجربتكم. سنعود قريباً بإذن الله.',
  maintenanceMessageEn: 'Mishkah is undergoing scheduled security & performance maintenance. We will be back shortly.',
  broadcastEnabled: false,
  broadcastTitle: '',
  broadcastBody: '',
  broadcastSeverity: 'info',
  minAppVersion: '5.0.0',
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

export async function fetchGlobalAdminConfig(): Promise<GlobalAdminConfig> {
  const clients = getFirebaseClients();
  if (!clients || !isFirebaseConfigured()) {
    return DEFAULT_GLOBAL_ADMIN_CONFIG;
  }
  try {
    const snap = await getDoc(doc(clients.db, 'admin_config', 'global'));
    if (!snap.exists()) return DEFAULT_GLOBAL_ADMIN_CONFIG;
    const raw = snap.data() as Partial<GlobalAdminConfig>;
    return {
      ...DEFAULT_GLOBAL_ADMIN_CONFIG,
      ...raw,
      featureFlags: {
        ...DEFAULT_GLOBAL_ADMIN_CONFIG.featureFlags,
        ...(raw.featureFlags || {}),
      },
    };
  } catch {
    return DEFAULT_GLOBAL_ADMIN_CONFIG;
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
    return remoteLogs.length > 0 ? remoteLogs : localLogs;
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
  const prevHash = existing.length > 0 ? existing[0].entryHash : GENESIS_HASH;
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

  const clients = getFirebaseClients();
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
): Promise<{ valid: boolean; checked: number; brokenIds: string[] }> {
  const chronological = [...entriesNewestFirst].sort((a, b) => a.ts - b.ts);
  const brokenIds: string[] = [];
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
  }
  return {
    valid: brokenIds.length === 0,
    checked: chronological.length,
    brokenIds,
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
