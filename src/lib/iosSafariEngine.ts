'use client';

import type { AppLocale } from '@/data/translations';
import { getSetting, setSetting } from '@/lib/offlineStore';
import {
  formatClockAr,
  generateMonthlyPrayerSchedule,
  getLocalizedPrayerName,
  HIJRI_MONTHS_AR,
  type PrayerScheduleSnapshot,
} from '@/lib/prayerEngine';
import { Capacitor } from '@capacitor/core';
import { getClientFirebaseIdToken } from '@/lib/firebaseMajlis';

function checkCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export type IOSBrowserKind =
  | 'safari'
  | 'in-app-webview'
  | 'third-party-browser'
  | 'non-ios';

export interface IOSSafariEnvironment {
  isIOS: boolean;
  isIPad: boolean;
  iosMajor: number | null;
  iosMinor: number | null;
  versionLabel: string;
  browserKind: IOSBrowserKind;
  inAppHostName: string | null;
  thirdPartyBrowserName: string | null;
  isStandalone: boolean;
  isCapacitor: boolean;
  hasDynamicIslandGeometry: boolean;
  supportsProMotion120Hz: boolean;
  supportsFileShare: boolean;
  supportsWebPushNow: boolean;
  supportsWebPushAfterInstall: boolean;
  supportsWebKitSwitchHaptics: boolean;
  supportsAudioSession: boolean;
  requiresCompassPermission: boolean;
}

export interface IOSStorageHealth {
  supported: boolean;
  persisted: boolean;
  usageBytes: number;
  quotaBytes: number;
  usageMB: number;
  evictionRisk: boolean;
}

export interface IOSWebPushState {
  supportedNow: boolean;
  requiresHomeScreenInstall: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  endpointPreview: string | null;
  serverAvailable: boolean;
}

export interface AppleCalendarSyncOptions {
  days: 7 | 14 | 30;
  preAlertMinutes: 0 | 5 | 10 | 15;
  includeSunrise: boolean;
  includeLastThird: boolean;
  includeFridayKahf: boolean;
  includeSunnahFasting?: boolean;
  includeAdhkarWindows?: boolean;
  locale: AppLocale;
  hijriOffsetDays?: number;
}

const IOS_INSTALL_DISMISSED_UNTIL_KEY = 'mishkah_ios_install_snooze_until';
const IOS_PUSH_SUB_SETTING_KEY = 'iosWebPushSubscriptionMeta';

let tapticSwitchLabel: HTMLLabelElement | null = null;
let tapticSwitchInput: HTMLInputElement | null = null;
let dynamicSplashInjected = false;
let iosEnhancementsInitialized = false;
let cachedIOSEnv: IOSSafariEnvironment | null = null;

function resolveApiUrl(pathname: string): string {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL || '').trim().replace(/\/+$/, '');
  return base ? `${base}${pathname}` : pathname;
}

async function fetchWebPushWithAuth(
  method: 'GET' | 'POST',
  body?: Record<string, unknown>,
  timeoutMs = 10_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {};
    if (method === 'POST') {
      headers['Content-Type'] = 'application/json';
      const idToken = await getClientFirebaseIdToken().catch(() => null);
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
    }
    return await fetch(resolveApiUrl('/api/web-push'), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Precision detector for iPhone / iPadOS Safari, Standalone Home Screen WebApps,
 * Third-Party iOS browsers (Chrome/Firefox/Edge), and In-App social WebViews (WhatsApp/Instagram/Telegram/X).
 */
export function detectIOSSafariEnvironment(): IOSSafariEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIOS: false,
      isIPad: false,
      iosMajor: null,
      iosMinor: null,
      versionLabel: 'Web',
      browserKind: 'non-ios',
      inAppHostName: null,
      thirdPartyBrowserName: null,
      isStandalone: false,
      isCapacitor: false,
      hasDynamicIslandGeometry: false,
      supportsProMotion120Hz: false,
      supportsFileShare: false,
      supportsWebPushNow: false,
      supportsWebPushAfterInstall: false,
      supportsWebKitSwitchHaptics: false,
      supportsAudioSession: false,
      requiresCompassPermission: false,
    };
  }
  if (cachedIOSEnv) return cachedIOSEnv;

  const ua = navigator.userAgent || '';
  const isIPad =
    /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isIOS = /iPhone|iPod/i.test(ua) || isIPad;
  const isCap = checkCapacitorNative();

  const verMatch = ua.match(/OS (\d+)[_.](\d+)/i) || ua.match(/Version\/(\d+)\.(\d+)/i);
  const iosMajor = isIOS ? (verMatch ? Number.parseInt(verMatch[1], 10) : 18) : null;
  const iosMinor = isIOS ? (verMatch ? Number.parseInt(verMatch[2], 10) : 0) : null;
  const versionLabel = isIOS
    ? `${isIPad ? 'iPadOS' : 'iOS'} ${iosMajor ?? 18}.${iosMinor ?? 0}`
    : 'Web';

  const isStandalone =
    isCap ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone) ||
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches);

  let inAppHostName: string | null = null;
  if (isIOS) {
    if (/WhatsApp/i.test(ua)) inAppHostName = 'WhatsApp';
    else if (/Instagram/i.test(ua)) inAppHostName = 'Instagram';
    else if (/FBAN|FBAV|FB_IAB/i.test(ua)) inAppHostName = 'Facebook';
    else if (/Telegram/i.test(ua)) inAppHostName = 'Telegram';
    else if (/TikTok|BytedanceWebview|musical_ly/i.test(ua)) inAppHostName = 'TikTok';
    else if (/Twitter|X-Client/i.test(ua)) inAppHostName = 'X (Twitter)';
    else if (/Snapchat/i.test(ua)) inAppHostName = 'Snapchat';
    else if (/LinkedInApp/i.test(ua)) inAppHostName = 'LinkedIn';
  }

  let thirdPartyBrowserName: string | null = null;
  if (isIOS && !inAppHostName) {
    if (/CriOS/i.test(ua)) thirdPartyBrowserName = 'Chrome';
    else if (/FxiOS/i.test(ua)) thirdPartyBrowserName = 'Firefox';
    else if (/EdgiOS/i.test(ua)) thirdPartyBrowserName = 'Edge';
    else if (/OPiOS/i.test(ua)) thirdPartyBrowserName = 'Opera';
    else if (/GSA\//i.test(ua)) thirdPartyBrowserName = 'Google App';
  }

  let browserKind: IOSBrowserKind = 'non-ios';
  if (isIOS) {
    if (inAppHostName) {
      browserKind = 'in-app-webview';
    } else if (thirdPartyBrowserName) {
      browserKind = 'third-party-browser';
    } else {
      browserKind = 'safari';
    }
  }

  const supportsWebPushNow =
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const supportsWebPushAfterInstall =
    isIOS && !isStandalone && (iosMajor === null || iosMajor >= 16);

  let supportsWebKitSwitchHaptics = false;
  if (typeof document !== 'undefined' && isIOS) {
    try {
      const probe = document.createElement('input');
      probe.type = 'checkbox';
      probe.setAttribute('switch', '');
      supportsWebKitSwitchHaptics = 'switch' in probe || (iosMajor !== null && iosMajor >= 18);
    } catch {
      supportsWebKitSwitchHaptics = iosMajor !== null && iosMajor >= 18;
    }
  }

  const supportsAudioSession = 'audioSession' in navigator;
  const requiresCompassPermission =
    typeof window.DeviceOrientationEvent !== 'undefined' &&
    typeof (
      window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<string>;
      }
    ).requestPermission === 'function';

  const shortSide = typeof window.screen !== 'undefined'
    ? Math.min(window.screen.width, window.screen.height)
    : 0;
  const longSide = typeof window.screen !== 'undefined'
    ? Math.max(window.screen.width, window.screen.height)
    : 0;
  // iPhone 14 Pro / 15 / 16 / 17 Dynamic Island logical viewports (393x852, 402x874, 430x932, 440x956)
  const hasDynamicIslandGeometry =
    isIOS &&
    !isIPad &&
    ((shortSide === 393 && longSide === 852) ||
      (shortSide === 402 && longSide === 874) ||
      (shortSide === 430 && longSide === 932) ||
      (shortSide === 440 && longSide === 956) ||
      (iosMajor !== null && iosMajor >= 18 && longSide >= 852));

  const supportsProMotion120Hz =
    isIOS && (hasDynamicIslandGeometry || (isIPad && longSide >= 1180));
  const supportsFileShare =
    typeof navigator.canShare === 'function' && typeof navigator.share === 'function';

  cachedIOSEnv = {
    isIOS,
    isIPad,
    iosMajor,
    iosMinor,
    versionLabel,
    browserKind,
    inAppHostName,
    thirdPartyBrowserName,
    isStandalone,
    isCapacitor: isCap,
    hasDynamicIslandGeometry,
    supportsProMotion120Hz,
    supportsFileShare,
    supportsWebPushNow,
    supportsWebPushAfterInstall,
    supportsWebKitSwitchHaptics,
    supportsAudioSession,
    requiresCompassPermission,
  };
  return cachedIOSEnv;
}

function ensureIOSTapticSwitchDom(): HTMLLabelElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (tapticSwitchLabel && tapticSwitchInput && document.body.contains(tapticSwitchLabel)) {
    return tapticSwitchLabel;
  }

  try {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText =
      'position:fixed;top:-100px;left:-100px;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;z-index:-1;';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);

    tapticSwitchLabel = label;
    tapticSwitchInput = input;
    return label;
  } catch {
    return null;
  }
}

/**
 * Triggers genuine iPhone Taptic Engine feedback inside iOS 18+ Safari & Standalone PWAs
 * by toggling a hidden WebKit `<input type="checkbox" switch>` element.
 */
export function triggerIOSSafariHaptic(kind: 'light' | 'heavy' | 'milestone' = 'light'): boolean {
  const env = detectIOSSafariEnvironment();
  if (!env.isIOS || env.isCapacitor || !env.supportsWebKitSwitchHaptics) {
    return false;
  }

  const label = ensureIOSTapticSwitchDom();
  if (!label) return false;

  const fireTick = () => {
    try {
      label.click();
    } catch {
      // Ignore DOM click restrictions
    }
  };

  fireTick();
  if (kind === 'heavy') {
    window.setTimeout(fireTick, 55);
  } else if (kind === 'milestone') {
    window.setTimeout(fireTick, 75);
    window.setTimeout(fireTick, 165);
  }
  return true;
}

/**
 * Requests durable storage from Safari WebKit (`navigator.storage.persist()`) so Safari's 7-day ITP
 * script-writable storage eviction protects Khatmah progress, Prayer logs, Custom Adhkar & Quran cache.
 */
export async function ensureIOSSafariStoragePersistence(): Promise<IOSStorageHealth> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return {
      supported: false,
      persisted: false,
      usageBytes: 0,
      quotaBytes: 0,
      usageMB: 0,
      evictionRisk: false,
    };
  }

  let persisted = false;
  try {
    if (typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted();
    }
    if (!persisted && typeof navigator.storage.persist === 'function') {
      persisted = await navigator.storage.persist();
    }
  } catch {
    // Safari may silently decline persist() until installed to Home Screen
  }

  let usageBytes = 0;
  let quotaBytes = 0;
  try {
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage || 0;
      quotaBytes = est.quota || 0;
    }
  } catch {
    // Ignore estimate failure
  }

  const env = detectIOSSafariEnvironment();
  const evictionRisk = env.isIOS && !env.isStandalone && !persisted;

  return {
    supported: true,
    persisted: persisted || env.isStandalone,
    usageBytes,
    quotaBytes,
    usageMB: Math.round((usageBytes / (1024 * 1024)) * 10) / 10,
    evictionRisk,
  };
}

/**
 * Dynamically synthesizes a pixel-accurate Retina `apple-touch-startup-image` matching the exact
 * iPhone/iPad screen resolution & DPR before the user taps "Add to Home Screen" in Safari.
 */
export function injectDynamicAppleStartupImage(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || dynamicSplashInjected) {
    return;
  }
  const env = detectIOSSafariEnvironment();
  if (!env.isIOS || env.isStandalone) return;
  dynamicSplashInjected = true;

  try {
    const dpr = Math.min(3, Math.max(2, Math.round(window.devicePixelRatio || 3)));
    const sw = Math.min(window.screen.width, window.screen.height);
    const sh = Math.max(window.screen.width, window.screen.height);
    const pw = sw * dpr;
    const ph = sh * dpr;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const renderOrientation = (w: number, h: number, orientation: 'portrait' | 'landscape') => {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          // Deep celestial night backdrop matching #05070e
          ctx.fillStyle = '#05070e';
          ctx.fillRect(0, 0, w, h);

          // Soft radial golden spiritual aura
          const cx = w / 2;
          const cy = h * 0.46;
          const radius = Math.min(w, h) * 0.36;
          const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
          grad.addColorStop(0, 'rgba(230, 185, 128, 0.22)');
          grad.addColorStop(0.55, 'rgba(23, 37, 70, 0.18)');
          grad.addColorStop(1, 'rgba(5, 7, 14, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          // Centered Mishkah Icon
          const iconSize = Math.round(Math.min(w, h) * 0.22);
          ctx.drawImage(img, Math.round(cx - iconSize / 2), Math.round(cy - iconSize / 2), iconSize, iconSize);

          // Subtle brand wordmark
          ctx.fillStyle = 'rgba(253, 230, 138, 0.92)';
          ctx.font = `700 ${Math.round(Math.min(w, h) * 0.048)}px system-ui, -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('مِشكاة · Mishkah', cx, cy + iconSize * 0.82);

          const link = document.createElement('link');
          link.rel = 'apple-touch-startup-image';
          link.media = `screen and (device-width: ${sw}px) and (device-height: ${sh}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: ${orientation})`;
          link.href = canvas.toDataURL('image/png');
          document.head.appendChild(link);
        };

        renderOrientation(pw, ph, 'portrait');
        if (env.isIPad) {
          renderOrientation(ph, pw, 'landscape');
        }
      } catch {
        // Static <link rel="apple-touch-startup-image"> tags in layout remain active
      }
    };
    img.src = '/icons/mishkah-icon-512.png';
  } catch {
    // Non-fatal
  }
}

export function shouldPromptIOSSafariInstallBanner(): boolean {
  if (typeof window === 'undefined') return false;
  const env = detectIOSSafariEnvironment();
  if (!env.isIOS || env.isStandalone || env.isCapacitor) return false;
  try {
    const snoozedUntil = Number(localStorage.getItem(IOS_INSTALL_DISMISSED_UNTIL_KEY) || '0');
    if (Number.isFinite(snoozedUntil) && Date.now() < snoozedUntil) {
      return false;
    }
  } catch {
    // Ignore Private Browsing storage errors
  }
  return true;
}

export function snoozeIOSSafariInstallBanner(days = 5): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      IOS_INSTALL_DISMISSED_UNTIL_KEY,
      String(Date.now() + days * 24 * 3600_000)
    );
  } catch {
    // Ignore
  }
}

/**
 * Inspects live Web Push capability and subscription status on iOS 16.4+ Standalone PWA & modern browsers.
 */
export async function getIOSWebPushState(): Promise<IOSWebPushState> {
  const env = detectIOSSafariEnvironment();
  if (!env.supportsWebPushNow) {
    return {
      supportedNow: false,
      requiresHomeScreenInstall: env.supportsWebPushAfterInstall,
      permission:
        typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
      subscribed: false,
      endpointPreview: null,
      serverAvailable: false,
    };
  }

  let subscribed = false;
  let endpointPreview: string | null = null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      subscribed = true;
      const u = new URL(sub.endpoint);
      endpointPreview = `${u.hostname} (${sub.endpoint.slice(-8)})`;
    }
  } catch {
    // Ignore
  }

  let serverAvailable = Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);
  try {
    const res = await fetchWebPushWithAuth('GET', undefined, 8000);
    if (res.ok) {
      const data = (await res.json()) as { supported?: boolean; publicKey?: string };
      serverAvailable = Boolean(data.supported && data.publicKey);
    }
  } catch {
    // Static hosting without API backend
  }

  return {
    supportedNow: true,
    requiresHomeScreenInstall: false,
    permission: Notification.permission,
    subscribed,
    endpointPreview,
    serverAvailable,
  };
}

/**
 * Subscribes the iOS 16.4+ Standalone WebApp (or desktop/Android browser) to Apple Push Notification Service
 * via RFC 8292 VAPID and sends an optional welcome push to verify Lock Screen delivery.
 */
export async function subscribeIOSWebPush(
  locale: AppLocale = 'ar'
): Promise<{ ok: boolean; message: string }> {
  const env = detectIOSSafariEnvironment();
  const L = (ar: string, fr: string, en: string) =>
    locale === 'fr' ? fr : locale === 'en' ? en : ar;

  if (!env.supportsWebPushNow) {
    if (env.supportsWebPushAfterInstall) {
      return {
        ok: false,
        message: L(
          'يشترط نظام iOS إضافة «مِشكاة» إلى الشاشة الرئيسية أولاً لتفعيل إشعارات Apple Push.',
          'iOS exige d’abord « Sur l’écran d’accueil » depuis Safari pour activer Web Push.',
          'iOS requires adding Mishkah to your Home Screen in Safari first to unlock Web Push.'
        ),
      };
    }
    return {
      ok: false,
      message: L(
        'هذا المتصفح لا يدعم بروتوكول Web Push.',
        'Ce navigateur ne prend pas en charge Web Push.',
        'Web Push is not supported in this browser.'
      ),
    };
  }

  let publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
  try {
    const keyRes = await fetchWebPushWithAuth('GET', undefined, 8000);
    if (keyRes.ok) {
      const json = (await keyRes.json()) as { publicKey?: string };
      if (json.publicKey) publicKey = json.publicKey;
    }
  } catch {
    // Offline or static host
  }

  if (!publicKey) {
    return {
      ok: false,
      message: L(
        'خادم مفاتيح VAPID غير متصل حالياً — استخدم مزامنة تقويم آبل الذكية (.ics) أدناه لتنبيهات نظام iOS المضمونة ١٠٠٪.',
        'Serveur VAPID indisponible — utilisez la synchronisation Calendrier Apple (.ics) ci-dessous.',
        'VAPID push server unavailable — use Apple Calendar Smart Sync (.ics) below for 100% reliable iOS alerts.'
      ),
    };
  }

  let perm = Notification.permission;
  if (perm === 'default') {
    perm = await Notification.requestPermission();
  }
  if (perm !== 'granted') {
    return {
      ok: false,
      message: L(
        'لم يتم منح إذن الإشعارات — يرجى تفعيل الإشعارات لتطبيق مِشكاة من إعدادات iOS.',
        'Permission refusée — activez les notifications pour Mishkah dans les Réglages iOS.',
        'Notification permission denied — please enable notifications for Mishkah in iOS Settings.'
      ),
    };
  }

  try {
    const reg =
      (await navigator.serviceWorker.getRegistration()) ||
      (await navigator.serviceWorker.register('/sw.js'));
    await navigator.serviceWorker.ready;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToUint8Array(publicKey),
      });
    }

    const subJson = sub.toJSON();
    await setSetting(IOS_PUSH_SUB_SETTING_KEY, subJson);

    const verifyRes = await fetchWebPushWithAuth('POST', {
      action: 'subscribe',
      subscription: subJson,
      locale,
      sendWelcome: true,
    });

    if (!verifyRes.ok) {
      return {
        ok: false,
        message: L(
          `تم إنشاء الاشتراك محلياً لكن الخادم رفض التسجيل (رمز ${verifyRes.status}). تحقق من الجلسة أو حاول لاحقاً.`,
          `Abonnement créé localement mais rejeté par le serveur (code ${verifyRes.status}).`,
          `Push subscription created locally, but the server rejected registration (HTTP ${verifyRes.status}).`
        ),
      };
    }

    return {
      ok: true,
      message: L(
        'تم ربط مِشكاة بخدمة Apple Push بنجاح وإرسال إشعار الترحيب لشاشة القفل ✓',
        'Connecté à Apple Push avec succès — notification envoyée sur l’écran verrouillé ✓',
        'Connected to Apple Push — welcome alert dispatched to your Lock Screen ✓'
      ),
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : '';
    return {
      ok: false,
      message: L(
        `تعذر إتمام اشتراك الدفع (${errMsg || 'تحقق من الاتصال'}).`,
        `Échec de l’abonnement Push (${errMsg || 'vérifiez le réseau'}).`,
        `Could not complete Web Push subscription (${errMsg || 'check network'}).`
      ),
    };
  }
}

export async function unsubscribeIOSWebPush(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe();
      await fetchWebPushWithAuth('POST', { action: 'unsubscribe', endpoint }).catch(() => {});
    }
    await setSetting(IOS_PUSH_SUB_SETTING_KEY, null);
    return true;
  } catch {
    return false;
  }
}

export async function sendTestIOSWebPush(params: {
  locale: AppLocale;
  cityName: string;
  nextPrayerName: string;
  nextPrayerTime: string;
}): Promise<{ ok: boolean; message: string }> {
  const L = (ar: string, fr: string, en: string) =>
    params.locale === 'fr' ? fr : params.locale === 'en' ? en : ar;

  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) {
      return {
        ok: false,
        message: L(
          'يرجى تفعيل اشتراك إشعارات iOS Push أولاً.',
          'Veuillez d’abord activer l’abonnement Push iOS.',
          'Please enable iOS Web Push subscription first.'
        ),
      };
    }

    const res = await fetchWebPushWithAuth('POST', {
      action: 'test',
      subscription: sub.toJSON(),
      locale: params.locale,
      cityName: params.cityName,
      nextPrayerName: params.nextPrayerName,
      nextPrayerTime: params.nextPrayerTime,
    });

    if (res.ok) {
      return {
        ok: true,
        message: L(
          'تم إرسال الإشعار الفوري إلى خدمة Apple Push — اقفل الشاشة أو انظر لمركز الإشعارات ✓',
          'Notification envoyée via Apple Push — vérifiez votre écran verrouillé ✓',
          'Test push delivered via Apple Push — check your Lock Screen / Notification Center ✓'
        ),
      };
    }

    return {
      ok: false,
      message: L(
        'تعذر الوصول لبوابة الإرسال السحابية حالياً.',
        'Passerelle Push temporairement indisponible.',
        'Push relay temporarily unreachable.'
      ),
    };
  } catch {
    return {
      ok: false,
      message: L(
        'تعذر إرسال الإشعار التجريبي — تأكد من الاتصال بالإنترنت.',
        'Échec du test Push — vérifiez votre connexion.',
        'Failed to send test push — check internet connection.'
      ),
    };
  }
}

/**
 * Syncs the upcoming 48h prayer alerts to `/api/web-push` whenever an active Web Push subscription exists.
 */
export async function syncIOSWebPushWindowIfSubscribed(
  alerts: Array<{
    id: string;
    fireAtEpochMs: number;
    title: string;
    body: string;
    category?: string;
    prayerKey?: string;
    url?: string;
  }>,
  locale: AppLocale = 'ar'
): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const saved = await getSetting<unknown>(IOS_PUSH_SUB_SETTING_KEY, null);
    if (!saved) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;

    await fetchWebPushWithAuth('POST', {
      action: 'schedule-window',
      subscription: sub.toJSON(),
      locale,
      alerts: alerts.slice(0, 36),
    });
  } catch {
    // Silent best-effort sync
  }
}

function formatICSDateUTC(epochMs: number): string {
  const d = new Date(epochMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function escapeICSText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Generates an RFC 5545 `.ics` calendar file tailored for Apple Calendar (iPhone, iPad, Mac & Apple Watch)
 * with exact astronomical prayer times and native `VALARM` triggers that fire 100% offline!
 */
export function generateAppleCalendarPrayerICS(
  schedule: PrayerScheduleSnapshot,
  options: AppleCalendarSyncOptions
): { icsContent: string; eventCount: number } {
  const {
    days,
    preAlertMinutes,
    includeSunrise,
    includeLastThird,
    includeFridayKahf,
    includeSunnahFasting = false,
    includeAdhkarWindows = false,
    locale,
    hijriOffsetDays = 0,
  } = options;

  const L = (ar: string, fr: string, en: string) =>
    locale === 'fr' ? fr : locale === 'en' ? en : ar;

  const rows = generateMonthlyPrayerSchedule(
    schedule.coordinates.latitude,
    schedule.coordinates.longitude,
    schedule.method,
    schedule.madhab,
    new Date(),
    {
      timeZone: schedule.coordinates.timeZone,
      highLatitudeRule: schedule.highLatitudeRule,
      adjustments: schedule.adjustments,
      precisionConfig: schedule.precisionConfig,
      altitudeMeters: schedule.coordinates.altitudeMeters,
      hijriOffsetDays,
      days,
    }
  );

  const originUrl =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : process.env.NEXT_PUBLIC_WEB_APP_URL || 'https://mishkah.app';

  const nowStamp = formatICSDateUTC(Date.now());
  const cityLabel = schedule.coordinates.cityAr;
  const calTitle = L(
    `مواقيت الصلاة — مِشكاة (${cityLabel})`,
    `Horaires de Prière — Mishkah (${cityLabel})`,
    `Mishkah Prayer Times (${cityLabel})`
  );

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mishkah Spiritual Companion//iOS Safari Calendar v6.1//AR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeICSText(calTitle)}`,
    'X-APPLE-CALENDAR-COLOR:#E6B980',
  ];

  let eventCount = 0;

  const prayerSpecs: Array<{
    key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
    emoji: string;
    durationMin: number;
  }> = [
    { key: 'fajr', emoji: '🌅', durationMin: 20 },
    ...(includeSunrise ? [{ key: 'sunrise' as const, emoji: '☀️', durationMin: 10 }] : []),
    { key: 'dhuhr', emoji: '🕌', durationMin: 20 },
    { key: 'asr', emoji: '🌤️', durationMin: 20 },
    { key: 'maghrib', emoji: '🌇', durationMin: 20 },
    { key: 'isha', emoji: '🌌', durationMin: 20 },
  ];

  for (const row of rows) {
    const hijriStr =
      row.hijriDay && row.hijriMonth && row.hijriYear
        ? `${row.hijriDay} ${HIJRI_MONTHS_AR[row.hijriMonth - 1] || ''} ${row.hijriYear} هـ`
        : '';

    for (const p of prayerSpecs) {
      const startMs = row[p.key];
      if (!Number.isFinite(startMs) || startMs < Date.now() - 15 * 60_000) continue;
      const endMs = startMs + p.durationMin * 60_000;
      const pName = getLocalizedPrayerName(p.key, locale);
      const clockStr = formatClockAr(new Date(startMs), schedule.coordinates.timeZone);

      const summary =
        p.key === 'sunrise'
          ? `${p.emoji} ${pName} · ${cityLabel}`
          : L(
              `${p.emoji} صلاة ${pName} (${clockStr})`,
              `${p.emoji} Prière ${pName} (${clockStr})`,
              `${p.emoji} ${pName} Prayer (${clockStr})`
            );

      const desc = L(
        `حان وقت ${pName} في ${cityLabel}${hijriStr ? ` — ${hijriStr}` : ''}. افتح مِشكاة لتسجيل الصلاة والأذكار.`,
        `Heure de ${pName} à ${cityLabel}. Ouvrez Mishkah pour les Athkar et le suivi.`,
        `Time for ${pName} in ${cityLabel}. Open Mishkah for Athkar & prayer log.`
      );

      const deepUrl =
        p.key === 'sunrise'
          ? `${originUrl}/?sheet=worship`
          : `${originUrl}/?action=mark-prayed&prayer=${p.key}`;

      lines.push(
        'BEGIN:VEVENT',
        `UID:mishkah-${row.dateKey}-${p.key}-${Math.round(schedule.coordinates.latitude * 100)}@mishkah.app`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART:${formatICSDateUTC(startMs)}`,
        `DTEND:${formatICSDateUTC(endMs)}`,
        `SUMMARY:${escapeICSText(summary)}`,
        `DESCRIPTION:${escapeICSText(desc)}`,
        `LOCATION:${escapeICSText(cityLabel)}`,
        `URL:${deepUrl}`,
        'TRANSP:TRANSPARENT'
      );

      // Exact-time native iOS/watchOS alarm
      lines.push(
        'BEGIN:VALARM',
        'TRIGGER:PT0S',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeICSText(summary)}`,
        'END:VALARM'
      );

      // Pre-prayer preparation alarm if enabled (for the 5 obligatory prayers)
      if (preAlertMinutes > 0 && p.key !== 'sunrise') {
        const prepText = L(
          `بقيت ${preAlertMinutes} دقائق على صلاة ${pName}`,
          `${pName} dans ${preAlertMinutes} min`,
          `${pName} in ${preAlertMinutes} min`
        );
        lines.push(
          'BEGIN:VALARM',
          `TRIGGER:-PT${preAlertMinutes}M`,
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeICSText(prepText)}`,
          'END:VALARM'
        );
      }

      lines.push('END:VEVENT');
      eventCount++;
    }

    // Optional Last Third of the Night (Tahajjud / Suhoor spiritual window)
    if (includeLastThird && Number.isFinite(row.lastThird) && row.lastThird > Date.now()) {
      const ltSummary = L(
        '✨ الثلث الأخير من الليل · قيام وسحر',
        '✨ Dernier tiers de la nuit · Qiyâm',
        '✨ Last Third of the Night · Tahajjud'
      );
      lines.push(
        'BEGIN:VEVENT',
        `UID:mishkah-${row.dateKey}-lastthird@mishkah.app`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART:${formatICSDateUTC(row.lastThird)}`,
        `DTEND:${formatICSDateUTC(row.lastThird + 15 * 60_000)}`,
        `SUMMARY:${escapeICSText(ltSummary)}`,
        `URL:${originUrl}/?sheet=night`,
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM',
        'TRIGGER:PT0S',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeICSText(ltSummary)}`,
        'END:VALARM',
        'END:VEVENT'
      );
      eventCount++;
    }

    // Optional Friday Surah Al-Kahf reminder (1h before Jumu'ah / Dhuhr on Fridays)
    // Use row.weekday (computed in the city's timezone) instead of device-local getDay()
    const cityWeekday = row.weekday;
    if (includeFridayKahf && cityWeekday === 5 && Number.isFinite(row.dhuhr)) {
      const kahfMs = row.dhuhr - 60 * 60_000;
      if (kahfMs > Date.now()) {
        const kahfSummary = L(
          '📖 نور الجمعة · قراءة سورة الكهف والصلاة على النبي ﷺ',
          '📖 Vendredi · Sourate Al-Kahf & Salât sur le Prophète ﷺ',
          '📖 Jumu’ah Light · Read Surah Al-Kahf'
        );
        lines.push(
          'BEGIN:VEVENT',
          `UID:mishkah-${row.dateKey}-kahf@mishkah.app`,
          `DTSTAMP:${nowStamp}`,
          `DTSTART:${formatICSDateUTC(kahfMs)}`,
          `DTEND:${formatICSDateUTC(kahfMs + 25 * 60_000)}`,
          `SUMMARY:${escapeICSText(kahfSummary)}`,
          `URL:${originUrl}/?sheet=quran&surah=18`,
          'TRANSP:TRANSPARENT',
          'BEGIN:VALARM',
          'TRIGGER:PT0S',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeICSText(kahfSummary)}`,
          'END:VALARM',
          'END:VEVENT'
        );
        eventCount++;
      }
    }

    // Optional Monday & Thursday Sunnah Fasting Suhoor reminder (45 min before Fajr)
    // Strictly exclude Eid al-Fitr (10/1), Eid al-Adha & Tashreeq (12/10..13), and Ramadan (9/*)
    const isForbiddenOrRamadan =
      row.hijriMonth === 9 ||
      (row.hijriMonth === 10 && row.hijriDay === 1) ||
      (row.hijriMonth === 12 &&
        typeof row.hijriDay === 'number' &&
        row.hijriDay >= 10 &&
        row.hijriDay <= 13);
    if (
      includeSunnahFasting &&
      !isForbiddenOrRamadan &&
      (cityWeekday === 1 || cityWeekday === 4) &&
      Number.isFinite(row.fajr)
    ) {
      const suhoorMs = row.fajr - 45 * 60_000;
      if (suhoorMs > Date.now()) {
        const fastSummary = L(
          '🌙 سحور صيام السنة (الاثنين والخميس) · مِشكاة',
          '🌙 Suhoor Jeûne Sunnah (Lundi/Jeudi)',
          '🌙 Sunnah Fasting Suhoor (Mon/Thu)'
        );
        lines.push(
          'BEGIN:VEVENT',
          `UID:mishkah-${row.dateKey}-sunnahfast@mishkah.app`,
          `DTSTAMP:${nowStamp}`,
          `DTSTART:${formatICSDateUTC(suhoorMs)}`,
          `DTEND:${formatICSDateUTC(suhoorMs + 20 * 60_000)}`,
          `SUMMARY:${escapeICSText(fastSummary)}`,
          `URL:${originUrl}/?sheet=worship`,
          'TRANSP:TRANSPARENT',
          'BEGIN:VALARM',
          'TRIGGER:PT0S',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeICSText(fastSummary)}`,
          'END:VALARM',
          'END:VEVENT'
        );
        eventCount++;
      }
    }

    // Optional Morning & Evening Adhkar Windows (15m after Fajr & 20m after Asr)
    if (includeAdhkarWindows) {
      const morningMs = row.fajr + 15 * 60_000;
      if (Number.isFinite(morningMs) && morningMs > Date.now()) {
        const mSum = L('🌤️ أذكار الصباح · حصن يومك', '🌤️ Adhkar du matin', '🌤️ Morning Adhkar');
        lines.push(
          'BEGIN:VEVENT',
          `UID:mishkah-${row.dateKey}-adhkarmorn@mishkah.app`,
          `DTSTAMP:${nowStamp}`,
          `DTSTART:${formatICSDateUTC(morningMs)}`,
          `DTEND:${formatICSDateUTC(morningMs + 15 * 60_000)}`,
          `SUMMARY:${escapeICSText(mSum)}`,
          `URL:${originUrl}/?sheet=khatmah&athkar=morning`,
          'TRANSP:TRANSPARENT',
          'BEGIN:VALARM',
          'TRIGGER:PT0S',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeICSText(mSum)}`,
          'END:VALARM',
          'END:VEVENT'
        );
        eventCount++;
      }
      const eveningMs = row.asr + 20 * 60_000;
      if (Number.isFinite(eveningMs) && eveningMs > Date.now()) {
        const eSum = L('🌆 أذكار المساء · سكينة ليلتك', '🌆 Adhkar du soir', '🌆 Evening Adhkar');
        lines.push(
          'BEGIN:VEVENT',
          `UID:mishkah-${row.dateKey}-adhkareve@mishkah.app`,
          `DTSTAMP:${nowStamp}`,
          `DTSTART:${formatICSDateUTC(eveningMs)}`,
          `DTEND:${formatICSDateUTC(eveningMs + 15 * 60_000)}`,
          `SUMMARY:${escapeICSText(eSum)}`,
          `URL:${originUrl}/?sheet=khatmah&athkar=evening`,
          'TRANSP:TRANSPARENT',
          'BEGIN:VALARM',
          'TRIGGER:PT0S',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeICSText(eSum)}`,
          'END:VALARM',
          'END:VEVENT'
        );
        eventCount++;
      }
    }
  }

  lines.push('END:VCALENDAR');
  return {
    icsContent: lines.join('\r\n') + '\r\n',
    eventCount,
  };
}

/**
 * Opens the generated `.ics` directly in iOS Apple Calendar ("Add All Events" native sheet)
 * on Safari/iPhone/iPad, or downloads cleanly on desktop browsers.
 */
export function openAppleCalendarPrayerSync(
  schedule: PrayerScheduleSnapshot,
  options: AppleCalendarSyncOptions
): { eventCount: number } {
  const { icsContent, eventCount } = generateAppleCalendarPrayerICS(schedule, options);
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { eventCount };
  }

  const env = detectIOSSafariEnvironment();
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);

  if (env.isIOS) {
    // Prefer native iOS Share Sheet inside Standalone PWA (blob anchor downloads often stall in standalone WebKit)
    if (env.isStandalone && env.supportsFileShare) {
      try {
        const icsFile = new File([icsContent], `mishkah-prayers-${options.days}d.ics`, {
          type: 'text/calendar;charset=utf-8',
        });
        if (navigator.canShare?.({ files: [icsFile] })) {
          void navigator
            .share({
              files: [icsFile],
              title: `Mishkah Prayer Times (${options.days}d)`,
            })
            .catch(() => {});
          window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15_000);
          return { eventCount };
        }
      } catch {
        // Fall through to direct anchor import below
      }
    }
    // Navigating to a text/calendar Blob URL in iOS Safari opens Apple Calendar's native import sheet directly!
    const a = document.createElement('a');
    a.href = blobUrl;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15_000);
    return { eventCount };
  }

  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = `mishkah-prayers-${options.days}d.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 3_000);
  return { eventCount };
}

/**
 * Initializes iOS-exclusive WebKit runtime polish:
 * - Applies `ios-device`, `ios-ipad`, and `ios-standalone` classes for Liquid Glass specular rim & spring styling.
 * - Tracks `window.visualViewport` so iOS virtual keyboards never clip AI/Search modal inputs.
 * - Injects pixel-accurate Retina `apple-touch-startup-image` and requests Safari ITP storage persistence.
 */
export function initIOSSafariEnhancements(): IOSSafariEnvironment {
  const env = detectIOSSafariEnvironment();
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return env;
  }

  if (env.isIOS) {
    const root = document.documentElement;
    root.classList.add('ios-device');
    if (env.isIPad) root.classList.add('ios-ipad');
    if (env.isStandalone) root.classList.add('ios-standalone');
  }

  if (!iosEnhancementsInitialized && env.isIOS) {
    iosEnhancementsInitialized = true;
    // Static pre-rendered apple-touch-startup-image PNGs are already declared in layout.tsx;
    // skipping synchronous Retina canvas.toDataURL() saves 150-500ms & 14-44MB RAM on iOS boot!
    void ensureIOSSafariStoragePersistence();

    const vv = window.visualViewport;
    if (vv) {
      const syncKeyboardOffset = () => {
        const kbHeight = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
        document.documentElement.style.setProperty('--ios-kb-offset', `${kbHeight}px`);
      };
      vv.addEventListener('resize', syncKeyboardOffset, { passive: true });
      vv.addEventListener('scroll', syncKeyboardOffset, { passive: true });
    }

    // Sync native Swift Safe-Area insets into CSS variables when running inside Capacitor iOS
    window.addEventListener('mishkah-ios-safe-insets', (ev) => {
      const detail = (ev as CustomEvent<{ top?: number; right?: number; bottom?: number; left?: number }>).detail;
      if (!detail) return;
      const rootStyle = document.documentElement.style;
      if (typeof detail.top === 'number') rootStyle.setProperty('--safe-area-inset-top', `${detail.top}px`);
      if (typeof detail.right === 'number') rootStyle.setProperty('--safe-area-inset-right', `${detail.right}px`);
      if (typeof detail.bottom === 'number') rootStyle.setProperty('--safe-area-inset-bottom', `${detail.bottom}px`);
      if (typeof detail.left === 'number') rootStyle.setProperty('--safe-area-inset-left', `${detail.left}px`);
    });

    // Interactive edge-swipe back gesture for iOS Safari / Standalone PWA (mirrors native UIScreenEdgePanGestureRecognizer)
    let edgeStartX = 0;
    let edgeStartY = 0;
    let edgeTracking = false;
    window.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) return;
        const touch = e.touches[0];
        const isRTL = document.documentElement.dir === 'rtl';
        const vw = window.innerWidth;
        const nearLeadingEdge = isRTL ? touch.clientX >= vw - 26 : touch.clientX <= 26;
        if (nearLeadingEdge) {
          edgeTracking = true;
          edgeStartX = touch.clientX;
          edgeStartY = touch.clientY;
        } else {
          edgeTracking = false;
        }
      },
      { passive: true }
    );
    window.addEventListener(
      'touchend',
      (e) => {
        if (!edgeTracking || e.changedTouches.length === 0) return;
        edgeTracking = false;
        const touch = e.changedTouches[0];
        const isRTL = document.documentElement.dir === 'rtl';
        const dx = isRTL ? edgeStartX - touch.clientX : touch.clientX - edgeStartX;
        const dy = Math.abs(touch.clientY - edgeStartY);
        if (dx > 68 && dy < 80) {
          window.dispatchEvent(new CustomEvent('mishkah-ios-edge-back'));
        }
      },
      { passive: true }
    );
  }

  return env;
}

export interface IOSAutomationRecipe {
  id: string;
  badge: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  descAr: string;
  descFr: string;
  descEn: string;
  path: string;
}

export const IOS_AUTOMATION_RECIPES: IOSAutomationRecipe[] = [
  {
    id: 'action-resume-quran',
    badge: 'Action Button',
    titleAr: 'استئناف التلاوة من آخر آية فوراً',
    titleFr: 'Reprendre la récitation Coran',
    titleEn: 'Instant Resume Last Quran Ayah',
    descAr: 'اربطه بزر الإجراءات الجانبي (Action Button) في iPhone 15/16/17 Pro لبدء التلاوة بضغطة واحدة.',
    descFr: 'Associez-le au Bouton Action iPhone pour reprendre la lecture audio instantanément.',
    descEn: 'Bind to iPhone Action Button or CarPlay Shortcut to resume Quran audio immediately.',
    path: '/?action=play-last-ayah',
  },
  {
    id: 'backtap-tasbih',
    badge: 'Back Tap ×2',
    titleAr: 'مسبحة اللمس السريعة (الضغط الخلفي)',
    titleFr: 'Tasbih rapide (Toucher le dos ×2)',
    titleEn: 'Quick Tactile Tasbih (Back Tap ×2)',
    descAr: 'الإعدادات ← تسهيلات الاستخدام ← اللمس ← الضغط من الخلف (مرتين) لتسبيحة فورية بنبضة Taptic.',
    descFr: 'Réglages → Accessibilité → Toucher → Toucher le dos (2 fois) pour le Tasbih.',
    descEn: 'Settings → Accessibility → Touch → Back Tap (Double Tap) to open & count Tasbih.',
    path: '/?action=tasbih-tap',
  },
  {
    id: 'mag-standby',
    badge: 'MagSafe StandBy',
    titleAr: 'ساعة الاستعداد الليلي (StandBy الطيف الأحمر)',
    titleFr: 'Horloge de chevet StandBy Rouge',
    titleEn: 'MagSafe Nightstand StandBy Clock',
    descAr: 'شغّله تلقائياً عند توصيل الشاحن ليلاً لعرض العد التنازلي للفجر بالطيف الأحمر المريح للعين.',
    descFr: 'Activez automatiquement au branchement MagSafe la nuit avec spectre rouge.',
    descEn: 'Auto-open via Charger Connected automation for red-spectrum Fajr countdown.',
    path: '/?sheet=standby',
  },
  {
    id: 'sleep-mulk',
    badge: 'Sleep Focus',
    titleAr: 'سورة الملك قبل النوم (أتمتة النوم)',
    titleFr: 'Sourate Al-Mulk avant de dormir',
    titleEn: 'Surah Al-Mulk at Bedtime Focus',
    descAr: 'اربطه ببدء وضع تركيز «النوم» في iOS لفتح سورة الملك مباشرة كل ليلة.',
    descFr: 'Déclenchez à l’activation du mode Repos / Sommeil iOS chaque soir.',
    descEn: 'Trigger automatically when iOS Sleep / Wind Down Focus starts.',
    path: '/?sheet=quran&surah=67',
  },
  {
    id: 'jumuah-kahf',
    badge: 'Friday 10:30',
    titleAr: 'نور الجمعة — سورة الكهف',
    titleFr: 'Vendredi — Sourate Al-Kahf',
    titleEn: 'Friday — Surah Al-Kahf',
    descAr: 'أتمتة أسبوعية صباح كل جمعة لفتح سورة الكهف بالرسم العثماني والتجويد الملون.',
    descFr: 'Automatisation hebdomadaire chaque vendredi matin.',
    descEn: 'Weekly Friday morning automation to open Surah Al-Kahf.',
    path: '/?sheet=quran&surah=18',
  },
  {
    id: 'khushu-ambient',
    badge: 'Prayer Focus',
    titleAr: 'نسيم الحرم والسكينة',
    titleFr: 'Ambiance Haramain & Quiétude',
    titleEn: 'Haramain Soundscape Toggle',
    descAr: 'تشغيل أو إيقاف نسيم الحرم الصوتي للخشوع والتدبر بلمسة واحدة.',
    descFr: 'Activer/arrêter l’ambiance sonore spirituelle en un geste.',
    descEn: 'One-tap toggle for the spatial Haramain night breeze soundscape.',
    path: '/?action=toggle-ambient',
  },
  {
    id: 'camera-control-qibla',
    badge: 'Camera Control',
    titleAr: 'عدسة القبلة بالواقع المعزز (زر التحكم بالكاميرا)',
    titleFr: 'Qibla AR via Commande de l’appareil photo',
    titleEn: 'AR Qibla via iPhone Camera Control',
    descAr: 'اربطه باختصار سريع على iPhone 16 / 17 لفتح بوصلة الكعبة والهلال بالواقع المعزز فوراً.',
    descFr: 'Ouvrez la boussole Qibla AR instantanément sur iPhone 16 / 17.',
    descEn: 'Launch true-north AR Qibla & Crescent finder in a split second.',
    path: '/?sheet=qibla',
  },
  {
    id: 'control-center-mosque-quiet',
    badge: 'Control Center',
    titleAr: 'سكون المسجد السريع (مركز التحكم iOS 18/26)',
    titleFr: 'Silence Mosquée (Centre de contrôle iOS 18/26)',
    titleEn: 'Mosque Quiet Toggle (iOS 18/26 Control Center)',
    descAr: 'أضف زر اختصار في مركز التحكم الجديد في iOS 18/26 لتفعيل سكون المسجد لمدة ٢٥ دقيقة قبل التكبير.',
    descFr: 'Ajoutez un bouton dans le Centre de contrôle iOS 18/26 avant la prière.',
    descEn: 'Add a 1-tap Control Center button on iOS 18/26 to arm 25-min Mosque Quiet.',
    path: '/?action=mosque-quiet-25m',
  },
];

/**
 * Generates a self-contained, 100% offline Apple "Scriptable" iOS Widget (`MishkahWidget.js`)
 * pre-populated with 30 days of astronomical prayer times for the user's exact coordinates.
 * Supports iOS Home Screen (Small/Medium) AND Lock Screen (Circular/Rectangular) Widget families!
 */
export function generateIOSScriptableWidgetScript(
  schedule: PrayerScheduleSnapshot,
  locale: AppLocale = 'ar',
  hijriOffsetDays = 0
): string {
  const rows = generateMonthlyPrayerSchedule(
    schedule.coordinates.latitude,
    schedule.coordinates.longitude,
    schedule.method,
    schedule.madhab,
    new Date(),
    {
      timeZone: schedule.coordinates.timeZone,
      highLatitudeRule: schedule.highLatitudeRule,
      adjustments: schedule.adjustments,
      precisionConfig: schedule.precisionConfig,
      altitudeMeters: schedule.coordinates.altitudeMeters,
      hijriOffsetDays,
      days: 30,
    }
  );

  const safeCityComment = String(schedule.coordinates.cityAr || '').replace(/[\r\n]+/g, ' ');
  const expiredLabel =
    locale === 'fr'
      ? 'Renouveler dans Mishkah'
      : locale === 'en'
        ? 'Refresh in Mishkah'
        : 'حدّث الويدجت من مِشكاة';

  const originUrl =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://mishkah.app';

  const compactDays = rows.map((r) => ({
    d: r.dateKey,
    h:
      r.hijriDay && r.hijriMonth
        ? `${r.hijriDay} ${HIJRI_MONTHS_AR[r.hijriMonth - 1] || ''}`
        : '',
    p: [r.fajr, r.dhuhr, r.asr, r.maghrib, r.isha],
  }));

  const names =
    locale === 'fr'
      ? ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']
      : locale === 'en'
        ? ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']
        : ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'];

  return `// Variables used by Scriptable.
// icon-color: deep-purple; icon-glyph: moon;
// Mishkah v7.1 Native iOS Home & Lock Screen Offline Prayer Widget (${safeCityComment})

const CITY = ${JSON.stringify(schedule.coordinates.cityAr)};
const TZ = ${JSON.stringify(schedule.coordinates.timeZone || '')};
const APP_URL = ${JSON.stringify(originUrl)};
const NAMES = ${JSON.stringify(names)};
const EXPIRED_LABEL = ${JSON.stringify(expiredLabel)};
const DAYS = ${JSON.stringify(compactDays)};

function fmtHm(ms) {
  const opts = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  if (TZ) opts.timeZone = TZ;
  try {
    return new Date(ms).toLocaleTimeString([], opts);
  } catch {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  }
}

const now = Date.now();
let found = false;
let nextName = EXPIRED_LABEL;
let nextMs = now + 3600000;
let hijriLabel = DAYS[0] ? DAYS[0].h : '';
let todayRow = DAYS[0];

outer: for (const row of DAYS) {
  for (let i = 0; i < 5; i++) {
    if (row.p[i] > now) {
      found = true;
      nextName = NAMES[i];
      nextMs = row.p[i];
      hijriLabel = row.h;
      todayRow = row;
      break outer;
    }
  }
}

const w = new ListWidget();
w.url = APP_URL + "/?sheet=none";
w.refreshAfterDate = new Date(Math.min(now + 15 * 60000, nextMs + 5000));

const grad = new LinearGradient();
grad.locations = [0, 1];
grad.colors = [new Color("#091326"), new Color("#04060d")];
w.backgroundGradient = grad;

const family = config.widgetFamily || "medium";

if (family === "accessoryCircular") {
  w.addAccessoryWidgetBackground = true;
  const st = w.addStack();
  st.layoutVertically();
  st.centerAlignContent();
  const t1 = st.addText(nextName);
  t1.font = Font.boldSystemFont(11);
  const t2 = st.addText(fmtHm(nextMs));
  t2.font = Font.boldMonospacedSystemFont(12);
} else if (family === "accessoryRectangular") {
  const title = w.addText("🌙 " + nextName + " · " + fmtHm(nextMs));
  title.font = Font.boldSystemFont(14);
  const cd = w.addDate(new Date(nextMs));
  cd.applyTimerStyle();
  cd.font = Font.boldMonospacedSystemFont(13);
  const sub = w.addText(CITY + (hijriLabel ? " · " + hijriLabel : ""));
  sub.font = Font.systemFont(11);
  sub.textOpacity = 0.75;
} else {
  w.setPadding(14, 16, 14, 16);
  const head = w.addStack();
  const cTxt = head.addText("مِشكاة · " + CITY);
  cTxt.font = Font.boldSystemFont(12);
  cTxt.textColor = new Color("#FDE68A");
  head.addSpacer();
  if (hijriLabel) {
    const hTxt = head.addText(hijriLabel);
    hTxt.font = Font.systemFont(11);
    hTxt.textColor = new Color("#FFFFFF", 0.7);
  }
  w.addSpacer();

  const mid = w.addStack();
  mid.bottomAlignContent();
  const left = mid.addStack();
  left.layoutVertically();
  const pLbl = left.addText(nextName);
  pLbl.font = Font.boldSystemFont(22);
  pLbl.textColor = Color.white();
  const pClock = left.addText(fmtHm(nextMs));
  pClock.font = Font.boldMonospacedSystemFont(15);
  pClock.textColor = new Color("#FDE68A");

  mid.addSpacer();
  const timer = mid.addDate(new Date(nextMs));
  timer.applyTimerStyle();
  timer.font = Font.boldMonospacedSystemFont(18);
  timer.textColor = new Color("#6EE7B7");

  if (family !== "small" && todayRow) {
    w.addSpacer(8);
    const rowSt = w.addStack();
    for (let i = 0; i < 5; i++) {
      const col = rowSt.addStack();
      col.layoutVertically();
      col.centerAlignContent();
      const nT = col.addText(NAMES[i]);
      nT.font = Font.systemFont(9);
      nT.textColor = new Color("#FFFFFF", 0.65);
      const vT = col.addText(fmtHm(todayRow.p[i]));
      vT.font = Font.boldMonospacedSystemFont(10);
      vT.textColor = NAMES[i] === nextName ? new Color("#FDE68A") : Color.white();
      if (i < 4) rowSt.addSpacer();
    }
  }
}

if (config.runsInWidget) {
  Script.setWidget(w);
} else {
  await w.presentMedium();
}
Script.complete();
`;
}

// ============================================================================
// Live Floating Dynamic Island / Picture-in-Picture Companion (Safari & PWA)
// ============================================================================

export interface IOSFloatingIslandTelemetry {
  city: string;
  hijri: string;
  headingLabel: string;
  prayerName: string;
  prayerClock: string;
  targetEpochMs: number;
  progressRatio: number;
  tasbihCount: number;
  statusSubline?: string;
}

type WebKitHTMLVideoElement = HTMLVideoElement & {
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  webkitSetPresentationMode?: (mode: 'inline' | 'picture-in-picture') => void;
  webkitPresentationMode?: string;
};

let pipCanvas: HTMLCanvasElement | null = null;
let pipVideo: WebKitHTMLVideoElement | null = null;
let pipTimer: number | null = null;
let pipActive = false;
let latestPipTelemetry: IOSFloatingIslandTelemetry = {
  city: 'مكة المكرمة',
  hijri: '',
  headingLabel: 'الصلاة القادمة',
  prayerName: 'المغرب',
  prayerClock: '18:15',
  targetEpochMs: Date.now() + 3600_000,
  progressRatio: 0.5,
  tasbihCount: 0,
};
const pipListeners = new Set<() => void>();

function notifyPipListeners() {
  pipListeners.forEach((fn) => fn());
}

export function subscribeIOSFloatingIsland(listener: () => void): () => void {
  pipListeners.add(listener);
  return () => pipListeners.delete(listener);
}

export function isIOSFloatingIslandActive(): boolean {
  return pipActive;
}

export function supportsIOSFloatingPiP(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const probe = document.createElement('video') as WebKitHTMLVideoElement;
  const hasCapture =
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function';
  if (!hasCapture) return false;
  if (typeof probe.webkitSupportsPresentationMode === 'function') {
    try {
      return Boolean(probe.webkitSupportsPresentationMode('picture-in-picture'));
    } catch {
      // Fall through
    }
  }
  return Boolean(document.pictureInPictureEnabled && typeof probe.requestPictureInPicture === 'function');
}

function formatPipCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawFloatingIslandFrame() {
  if (!pipCanvas) return;
  const ctx = pipCanvas.getContext('2d');
  if (!ctx) return;

  const w = pipCanvas.width;
  const h = pipCanvas.height;
  const tel = latestPipTelemetry;
  const targetMs = Number.isFinite(tel.targetEpochMs) ? tel.targetEpochMs : Date.now();
  const remMs = Math.max(0, targetMs - Date.now());
  const countdownStr = formatPipCountdown(remMs);
  const rawProg = Number.isFinite(tel.progressRatio) ? tel.progressRatio : 0;
  const prog = Math.max(0.03, Math.min(1, rawProg));

  // Pitch-black OLED Dynamic Island Obsidian Backdrop
  ctx.fillStyle = '#03050a';
  ctx.fillRect(0, 0, w, h);

  // Subtle celestial ambient glow
  const glow = ctx.createRadialGradient(w * 0.8, h * 0.5, 10, w * 0.8, h * 0.5, w * 0.55);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.16)');
  glow.addColorStop(0.55, 'rgba(52, 211, 153, 0.08)');
  glow.addColorStop(1, 'rgba(3, 5, 10, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Specular keyline border matching iOS Dynamic Island
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(8, 8, w - 16, h - 16, 36);
  } else {
    ctx.rect(8, 8, w - 16, h - 16);
  }
  ctx.stroke();

  // Circular Progress Ring on Left
  const ringX = 88;
  const ringY = h / 2;
  const ringR = 52;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.arc(ringX, ringY, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#34D399';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(ringX, ringY, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
  ctx.stroke();

  // Golden Crescent inside ring
  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☾', ringX, ringY - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 16px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`${Math.round(prog * 100)}%`, ringX, ringY + 20);

  // Right-aligned Arabic / Multilingual Telemetry
  ctx.direction = /[\u0600-\u06FF]/.test(`${tel.city}${tel.prayerName}`) ? 'rtl' : 'ltr';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 22px "Cairo", system-ui, -apple-system, sans-serif';
  ctx.fillText(`${tel.city}${tel.hijri ? ` · ${tel.hijri}` : ''}`, w - 34, 48, w - 195);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 38px "Cairo", system-ui, -apple-system, sans-serif';
  ctx.fillText(`${tel.prayerName} · ${tel.prayerClock}`, w - 34, 102, w - 195);

  // Large Live Tabular Countdown
  ctx.fillStyle = '#6EE7B7';
  ctx.font = '800 46px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`-${countdownStr}`, w - 34, 158, w - 195);

  // Bottom Tasbih / Subline Strip
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = '600 19px "Cairo", system-ui, -apple-system, sans-serif';
  const bottomText =
    tel.statusSubline ||
    (tel.tasbihCount > 0 ? `مِشكاة · التسبيح: ${tel.tasbihCount}` : `مِشكاة · ${tel.headingLabel}`);
  ctx.fillText(bottomText, w - 34, 196, w - 195);
}

export function updateIOSFloatingIslandTelemetry(next: IOSFloatingIslandTelemetry): void {
  latestPipTelemetry = next;
  if (pipActive) {
    drawFloatingIslandFrame();
  }
}

function stopPipStreamTracks() {
  if (pipVideo?.srcObject && typeof (pipVideo.srcObject as MediaStream).getTracks === 'function') {
    (pipVideo.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
    pipVideo.srcObject = null;
  }
}

function stopPipTicker() {
  if (pipTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(pipTimer);
    pipTimer = null;
  }
  if (!pipActive) {
    stopPipStreamTracks();
  }
}

export async function toggleIOSFloatingLiveIslandPiP(
  initialTelemetry?: IOSFloatingIslandTelemetry
): Promise<{ active: boolean; supported: boolean }> {
  if (initialTelemetry) {
    latestPipTelemetry = initialTelemetry;
  }
  if (!supportsIOSFloatingPiP()) {
    return { active: false, supported: false };
  }

  try {
    // Toggle OFF if already active
    if (pipActive && pipVideo) {
      if (
        typeof pipVideo.webkitSetPresentationMode === 'function' &&
        pipVideo.webkitPresentationMode === 'picture-in-picture'
      ) {
        pipVideo.webkitSetPresentationMode('inline');
      } else if (document.pictureInPictureElement && typeof document.exitPictureInPicture === 'function') {
        await document.exitPictureInPicture();
      }
      pipActive = false;
      stopPipTicker();
      notifyPipListeners();
      return { active: false, supported: true };
    }

    if (!pipCanvas) {
      pipCanvas = document.createElement('canvas');
      pipCanvas.width = 640;
      pipCanvas.height = 224;
    }
    drawFloatingIslandFrame();

    if (!pipVideo || !document.body.contains(pipVideo)) {
      const v = document.createElement('video') as WebKitHTMLVideoElement;
      v.muted = true;
      v.playsInline = true;
      v.autoplay = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      v.setAttribute('aria-hidden', 'true');
      v.style.cssText =
        'position:fixed;bottom:0;left:0;width:2px;height:2px;opacity:0.001;pointer-events:none;z-index:-1;';
      document.body.appendChild(v);

      v.addEventListener('webkitpresentationmodechanged', () => {
        const nowPip = v.webkitPresentationMode === 'picture-in-picture';
        pipActive = nowPip;
        if (!nowPip) stopPipTicker();
        notifyPipListeners();
      });
      v.addEventListener('enterpictureinpicture', () => {
        pipActive = true;
        notifyPipListeners();
      });
      v.addEventListener('leavepictureinpicture', () => {
        pipActive = false;
        stopPipTicker();
        notifyPipListeners();
      });

      pipVideo = v;
    }

    if (!pipVideo.srcObject) {
      const stream = pipCanvas.captureStream(2);
      pipVideo.srcObject = stream;
    }

    if (typeof pipVideo.webkitSetPresentationMode === 'function') {
      // Preserve synchronous iOS Safari user-gesture activation before awaiting play()
      void pipVideo.play().catch(() => {});
      pipVideo.webkitSetPresentationMode('picture-in-picture');
      pipActive = true;
    } else if (typeof pipVideo.requestPictureInPicture === 'function') {
      if (pipVideo.readyState < 1) {
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          const t = globalThis.setTimeout(done, 1500);
          pipVideo?.addEventListener(
            'loadedmetadata',
            () => {
              globalThis.clearTimeout(t);
              done();
            },
            { once: true }
          );
        });
      }
      await pipVideo.play().catch(() => {});
      await pipVideo.requestPictureInPicture();
      pipActive = true;
    }

    stopPipTicker();
    pipTimer = window.setInterval(drawFloatingIslandFrame, 1000);
    notifyPipListeners();
    return { active: pipActive, supported: true };
  } catch {
    pipActive = false;
    stopPipTicker();
    notifyPipListeners();
    return { active: false, supported: true };
  }
}
