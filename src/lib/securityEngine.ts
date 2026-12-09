'use client';

import { deleteSetting, emergencyWipeSensitiveVault, getSetting, setSetting } from '@/lib/offlineStore';

export interface MishkahSecurityConfig {
  pinEnabled: boolean;
  pinSaltB64: string | null;
  pinHashB64: string | null;
  pinLength?: 4 | 5 | 6;
  /** Auto-lock minutes after tab/app hide (0 = immediate on hide, 1, 5, 15, or -1 = never) */
  autoLockMinutes: -1 | 0 | 1 | 5 | 15;
  /** In-app foreground idle auto-lock timeout in minutes (0 = disabled) */
  foregroundIdleMinutes: 0 | 1 | 3 | 5 | 15;
  /** Automatically engages an encrypted frosted privacy veil whenever the window loses focus */
  blurOnWindowBlur: boolean;
  /** Masks sensitive Zakat balances & personal Dua journal entries until revealed */
  privacyBlurSensitive: boolean;
  /** Enables native Android FLAG_SECURE (blocks screenshots & hides Recent Apps preview) */
  androidFlagSecure: boolean;
  /** Optional secondary Duress/Decoy PIN that unlocks a sanitized sanctuary hiding private journal, Zakat, and keys */
  decoyModeEnabled: boolean;
  decoyPinSaltB64: string | null;
  decoyPinHashB64: string | null;
  /** Emergency cryptographic wipe threshold after N consecutive wrong PIN attempts (0 = disabled) */
  wipeAfterMaxAttempts: 0 | 5 | 8 | 10;
  /** Automatically wipes clipboard seconds after copying sensitive codes/keys (0 = disabled) */
  clipboardAutoClearSec: 0 | 15 | 30 | 60;
  /** Accessibility high-contrast glass readability boost */
  highContrastGlass: boolean;
  failedAttempts: number;
  lockoutUntilMs: number;
}

export const DEFAULT_SECURITY_CONFIG: MishkahSecurityConfig = {
  pinEnabled: false,
  pinSaltB64: null,
  pinHashB64: null,
  pinLength: 4,
  autoLockMinutes: 1,
  foregroundIdleMinutes: 5,
  blurOnWindowBlur: false,
  privacyBlurSensitive: false,
  androidFlagSecure: false,
  decoyModeEnabled: false,
  decoyPinSaltB64: null,
  decoyPinHashB64: null,
  wipeAfterMaxAttempts: 0,
  clipboardAutoClearSec: 30,
  highContrastGlass: false,
  failedAttempts: 0,
  lockoutUntilMs: 0,
};

export interface SealedSecretEnvelope {
  format: 'mishkah-sealed-secret';
  v: 1;
  alg: 'AES-256-GCM';
  ivB64: string;
  ctB64: string;
  updatedAt: number;
}

export type SecurityAuditAction =
  | 'pin_enabled'
  | 'pin_disabled'
  | 'pin_unlocked'
  | 'pin_failed'
  | 'decoy_unlocked'
  | 'decoy_configured'
  | 'lockout_triggered'
  | 'panic_locked'
  | 'idle_locked'
  | 'biometric_verified'
  | 'backup_exported'
  | 'backup_imported'
  | 'api_key_sealed'
  | 'api_key_wiped'
  | 'clipboard_wiped'
  | 'emergency_wipe'
  | 'chain_reset';

export interface SecurityAuditEntry {
  id: string;
  ts: number;
  action: SecurityAuditAction;
  detail: string;
  prevHash: string;
  entryHash: string;
}

export interface SecurityPostureResult {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C';
  checks: Array<{
    id: string;
    passed: boolean;
    points: number;
    maxPoints: number;
  }>;
}

export interface EncryptedBackupEnvelope {
  format: 'mishkah-encrypted-backup';
  version: 3;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  cipher: 'AES-256-GCM';
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  createdAt: string;
}

const PBKDF2_ITERATIONS = 250_000;
const PIN_PBKDF2_ITERATIONS = 150_000;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Generates a cryptographically strong random identifier using Web Crypto API.
 */
export function generateSecureRandomId(prefix = 'mishkah', byteLength = 12): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}-${hex}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Recursively strips `__proto__`, `constructor`, and `prototype` keys from untrusted JSON
 * to eliminate Prototype Pollution attacks on backup import.
 */
export function stripDangerousKeys<T>(input: T, depth = 0): T {
  if (depth > 14 || input === null || typeof input !== 'object') {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => stripDangerousKeys(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(k)) continue;
    clean[k] = stripDangerousKeys(v, depth + 1);
  }
  return clean as T;
}

async function deriveAesGcmKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Web Crypto API unavailable');
  }
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a JSON backup string using authenticated AES-256-GCM + PBKDF2-SHA256 (250,000 iterations).
 */
export async function encryptBackupPayload(
  plaintextJson: string,
  passphrase: string
): Promise<string> {
  const trimmed = passphrase.trim();
  if (trimmed.length < 6) {
    throw new Error('PASSPHRASE_TOO_SHORT');
  }
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const key = await deriveAesGcmKey(trimmed, salt, PBKDF2_ITERATIONS);
  const encoded = new TextEncoder().encode(plaintextJson);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    encoded
  );

  const envelope: EncryptedBackupEnvelope = {
    format: 'mishkah-encrypted-backup',
    version: 3,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-256-GCM',
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuf)),
    createdAt: new Date().toISOString(),
  };

  return JSON.stringify(envelope, null, 2);
}

export function isEncryptedBackupEnvelope(rawText: string): boolean {
  try {
    const parsed = JSON.parse(rawText) as Partial<EncryptedBackupEnvelope>;
    return (
      Boolean(parsed) &&
      typeof parsed === 'object' &&
      parsed.format === 'mishkah-encrypted-backup' &&
      parsed.version === 3 &&
      typeof parsed.ciphertextB64 === 'string' &&
      typeof parsed.saltB64 === 'string' &&
      typeof parsed.ivB64 === 'string'
    );
  } catch {
    return false;
  }
}

/**
 * Decrypts and authenticates an AES-256-GCM Mishkah backup envelope.
 * Rejects wrong passphrases or tampered ciphertext cleanly.
 */
export async function decryptBackupPayload(
  envelopeJson: string,
  passphrase: string
): Promise<string> {
  const parsed = stripDangerousKeys(JSON.parse(envelopeJson) as Partial<EncryptedBackupEnvelope>);
  if (
    !parsed ||
    parsed.format !== 'mishkah-encrypted-backup' ||
    parsed.version !== 3 ||
    parsed.cipher !== 'AES-256-GCM' ||
    !parsed.saltB64 ||
    !parsed.ivB64 ||
    !parsed.ciphertextB64
  ) {
    throw new Error('INVALID_ENVELOPE');
  }

  const iterations = Math.max(
    100_000,
    Math.min(600_000, Number(parsed.iterations) || PBKDF2_ITERATIONS)
  );
  const salt = base64ToBytes(parsed.saltB64);
  const iv = base64ToBytes(parsed.ivB64);
  const ciphertext = base64ToBytes(parsed.ciphertextB64);

  const key = await deriveAesGcmKey(passphrase.trim(), salt, iterations);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ciphertext)
  );
  return new TextDecoder().decode(plainBuf);
}

/**
 * Derives a salted PBKDF2-SHA256 hash for a 4-6 digit Privacy PIN (plaintext PIN is NEVER stored).
 */
export async function createSaltedPinHash(pin: string): Promise<{
  saltB64: string;
  hashB64: string;
}> {
  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error('INVALID_PIN_FORMAT');
  }
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);

  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: PIN_PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );

  return {
    saltB64: bytesToBase64(salt),
    hashB64: bytesToBase64(new Uint8Array(bits)),
  };
}

export async function verifySaltedPinHash(
  pin: string,
  saltB64: string,
  expectedHashB64: string
): Promise<boolean> {
  try {
    const salt = base64ToBytes(saltB64);
    const expected = base64ToBytes(expectedHashB64);
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, [
      'deriveBits',
    ]);
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: toArrayBuffer(salt),
        iterations: PIN_PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      baseKey,
      256
    );
    return constantTimeEqual(new Uint8Array(bits), expected);
  } catch {
    return false;
  }
}

/**
 * Computes progressive exponential backoff lockout duration after >= 5 failed PIN attempts
 * (prevents perpetual 10-attempts/min brute-forcing of 4-digit PINs).
 */
export function computePinLockoutDurationMs(failedAttempts: number): number {
  if (failedAttempts < 5) return 0;
  if (failedAttempts === 5) return 30_000; // 30s
  if (failedAttempts === 6) return 120_000; // 2m
  if (failedAttempts === 7) return 300_000; // 5m
  if (failedAttempts === 8) return 900_000; // 15m
  return 1_800_000; // 30m cap
}

export async function getSecurityConfig(): Promise<MishkahSecurityConfig> {
  const saved = await getSetting<Partial<MishkahSecurityConfig> | null>('securityConfig', null);
  const merged: MishkahSecurityConfig = {
    ...DEFAULT_SECURITY_CONFIG,
    ...(saved || {}),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('mishkah_pin_enabled_hint', merged.pinEnabled ? '1' : '0');
    } catch {
      // Ignore private browsing storage restrictions
    }
  }
  return merged;
}

export async function saveSecurityConfig(config: MishkahSecurityConfig): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('mishkah_pin_enabled_hint', config.pinEnabled ? '1' : '0');
    } catch {
      // Ignore private browsing storage restrictions
    }
  }
  await setSetting('securityConfig', config);
}

/**
 * Toggles Android's native WindowManager.LayoutParams.FLAG_SECURE (blocks screenshots
 * and blurs app switcher thumbnails) via MainActivity's MishkahNativeSecurity bridge.
 */
export function applyAndroidScreenSecurity(enabled: boolean): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = (
    window as unknown as {
      MishkahNativeSecurity?: { setScreenSecure?: (flag: boolean) => void };
    }
  ).MishkahNativeSecurity;
  if (bridge && typeof bridge.setScreenSecure === 'function') {
    try {
      bridge.setScreenSecure(Boolean(enabled));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/* ============================================================================
 * Device-Bound AES-256-GCM Secret Sealing (Protects API keys & sensitive items at rest)
 * ============================================================================ */

const DEVICE_WRAP_KEY_SETTING = 'mishkah_vault_device_wrap_k1';
const AUDIT_LOG_SETTING = 'securityAuditLog';
const MAX_AUDIT_ENTRIES = 80;

async function getOrCreateDeviceWrapKey(): Promise<CryptoKey> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('WEB_CRYPTO_UNAVAILABLE');
  }
  let rawB64 = await getSetting<string | null>(DEVICE_WRAP_KEY_SETTING, null);
  if (!rawB64 || typeof rawB64 !== 'string') {
    const keyBytes = new Uint8Array(32);
    crypto.getRandomValues(keyBytes);
    rawB64 = bytesToBase64(keyBytes);
    await setSetting(DEVICE_WRAP_KEY_SETTING, rawB64);
  }
  const keyRaw = base64ToBytes(rawB64);
  return crypto.subtle.importKey('raw', toArrayBuffer(keyRaw), { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
}

export async function sealVaultSecret(plaintext: string): Promise<SealedSecretEnvelope> {
  const key = await getOrCreateDeviceWrapKey();
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    encoded
  );
  return {
    format: 'mishkah-sealed-secret',
    v: 1,
    alg: 'AES-256-GCM',
    ivB64: bytesToBase64(iv),
    ctB64: bytesToBase64(new Uint8Array(cipherBuf)),
    updatedAt: Date.now(),
  };
}

export async function unsealVaultSecret(envelope: SealedSecretEnvelope | null): Promise<string | null> {
  if (
    !envelope ||
    typeof envelope !== 'object' ||
    envelope.format !== 'mishkah-sealed-secret' ||
    envelope.v !== 1 ||
    !envelope.ivB64 ||
    !envelope.ctB64
  ) {
    return null;
  }
  try {
    const key = await getOrCreateDeviceWrapKey();
    const iv = base64ToBytes(envelope.ivB64);
    const ct = base64ToBytes(envelope.ctB64);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(ct)
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    return null;
  }
}

export async function removeVaultSetting(key: string): Promise<void> {
  await deleteSetting(key);
}

/* ============================================================================
 * SHA-256 Hash-Chained Tamper-Evident Security Audit Log
 * ============================================================================ */

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fnv1a-${(h >>> 0).toString(16).padStart(8, '0')}`;
  }
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

const GENESIS_AUDIT_HASH = '0000000000000000mishkah_genesis_v6';

export async function getSecurityAuditLog(): Promise<SecurityAuditEntry[]> {
  const saved = await getSetting<SecurityAuditEntry[]>(AUDIT_LOG_SETTING, []);
  return Array.isArray(saved) ? saved : [];
}

export async function appendSecurityAuditEvent(
  action: SecurityAuditAction,
  detail = ''
): Promise<SecurityAuditEntry[]> {
  try {
    const current = await getSecurityAuditLog();
    const last = current.length > 0 ? current[current.length - 1] : null;
    const prevHash = last?.entryHash || GENESIS_AUDIT_HASH;
    const ts = Date.now();
    const cleanDetail = String(detail || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 140);
    const entryHash = await sha256Hex(`${ts}|${action}|${cleanDetail}|${prevHash}`);
    const entry: SecurityAuditEntry = {
      id: generateSecureRandomId('sec', 6),
      ts,
      action,
      detail: cleanDetail,
      prevHash,
      entryHash,
    };
    const next = [...current, entry].slice(-MAX_AUDIT_ENTRIES);
    await setSetting(AUDIT_LOG_SETTING, next);
    return next;
  } catch {
    return [];
  }
}

export async function verifySecurityAuditChain(
  entries?: SecurityAuditEntry[]
): Promise<{ valid: boolean; brokenIndex: number; total: number }> {
  const list = entries ?? (await getSecurityAuditLog());
  if (list.length === 0) return { valid: true, brokenIndex: -1, total: 0 };

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (i > 0 && item.prevHash !== list[i - 1].entryHash) {
      return { valid: false, brokenIndex: i, total: list.length };
    }
    const recomputed = await sha256Hex(
      `${item.ts}|${item.action}|${item.detail}|${item.prevHash}`
    );
    if (recomputed !== item.entryHash) {
      return { valid: false, brokenIndex: i, total: list.length };
    }
  }
  return { valid: true, brokenIndex: -1, total: list.length };
}

export async function clearSecurityAuditLog(): Promise<SecurityAuditEntry[]> {
  const ts = Date.now();
  const entryHash = await sha256Hex(`${ts}|chain_reset|re-anchored|${GENESIS_AUDIT_HASH}`);
  const anchor: SecurityAuditEntry = {
    id: generateSecureRandomId('sec', 6),
    ts,
    action: 'chain_reset',
    detail: 're-anchored',
    prevHash: GENESIS_AUDIT_HASH,
    entryHash,
  };
  await setSetting(AUDIT_LOG_SETTING, [anchor]);
  return [anchor];
}

/* ============================================================================
 * Clipboard Auto-Wipe Controller
 * ============================================================================ */

let activeClipboardInterval: number | null = null;
let activeClipboardClearToken = 0;

export async function clearClipboardNow(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText('');
    return true;
  } catch {
    return false;
  }
}

export async function copyWithClipboardAutoWipe(
  text: string,
  autoClearSec: number,
  onTick?: (remainingSec: number) => void
): Promise<{ ok: boolean; willAutoClear: boolean }> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return { ok: false, willAutoClear: false };
  }
  try {
    await navigator.clipboard.writeText(text);
    if (activeClipboardInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(activeClipboardInterval);
      activeClipboardInterval = null;
    }
    activeClipboardClearToken += 1;
    const token = activeClipboardClearToken;

    if (autoClearSec > 0 && typeof window !== 'undefined') {
      let remaining = Math.round(autoClearSec);
      onTick?.(remaining);
      activeClipboardInterval = window.setInterval(() => {
        if (token !== activeClipboardClearToken) {
          if (activeClipboardInterval !== null) {
            window.clearInterval(activeClipboardInterval);
            activeClipboardInterval = null;
          }
          return;
        }
        remaining -= 1;
        onTick?.(Math.max(0, remaining));
        if (remaining <= 0) {
          if (activeClipboardInterval !== null) {
            window.clearInterval(activeClipboardInterval);
            activeClipboardInterval = null;
          }
          void clearClipboardNow().then((wiped) => {
            if (wiped) {
              void appendSecurityAuditEvent('clipboard_wiped', `after ${autoClearSec}s`);
            }
          });
        }
      }, 1000);
      return { ok: true, willAutoClear: true };
    }
    onTick?.(0);
    return { ok: true, willAutoClear: false };
  } catch {
    return { ok: false, willAutoClear: false };
  }
}

/* ============================================================================
 * Emergency Cryptographic Vault Wipe & Security Posture Calculator
 * ============================================================================ */

export async function executeEmergencyVaultWipe(): Promise<void> {
  await emergencyWipeSensitiveVault();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem('mishkah_v7_muhasabah');
      window.localStorage.removeItem('mishkah_v7_dua_diary');
      window.localStorage.removeItem('mishkah_v7_wird_state');
      window.localStorage.removeItem('mishkah_v7_challenges');
      window.localStorage.removeItem('mishkah_v7_fav_duas');
    } catch {
      // ignore storage errors
    }
  }
}

export function computeSecurityPosture(
  config: MishkahSecurityConfig,
  opts: {
    biometricEnabled: boolean;
    chainValid: boolean;
    hasSealedApiKey: boolean;
    isNativeAndroid: boolean;
  }
): SecurityPostureResult {
  const checks = [
    {
      id: 'pin_lock',
      passed: Boolean(config.pinEnabled && config.pinHashB64 && config.pinSaltB64),
      points: Boolean(config.pinEnabled && config.pinHashB64) ? 25 : 0,
      maxPoints: 25,
    },
    {
      id: 'idle_and_veil',
      passed:
        config.pinEnabled && (config.foregroundIdleMinutes > 0 || config.blurOnWindowBlur),
      points:
        config.pinEnabled && config.foregroundIdleMinutes > 0 && config.blurOnWindowBlur
          ? 15
          : config.pinEnabled && (config.foregroundIdleMinutes > 0 || config.blurOnWindowBlur)
            ? 10
            : 0,
      maxPoints: 15,
    },
    {
      id: 'hardware_or_capture',
      passed:
        opts.biometricEnabled ||
        config.androidFlagSecure ||
        !opts.isNativeAndroid,
      points:
        (opts.biometricEnabled ? 8 : 0) +
        (config.androidFlagSecure ? 7 : !opts.isNativeAndroid ? 5 : 0),
      maxPoints: 15,
    },
    {
      id: 'privacy_and_duress',
      passed: config.privacyBlurSensitive && config.decoyModeEnabled,
      points: (config.privacyBlurSensitive ? 8 : 0) + (config.decoyModeEnabled ? 7 : 0),
      maxPoints: 15,
    },
    {
      id: 'clipboard_hygiene',
      passed: config.clipboardAutoClearSec > 0,
      points: config.clipboardAutoClearSec > 0 ? 10 : 0,
      maxPoints: 10,
    },
    {
      id: 'audit_chain',
      passed: opts.chainValid,
      points: opts.chainValid ? 10 : 0,
      maxPoints: 10,
    },
    {
      id: 'vault_crypto',
      passed: opts.hasSealedApiKey || typeof window === 'undefined' || window.isSecureContext,
      points: opts.hasSealedApiKey ? 10 : 8,
      maxPoints: 10,
    },
  ];

  const score = Math.min(
    100,
    checks.reduce((acc, item) => acc + item.points, 0)
  );
  const grade = score >= 90 ? 'A+' : score >= 75 ? 'A' : score >= 55 ? 'B' : 'C';
  return { score, grade, checks };
}
