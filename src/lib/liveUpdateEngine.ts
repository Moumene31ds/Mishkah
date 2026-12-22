'use client';

import {
  APP_DEFAULT_CHANNEL,
  APP_PACKAGE_ID,
  APP_RELEASE_DATE,
  APP_VERSION,
  APP_VERSION_CODE,
  compareSemver,
  isNewerVersion,
  type UpdateChannel,
} from '@/lib/appVersion';
import { getNativePlatform, isCapacitorNative } from '@/lib/nativeBridge';
import { getSetting, setSetting } from '@/lib/offlineStore';

export type UpdateCheckFrequency = 'launch' | '6h' | 'daily' | 'manual';

export type LiveUpdatePhase =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'verifying'
  | 'ready'
  | 'installing'
  | 'error';

export type LiveUpdatePlatform = 'android-native' | 'ios-native' | 'web-pwa';

export interface LocalizedReleaseText {
  ar: string;
  fr: string;
  en: string;
}

export interface ReleaseChangelogItem {
  type: 'feature' | 'improvement' | 'fix' | 'security' | 'performance';
  ar: string;
  fr: string;
  en: string;
}

export interface RemoteReleaseInfo {
  version: string;
  versionCode: number;
  channel: UpdateChannel;
  releasedAt: string;
  minSupportedVersion: string;
  mandatory: boolean;
  title: LocalizedReleaseText;
  summary: LocalizedReleaseText;
  changelog: ReleaseChangelogItem[];
  android: {
    apkUrl: string;
    storeUrl: string;
    sha256: string;
    fileSizeBytes: number;
    minSdk: number;
  };
  ota?: {
    bundleUrl: string;
    sha256: string;
    fileSizeBytes: number;
    minNativeVersionCode: number;
  };
  ios: {
    appStoreUrl: string;
    testFlightUrl: string;
    pwaRefreshSupported: boolean;
  };
  web: {
    swVersion: string;
    forceReload: boolean;
  };
  sourceUrl: string;
}

export interface DownloadTelemetry {
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
  speedBps: number;
  etaSec: number | null;
}

export interface UpdateVerificationState {
  httpsVerified: boolean;
  sha256Matched: boolean | null;
  computedSha256: string | null;
  packageVerified: boolean | null;
}

export interface UpdateHistoryRecord {
  id: string;
  version: string;
  versionCode: number;
  channel: UpdateChannel;
  platform: LiveUpdatePlatform;
  action: 'checked' | 'downloaded' | 'applied' | 'cache-repaired';
  timestampMs: number;
  source?: string;
}

export interface LiveUpdatePreferences {
  autoCheck: boolean;
  checkFrequency: UpdateCheckFrequency;
  channel: UpdateChannel;
  autoDownloadOnWifi: boolean;
  customManifestUrl: string;
  skippedVersion: string | null;
  lastCheckedAtMs: number | null;
  history: UpdateHistoryRecord[];
}

export const DEFAULT_UPDATE_PREFERENCES: LiveUpdatePreferences = {
  autoCheck: true,
  checkFrequency: '6h',
  channel: APP_DEFAULT_CHANNEL,
  autoDownloadOnWifi: false,
  customManifestUrl: '',
  skippedVersion: null,
  lastCheckedAtMs: null,
  history: [],
};

export interface LiveUpdateState {
  initialized: boolean;
  platform: LiveUpdatePlatform;
  phase: LiveUpdatePhase;
  currentVersion: string;
  currentVersionCode: number;
  nativeVersionCode: number;
  swVersion: string | null;
  swUpdateReady: boolean;
  remoteRelease: RemoteReleaseInfo | null;
  isMandatory: boolean;
  isDismissedForSession: boolean;
  canInstallPackages: boolean;
  cachedApkReady: boolean;
  cachedApkSizeBytes: number;
  otaSupported: boolean;
  otaReady: boolean;
  activeOtaVersion: string;
  parallelApkStreams: number;
  download: DownloadTelemetry;
  verification: UpdateVerificationState;
  preferences: LiveUpdatePreferences;
  activeEndpoint: string;
  errorMessage: string | null;
  statusMessage: string | null;
}

interface NativeUpdateBridge {
  getAppVersionInfoJson?: () => string;
  canRequestPackageInstallsNative?: () => boolean;
  openInstallPackagesSettings?: () => void;
  startNativeApkUpdate?: (apkUrl: string, expectedSha256: string, targetVersion: string) => boolean;
  startNativeOtaWebUpdate?: (bundleUrl: string, expectedSha256: string, targetVersion: string) => boolean;
  applyDownloadedOtaUpdate?: () => boolean;
  confirmOtaBundleHealthy?: () => void;
  clearOtaUpdate?: () => boolean;
  cancelNativeApkUpdate?: () => void;
  installDownloadedApk?: () => boolean;
  clearCachedUpdateApk?: () => boolean;
}

interface NativeAppVersionInfo {
  versionName?: string;
  versionCode?: number;
  packageName?: string;
  canInstallPackages?: boolean;
  cachedApkReady?: boolean;
  cachedApkSize?: number;
  cachedApkSha256?: string;
  otaSupported?: boolean;
  parallelApkStreams?: number;
  activeOtaVersion?: string;
}

interface NativeProgressEventDetail {
  phase?: string;
  percent?: number;
  downloadedBytes?: number;
  totalBytes?: number;
  speedBps?: number;
  etaSec?: number;
  sha256?: string;
  sha256Matched?: boolean;
  packageVerified?: boolean;
  error?: string;
}

const PREFS_STORAGE_KEY = 'mishkahLiveUpdatePrefs';

function getNativeUpdateBridge(): NativeUpdateBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { MishkahNativeOS?: NativeUpdateBridge };
  return w.MishkahNativeOS ?? null;
}

function detectUpdatePlatform(): LiveUpdatePlatform {
  if (isCapacitorNative()) {
    const p = getNativePlatform();
    if (p === 'android') return 'android-native';
    if (p === 'ios') return 'ios-native';
  }
  return 'web-pwa';
}

function getFrequencyMs(freq: UpdateCheckFrequency): number {
  switch (freq) {
    case 'launch':
      return 60 * 1000;
    case '6h':
      return 6 * 60 * 60 * 1000;
    case 'daily':
      return 24 * 60 * 60 * 1000;
    case 'manual':
      return Number.POSITIVE_INFINITY;
  }
}

function sanitizeManifestUrl(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function isValidSha256Hex(raw: string | undefined | null): boolean {
  return typeof raw === 'string' && /^[a-f0-9]{64}$/i.test(raw.trim());
}

function isSafeHttpsUrl(raw: string | undefined | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeGitHubRelease(data: Record<string, unknown>, channel: UpdateChannel, sourceUrl: string): RemoteReleaseInfo | null {
  const tagName = String(data.tag_name || '').trim();
  if (!tagName) return null;
  const cleanVersion = tagName.replace(/^v/i, '');
  // Use 0 so isNewerVersion compares exact SemVer without base-10 versionCode collisions (e.g. 1.10.0 vs 2.0.0)
  const derivedCode = 0;

  const assets = Array.isArray(data.assets) ? (data.assets as Array<Record<string, unknown>>) : [];
  const apkAsset = assets.find((a) => String(a.name || '').toLowerCase().endsWith('.apk'));
  const body = String(data.body || '').trim();
  const lines = body
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length > 3)
    .slice(0, 8);

  const shaMatch = body.match(/sha-?256[:\s`]+([a-f0-9]{64})/i);

  return {
    version: cleanVersion,
    versionCode: derivedCode,
    channel,
    releasedAt: String(data.published_at || new Date().toISOString()),
    minSupportedVersion: '5.0.0',
    mandatory: /\[mandatory\]|\[critical\]/i.test(body),
    title: {
      ar: String(data.name || `تحديث مِشكاة v${cleanVersion}`),
      fr: String(data.name || `Mishkah v${cleanVersion}`),
      en: String(data.name || `Mishkah v${cleanVersion}`),
    },
    summary: {
      ar: lines[0] || `إصدار جديد v${cleanVersion} متاح للتحميل المباشر.`,
      fr: lines[0] || `Nouvelle version v${cleanVersion} disponible.`,
      en: lines[0] || `New release v${cleanVersion} is ready to install.`,
    },
    changelog: lines.map((line) => ({
      type: /security|أمان|sécurité/i.test(line)
        ? 'security'
        : /fix|إصلاح|correctif/i.test(line)
          ? 'fix'
          : /perf|أداء|vitesse/i.test(line)
            ? 'performance'
            : 'feature',
      ar: line,
      fr: line,
      en: line,
    })),
    android: {
      apkUrl: String(apkAsset?.browser_download_url || ''),
      storeUrl: String(data.html_url || ''),
      sha256: shaMatch ? shaMatch[1].toLowerCase() : '',
      fileSizeBytes: Number(apkAsset?.size || 0) || 0,
      minSdk: 24,
    },
    ios: {
      appStoreUrl: '',
      testFlightUrl: '',
      pwaRefreshSupported: true,
    },
    web: {
      swVersion: `mishkah-v${cleanVersion}`,
      forceReload: false,
    },
    sourceUrl,
  };
}

function normalizeManifestPayload(
  payload: unknown,
  channel: UpdateChannel,
  sourceUrl: string
): RemoteReleaseInfo | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;

  // GitHub Releases API shape
  if (typeof obj.tag_name === 'string') {
    return normalizeGitHubRelease(obj, channel, sourceUrl);
  }

  // API /api/app-update shape: { release: {...} }
  let rawRelease: Record<string, unknown> | null = null;
  if (obj.release && typeof obj.release === 'object') {
    rawRelease = obj.release as Record<string, unknown>;
  } else if (obj.channels && typeof obj.channels === 'object') {
    const channels = obj.channels as Record<string, unknown>;
    const selected = (channels[channel] || channels.stable) as Record<string, unknown> | undefined;
    if (selected && typeof selected === 'object') {
      rawRelease = selected;
    }
  } else if (typeof obj.version === 'string') {
    rawRelease = obj;
  }

  if (!rawRelease || typeof rawRelease.version !== 'string') return null;

  const version = String(rawRelease.version).trim().replace(/^v/i, '');
  const versionCode = Number(rawRelease.versionCode || 0) || 0;
  const titleObj = (rawRelease.title || {}) as Partial<LocalizedReleaseText>;
  const summaryObj = (rawRelease.summary || {}) as Partial<LocalizedReleaseText>;
  const androidObj = (rawRelease.android || {}) as Partial<RemoteReleaseInfo['android']>;
  const otaObj = (rawRelease.ota || null) as Partial<NonNullable<RemoteReleaseInfo['ota']>> | null;
  const iosObj = (rawRelease.ios || {}) as Partial<RemoteReleaseInfo['ios']>;
  const webObj = (rawRelease.web || {}) as Partial<RemoteReleaseInfo['web']>;
  const rawChangelog = Array.isArray(rawRelease.changelog)
    ? (rawRelease.changelog as Array<Partial<ReleaseChangelogItem>>)
    : [];

  return {
    version,
    versionCode,
    channel: rawRelease.channel === 'beta' ? 'beta' : channel,
    releasedAt: String(rawRelease.releasedAt || APP_RELEASE_DATE),
    minSupportedVersion: String(rawRelease.minSupportedVersion || '5.0.0'),
    mandatory: Boolean(rawRelease.mandatory),
    title: {
      ar: titleObj.ar || `مِشكاة v${version}`,
      fr: titleObj.fr || `Mishkah v${version}`,
      en: titleObj.en || `Mishkah v${version}`,
    },
    summary: {
      ar: summaryObj.ar || 'تحديث جديد متاح مع تحسينات في الأداء والأمان.',
      fr: summaryObj.fr || 'Nouvelle mise à jour disponible.',
      en: summaryObj.en || 'A new update is available with performance and security improvements.',
    },
    changelog: rawChangelog
      .filter((item) => item && (item.ar || item.en || item.fr))
      .map((item) => {
        const rawType = String(item.type || '');
        return {
          type:
            rawType === 'security' ||
            rawType === 'fix' ||
            rawType === 'improvement' ||
            rawType === 'performance'
              ? rawType
              : rawType === 'perf'
                ? 'performance'
                : 'feature',
          ar: item.ar || item.en || item.fr || '',
          fr: item.fr || item.en || item.ar || '',
          en: item.en || item.fr || item.ar || '',
        };
      }),
    android: {
      apkUrl: String(androidObj.apkUrl || ''),
      storeUrl: String(androidObj.storeUrl || ''),
      sha256: String(androidObj.sha256 || '').toLowerCase(),
      fileSizeBytes: Number(androidObj.fileSizeBytes || 0) || 0,
      minSdk: Number(androidObj.minSdk || 24) || 24,
    },
    ota:
      otaObj && otaObj.bundleUrl
        ? {
            bundleUrl: String(otaObj.bundleUrl),
            sha256: String(otaObj.sha256 || '').toLowerCase(),
            fileSizeBytes: Number(otaObj.fileSizeBytes || 0) || 0,
            minNativeVersionCode: Number(otaObj.minNativeVersionCode || 0) || 0,
          }
        : undefined,
    ios: {
      appStoreUrl: String(iosObj.appStoreUrl || ''),
      testFlightUrl: String(iosObj.testFlightUrl || ''),
      pwaRefreshSupported: iosObj.pwaRefreshSupported !== false,
    },
    web: {
      swVersion: String(webObj.swVersion || `mishkah-v${version}`),
      forceReload: Boolean(webObj.forceReload),
    },
    sourceUrl,
  };
}

class LiveUpdateEngine {
  private listeners = new Set<() => void>();
  private swRegistration: ServiceWorkerRegistration | null = null;
  private nativeEventsBound = false;
  private lifecycleEventsBound = false;
  private refreshingPage = false;
  private inFlightCheck: Promise<LiveUpdateState> | null = null;

  private state: LiveUpdateState = {
    initialized: false,
    platform: 'web-pwa',
    phase: 'idle',
    currentVersion: APP_VERSION,
    currentVersionCode: APP_VERSION_CODE,
    nativeVersionCode: APP_VERSION_CODE,
    swVersion: null,
    swUpdateReady: false,
    remoteRelease: null,
    isMandatory: false,
    isDismissedForSession: false,
    canInstallPackages: true,
    cachedApkReady: false,
    cachedApkSizeBytes: 0,
    otaSupported: false,
    otaReady: false,
    activeOtaVersion: '',
    parallelApkStreams: 1,
    download: {
      percent: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      speedBps: 0,
      etaSec: null,
    },
    verification: {
      httpsVerified: true,
      sha256Matched: null,
      computedSha256: null,
      packageVerified: null,
    },
    preferences: { ...DEFAULT_UPDATE_PREFERENCES },
    activeEndpoint: '',
    errorMessage: null,
    statusMessage: null,
  };

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): LiveUpdateState {
    return this.state;
  }

  private setState(patch: Partial<LiveUpdateState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore subscriber errors
      }
    });
  }

  private async persistPreferences(next: LiveUpdatePreferences): Promise<void> {
    this.setState({ preferences: next });
    await setSetting(PREFS_STORAGE_KEY, next);
  }

  private appendHistory(
    action: UpdateHistoryRecord['action'],
    version: string,
    versionCode: number,
    source?: string
  ): UpdateHistoryRecord[] {
    const rec: UpdateHistoryRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      version,
      versionCode,
      channel: this.state.preferences.channel,
      platform: this.state.platform,
      action,
      timestampMs: Date.now(),
      source,
    };
    return [rec, ...this.state.preferences.history].slice(0, 20);
  }

  async init(): Promise<void> {
    if (typeof window === 'undefined') return;
    if (this.state.initialized) return;

    const platform = detectUpdatePlatform();
    const savedPrefs = await getSetting<Partial<LiveUpdatePreferences> | null>(
      PREFS_STORAGE_KEY,
      null
    );
    const mergedPrefs: LiveUpdatePreferences = {
      ...DEFAULT_UPDATE_PREFERENCES,
      ...(savedPrefs || {}),
      history: Array.isArray(savedPrefs?.history) ? savedPrefs.history : [],
    };

    let currentVersion = APP_VERSION;
    let currentVersionCode = APP_VERSION_CODE;
    let nativeVersionCode = APP_VERSION_CODE;
    let canInstallPackages = true;
    let cachedApkReady = false;
    let cachedApkSizeBytes = 0;
    let otaSupported = false;
    let activeOtaVersion = '';
    let parallelApkStreams = 1;

    if (platform === 'android-native') {
      const bridge = getNativeUpdateBridge();
      try {
        // Confirm active OTA bundle booted cleanly (resets native crash-rollback watchdog)
        bridge?.confirmOtaBundleHealthy?.();
        const raw = bridge?.getAppVersionInfoJson?.();
        if (raw) {
          const info = JSON.parse(raw) as NativeAppVersionInfo;
          if (info.versionName && compareSemver(info.versionName, currentVersion) > 0) {
            currentVersion = info.versionName;
          }
          if (typeof info.versionCode === 'number' && info.versionCode > 0) {
            nativeVersionCode = info.versionCode;
            currentVersionCode = Math.max(APP_VERSION_CODE, info.versionCode);
          }
          if (typeof info.canInstallPackages === 'boolean') {
            canInstallPackages = info.canInstallPackages;
          }
          if (typeof info.cachedApkReady === 'boolean') {
            cachedApkReady = info.cachedApkReady;
          }
          if (typeof info.cachedApkSize === 'number') {
            cachedApkSizeBytes = info.cachedApkSize;
          }
          if (typeof info.otaSupported === 'boolean') {
            otaSupported = info.otaSupported;
          }
          if (typeof info.parallelApkStreams === 'number' && info.parallelApkStreams > 0) {
            parallelApkStreams = info.parallelApkStreams;
          }
          if (info.activeOtaVersion && info.activeOtaVersion.trim()) {
            activeOtaVersion = info.activeOtaVersion.trim();
            if (compareSemver(activeOtaVersion, currentVersion) > 0) {
              currentVersion = activeOtaVersion;
            }
            // Keep currentVersionCode at least APP_VERSION_CODE (bundled in the active OTA JS)
            // while preserving nativeVersionCode separately for ota.minNativeVersionCode checks.
            currentVersionCode = Math.max(currentVersionCode, APP_VERSION_CODE);
          }
        }
      } catch {
        // Keep defaults
      }
      this.bindNativeProgressEvents();
    } else if (platform === 'web-pwa') {
      void this.initServiceWorkerLifecycle();
    }

    this.setState({
      initialized: true,
      platform,
      currentVersion,
      currentVersionCode,
      nativeVersionCode,
      canInstallPackages,
      cachedApkReady,
      cachedApkSizeBytes,
      otaSupported,
      activeOtaVersion,
      parallelApkStreams,
      preferences: mergedPrefs,
    });

    this.bindLifecycleAutoChecks();

    if (mergedPrefs.autoCheck && mergedPrefs.checkFrequency !== 'manual') {
      const elapsed = mergedPrefs.lastCheckedAtMs
        ? Date.now() - mergedPrefs.lastCheckedAtMs
        : Number.POSITIVE_INFINITY;
      if (elapsed >= getFrequencyMs(mergedPrefs.checkFrequency)) {
        window.setTimeout(() => {
          void this.checkForUpdates({ silent: true });
        }, 2800);
      }
    }
  }

  private bindLifecycleAutoChecks(): void {
    if (this.lifecycleEventsBound || typeof window === 'undefined') return;
    this.lifecycleEventsBound = true;

    const maybeSilentCheck = () => {
      const prefs = this.state.preferences;
      if (!prefs.autoCheck || prefs.checkFrequency === 'manual') return;
      if (this.state.phase === 'downloading' || this.state.phase === 'installing') return;
      const elapsed = prefs.lastCheckedAtMs
        ? Date.now() - prefs.lastCheckedAtMs
        : Number.POSITIVE_INFINITY;
      if (elapsed >= getFrequencyMs(prefs.checkFrequency)) {
        void this.checkForUpdates({ silent: true });
      }
    };

    window.addEventListener('online', maybeSilentCheck);
    window.addEventListener('mishkah-network-change', (ev: Event) => {
      const online = Boolean((ev as CustomEvent<{ online?: boolean }>).detail?.online);
      if (online) maybeSilentCheck();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.refreshNativePermissions();
        maybeSilentCheck();
      }
    });
  }

  private bindNativeProgressEvents(): void {
    if (this.nativeEventsBound || typeof window === 'undefined') return;
    this.nativeEventsBound = true;

    window.addEventListener('mishkah-app-update-progress', (ev: Event) => {
      const detail = (ev as CustomEvent<NativeProgressEventDetail>).detail || {};
      const phaseStr = detail.phase || '';

      if (phaseStr === 'downloading') {
        this.setState({
          phase: 'downloading',
          errorMessage: null,
          download: {
            percent: Math.max(0, Math.min(100, Number(detail.percent || 0))),
            downloadedBytes: Number(detail.downloadedBytes || 0),
            totalBytes: Number(detail.totalBytes || 0),
            speedBps: Number(detail.speedBps || 0),
            etaSec: typeof detail.etaSec === 'number' && detail.etaSec >= 0 ? detail.etaSec : null,
          },
        });
      } else if (phaseStr === 'verifying') {
        this.setState({
          phase: 'verifying',
          download: {
            ...this.state.download,
            percent: 100,
          },
        });
      } else if (phaseStr === 'ota-ready') {
        const version = this.state.remoteRelease?.version || this.state.currentVersion;
        const versionCode = this.state.remoteRelease?.versionCode || this.state.currentVersionCode;
        const nextHistory = this.appendHistory('applied', version, versionCode, 'android-ota-bundle');
        void this.persistPreferences({
          ...this.state.preferences,
          history: nextHistory,
        });
        this.setState({
          phase: 'ready',
          otaReady: true,
          errorMessage: null,
          download: {
            ...this.state.download,
            percent: 100,
            etaSec: 0,
          },
          verification: {
            httpsVerified: true,
            sha256Matched: true,
            computedSha256: detail.sha256 || null,
            packageVerified: true,
          },
        });
        // Apply instant OTA update immediately!
        const bridge = getNativeUpdateBridge();
        if (bridge?.applyDownloadedOtaUpdate) {
          window.setTimeout(() => {
            bridge.applyDownloadedOtaUpdate?.();
          }, 450);
        }
      } else if (phaseStr === 'ready') {
        const version = this.state.remoteRelease?.version || this.state.currentVersion;
        const versionCode = this.state.remoteRelease?.versionCode || this.state.currentVersionCode;
        const nextHistory = this.appendHistory('downloaded', version, versionCode, 'android-apk');
        void this.persistPreferences({
          ...this.state.preferences,
          history: nextHistory,
        });
        this.setState({
          phase: 'ready',
          cachedApkReady: true,
          cachedApkSizeBytes: Number(detail.totalBytes || detail.downloadedBytes || 0),
          errorMessage: null,
          download: {
            ...this.state.download,
            percent: 100,
            etaSec: 0,
          },
          verification: {
            httpsVerified: true,
            sha256Matched: detail.sha256Matched === true,
            computedSha256: detail.sha256 || null,
            packageVerified: detail.packageVerified === true,
          },
        });
      } else if (phaseStr === 'cancelled') {
        this.setState({
          phase: this.state.remoteRelease ? 'available' : 'idle',
          download: {
            percent: 0,
            downloadedBytes: 0,
            totalBytes: 0,
            speedBps: 0,
            etaSec: null,
          },
        });
      } else if (phaseStr === 'error') {
        this.setState({
          phase: 'error',
          errorMessage: detail.error || 'download_failed',
        });
      }
    });
  }

  refreshNativePermissions(): void {
    if (this.state.platform !== 'android-native') return;
    const bridge = getNativeUpdateBridge();
    try {
      const canInstall = bridge?.canRequestPackageInstallsNative?.();
      if (typeof canInstall === 'boolean' && canInstall !== this.state.canInstallPackages) {
        this.setState({ canInstallPackages: canInstall });
      }
    } catch {
      // Ignore
    }
  }

  private async initServiceWorkerLifecycle(): Promise<void> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    if (isCapacitorNative()) return;

    try {
      const reg = await navigator.serviceWorker.register('/sw.js', {
        updateViaCache: 'none',
      });
      this.swRegistration = reg;

      const markWaitingReady = () => {
        this.setState({
          swUpdateReady: true,
          phase:
            this.state.phase === 'downloading' || this.state.phase === 'installing'
              ? this.state.phase
              : 'ready',
          isDismissedForSession: false,
        });
      };

      if (reg.waiting) {
        markWaitingReady();
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            markWaitingReady();
          }
        });
      });

      navigator.serviceWorker.addEventListener('message', (event) => {
        const data = event.data as { type?: string; version?: string } | undefined;
        if (data?.type === 'MISHKAH_SW_VERSION' || data?.type === 'MISHKAH_SW_ACTIVATED') {
          if (data.version) {
            this.setState({ swVersion: data.version });
          }
        }
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (this.refreshingPage) return;
        if (this.state.phase === 'installing') {
          this.refreshingPage = true;
          window.location.reload();
        }
      });

      // Ask active SW for its version
      const targetSw = reg.active || navigator.serviceWorker.controller;
      if (targetSw) {
        targetSw.postMessage({ type: 'MISHKAH_GET_SW_VERSION' });
      }
    } catch {
      // Service Worker unavailable
    }
  }

  private resolveManifestCandidateUrls(channel: UpdateChannel): string[] {
    const candidates: string[] = [];
    const custom = sanitizeManifestUrl(this.state.preferences.customManifestUrl);
    if (custom) candidates.push(custom);

    const envManifest = sanitizeManifestUrl(
      process.env.NEXT_PUBLIC_UPDATE_MANIFEST_URL || ''
    );
    if (envManifest) candidates.push(envManifest);

    const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || '').trim().replace(/\/+$/, '');
    const webAppBase = (process.env.NEXT_PUBLIC_WEB_APP_URL || '').trim().replace(/\/+$/, '');
    const qs = `channel=${encodeURIComponent(channel)}&currentVersion=${encodeURIComponent(
      this.state.currentVersion
    )}&currentVersionCode=${this.state.currentVersionCode}&t=${Date.now()}`;

    if (apiBase) {
      candidates.push(`${apiBase}/api/app-update?${qs}`);
      candidates.push(`${apiBase}/update-manifest.json?t=${Date.now()}`);
    }
    if (webAppBase && webAppBase !== apiBase) {
      candidates.push(`${webAppBase}/api/app-update?${qs}`);
      candidates.push(`${webAppBase}/update-manifest.json?t=${Date.now()}`);
    }

    if (typeof window !== 'undefined' && !isCapacitorNative()) {
      candidates.push(`/api/app-update?${qs}`);
      candidates.push(`/update-manifest.json?t=${Date.now()}`);
    }

    // Built-in official GitHub repository manifest & Releases API fallback (works out-of-the-box on Android/iOS APK & PWA)
    candidates.push(
      `https://raw.githubusercontent.com/Moumene31ds/Mishkah/main/public/update-manifest.json?t=${Date.now()}`
    );
    candidates.push('https://api.github.com/repos/Moumene31ds/Mishkah/releases/latest');

    return Array.from(new Set(candidates));
  }

  async checkForUpdates(options?: { silent?: boolean; force?: boolean }): Promise<LiveUpdateState> {
    if (this.inFlightCheck) {
      return this.inFlightCheck;
    }
    this.inFlightCheck = this.performCheckForUpdates(options).finally(() => {
      this.inFlightCheck = null;
    });
    return this.inFlightCheck;
  }

  private async performCheckForUpdates(options?: { silent?: boolean; force?: boolean }): Promise<LiveUpdateState> {
    const silent = Boolean(options?.silent);
    const isBusy =
      this.state.phase === 'downloading' ||
      this.state.phase === 'verifying' ||
      this.state.phase === 'installing';
    if (isBusy) {
      return this.state;
    }
    if (!silent) {
      this.setState({
        phase: 'checking',
        errorMessage: null,
        statusMessage: null,
      });
    }

    // Trigger SW update check in parallel on Web/PWA
    if (this.state.platform === 'web-pwa' && this.swRegistration) {
      try {
        await this.swRegistration.update();
        if (this.swRegistration.waiting) {
          this.setState({ swUpdateReady: true });
        }
      } catch {
        // Continue with manifest check
      }
    }

    const candidates = this.resolveManifestCandidateUrls(this.state.preferences.channel);
    let release: RemoteReleaseInfo | null = null;
    let usedEndpoint = '';
    let lastError = '';

    for (const url of candidates) {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 9000);
      try {
        const res = await fetch(url, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            Accept: 'application/json',
          },
          signal: controller.signal,
        });
        if (!res.ok) {
          lastError = `HTTP ${res.status}`;
          continue;
        }
        const json = (await res.json()) as unknown;
        const parsed = normalizeManifestPayload(json, this.state.preferences.channel, url);
        if (parsed) {
          release = parsed;
          usedEndpoint = url.split('?')[0];
          break;
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'network_error';
      } finally {
        globalThis.clearTimeout(timer);
      }
    }

    // Do not clobber an active download/install started while the manifest request was in flight
    if (
      this.state.phase === 'downloading' ||
      this.state.phase === 'verifying' ||
      this.state.phase === 'installing'
    ) {
      return this.state;
    }

    const nowMs = Date.now();
    const nextPrefs: LiveUpdatePreferences = {
      ...this.state.preferences,
      lastCheckedAtMs: nowMs,
    };

    if (!release) {
      // On Web/PWA, a waiting Service Worker alone is still a valid ready update
      if (this.state.swUpdateReady) {
        await this.persistPreferences(nextPrefs);
        this.setState({
          phase: 'ready',
          errorMessage: null,
          isDismissedForSession: false,
        });
        return this.state;
      }

      await this.persistPreferences(nextPrefs);
      if (!silent) {
        this.setState({
          phase: candidates.length === 0 ? 'up-to-date' : 'error',
          errorMessage:
            candidates.length === 0
              ? null
              : lastError || 'manifest_unreachable',
        });
      }
      return this.state;
    }

    const newer = isNewerVersion(
      release.version,
      this.state.currentVersion,
      release.versionCode,
      this.state.currentVersionCode
    );
    const belowMin =
      release.minSupportedVersion &&
      compareSemver(this.state.currentVersion, release.minSupportedVersion) < 0;
    const isMandatory = Boolean(release.mandatory || belowMin);
    const skipped =
      !options?.force &&
      !isMandatory &&
      this.state.preferences.skippedVersion === release.version;

    const history = silent
      ? nextPrefs.history
      : this.appendHistory('checked', release.version, release.versionCode, usedEndpoint);
    await this.persistPreferences({
      ...nextPrefs,
      history,
    });

    if (newer || this.state.swUpdateReady) {
      this.setState({
        phase: this.state.swUpdateReady ? 'ready' : 'available',
        remoteRelease: release,
        isMandatory,
        activeEndpoint: usedEndpoint,
        isDismissedForSession: silent && skipped,
        errorMessage: null,
        verification: {
          httpsVerified: !release.android.apkUrl || release.android.apkUrl.startsWith('https://'),
          sha256Matched: null,
          computedSha256: null,
          packageVerified: null,
        },
      });
    } else {
      this.setState({
        phase: 'up-to-date',
        remoteRelease: release,
        isMandatory: false,
        activeEndpoint: usedEndpoint,
        errorMessage: null,
      });
    }

    return this.state;
  }

  async startUpdateDownloadOrApply(): Promise<void> {
    if (this.state.platform === 'android-native') {
      const release = this.state.remoteRelease;
      const otaUrl = release?.ota?.bundleUrl?.trim() || '';
      const otaSha = release?.ota?.sha256?.trim() || '';
      const canUseFastOta =
        isSafeHttpsUrl(otaUrl) &&
        isValidSha256Hex(otaSha) &&
        this.state.otaSupported &&
        this.state.nativeVersionCode >= (release?.ota?.minNativeVersionCode || 0);
      const apkUrl = release?.android.apkUrl?.trim() || '';
      const apkSha = release?.android.sha256?.trim() || '';
      const bridge = getNativeUpdateBridge();

      // Priority 1: Ultra-fast ~1.5 MB OTA Web Bundle via Vercel Global Edge CDN
      if (canUseFastOta && bridge?.startNativeOtaWebUpdate) {
        this.setState({
          phase: 'downloading',
          otaReady: false,
          errorMessage: null,
          download: {
            percent: 0,
            downloadedBytes: 0,
            totalBytes: release?.ota?.fileSizeBytes || 0,
            speedBps: 0,
            etaSec: null,
          },
          verification: {
            httpsVerified: true,
            sha256Matched: null,
            computedSha256: null,
            packageVerified: null,
          },
        });
        const started = bridge.startNativeOtaWebUpdate(
          otaUrl,
          otaSha,
          release?.version || ''
        );
        if (!started) {
          this.setState({
            phase: 'error',
            errorMessage: 'native_downloader_busy',
          });
        }
        return;
      }

      // Priority 2: 6-Stream Parallel HTTP Range Native APK Downloader (with Resume)
      if (apkUrl && bridge?.startNativeApkUpdate) {
        if (!isSafeHttpsUrl(apkUrl)) {
          this.setState({
            phase: 'error',
            errorMessage: 'insecure_apk_url',
          });
          return;
        }
        if (!isValidSha256Hex(apkSha)) {
          this.setState({
            phase: 'error',
            errorMessage: 'missing_sha256',
          });
          return;
        }
        this.setState({
          phase: 'downloading',
          errorMessage: null,
          download: {
            percent: 0,
            downloadedBytes: 0,
            totalBytes: release?.android.fileSizeBytes || 0,
            speedBps: 0,
            etaSec: null,
          },
          verification: {
            httpsVerified: true,
            sha256Matched: null,
            computedSha256: null,
            packageVerified: null,
          },
        });
        const started = bridge.startNativeApkUpdate(
          apkUrl,
          apkSha,
          release?.version || ''
        );
        if (!started) {
          this.setState({
            phase: 'error',
            errorMessage: 'native_downloader_busy',
          });
        }
        return;
      }

      // Fallback to store URL if no direct APK URL is configured
      const storeUrl = release?.android.storeUrl?.trim();
      if (isSafeHttpsUrl(storeUrl) && typeof window !== 'undefined') {
        window.open(storeUrl, '_blank', 'noopener,noreferrer');
        return;
      }

      this.setState({
        phase: 'error',
        errorMessage: 'apk_url_not_configured',
      });
      return;
    }

    if (this.state.platform === 'ios-native') {
      const url =
        this.state.remoteRelease?.ios.testFlightUrl ||
        this.state.remoteRelease?.ios.appStoreUrl;
      if (isSafeHttpsUrl(url) && typeof window !== 'undefined') {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    // Web / PWA Instant Live Apply
    await this.applyWebUpdate();
  }

  cancelNativeDownload(): void {
    const bridge = getNativeUpdateBridge();
    try {
      bridge?.cancelNativeApkUpdate?.();
    } catch {
      // Ignore
    }
    this.setState({
      phase: this.state.remoteRelease ? 'available' : 'idle',
      download: {
        percent: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        speedBps: 0,
        etaSec: null,
      },
    });
  }

  installReadyApk(): boolean {
    if (this.state.platform !== 'android-native') return false;
    const bridge = getNativeUpdateBridge();
    if (this.state.otaReady && bridge?.applyDownloadedOtaUpdate) {
      this.setState({ phase: 'installing' });
      return Boolean(bridge.applyDownloadedOtaUpdate());
    }
    if (!bridge?.installDownloadedApk) return false;

    this.refreshNativePermissions();
    if (!this.state.canInstallPackages) {
      bridge.openInstallPackagesSettings?.();
      return false;
    }

    this.setState({ phase: 'installing' });
    const launched = bridge.installDownloadedApk();
    if (!launched) {
      this.setState({
        phase: 'error',
        errorMessage: 'installer_launch_failed',
      });
      return false;
    }
    return true;
  }

  openAndroidInstallPermissionSettings(): void {
    getNativeUpdateBridge()?.openInstallPackagesSettings?.();
  }

  clearCachedApk(): void {
    const bridge = getNativeUpdateBridge();
    try {
      bridge?.clearCachedUpdateApk?.();
    } catch {
      // Ignore
    }
    this.setState({
      cachedApkReady: false,
      cachedApkSizeBytes: 0,
      phase: this.state.remoteRelease ? 'available' : 'idle',
    });
  }

  async applyWebUpdate(): Promise<void> {
    if (typeof window === 'undefined') return;
    this.setState({ phase: 'installing', errorMessage: null });

    const targetVersion = this.state.remoteRelease?.version || this.state.currentVersion;
    const targetCode = this.state.remoteRelease?.versionCode || this.state.currentVersionCode;
    const history = this.appendHistory('applied', targetVersion, targetCode, 'service-worker');
    await this.persistPreferences({
      ...this.state.preferences,
      history,
    });

    if (this.swRegistration?.waiting) {
      this.swRegistration.waiting.postMessage({ type: 'MISHKAH_SKIP_WAITING' });
      // Fallback reload if controllerchange doesn't fire within 1.8s
      window.setTimeout(() => {
        if (!this.refreshingPage) {
          this.refreshingPage = true;
          window.location.reload();
        }
      }, 1800);
      return;
    }

    // No waiting SW — force fresh reload with cache bypass
    this.refreshingPage = true;
    window.location.reload();
  }

  async repairWebCachesPreservingQuran(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    try {
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(
          keys.map((key) => {
            if (key === 'mishkah-offline-quran-audio-v1') return Promise.resolve(false);
            return window.caches.delete(key);
          })
        );
      }

      if (this.swRegistration?.active) {
        this.swRegistration.active.postMessage({ type: 'MISHKAH_PURGE_RUNTIME_CACHES' });
      }
      if (this.swRegistration) {
        await this.swRegistration.update();
      }

      const history = this.appendHistory(
        'cache-repaired',
        this.state.currentVersion,
        this.state.currentVersionCode,
        'cache-repair'
      );
      await this.persistPreferences({
        ...this.state.preferences,
        history,
      });

      this.setState({ statusMessage: 'cache_repaired' });
      return true;
    } catch {
      return false;
    }
  }

  async updatePreferences(patch: Partial<LiveUpdatePreferences>): Promise<void> {
    const next: LiveUpdatePreferences = {
      ...this.state.preferences,
      ...patch,
    };
    await this.persistPreferences(next);
  }

  async skipCurrentRemoteVersion(): Promise<void> {
    if (!this.state.remoteRelease || this.state.isMandatory) return;
    await this.updatePreferences({
      skippedVersion: this.state.remoteRelease.version,
    });
    this.setState({ isDismissedForSession: true });
  }

  dismissBannerForSession(): void {
    if (this.state.isMandatory) return;
    this.setState({ isDismissedForSession: true });
  }

  buildDiagnosticsText(): string {
    const s = this.state;
    return [
      `Mishkah Live Update Diagnostics`,
      `Package: ${APP_PACKAGE_ID}`,
      `Current Version: v${s.currentVersion} (#${s.currentVersionCode})`,
      `Platform: ${s.platform}`,
      `Channel: ${s.preferences.channel}`,
      `Phase: ${s.phase}`,
      `SW Version: ${s.swVersion || 'n/a'} (waiting: ${s.swUpdateReady})`,
      `Remote Version: ${s.remoteRelease ? `v${s.remoteRelease.version} (#${s.remoteRelease.versionCode})` : 'none'}`,
      `Active Endpoint: ${s.activeEndpoint || 'default'}`,
      `Install Permission: ${s.canInstallPackages}`,
      `Last Checked: ${s.preferences.lastCheckedAtMs ? new Date(s.preferences.lastCheckedAtMs).toISOString() : 'never'}`,
    ].join('\n');
  }
}

export const liveUpdateEngine = new LiveUpdateEngine();
