'use client';

import { getSetting, setSetting } from '@/lib/offlineStore';
import type { AppLocale } from '@/data/translations';

export interface MishkahOSConfig {
  liveUpdateEnabled: boolean;
  biometricUnlockEnabled: boolean;
  webAuthnCredentialIdB64: string | null;
  appBadgeEnabled: boolean;
  dynamicThemeColorEnabled: boolean;
  screenCaptureAlertEnabled: boolean;
}

export const DEFAULT_OS_CONFIG: MishkahOSConfig = {
  liveUpdateEnabled: true,
  biometricUnlockEnabled: false,
  webAuthnCredentialIdB64: null,
  appBadgeEnabled: true,
  dynamicThemeColorEnabled: true,
  screenCaptureAlertEnabled: true,
};

export interface FivePrayerWidgetCell {
  name: string;
  time: string;
}

export interface UpcomingPrayerWidgetItem {
  name: string;
  time: string;
  epochMs: number;
  prevEpochMs?: number;
  fiveIndex?: number;
  fivePrayers?: FivePrayerWidgetCell[];
  hijri?: string;
  strip?: string;
}

export interface LivePrayerOSPayload {
  city: string;
  hijri: string;
  nextLabel: string;
  nextName: string;
  nextTime: string;
  strip: string;
  shortChip: string;
  nextEpochMs: number;
  prevEpochMs?: number;
  progressPermille: number;
  activeIndex?: number;
  liveUpdateEnabled: boolean;
  autoPrayerDnd?: boolean;
  locale: AppLocale;
  tasbihCount?: number;
  khatmahPage?: number;
  isPrayerLogged?: boolean;
  fastingLabel?: string;
  recitingSurah?: string;
  fivePrayers?: FivePrayerWidgetCell[];
  upcomingPrayers?: UpcomingPrayerWidgetItem[];
}

export interface OSCapabilitiesSnapshot {
  platform: 'android' | 'ios' | 'web';
  osVersionLabel: string;
  sdkInt: number | null;
  isNativeApp: boolean;
  isStandalonePwa: boolean;
  supportsLiveUpdates: boolean;
  supportsOngoingCountdown: boolean;
  supportsDynamicIslandBridge: boolean;
  supportsBiometrics: boolean;
  biometricKind: 'native-android' | 'native-ios' | 'webauthn' | 'none';
  supportsPinWidget: boolean;
  supportsPerAppLanguage: boolean;
  supportsQuickTile: boolean;
  supportsScreenCaptureDetection: boolean;
  supportsPredictiveBack: boolean;
  supportsMaterialYouIcon: boolean;
  supportsExactAlarms: boolean;
  supportsNativeCompass: boolean;
  supportsDndControl: boolean;
  isOnline: boolean;
  supportsMediaSession: boolean;
  supportsAppBadging: boolean;
  supportsDisplayP3: boolean;
  isFoldableOrLargeScreen: boolean;
  isSamsung?: boolean;
  isSamsungDeX?: boolean;
  supportsNowBar?: boolean;
  supportsEdgeLighting?: boolean;
  hasDndPolicyAccess?: boolean;
  isIgnoringBatteryOptimizations?: boolean;
  deviceModel?: string;
}

export interface NativeDeepLinkPayload {
  sheet?: string;
  action?: string;
  prayer?: string;
  room?: string;
  athkar?: string;
  surah?: number;
  minutes?: number;
}

interface NativeOSBridge {
  getCapabilitiesJson?: () => string;
  updateLivePrayerState?: (payloadJson: string) => void;
  stopLiveUpdateNotification?: () => void;
  requestPinPrayerWidget?: () => boolean;
  requestPinCompactWidget?: () => boolean;
  setAppLanguage?: (langTag: string) => void;
  authenticateBiometric?: (requestId: string, title: string, subtitle: string) => void;
  consumePendingDeepLink?: () => string;
  consumePendingDeepLinkJson?: () => string;
  shareImageBase64?: (base64Png: string, fileName: string, title: string, text: string) => boolean;
  openSystemAppSettings?: () => void;
  pickSystemRingtone?: (currentUriStr: string) => void;
  ensureCustomToneChannel?: (
    baseChannelKey: string,
    channelName: string,
    soundSpec: string,
    importanceLevel: number
  ) => string;
  previewSystemRingtone?: (soundSpec: string) => void;
  stopSystemRingtone?: () => void;
  canScheduleExactAlarms?: () => boolean;
  scheduleExactPrayerAlarm?: (prayerKey: string, triggerEpochMs: number) => boolean;
  scheduleExactPrayerAlarmRich?: (
    prayerKey: string,
    triggerEpochMs: number,
    soundRaw: string,
    title: string,
    body: string,
    autoDnd: boolean
  ) => boolean;
  scheduleExactPrayerAlarmPro?: (
    prayerKey: string,
    triggerEpochMs: number,
    soundRaw: string,
    title: string,
    body: string,
    autoDnd: boolean,
    useAlarmStream: boolean,
    vibrationPattern: string,
    galaxyWatchBridge: boolean
  ) => boolean;
  scheduleExactPrayerAlarmUltra?: (
    prayerKey: string,
    triggerEpochMs: number,
    soundRaw: string,
    title: string,
    body: string,
    autoDnd: boolean,
    useAlarmStream: boolean,
    vibrationPattern: string,
    galaxyWatchBridge: boolean,
    snoozeMinutes: number,
    fullScreenWake: boolean
  ) => boolean;
  getFoldableMetricsJson?: () => string;
  signInWithApple?: (requestId: string) => void;
  signInWithGoogle?: (requestId: string, webClientId: string, forceAccountPicker: boolean) => void;
  signOutGoogleNative?: () => void;
  getAppSha1Fingerprint?: () => string;
  cancelPrayerAlarm?: (prayerKey: string) => void;
  startQiblaSensor?: (latitude: number, longitude: number, altitude: number) => boolean;
  stopQiblaSensor?: () => void;
  triggerHaptic?: (pattern: string) => void;
  setKeepScreenOn?: (keepOn: boolean) => void;
  hasDndPolicyAccess?: () => boolean;
  requestDndPolicyAccess?: () => void;
  setPrayerDndMode?: (enableSilence: boolean) => boolean;
  isIgnoringBatteryOptimizations?: () => boolean;
  openBatteryOptimizationSettings?: () => void;
  setStatusBarLightIcons?: (lightIcons: boolean) => void;
  isOnline?: () => boolean;
  updateDynamicShortcuts?: (
    nextPrayerTitle: string,
    lastSurahName: string,
    lastSurahNumber: number
  ) => void;
  exportJsonBackup?: (jsonContent: string, fileName: string) => boolean;
  consumeWidgetActionsJson?: () => string;
}

export interface IOSWidgetSyncedActions {
  tasbihCount?: number;
  tasbihDelta?: number;
  loggedPrayerNow?: boolean;
  mosqueQuietUntilMs?: number;
}

export function consumeNativeIOSWidgetActions(): IOSWidgetSyncedActions | null {
  const bridge = getNativeOSBridge();
  if (!bridge?.consumeWidgetActionsJson) return null;
  try {
    const raw = bridge.consumeWidgetActionsJson();
    if (!raw || !raw.trim().startsWith('{')) return null;
    return JSON.parse(raw) as IOSWidgetSyncedActions;
  } catch {
    return null;
  }
}

export interface NativeAppleAuthResult {
  ok: boolean;
  idToken?: string;
  rawNonce?: string;
  email?: string;
  displayName?: string;
  user?: string;
  error?: string;
}

type AppleAuthResolver = (payload: NativeAppleAuthResult) => void;
const pendingAppleAuthResolvers = new Map<string, AppleAuthResolver>();

function ensureGlobalAppleAuthCallback() {
  if (typeof window === 'undefined') return;
  const w = window as unknown as {
    __mishkahAppleAuthResult?: (payload: NativeAppleAuthResult & { requestId?: string }) => void;
  };
  if (!w.__mishkahAppleAuthResult) {
    w.__mishkahAppleAuthResult = (payload) => {
      const reqId = payload?.requestId;
      if (reqId && pendingAppleAuthResolvers.has(reqId)) {
        const resolver = pendingAppleAuthResolvers.get(reqId)!;
        pendingAppleAuthResolvers.delete(reqId);
        resolver(payload || { ok: false, error: 'empty_response' });
        return;
      }
      // Fallback if native side omitted requestId and only one request is pending
      if (!reqId && pendingAppleAuthResolvers.size === 1) {
        const [[onlyKey, resolver]] = Array.from(pendingAppleAuthResolvers.entries());
        pendingAppleAuthResolvers.delete(onlyKey);
        resolver(payload || { ok: false, error: 'empty_response' });
      }
    };
  }
}

export function requestNativeAppleSignIn(): Promise<NativeAppleAuthResult> {
  const bridge = getNativeOSBridge();
  if (!bridge?.signInWithApple || typeof window === 'undefined') {
    return Promise.resolve({ ok: false, error: 'apple_signin_unavailable' });
  }
  ensureGlobalAppleAuthCallback();
  const requestId = `apple_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return new Promise((resolve) => {
    const timeout = window.setTimeout(() => {
      if (pendingAppleAuthResolvers.has(requestId)) {
        pendingAppleAuthResolvers.delete(requestId);
        resolve({ ok: false, error: 'apple_signin_timeout' });
      }
    }, 60_000);

    pendingAppleAuthResolvers.set(requestId, (payload) => {
      window.clearTimeout(timeout);
      resolve(payload);
    });

    try {
      bridge.signInWithApple?.(requestId);
    } catch (err) {
      window.clearTimeout(timeout);
      pendingAppleAuthResolvers.delete(requestId);
      resolve({ ok: false, error: err instanceof Error ? err.message : 'apple_signin_error' });
    }
  });
}

type BiometricResolver = (res: { ok: boolean; error?: string }) => void;

const OS_CONFIG_KEY = 'osFeaturesConfig';
const pendingBiometricResolvers = new Map<string, BiometricResolver>();

function getNativeOSBridge(): NativeOSBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { MishkahNativeOS?: NativeOSBridge };
  return w.MishkahNativeOS ?? null;
}

function ensureGlobalBiometricCallback() {
  if (typeof window === 'undefined') return;
  const w = window as unknown as {
    __mishkahBiometricResult?: (requestId: string, success: boolean, error: string) => void;
  };
  if (!w.__mishkahBiometricResult) {
    w.__mishkahBiometricResult = (requestId: string, success: boolean, error: string) => {
      const resolver = pendingBiometricResolvers.get(requestId);
      if (resolver) {
        pendingBiometricResolvers.delete(requestId);
        resolver({ ok: Boolean(success), error: error || undefined });
      }
    };
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function getOSConfig(): Promise<MishkahOSConfig> {
  const saved = await getSetting<Partial<MishkahOSConfig> | null>(OS_CONFIG_KEY, null);
  return {
    ...DEFAULT_OS_CONFIG,
    ...(saved || {}),
  };
}

export async function saveOSConfig(next: MishkahOSConfig): Promise<void> {
  await setSetting(OS_CONFIG_KEY, next);
}

function detectIOSVersionLabel(): { isIOS: boolean; label: string } {
  if (typeof navigator === 'undefined') return { isIOS: false, label: 'Web' };
  const ua = navigator.userAgent || '';
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || isIPadOS;
  if (!isIOS) return { isIOS: false, label: 'Web' };
  const match = ua.match(/OS (\d+)[_.](\d+)/i);
  const ver = match ? `${match[1]}.${match[2]}` : '18+';
  return { isIOS: true, label: isIPadOS ? `iPadOS ${ver}` : `iOS ${ver}` };
}

async function isWebAuthnPlatformAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false;
  if (!window.isSecureContext) return false;
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {
    return false;
  }
  return false;
}

export async function detectOSCapabilities(): Promise<OSCapabilitiesSnapshot> {
  const bridge = getNativeOSBridge();
  const supportsMediaSession =
    typeof navigator !== 'undefined' && 'mediaSession' in navigator;
  const supportsAppBadging =
    typeof navigator !== 'undefined' &&
    typeof (navigator as unknown as { setAppBadge?: unknown }).setAppBadge === 'function';
  const supportsDisplayP3 =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(color-gamut: p3)').matches;
  const isStandalonePwa =
    typeof window !== 'undefined' &&
    ((typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
      (typeof navigator !== 'undefined' &&
        Boolean((navigator as unknown as { standalone?: boolean }).standalone)));
  const isFoldableWeb =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(horizontal-viewport-segments: 2)').matches ||
      window.matchMedia('(vertical-viewport-segments: 2)').matches);

  if (bridge?.getCapabilitiesJson) {
    try {
      const raw = bridge.getCapabilitiesJson();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const plat = parsed.platform === 'ios' ? 'ios' : 'android';
      const sdkInt = typeof parsed.sdkInt === 'number' ? parsed.sdkInt : null;
      const release = typeof parsed.release === 'string' ? parsed.release : '';
      const nativeBio = Boolean(parsed.supportsBiometrics);
      return {
        platform: plat,
        osVersionLabel:
          plat === 'android'
            ? `Android ${release || '15/16'}${sdkInt ? ` (API ${sdkInt})` : ''}`
            : `iOS ${release || '18/26'} Native`,
        sdkInt,
        isNativeApp: true,
        isStandalonePwa: true,
        supportsLiveUpdates: Boolean(parsed.supportsLiveUpdates),
        supportsOngoingCountdown: Boolean(parsed.supportsOngoingCountdown ?? true),
        supportsDynamicIslandBridge: plat === 'ios' && Boolean(parsed.supportsDynamicIsland),
        supportsBiometrics: nativeBio,
        biometricKind: nativeBio
          ? plat === 'ios'
            ? 'native-ios'
            : 'native-android'
          : 'none',
        supportsPinWidget: Boolean(parsed.supportsPinWidget),
        supportsPerAppLanguage: Boolean(parsed.supportsPerAppLanguage),
        supportsQuickTile: Boolean(parsed.supportsQuickTile),
        supportsScreenCaptureDetection: Boolean(parsed.supportsScreenCaptureDetection),
        supportsPredictiveBack: Boolean(parsed.supportsPredictiveBack),
        supportsMaterialYouIcon: Boolean(parsed.supportsMaterialYouIcon),
        supportsExactAlarms: Boolean(parsed.supportsExactAlarms),
        supportsNativeCompass: Boolean(parsed.supportsNativeCompass),
        supportsDndControl: Boolean(parsed.supportsDndControl),
        isOnline: parsed.isOnline !== undefined ? Boolean(parsed.isOnline) : true,
        supportsMediaSession,
        supportsAppBadging,
        supportsDisplayP3,
        isFoldableOrLargeScreen: Boolean(parsed.isLargeScreenOrFoldable) || isFoldableWeb,
        isSamsung: Boolean(parsed.isSamsung),
        isSamsungDeX: Boolean(parsed.isSamsungDeX),
        supportsNowBar: Boolean(parsed.supportsNowBar),
        supportsEdgeLighting: Boolean(parsed.supportsEdgeLighting),
        hasDndPolicyAccess: Boolean(parsed.hasDndPolicyAccess),
        isIgnoringBatteryOptimizations: Boolean(parsed.isIgnoringBatteryOptimizations),
        deviceModel: typeof parsed.model === 'string' ? parsed.model : undefined,
      };
    } catch {
      // Fall through to web detection
    }
  }

  const iosInfo = detectIOSVersionLabel();
  const webBio = await isWebAuthnPlatformAvailable();
  const isAndroidWeb =
    typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');

  return {
    platform: iosInfo.isIOS ? 'ios' : isAndroidWeb ? 'android' : 'web',
    osVersionLabel: iosInfo.isIOS
      ? `${iosInfo.label}${isStandalonePwa ? ' PWA' : ' Safari'}`
      : isAndroidWeb
        ? `Android Web${isStandalonePwa ? ' PWA' : ''}`
        : 'Modern Web',
    sdkInt: null,
    isNativeApp: false,
    isStandalonePwa,
    supportsLiveUpdates: false,
    supportsOngoingCountdown: false,
    supportsDynamicIslandBridge: false,
    supportsBiometrics: webBio,
    biometricKind: webBio ? 'webauthn' : 'none',
    supportsPinWidget: false,
    supportsPerAppLanguage: false,
    supportsQuickTile: false,
    supportsScreenCaptureDetection: false,
    supportsPredictiveBack: false,
    supportsMaterialYouIcon: false,
    supportsExactAlarms: false,
    supportsNativeCompass: false,
    supportsDndControl: false,
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    supportsMediaSession,
    supportsAppBadging,
    supportsDisplayP3,
    isFoldableOrLargeScreen: isFoldableWeb,
  };
}

export function pushLivePrayerStateToOS(payload: LivePrayerOSPayload): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.updateLivePrayerState) return;
  try {
    bridge.updateLivePrayerState(JSON.stringify(payload));
  } catch {
    // Ignore bridge serialization issues
  }
}

export function stopOSLiveUpdates(): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.stopLiveUpdateNotification) return;
  try {
    bridge.stopLiveUpdateNotification();
  } catch {
    // Safe fallback
  }
}

export function requestPinNativeWidget(): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.requestPinPrayerWidget) return false;
  try {
    return Boolean(bridge.requestPinPrayerWidget());
  } catch {
    return false;
  }
}

export function requestPinCompactNativeWidget(): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.requestPinCompactWidget) return false;
  try {
    return Boolean(bridge.requestPinCompactWidget());
  } catch {
    return false;
  }
}

export function syncNativeAppLanguage(locale: AppLocale): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.setAppLanguage) return;
  try {
    bridge.setAppLanguage(locale);
  } catch {
    // Ignore on web or unsupported builds
  }
}

export function consumeNativeDeepLinkPayload(): NativeDeepLinkPayload | null {
  const bridge = getNativeOSBridge();
  if (bridge?.consumePendingDeepLinkJson) {
    try {
      const rawJson = bridge.consumePendingDeepLinkJson();
      if (rawJson && rawJson.trim().startsWith('{')) {
        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        const payload: NativeDeepLinkPayload = {
          sheet: typeof parsed.sheet === 'string' && parsed.sheet ? parsed.sheet : undefined,
          action: typeof parsed.action === 'string' && parsed.action ? parsed.action : undefined,
          prayer: typeof parsed.prayer === 'string' && parsed.prayer ? parsed.prayer : undefined,
          room: typeof parsed.room === 'string' && parsed.room ? parsed.room : undefined,
          athkar: typeof parsed.athkar === 'string' && parsed.athkar ? parsed.athkar : undefined,
          surah: typeof parsed.surah === 'number' && parsed.surah > 0 ? parsed.surah : undefined,
          minutes: typeof parsed.minutes === 'number' && parsed.minutes > 0 ? parsed.minutes : undefined,
        };
        if (payload.sheet || payload.action || payload.room || payload.athkar || payload.surah) {
          return payload;
        }
        return null;
      }
    } catch {
      // Fallback to legacy string deep link below
    }
  }
  if (!bridge?.consumePendingDeepLink) return null;
  try {
    const val = bridge.consumePendingDeepLink();
    return val && val.trim().length > 0 ? { sheet: val.trim() } : null;
  } catch {
    return null;
  }
}

export function consumeNativeDeepLinkSheet(): string | null {
  return consumeNativeDeepLinkPayload()?.sheet ?? null;
}

export function openNativeSystemSettings(): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.openSystemAppSettings) return;
  try {
    bridge.openSystemAppSettings();
  } catch {
    // Ignore on web
  }
}

export function canScheduleNativeExactAlarms(): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.canScheduleExactAlarms) return false;
  try {
    return Boolean(bridge.canScheduleExactAlarms());
  } catch {
    return false;
  }
}

export function scheduleNativeExactPrayerAlarm(
  prayerKey: string,
  triggerEpochMs: number,
  meta?: {
    soundRaw?: string;
    title?: string;
    body?: string;
    autoDnd?: boolean;
    useAlarmStream?: boolean;
    vibrationPattern?: string;
    galaxyWatchBridge?: boolean;
    snoozeMinutes?: number;
    fullScreenWake?: boolean;
  }
): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge) return false;
  try {
    if (bridge.scheduleExactPrayerAlarmUltra) {
      return Boolean(
        bridge.scheduleExactPrayerAlarmUltra(
          prayerKey,
          triggerEpochMs,
          meta?.soundRaw || '',
          meta?.title || '',
          meta?.body || '',
          Boolean(meta?.autoDnd),
          Boolean(meta?.useAlarmStream),
          meta?.vibrationPattern || 'adhan_cadence',
          meta?.galaxyWatchBridge !== false,
          meta?.snoozeMinutes ?? 5,
          meta?.fullScreenWake !== false
        )
      );
    }
    if (bridge.scheduleExactPrayerAlarmPro) {
      return Boolean(
        bridge.scheduleExactPrayerAlarmPro(
          prayerKey,
          triggerEpochMs,
          meta?.soundRaw || '',
          meta?.title || '',
          meta?.body || '',
          Boolean(meta?.autoDnd),
          Boolean(meta?.useAlarmStream),
          meta?.vibrationPattern || 'adhan_cadence',
          meta?.galaxyWatchBridge !== false
        )
      );
    }
    if (bridge.scheduleExactPrayerAlarmRich) {
      return Boolean(
        bridge.scheduleExactPrayerAlarmRich(
          prayerKey,
          triggerEpochMs,
          meta?.soundRaw || '',
          meta?.title || '',
          meta?.body || '',
          Boolean(meta?.autoDnd)
        )
      );
    }
    if (bridge.scheduleExactPrayerAlarm) {
      return Boolean(bridge.scheduleExactPrayerAlarm(prayerKey, triggerEpochMs));
    }
    return false;
  } catch {
    return false;
  }
}

export function cancelNativePrayerAlarm(prayerKey: string): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.cancelPrayerAlarm) return;
  try {
    bridge.cancelPrayerAlarm(prayerKey);
  } catch {
    // Ignore
  }
}

export function openNativeSystemRingtonePicker(currentUri = ''): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.pickSystemRingtone) return false;
  try {
    bridge.pickSystemRingtone(currentUri);
    return true;
  } catch {
    return false;
  }
}

export function ensureNativeCustomToneChannel(
  baseChannelKey: string,
  channelName: string,
  soundSpec: string,
  importanceLevel = 4
): string | null {
  const bridge = getNativeOSBridge();
  if (!bridge?.ensureCustomToneChannel) return null;
  try {
    const id = bridge.ensureCustomToneChannel(
      baseChannelKey,
      channelName,
      soundSpec,
      importanceLevel
    );
    return id || null;
  } catch {
    return null;
  }
}

export function previewNativeSystemRingtone(soundSpec: string): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.previewSystemRingtone) return false;
  try {
    bridge.previewSystemRingtone(soundSpec);
    return true;
  } catch {
    return false;
  }
}

export function stopNativeSystemRingtone(): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.stopSystemRingtone) return;
  try {
    bridge.stopSystemRingtone();
  } catch {
    // Ignore
  }
}

export function startNativeQiblaSensor(
  latitude: number,
  longitude: number,
  altitude = 0
): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.startQiblaSensor) return false;
  try {
    return Boolean(bridge.startQiblaSensor(latitude, longitude, altitude));
  } catch {
    return false;
  }
}

export function stopNativeQiblaSensor(): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.stopQiblaSensor) return;
  try {
    bridge.stopQiblaSensor();
  } catch {
    // Ignore
  }
}

export function triggerNativeHardwareHaptic(
  pattern: 'tick' | 'click' | 'heavy' | 'double' | 'milestone'
): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.triggerHaptic) return false;
  try {
    bridge.triggerHaptic(pattern);
    return true;
  } catch {
    return false;
  }
}

export function setNativeKeepScreenOn(keepOn: boolean): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.setKeepScreenOn) return;
  try {
    bridge.setKeepScreenOn(keepOn);
  } catch {
    // Ignore
  }
}

export function hasNativeDndAccess(): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.hasDndPolicyAccess) return false;
  try {
    return Boolean(bridge.hasDndPolicyAccess());
  } catch {
    return false;
  }
}

export function requestNativeDndAccess(): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.requestDndPolicyAccess) return;
  try {
    bridge.requestDndPolicyAccess();
  } catch {
    // Ignore
  }
}

export function setNativePrayerDnd(enableSilence: boolean): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.setPrayerDndMode) return false;
  try {
    return Boolean(bridge.setPrayerDndMode(enableSilence));
  } catch {
    return false;
  }
}

export function isIgnoringNativeBatteryOptimization(): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.isIgnoringBatteryOptimizations) return true;
  try {
    return Boolean(bridge.isIgnoringBatteryOptimizations());
  } catch {
    return true;
  }
}

export function openNativeBatterySettings(): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.openBatteryOptimizationSettings) return;
  try {
    bridge.openBatteryOptimizationSettings();
  } catch {
    // Ignore
  }
}

export function setNativeStatusBarLightIcons(lightIcons: boolean): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.setStatusBarLightIcons) return;
  try {
    bridge.setStatusBarLightIcons(lightIcons);
  } catch {
    // Ignore
  }
}

export function isNativeNetworkOnline(): boolean {
  const bridge = getNativeOSBridge();
  if (bridge?.isOnline) {
    try {
      return Boolean(bridge.isOnline());
    } catch {
      // Fallback
    }
  }
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

export function updateNativeDynamicShortcuts(
  nextPrayerTitle: string,
  lastSurahName: string,
  lastSurahNumber: number
): void {
  const bridge = getNativeOSBridge();
  if (!bridge?.updateDynamicShortcuts) return;
  try {
    bridge.updateDynamicShortcuts(nextPrayerTitle, lastSurahName, lastSurahNumber);
  } catch {
    // Ignore
  }
}

export function exportNativeJsonBackup(jsonContent: string, fileName: string): boolean {
  const bridge = getNativeOSBridge();
  if (!bridge?.exportJsonBackup) return false;
  try {
    return Boolean(bridge.exportJsonBackup(jsonContent, fileName));
  } catch {
    return false;
  }
}

/**
 * Syncs <meta name="theme-color"> with live circadian prayer phase color so iOS 18/26 Safari
 * and Android status/navigation chrome blend seamlessly with Mishkah Liquid Glass.
 */
export function syncDynamicThemeColor(hexColor: string, enabled: boolean): void {
  if (typeof document === 'undefined') return;
  const safeHex = enabled && /^#[0-9a-fA-F]{6}$/.test(hexColor) ? hexColor : '#05070e';
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (metas.length === 0) {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = safeHex;
    document.head.appendChild(meta);
    return;
  }
  metas.forEach((m) => m.setAttribute('content', safeHex));
}

/**
 * Updates Home Screen App Icon Badge on iOS 16.4-26 PWA and Android Chromium/Edge PWAs.
 */
export async function syncAppIconBadge(count: number, enabled: boolean): Promise<void> {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as unknown as {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (!enabled || count <= 0) {
      if (typeof nav.clearAppBadge === 'function') {
        await nav.clearAppBadge();
      }
      return;
    }
    if (typeof nav.setAppBadge === 'function') {
      await nav.setAppBadge(Math.min(99, Math.max(0, Math.round(count))));
    }
  } catch {
    // OS or browser does not permit badging in this context
  }
}

function invokeNativeBiometricPrompt(
  title: string,
  subtitle: string
): Promise<{ ok: boolean; error?: string }> {
  const bridge = getNativeOSBridge();
  if (!bridge?.authenticateBiometric) {
    return Promise.resolve({ ok: false, error: 'unavailable' });
  }
  ensureGlobalBiometricCallback();
  const reqId = `bio_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      if (pendingBiometricResolvers.has(reqId)) {
        pendingBiometricResolvers.delete(reqId);
        resolve({ ok: false, error: 'timeout' });
      }
    }, 60_000);

    pendingBiometricResolvers.set(reqId, (res) => {
      window.clearTimeout(timer);
      resolve(res);
    });

    try {
      bridge.authenticateBiometric?.(reqId, title, subtitle);
    } catch {
      window.clearTimeout(timer);
      pendingBiometricResolvers.delete(reqId);
      resolve({ ok: false, error: 'bridge_error' });
    }
  });
}

/**
 * Enrolls / verifies device biometrics:
 * - Android 9-16 Native APK: android.hardware.biometrics.BiometricPrompt (Fingerprint/Face/Device PIN)
 * - iOS 18-26 Native App: LAContext (Face ID / Touch ID)
 * - iOS 18-26 Safari / PWA & Modern Web: WebAuthn Platform Passkey (Face ID / Touch ID)
 */
function resolveSafeWebAuthnRpId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const host = window.location.hostname || '';
  if (!host) return undefined;
  // WebAuthn forbids IP literals as rp.id; omit so browser uses effective domain automatically
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':')) {
    return undefined;
  }
  return host;
}

export async function enrollBiometricUnlock(params: {
  title: string;
  subtitle: string;
}): Promise<{ ok: boolean; credentialIdB64?: string | null; error?: string }> {
  const bridge = getNativeOSBridge();
  if (bridge?.authenticateBiometric) {
    const res = await invokeNativeBiometricPrompt(params.title, params.subtitle);
    return { ok: res.ok, credentialIdB64: null, error: res.error };
  }

  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
    return { ok: false, error: 'unsupported' };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const rpId = resolveSafeWebAuthnRpId();

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'Mishkah | مِشكاة',
          ...(rpId ? { id: rpId } : {}),
        },
        user: {
          id: userId,
          name: 'mishkah-local-vault',
          displayName: 'Mishkah Vault',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256 (Apple Secure Enclave & Android Keystore)
          { type: 'public-key', alg: -257 }, // RS256 fallback
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 45_000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) return { ok: false, error: 'cancelled' };
    const idB64 = bytesToBase64Url(new Uint8Array(credential.rawId));
    return { ok: true, credentialIdB64: idB64 };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'webauthn_failed',
    };
  }
}

export async function verifyBiometricUnlock(params: {
  title: string;
  subtitle: string;
  credentialIdB64?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const bridge = getNativeOSBridge();
  if (bridge?.authenticateBiometric) {
    return invokeNativeBiometricPrompt(params.title, params.subtitle);
  }

  if (
    typeof window === 'undefined' ||
    !window.PublicKeyCredential ||
    !navigator.credentials ||
    !params.credentialIdB64
  ) {
    return { ok: false, error: 'unsupported' };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const rawId = base64UrlToBytes(params.credentialIdB64);
    const idBuf = rawId.buffer.slice(rawId.byteOffset, rawId.byteOffset + rawId.byteLength) as ArrayBuffer;
    const rpId = resolveSafeWebAuthnRpId();
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        ...(rpId ? { rpId } : {}),
        allowCredentials: [
          {
            type: 'public-key',
            id: idBuf,
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 45_000,
      },
    });
    return { ok: Boolean(assertion) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'cancelled',
    };
  }
}
