'use client';

import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { triggerIOSSafariHaptic } from '@/lib/iosSafariEngine';

let wakeLockSentinel: WakeLockSentinel | null = null;
let wakeLockDesired = false;
let wakeLockVisBound = false;

function isUserCancelledShare(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = String((err as { name?: unknown }).name || '');
  const message = String((err as { message?: unknown }).message || '');
  return name === 'AbortError' || /cancel|dismiss|abort/i.test(message);
}

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatform(): 'android' | 'ios' | 'web' {
  if (typeof window === 'undefined') return 'web';
  try {
    const platform = Capacitor.getPlatform();
    if (platform === 'android' || platform === 'ios') return platform;
    return 'web';
  } catch {
    return 'web';
  }
}

export function syncNativeSafeAreaInsets(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const bridge = (
      window as unknown as {
        MishkahNativeOS?: { getSafeAreaInsetsJson?: () => string };
      }
    ).MishkahNativeOS;
    const raw = bridge?.getSafeAreaInsetsJson?.();
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<{
      top: number;
      right: number;
      bottom: number;
      left: number;
    }>;
    const rootStyle = document.documentElement.style;
    if (typeof parsed.top === 'number' && Number.isFinite(parsed.top)) {
      rootStyle.setProperty('--safe-area-inset-top', `${parsed.top.toFixed(2)}px`);
    }
    if (typeof parsed.right === 'number' && Number.isFinite(parsed.right)) {
      rootStyle.setProperty('--safe-area-inset-right', `${parsed.right.toFixed(2)}px`);
    }
    if (typeof parsed.bottom === 'number' && Number.isFinite(parsed.bottom)) {
      rootStyle.setProperty('--safe-area-inset-bottom', `${parsed.bottom.toFixed(2)}px`);
    }
    if (typeof parsed.left === 'number' && Number.isFinite(parsed.left)) {
      rootStyle.setProperty('--safe-area-inset-left', `${parsed.left.toFixed(2)}px`);
    }
  } catch {
    // Fallback cleanly to env(safe-area-inset-*)
  }
}

/**
 * Configures translucent dark StatusBar and fades out the native SplashScreen smoothly.
 */
export async function initNativeShell(): Promise<void> {
  if (!isCapacitorNative()) return;

  const platform = getNativePlatform();

  if (typeof document !== 'undefined') {
    document.documentElement.classList.add(
      'capacitor-native',
      `capacitor-${platform}`
    );
  }

  syncNativeSafeAreaInsets();

  try {
    if (platform === 'ios') {
      await StatusBar.setOverlaysWebView({ overlay: true });
    }
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    // WebView or OS version may ignore overlay changes
  }

  try {
    await SplashScreen.hide({ fadeOutDuration: 320 });
  } catch {
    // Safe fallback if splash already dismissed
  }
}

/**
 * Fires native OS haptic engine on Android/iOS, falling back cleanly to navigator.vibrate on Web.
 */
export async function triggerNativeHapticTap(heavy = false): Promise<void> {
  if (typeof window !== 'undefined') {
    const nativeOs = (
      window as unknown as {
        MishkahNativeOS?: { triggerHaptic?: (pattern: string) => void };
      }
    ).MishkahNativeOS;
    if (nativeOs?.triggerHaptic) {
      try {
        nativeOs.triggerHaptic(heavy ? 'heavy' : 'tick');
        return;
      } catch {
        // Fallback below
      }
    }
  }

  if (isCapacitorNative()) {
    try {
      await Haptics.impact({
        style: heavy ? ImpactStyle.Heavy : ImpactStyle.Light,
      });
      return;
    } catch {
      // Fallback below
    }
  }

  if (triggerIOSSafariHaptic(heavy ? 'heavy' : 'light')) {
    return;
  }

  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(heavy ? 32 : 18);
    } catch {
      // Ignore desktop / unsupported browser
    }
  }
}

/**
 * Celebratory multi-pulse tactile confirmation when finishing 33/100 Tasbih rounds or Khatmah milestones.
 */
export async function triggerNativeMilestoneHaptic(): Promise<void> {
  if (typeof window !== 'undefined') {
    const nativeOs = (
      window as unknown as {
        MishkahNativeOS?: { triggerHaptic?: (pattern: string) => void };
      }
    ).MishkahNativeOS;
    if (nativeOs?.triggerHaptic) {
      try {
        nativeOs.triggerHaptic('milestone');
        return;
      } catch {
        // Fallback below
      }
    }
  }

  if (isCapacitorNative()) {
    try {
      await Haptics.notification({ type: NotificationType.Success });
      return;
    } catch {
      // Fallback below
    }
  }

  if (triggerIOSSafariHaptic('milestone')) {
    return;
  }

  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([22, 48, 38, 48, 60]);
    } catch {
      // Ignore unsupported browsers
    }
  }
}

export function minimizeOrExitNativeApp(): void {
  if (getNativePlatform() === 'android') {
    void App.minimizeApp().catch(() => {
      void App.exitApp().catch(() => {});
    });
  }
}

/**
 * Registers Android hardware back button handling (and mobile browser/PWA popstate back-gesture support)
 * so open Liquid Glass sheets close gracefully instead of abruptly terminating the activity or tab.
 */
export function registerAndroidBackHandler(onBack: () => boolean): () => void {
  if (getNativePlatform() !== 'android') {
    if (typeof window === 'undefined') return () => {};
    const onPopState = () => {
      onBack();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }

  let handle: PluginListenerHandle | null = null;
  let disposed = false;

  void App.addListener('backButton', ({ canGoBack }) => {
    const handled = onBack();
    if (!handled) {
      if (canGoBack && typeof window !== 'undefined') {
        window.history.back();
      } else {
        minimizeOrExitNativeApp();
      }
    }
  })
    .then((listener) => {
      if (disposed) {
        void listener.remove();
      } else {
        handle = listener;
      }
    })
    .catch(() => {});

  return () => {
    disposed = true;
    if (handle) {
      void handle.remove();
    }
  };
}

/**
 * Requests Screen WakeLock during Khushu Focus Mode and Quran reading sessions.
 */
export async function acquireScreenWakeLock(): Promise<boolean> {
  wakeLockDesired = true;
  if (typeof window !== 'undefined') {
    const nativeOs = (
      window as unknown as {
        MishkahNativeOS?: { setKeepScreenOn?: (keepOn: boolean) => void };
      }
    ).MishkahNativeOS;
    if (nativeOs?.setKeepScreenOn) {
      try {
        nativeOs.setKeepScreenOn(true);
      } catch {
        // Ignore
      }
    }
  }
  if (typeof document !== 'undefined' && !wakeLockVisBound) {
    wakeLockVisBound = true;
    document.addEventListener('visibilitychange', () => {
      if (wakeLockDesired && document.visibilityState === 'visible') {
        void acquireScreenWakeLock();
      }
    });
  }
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
    return Boolean(isCapacitorNative());
  }
  try {
    if (wakeLockSentinel && !wakeLockSentinel.released) {
      return true;
    }
    const acquired = await navigator.wakeLock.request('screen');
    if (!wakeLockDesired) {
      // releaseScreenWakeLock() was called while wakeLock.request was in flight
      await acquired.release().catch(() => {});
      return false;
    }
    wakeLockSentinel = acquired;
    wakeLockSentinel.addEventListener('release', () => {
      if (wakeLockSentinel === acquired) {
        wakeLockSentinel = null;
      }
    });
    return true;
  } catch {
    return false;
  }
}

export async function releaseScreenWakeLock(): Promise<void> {
  wakeLockDesired = false;
  if (typeof window !== 'undefined') {
    const nativeOs = (
      window as unknown as {
        MishkahNativeOS?: { setKeepScreenOn?: (keepOn: boolean) => void };
      }
    ).MishkahNativeOS;
    if (nativeOs?.setKeepScreenOn) {
      try {
        nativeOs.setKeepScreenOn(false);
      } catch {
        // Ignore
      }
    }
  }
  if (!wakeLockSentinel) return;
  try {
    if (!wakeLockSentinel.released) {
      await wakeLockSentinel.release();
    }
  } catch {
    // Already released
  } finally {
    wakeLockSentinel = null;
  }
}

function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  const header = commaIdx >= 0 ? dataUrl.slice(0, commaIdx) : '';
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Shares generated PNG calligraphy cards natively via Capacitor Share + Filesystem on Android,
 * Web Share API Level 2 on supported mobile browsers, or triggers a clean PNG download fallback.
 */
export async function shareArtworkDataUrl(options: {
  dataUrl: string;
  fileName: string;
  title: string;
  text: string;
}): Promise<'native' | 'webshare' | 'downloaded' | 'cancelled'> {
  if (isCapacitorNative()) {
    const base64Data = options.dataUrl.includes(',')
      ? options.dataUrl.split(',')[1]
      : options.dataUrl;

    // 1. Direct Android FileProvider + ACTION_SEND image chooser (best compatibility with WhatsApp/Instagram/Telegram)
    try {
      const nativeOs = (
        window as unknown as {
          MishkahNativeOS?: {
            shareImageBase64?: (
              b64: string,
              name: string,
              title: string,
              text: string
            ) => boolean;
          };
        }
      ).MishkahNativeOS;
      if (nativeOs?.shareImageBase64) {
        const ok = nativeOs.shareImageBase64(
          base64Data,
          options.fileName,
          options.title,
          options.text
        );
        if (ok) return 'native';
      }
    } catch {
      // Fallback to Capacitor Filesystem + Share below
    }

    try {
      const writeResult = await Filesystem.writeFile({
        path: options.fileName,
        data: base64Data,
        directory: Directory.Cache,
      });

      await Share.share({
        title: options.title,
        text: options.text,
        files: [writeResult.uri],
        dialogTitle: options.title,
      });
      return 'native';
    } catch (err) {
      if (isUserCancelledShare(err)) return 'cancelled';
      // Fall through to web share / download
    }
  }

  if (typeof navigator !== 'undefined' && 'share' in navigator) {
    try {
      const blob = dataUrlToBlob(options.dataUrl);
      const file = new File([blob], options.fileName, { type: blob.type || 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: options.title,
          text: options.text,
        });
        return 'webshare';
      }
    } catch (err) {
      if (isUserCancelledShare(err)) return 'cancelled';
      // Browser disallowed file share — fall through to download
    }
  }

  if (typeof document !== 'undefined') {
    const link = document.createElement('a');
    link.href = options.dataUrl;
    link.download = options.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
  return 'downloaded';
}

/**
 * Exports JSON / text files reliably across Android Capacitor APK, iOS Safari, and Desktop browsers.
 * Solves the Android WebView limitation where `<a download>` on blob URLs silently fails.
 */
export async function shareOrSaveTextFile(options: {
  content: string;
  fileName: string;
  mimeType?: string;
  title: string;
}): Promise<'native' | 'webshare' | 'downloaded' | 'cancelled'> {
  const mimeType = options.mimeType || 'application/json';

  if (isCapacitorNative()) {
    try {
      const writeResult = await Filesystem.writeFile({
        path: options.fileName,
        data: options.content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });

      await Share.share({
        title: options.title,
        files: [writeResult.uri],
        dialogTitle: options.title,
      });
      return 'native';
    } catch (err) {
      if (isUserCancelledShare(err)) return 'cancelled';
      // Fallback to native MainActivity FileProvider JSON export only for JSON files
      const isJsonFile =
        mimeType.toLowerCase().includes('json') ||
        options.fileName.toLowerCase().endsWith('.json');
      if (isJsonFile) {
        try {
          const nativeOs = (
            window as unknown as {
              MishkahNativeOS?: {
                exportJsonBackup?: (jsonContent: string, fileName: string) => boolean;
              };
            }
          ).MishkahNativeOS;
          if (nativeOs?.exportJsonBackup?.(options.content, options.fileName)) {
            return 'native';
          }
        } catch {
          // Fall through to web share / download
        }
      }
    }
  }

  if (typeof navigator !== 'undefined' && 'share' in navigator) {
    try {
      const file = new File([options.content], options.fileName, { type: mimeType });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: options.title,
        });
        return 'webshare';
      }
    } catch (err) {
      if (isUserCancelledShare(err)) return 'cancelled';
      // Browser disallowed file share
    }
  }

  if (typeof document !== 'undefined') {
    const blob = new Blob([options.content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = options.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 15_000);
  }
  return 'downloaded';
}

/**
 * Shares an invite link natively on mobile (Capacitor Share / Web Share API), falling back cleanly to clipboard copy.
 */
export async function shareInviteLink(options: {
  title: string;
  text: string;
  url: string;
}): Promise<'native' | 'webshare' | 'copied' | 'cancelled' | 'failed'> {
  if (isCapacitorNative()) {
    try {
      await Share.share({
        title: options.title,
        text: options.text,
        url: options.url,
        dialogTitle: options.title,
      });
      return 'native';
    } catch (err) {
      if (isUserCancelledShare(err)) return 'cancelled';
      // Fall through to clipboard
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: options.title,
        text: options.text,
        url: options.url,
      });
      return 'webshare';
    } catch (err) {
      if (isUserCancelledShare(err)) return 'cancelled';
      // Fall through to clipboard
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(options.url);
      return 'copied';
    } catch {
      // Ignore
    }
  }

  return 'failed';
}
