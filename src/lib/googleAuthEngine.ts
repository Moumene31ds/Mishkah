'use client';

import {
  deleteUser,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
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
import { getFirebaseClients, isFirebaseConfigured } from '@/lib/firebaseMajlis';
import {
  exportMishkahBackup,
  getSetting,
  importMishkahBackup,
  setSetting,
} from '@/lib/offlineStore';
import {
  decryptBackupPayload,
  encryptBackupPayload,
  isEncryptedBackupEnvelope,
} from '@/lib/securityEngine';
import { isCapacitorNative, getNativePlatform } from '@/lib/nativeBridge';
import type { AppLocale } from '@/data/translations';

export interface MishkahGoogleUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  isAnonymous: boolean;
  providerId: 'google.com' | 'anonymous' | string;
  emailVerified: boolean;
  lastSignInTime?: string;
}

export interface CloudPreferencesSnapshot {
  locale?: string;
  method?: string;
  madhab?: string;
  highLatitudeRule?: string;
  muezzinId?: string;
  alertToneId?: string;
  glassMode?: string;
  foldableMode?: string;
  notificationsJson?: string;
  hijriOffsetDays?: number;
  autoPrayerDnd?: boolean;
}

export interface CloudSpiritualStatsSnapshot {
  khatmahPage?: number;
  khatmahCycle?: number;
  totalTasbih?: number;
  streakDays?: number;
  todayDateKey?: string;
  todayPrayersCount?: number;
  bookmarksCount?: number;
  updatedAt?: number;
}

export interface SyncedDeviceRecord {
  deviceId: string;
  label: string;
  platform: 'android' | 'ios' | 'web' | 'desktop' | 'foldable';
  isFoldable: boolean;
  posture?: string;
  lastSeen: number;
}

export interface CloudUserProfileDoc {
  uid: string;
  email?: string;
  displayName: string;
  photoURL?: string;
  provider: 'google.com' | 'linked';
  createdAt: number;
  updatedAt: number;
  lastDeviceLabel?: string;
  preferences?: CloudPreferencesSnapshot;
  spiritualStats?: CloudSpiritualStatsSnapshot;
  encryptedVault?: {
    format?: string;
    payloadJson?: string;
    updatedAt?: number;
    byteSize?: number;
  };
}

const CACHED_GOOGLE_USER_KEY = 'mishkah_cached_google_user_v1';
const CUSTOM_WEB_CLIENT_ID_KEY = 'googleOAuthWebClientId';
const DEVICE_ID_KEY = 'mishkah_sync_device_id_v1';

interface NativeGoogleAuthBridge {
  signInWithGoogle?: (requestId: string, webClientId: string, forceAccountPicker: boolean) => void;
  signOutGoogleNative?: () => void;
  getAppSha1Fingerprint?: () => string;
}

type GoogleAuthResolver = (res: {
  ok: boolean;
  idToken?: string;
  email?: string;
  displayName?: string;
  photoUrl?: string;
  error?: string;
}) => void;

const pendingGoogleResolvers = new Map<string, GoogleAuthResolver>();

function ensureGlobalGoogleAuthCallback() {
  if (typeof window === 'undefined') return;
  const w = window as unknown as {
    __mishkahGoogleAuthResult?: (
      requestId: string,
      success: boolean,
      payloadJson: string,
      errorCode: string
    ) => void;
  };
  if (!w.__mishkahGoogleAuthResult) {
    w.__mishkahGoogleAuthResult = (requestId, success, payloadJson, errorCode) => {
      const resolver = pendingGoogleResolvers.get(requestId);
      if (!resolver) return;
      pendingGoogleResolvers.delete(requestId);
      if (!success) {
        resolver({ ok: false, error: errorCode || 'google_signin_failed' });
        return;
      }
      try {
        const parsed = JSON.parse(payloadJson || '{}') as {
          idToken?: string;
          email?: string;
          displayName?: string;
          photoUrl?: string;
        };
        resolver({
          ok: Boolean(parsed.idToken),
          idToken: parsed.idToken,
          email: parsed.email,
          displayName: parsed.displayName,
          photoUrl: parsed.photoUrl,
          error: parsed.idToken ? undefined : 'missing_id_token',
        });
      } catch {
        resolver({ ok: false, error: 'invalid_native_payload' });
      }
    };
  }
}

function getNativeGoogleBridge(): NativeGoogleAuthBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { MishkahNativeOS?: NativeGoogleAuthBridge };
  return w.MishkahNativeOS ?? null;
}

export function getAndroidSha1Fingerprint(): string {
  try {
    return getNativeGoogleBridge()?.getAppSha1Fingerprint?.() || '';
  } catch {
    return '';
  }
}

export async function getConfiguredGoogleWebClientId(): Promise<string> {
  const envId = (process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID || '').trim();
  if (envId) return envId;
  const stored = await getSetting<string>(CUSTOM_WEB_CLIENT_ID_KEY, '');
  return (stored || '').trim();
}

export async function saveCustomGoogleWebClientId(clientId: string): Promise<void> {
  await setSetting(CUSTOM_WEB_CLIENT_ID_KEY, clientId.trim());
}

export function getOrCreateSyncDeviceId(): string {
  if (typeof window === 'undefined') return 'web-device';
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 6 && existing.length <= 64) return existing;
  } catch {
    // Ignore storage error
  }
  const rnd =
    typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) =>
          b.toString(16).padStart(2, '0')
        ).join('')
      : Math.random().toString(36).slice(2, 14);
  const id = `dev_${rnd}`;
  try {
    window.localStorage.setItem(DEVICE_ID_KEY, id);
  } catch {
    // Ignore
  }
  return id;
}

export function describeCurrentDevice(isFoldable: boolean, posture: string): {
  label: string;
  platform: 'android' | 'ios' | 'web' | 'desktop' | 'foldable';
} {
  if (typeof navigator === 'undefined') {
    return { label: 'Mishkah Web', platform: 'web' };
  }
  const ua = navigator.userAgent || '';
  const nativePlat = getNativePlatform();
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua) || nativePlat === 'android';
  const isMobile = /Mobile|Android|iPhone|iPad/i.test(ua);

  let modelHint = '';
  if (/SM-F9\d\d/i.test(ua)) modelHint = 'Galaxy Z Fold';
  else if (/SM-F7\d\d/i.test(ua)) modelHint = 'Galaxy Z Flip';
  else if (/Samsung|SM-[A-Z]\d+/i.test(ua)) modelHint = 'Samsung Galaxy';
  else if (/iPhone/i.test(ua)) modelHint = 'iPhone';
  else if (/iPad/i.test(ua)) modelHint = 'iPad';
  else if (isAndroid) modelHint = 'Android Device';
  else modelHint = isMobile ? 'Mobile Browser' : 'Desktop Browser';

  const platform: 'android' | 'ios' | 'web' | 'desktop' | 'foldable' = isFoldable
    ? 'foldable'
    : nativePlat === 'android' || isAndroid
      ? 'android'
      : nativePlat === 'ios' || isIOS
        ? 'ios'
        : isMobile
          ? 'web'
          : 'desktop';

  const suffix = isFoldable ? ` (${posture})` : isCapacitorNative() ? ' (App)' : ' (Web)';
  return {
    label: `${modelHint}${suffix}`.slice(0, 80),
    platform,
  };
}

export function mapFirebaseUserToGoogleUser(user: User | null): MishkahGoogleUser | null {
  if (!user || user.isAnonymous) return null;
  const googleProfile = user.providerData?.find((p) => p.providerId === 'google.com');
  return {
    uid: user.uid,
    email: googleProfile?.email || user.email || '',
    displayName: googleProfile?.displayName || user.displayName || 'مستخدم مِشكاة',
    photoURL: googleProfile?.photoURL || user.photoURL || '',
    isAnonymous: user.isAnonymous,
    providerId: googleProfile?.providerId || user.providerData?.[0]?.providerId || 'google.com',
    emailVerified: Boolean(user.emailVerified),
    lastSignInTime: user.metadata?.lastSignInTime || undefined,
  };
}

export function getCachedGoogleUser(): MishkahGoogleUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHED_GOOGLE_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MishkahGoogleUser;
    return parsed?.uid ? parsed : null;
  } catch {
    return null;
  }
}

export function cacheGoogleUser(user: MishkahGoogleUser | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      window.localStorage.setItem(CACHED_GOOGLE_USER_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(CACHED_GOOGLE_USER_KEY);
    }
  } catch {
    // Ignore storage error
  }
}

export function subscribeGoogleAuthState(
  onChange: (user: MishkahGoogleUser | null) => void
): () => void {
  const clients = getFirebaseClients();
  if (!clients) {
    onChange(getCachedGoogleUser());
    return () => {};
  }

  // Complete any pending redirect auth seamlessly and surface errors if redirect failed
  void getRedirectResult(clients.auth).catch((err: unknown) => {
    const code = String((err as { code?: string })?.code || '');
    if (code && typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent('mishkah-google-auth-error', { detail: { code } }));
      } catch {
        // Ignore event dispatch errors
      }
    }
    return null;
  });

  return onAuthStateChanged(clients.auth, (fbUser) => {
    const mapped = mapFirebaseUserToGoogleUser(fbUser);
    cacheGoogleUser(mapped);
    onChange(mapped);
  });
}

export function translateGoogleAuthError(code: string, locale: AppLocale): string {
  const L = (ar: string, fr: string, en: string) =>
    locale === 'fr' ? fr : locale === 'en' ? en : ar;
  const c = (code || '').toLowerCase();

  if (c.includes('cancel') || c.includes('popup-closed-by-user')) {
    return L('تم إلغاء عملية تسجيل الدخول.', 'Connexion annulée.', 'Sign-in was cancelled.');
  }
  if (c.includes('popup-blocked')) {
    return L(
      'حظر المتصفح النافذة المنبثقة — جارٍ التحويل للتسجيل عبر التوجيه المباشر.',
      'Fenêtre bloquée — redirection automatique.',
      'Popup blocked — please allow popups or continue via redirect.'
    );
  }
  if (c.includes('unauthorized-domain')) {
    return L(
      'النطاق الحالي غير مضاف في قائمة Authorized Domains في إعدادات Firebase Authentication.',
      'Domaine non autorisé dans Firebase Authentication.',
      'Current domain is not yet listed under Authorized Domains in Firebase Authentication.'
    );
  }
  if (c.includes('operation-not-allowed')) {
    return L(
      'يجب تفعيل موفر Google Sign-In في Firebase Console → Authentication → Sign-in method.',
      'Activez Google Sign-In dans Firebase Console → Authentication.',
      'Enable Google Sign-In provider in Firebase Console → Authentication → Sign-in method.'
    );
  }
  if (c.includes('missing_web_client_id')) {
    return L(
      'لتسجيل الدخول المباشر داخل تطبيق أندرويد، أضف معرّف Google Web Client ID في إعدادات الحساب أدناه (أو في ملف .env).',
      'Ajoutez le Google Web Client ID ci-dessous pour Android natif.',
      'Enter your Google Web Client ID below (or in .env) to enable Native Android Credential Manager.'
    );
  }
  if (c.includes('api_error_10') || c.includes('developer_error')) {
    return L(
      'يتطلب التسجيل في أندرويد إضافة بصمة SHA-1 للتطبيق داخل Firebase Console (انسخها من بطاقة التشخيص أدناه).',
      'Ajoutez l’empreinte SHA-1 ci-dessous dans Firebase Console.',
      'Add this APK SHA-1 fingerprint (shown below) to your Android app in Firebase Console.'
    );
  }
  if (c.includes('network-request-failed')) {
    return L(
      'لا يوجد اتصال بالإنترنت — ستظل بياناتك المحلية محفوظة بالكامل ويمكنك المزامنة فور عودة الاتصال.',
      'Hors-ligne — vos données locales restent intactes.',
      'Offline — local Mishkah data remains safe; sync when back online.'
    );
  }
  return L(
    `تعذر تسجيل الدخول عبر جوجل (${code || 'unknown'}).`,
    `Erreur Google Sign-In (${code || 'unknown'}).`,
    `Google Sign-In failed (${code || 'unknown'}).`
  );
}

async function invokeNativeAndroidGoogleSignIn(
  webClientId: string,
  forceAccountPicker: boolean
): Promise<{ ok: boolean; idToken?: string; error?: string }> {
  const bridge = getNativeGoogleBridge();
  if (!bridge?.signInWithGoogle) {
    return { ok: false, error: 'native_bridge_unavailable' };
  }
  ensureGlobalGoogleAuthCallback();
  const randBytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(randBytes);
  }
  const randHex = Array.from(randBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const reqId = `gauth_${Date.now()}_${randHex}`;

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      if (pendingGoogleResolvers.has(reqId)) {
        pendingGoogleResolvers.delete(reqId);
        resolve({ ok: false, error: 'timeout' });
      }
    }, 90_000);

    pendingGoogleResolvers.set(reqId, (res) => {
      window.clearTimeout(timer);
      resolve(res);
    });

    try {
      bridge.signInWithGoogle?.(reqId, webClientId, forceAccountPicker);
    } catch {
      window.clearTimeout(timer);
      pendingGoogleResolvers.delete(reqId);
      resolve({ ok: false, error: 'bridge_error' });
    }
  });
}

function buildGoogleProvider(locale: AppLocale, forceAccountPicker: boolean): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({
    ...(forceAccountPicker ? { prompt: 'select_account' } : {}),
    hl: locale,
  });
  return provider;
}

export async function signInWithGooglePro(params: {
  locale: AppLocale;
  forceAccountPicker?: boolean;
}): Promise<{
  ok: boolean;
  user?: MishkahGoogleUser;
  linkedFromGuest?: boolean;
  redirectTriggered?: boolean;
  errorCode?: string;
  errorMessage?: string;
}> {
  if (!isFirebaseConfigured()) {
    return {
      ok: false,
      errorCode: 'firebase_not_configured',
      errorMessage:
        params.locale === 'fr'
          ? 'Firebase non configuré.'
          : params.locale === 'en'
            ? 'Firebase is not configured.'
            : 'خدمة Firebase غير مضبوطة بعد.',
    };
  }

  const clients = getFirebaseClients();
  if (!clients) {
    return {
      ok: false,
      errorCode: 'firebase_init_failed',
      errorMessage: translateGoogleAuthError('firebase_init_failed', params.locale),
    };
  }

  const isAndroidNative = isCapacitorNative() && getNativePlatform() === 'android';

  // 1. Native Android Credential Manager / GoogleSignIn Flow
  if (isAndroidNative) {
    const clientId = await getConfiguredGoogleWebClientId();
    const nativeRes = await invokeNativeAndroidGoogleSignIn(
      clientId,
      Boolean(params.forceAccountPicker)
    );
    if (!nativeRes.ok || !nativeRes.idToken) {
      const code = nativeRes.error || 'native_google_failed';
      return {
        ok: false,
        errorCode: code,
        errorMessage: translateGoogleAuthError(code, params.locale),
      };
    }

    try {
      const credential = GoogleAuthProvider.credential(nativeRes.idToken);
      const current = clients.auth.currentUser;
      let finalUser: User;
      let linked = false;

      if (current && current.isAnonymous && !params.forceAccountPicker) {
        try {
          const linkRes = await linkWithCredential(current, credential);
          finalUser = linkRes.user;
          linked = true;
        } catch (linkErr: unknown) {
          const code = String((linkErr as { code?: string })?.code || '');
          if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
            const signInRes = await signInWithCredential(clients.auth, credential);
            finalUser = signInRes.user;
          } else {
            throw linkErr;
          }
        }
      } else {
        const signInRes = await signInWithCredential(clients.auth, credential);
        finalUser = signInRes.user;
      }

      if (linked) {
        await finalUser.reload().catch(() => {});
        await finalUser.getIdToken(true).catch(() => {});
      }

      const mapped = mapFirebaseUserToGoogleUser(finalUser);
      cacheGoogleUser(mapped);
      if (!mapped) {
        return {
          ok: false,
          errorCode: 'missing_profile',
          errorMessage: translateGoogleAuthError('missing_profile', params.locale),
        };
      }
      return { ok: true, user: mapped, linkedFromGuest: linked };
    } catch (err: unknown) {
      const code = String((err as { code?: string; message?: string })?.code || (err as Error)?.message || 'auth_failed');
      return {
        ok: false,
        errorCode: code,
        errorMessage: translateGoogleAuthError(code, params.locale),
      };
    }
  }

  // 2. Web / PWA / Safari Flow (Link anonymous Majlis identity if active -> Popup -> Redirect fallback)
  const provider = buildGoogleProvider(params.locale, Boolean(params.forceAccountPicker));
  try {
    const current = clients.auth.currentUser;
    let finalUser: User;
    let linked = false;

    if (current && current.isAnonymous && !params.forceAccountPicker) {
      try {
        const linkRes = await linkWithPopup(current, provider);
        finalUser = linkRes.user;
        linked = true;
      } catch (linkErr: unknown) {
        const code = String((linkErr as { code?: string })?.code || '');
        if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
          const existingCred = GoogleAuthProvider.credentialFromError(
            linkErr as Parameters<typeof GoogleAuthProvider.credentialFromError>[0]
          );
          if (existingCred) {
            const res = await signInWithCredential(clients.auth, existingCred);
            finalUser = res.user;
          } else {
            const res = await signInWithPopup(clients.auth, provider);
            finalUser = res.user;
          }
        } else {
          throw linkErr;
        }
      }
    } else {
      const res = await signInWithPopup(clients.auth, provider);
      finalUser = res.user;
    }

    if (linked) {
      await finalUser.reload().catch(() => {});
      await finalUser.getIdToken(true).catch(() => {});
    }

    const mapped = mapFirebaseUserToGoogleUser(finalUser);
    cacheGoogleUser(mapped);
    if (!mapped) {
      return {
        ok: false,
        errorCode: 'missing_profile',
        errorMessage: translateGoogleAuthError('missing_profile', params.locale),
      };
    }
    return { ok: true, user: mapped, linkedFromGuest: linked };
  } catch (err: unknown) {
    const code = String((err as { code?: string; message?: string })?.code || (err as Error)?.message || 'auth_failed');
    if (code === 'auth/popup-blocked') {
      try {
        await signInWithRedirect(clients.auth, provider);
        return { ok: true, redirectTriggered: true };
      } catch {
        // Fall through to error message
      }
    }
    return {
      ok: false,
      errorCode: code,
      errorMessage: translateGoogleAuthError(code, params.locale),
    };
  }
}

export async function signOutGooglePro(): Promise<void> {
  const clients = getFirebaseClients();
  try {
    getNativeGoogleBridge()?.signOutGoogleNative?.();
  } catch {
    // Ignore native sign out errors
  }
  cacheGoogleUser(null);
  if (clients) {
    await signOut(clients.auth).catch(() => {});
  }
}

export async function syncUserProfileToCloud(params: {
  user: MishkahGoogleUser;
  deviceLabel: string;
  devicePlatform: 'android' | 'ios' | 'web' | 'desktop' | 'foldable';
  isFoldable: boolean;
  posture: string;
  preferences: CloudPreferencesSnapshot;
  spiritualStats: CloudSpiritualStatsSnapshot;
}): Promise<{ ok: boolean; syncedAt?: number; error?: string }> {
  const clients = getFirebaseClients();
  if (!clients || !clients.auth.currentUser || clients.auth.currentUser.isAnonymous) {
    return { ok: false, error: 'not_authenticated' };
  }

  const now = Date.now();
  const uid = clients.auth.currentUser.uid;
  const profileRef = doc(clients.db, 'user_profiles', uid);
  const deviceId = getOrCreateSyncDeviceId();
  const deviceRef = doc(clients.db, 'user_profiles', uid, 'devices', deviceId);

  try {
    const existing = await getDoc(profileRef);
    const createdAt = existing.exists()
      ? (existing.data()?.createdAt as number) || now
      : now;

    // Sanitize all fields strictly to obey Firestore Security Rules bounds
    const safePrefs: CloudPreferencesSnapshot = {
      ...(params.preferences.locale ? { locale: String(params.preferences.locale).slice(0, 8) } : {}),
      ...(params.preferences.method ? { method: String(params.preferences.method).slice(0, 40) } : {}),
      ...(params.preferences.madhab ? { madhab: String(params.preferences.madhab).slice(0, 16) } : {}),
      ...(params.preferences.highLatitudeRule
        ? { highLatitudeRule: String(params.preferences.highLatitudeRule).slice(0, 32) }
        : {}),
      ...(params.preferences.muezzinId
        ? { muezzinId: String(params.preferences.muezzinId).slice(0, 48) }
        : {}),
      ...(params.preferences.alertToneId
        ? { alertToneId: String(params.preferences.alertToneId).slice(0, 48) }
        : {}),
      ...(params.preferences.glassMode
        ? { glassMode: String(params.preferences.glassMode).slice(0, 24) }
        : {}),
      ...(params.preferences.foldableMode
        ? { foldableMode: String(params.preferences.foldableMode).slice(0, 32) }
        : {}),
      ...(typeof params.preferences.hijriOffsetDays === 'number'
        ? { hijriOffsetDays: Math.max(-7, Math.min(7, Math.round(params.preferences.hijriOffsetDays))) }
        : {}),
      ...(typeof params.preferences.autoPrayerDnd === 'boolean'
        ? { autoPrayerDnd: params.preferences.autoPrayerDnd }
        : {}),
      ...(params.preferences.notificationsJson &&
      params.preferences.notificationsJson.length <= 16384
        ? { notificationsJson: params.preferences.notificationsJson }
        : {}),
    };

    const safeStats: CloudSpiritualStatsSnapshot = {
      khatmahPage: Math.max(1, Math.min(604, Math.round(params.spiritualStats.khatmahPage ?? 1))),
      khatmahCycle: Math.max(0, Math.min(100000, Math.round(params.spiritualStats.khatmahCycle ?? 1))),
      totalTasbih: Math.max(0, Math.min(100000000, Math.round(params.spiritualStats.totalTasbih ?? 0))),
      streakDays: Math.max(0, Math.min(100000, Math.round(params.spiritualStats.streakDays ?? 0))),
      todayDateKey: String(params.spiritualStats.todayDateKey || '').slice(0, 16),
      todayPrayersCount: Math.max(0, Math.min(5, Math.round(params.spiritualStats.todayPrayersCount ?? 0))),
      bookmarksCount: Math.max(0, Math.min(10000, Math.round(params.spiritualStats.bookmarksCount ?? 0))),
      updatedAt: now,
    };

    const profilePayload: CloudUserProfileDoc = {
      uid,
      email: (params.user.email || '').slice(0, 160),
      displayName: (params.user.displayName || 'مستخدم مِشكاة').slice(0, 80),
      photoURL: (params.user.photoURL || '').slice(0, 512),
      provider: 'google.com',
      createdAt,
      updatedAt: now,
      lastDeviceLabel: (params.deviceLabel || 'Mishkah Device').slice(0, 80),
      preferences: safePrefs,
      spiritualStats: safeStats,
    };

    await setDoc(profileRef, profilePayload, { merge: true });

    const devicePayload: SyncedDeviceRecord = {
      deviceId,
      label: (params.deviceLabel || 'Mishkah Device').slice(0, 80),
      platform: params.devicePlatform,
      isFoldable: Boolean(params.isFoldable),
      posture: (params.posture || '').slice(0, 32),
      lastSeen: now,
    };
    await setDoc(deviceRef, devicePayload, { merge: true });

    return { ok: true, syncedAt: now };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'cloud_sync_failed',
    };
  }
}

export async function fetchCloudUserProfile(): Promise<{
  profile: CloudUserProfileDoc | null;
  devices: SyncedDeviceRecord[];
}> {
  const clients = getFirebaseClients();
  if (!clients || !clients.auth.currentUser || clients.auth.currentUser.isAnonymous) {
    return { profile: null, devices: [] };
  }
  const uid = clients.auth.currentUser.uid;
  try {
    const [profSnap, devSnap] = await Promise.all([
      getDoc(doc(clients.db, 'user_profiles', uid)),
      getDocs(
        query(
          collection(clients.db, 'user_profiles', uid, 'devices'),
          orderBy('lastSeen', 'desc'),
          limit(10)
        )
      ),
    ]);
    const profile = profSnap.exists() ? (profSnap.data() as CloudUserProfileDoc) : null;
    const devices = devSnap.docs.map((d) => d.data() as SyncedDeviceRecord);
    return { profile, devices };
  } catch {
    return { profile: null, devices: [] };
  }
}

export async function uploadEncryptedVaultToCloud(passphrase: string): Promise<{
  ok: boolean;
  byteSize?: number;
  updatedAt?: number;
  error?: string;
}> {
  const clients = getFirebaseClients();
  if (!clients || !clients.auth.currentUser || clients.auth.currentUser.isAnonymous) {
    return { ok: false, error: 'not_authenticated' };
  }
  if (!passphrase || passphrase.trim().length < 6) {
    return { ok: false, error: 'passphrase_too_short' };
  }

  try {
    const rawBackup = await exportMishkahBackup();
    const encryptedEnvelope = await encryptBackupPayload(rawBackup, passphrase);
    if (encryptedEnvelope.length > 590_000) {
      return { ok: false, error: 'vault_too_large' };
    }
    const uid = clients.auth.currentUser.uid;
    const now = Date.now();
    const profileRef = doc(clients.db, 'user_profiles', uid);
    const existing = await getDoc(profileRef);
    const createdAt = existing.exists()
      ? (existing.data()?.createdAt as number) || now
      : now;

    await setDoc(
      profileRef,
      {
        uid,
        displayName: (clients.auth.currentUser.displayName || 'مستخدم مِشكاة').slice(0, 80),
        provider: 'google.com',
        createdAt,
        updatedAt: now,
        encryptedVault: {
          format: 'mishkah-aes256-gcm-v1',
          payloadJson: encryptedEnvelope,
          updatedAt: now,
          byteSize: encryptedEnvelope.length,
        },
      },
      { merge: true }
    );

    return { ok: true, byteSize: encryptedEnvelope.length, updatedAt: now };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'vault_upload_failed' };
  }
}

export async function restoreEncryptedVaultFromCloud(passphrase: string): Promise<{
  ok: boolean;
  restoredCount?: number;
  error?: string;
}> {
  const clients = getFirebaseClients();
  if (!clients || !clients.auth.currentUser || clients.auth.currentUser.isAnonymous) {
    return { ok: false, error: 'not_authenticated' };
  }
  try {
    const uid = clients.auth.currentUser.uid;
    const snap = await getDoc(doc(clients.db, 'user_profiles', uid));
    if (!snap.exists()) return { ok: false, error: 'no_cloud_vault' };
    const docData = snap.data() as CloudUserProfileDoc;
    const payloadJson = docData.encryptedVault?.payloadJson;
    if (!payloadJson || !isEncryptedBackupEnvelope(payloadJson)) {
      return { ok: false, error: 'no_cloud_vault' };
    }
    const plainJson = await decryptBackupPayload(payloadJson, passphrase);
    const res = await importMishkahBackup(plainJson);
    if (!res.ok) return { ok: false, error: 'invalid_backup_format' };
    return { ok: true, restoredCount: res.restoredCount };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'wrong_passphrase_or_decrypt_failed' };
  }
}

export async function deleteCloudProfileAndSignOut(locale: AppLocale): Promise<{
  ok: boolean;
  error?: string;
}> {
  const clients = getFirebaseClients();
  if (!clients || !clients.auth.currentUser) {
    return { ok: false, error: 'not_authenticated' };
  }
  const user = clients.auth.currentUser;
  const uid = user.uid;

  try {
    // 1. Ensure recent authentication BEFORE deleting any cloud data so cancellation never destroys user vault
    const tokenRes = await user.getIdTokenResult(false).catch(() => null);
    const authTimeMs = tokenRes?.authTime ? Date.parse(tokenRes.authTime) : 0;
    const isRecentAuth = Number.isFinite(authTimeMs) && Date.now() - authTimeMs < 4 * 60_000;
    if (!isRecentAuth && !user.isAnonymous) {
      if (isCapacitorNative() && getNativePlatform() === 'android') {
        const clientId = await getConfiguredGoogleWebClientId();
        const re = await invokeNativeAndroidGoogleSignIn(clientId, true);
        if (!re.ok || !re.idToken) {
          return { ok: false, error: re.error || 'reauth_cancelled' };
        }
        await reauthenticateWithCredential(user, GoogleAuthProvider.credential(re.idToken));
      } else {
        await reauthenticateWithPopup(user, buildGoogleProvider(locale, true));
      }
    }

    // 2. Delete all synced devices in bounded batches, then profile doc
    for (let batchIdx = 0; batchIdx < 10; batchIdx += 1) {
      const devSnap = await getDocs(
        query(collection(clients.db, 'user_profiles', uid, 'devices'), limit(20))
      );
      if (devSnap.empty) break;
      await Promise.all(devSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})));
      if (devSnap.size < 20) break;
    }
    await deleteDoc(doc(clients.db, 'user_profiles', uid)).catch(() => {});

    // 3. Delete Firebase user account and sign out native Google bridge
    await deleteUser(user);
    try {
      getNativeGoogleBridge()?.signOutGoogleNative?.();
    } catch {
      // Ignore native sign out errors
    }
    cacheGoogleUser(null);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'delete_failed' };
  }
}
