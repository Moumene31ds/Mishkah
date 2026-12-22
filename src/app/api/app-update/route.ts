import { promises as fs } from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import {
  APP_PACKAGE_ID,
  APP_RELEASE_DATE,
  APP_VERSION,
  APP_VERSION_CODE,
  compareSemver,
  isNewerVersion,
  type UpdateChannel,
} from '@/lib/appVersion';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface LocalizedText {
  ar: string;
  fr: string;
  en: string;
}

interface ChangelogEntry {
  type: 'feature' | 'feat' | 'improvement' | 'fix' | 'security' | 'performance' | 'perf';
  ar: string;
  fr: string;
  en: string;
}

interface ChannelRelease {
  version: string;
  versionCode: number;
  channel: UpdateChannel;
  releasedAt: string;
  minSupportedVersion: string;
  mandatory: boolean;
  title: LocalizedText;
  summary: LocalizedText;
  changelog: ChangelogEntry[];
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
}

interface UpdateManifestFile {
  schemaVersion: number;
  appId: string;
  generatedAt: string;
  channels: Record<UpdateChannel, ChannelRelease>;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Mishkah-Version, X-Mishkah-Platform',
  'Cross-Origin-Resource-Policy': 'cross-origin',
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
};

const MANIFEST_CACHE_TTL_MS = 30_000;
let cachedManifest: { data: UpdateManifestFile; loadedAtMs: number } | null = null;

function buildFallbackManifest(): UpdateManifestFile {
  const baseRelease: ChannelRelease = {
    version: APP_VERSION,
    versionCode: APP_VERSION_CODE,
    channel: 'stable',
    releasedAt: APP_RELEASE_DATE,
    minSupportedVersion: '5.0.0',
    mandatory: false,
    title: {
      ar: `مِشكاة الإصدار v${APP_VERSION}`,
      fr: `Mishkah v${APP_VERSION}`,
      en: `Mishkah v${APP_VERSION}`,
    },
    summary: {
      ar: 'أحدث إصدار من تطبيق مِشكاة مع تحسينات الأداء والأمان.',
      fr: 'Dernière version de Mishkah avec améliorations de performance et sécurité.',
      en: 'Latest Mishkah release with performance and security enhancements.',
    },
    changelog: [],
    android: {
      apkUrl: process.env.MISHKAH_UPDATE_APK_URL || '',
      storeUrl: process.env.MISHKAH_ANDROID_STORE_URL || '',
      sha256: process.env.MISHKAH_UPDATE_APK_SHA256 || '',
      fileSizeBytes: Number.parseInt(process.env.MISHKAH_UPDATE_APK_SIZE || '0', 10) || 0,
      minSdk: 24,
    },
    ios: {
      appStoreUrl: process.env.MISHKAH_IOS_STORE_URL || '',
      testFlightUrl: process.env.MISHKAH_IOS_TESTFLIGHT_URL || '',
      pwaRefreshSupported: true,
    },
    web: {
      swVersion: `mishkah-v${APP_VERSION}`,
      forceReload: false,
    },
  };

  return {
    schemaVersion: 1,
    appId: APP_PACKAGE_ID,
    generatedAt: new Date().toISOString(),
    channels: {
      stable: baseRelease,
      beta: { ...baseRelease, channel: 'beta' },
    },
  };
}

async function loadManifestAsync(): Promise<UpdateManifestFile> {
  const now = Date.now();
  if (cachedManifest && now - cachedManifest.loadedAtMs < MANIFEST_CACHE_TTL_MS) {
    return cachedManifest.data;
  }
  try {
    const manifestPath = path.join(process.cwd(), 'public', 'update-manifest.json');
    const raw = await fs.readFile(manifestPath, 'utf8');
    const parsed = JSON.parse(raw) as UpdateManifestFile;
    if (parsed?.channels?.stable) {
      cachedManifest = { data: parsed, loadedAtMs: now };
      return parsed;
    }
  } catch {
    // Fall back gracefully
  }
  return buildFallbackManifest();
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const channelParam = (searchParams.get('channel') || 'stable').toLowerCase();
  const channel: UpdateChannel = channelParam === 'beta' ? 'beta' : 'stable';
  const currentVersion = (searchParams.get('currentVersion') || '')
    .trim()
    .slice(0, 32)
    .replace(/[^0-9a-zA-Z.-]/g, '');
  const currentCodeRaw = searchParams.get('currentVersionCode') || '';
  const currentVersionCode = Number.parseInt(currentCodeRaw, 10) || 0;

  const manifest = await loadManifestAsync();
  const release = manifest.channels[channel] || manifest.channels.stable;

  const envApkUrl = process.env.MISHKAH_UPDATE_APK_URL?.trim() || '';
  const envApkSha = process.env.MISHKAH_UPDATE_APK_SHA256?.trim() || '';
  const urlOverridden = Boolean(envApkUrl && envApkUrl !== release.android.apkUrl);
  // Never serve stale manifest SHA-256 paired with an overridden APK URL
  const effectiveSha256 = urlOverridden ? envApkSha : envApkSha || release.android.sha256;

  const effectiveRelease: ChannelRelease = {
    ...release,
    android: {
      ...release.android,
      apkUrl: envApkUrl || release.android.apkUrl,
      sha256: effectiveSha256,
      storeUrl: process.env.MISHKAH_ANDROID_STORE_URL?.trim() || release.android.storeUrl,
      fileSizeBytes:
        Number.parseInt(process.env.MISHKAH_UPDATE_APK_SIZE || '', 10) ||
        (urlOverridden ? 0 : release.android.fileSizeBytes),
    },
    ...(release.ota ? { ota: { ...release.ota } } : {}),
    ios: {
      ...release.ios,
      appStoreUrl: process.env.MISHKAH_IOS_STORE_URL?.trim() || release.ios.appStoreUrl,
      testFlightUrl: process.env.MISHKAH_IOS_TESTFLIGHT_URL?.trim() || release.ios.testFlightUrl,
    },
  };

  const updateAvailable = currentVersion
    ? isNewerVersion(
        effectiveRelease.version,
        currentVersion,
        effectiveRelease.versionCode,
        currentVersionCode || undefined
      )
    : false;

  const belowMinimum =
    currentVersion && effectiveRelease.minSupportedVersion
      ? compareSemver(currentVersion, effectiveRelease.minSupportedVersion) < 0
      : false;

  const isMandatory = Boolean(effectiveRelease.mandatory || belowMinimum);

  return NextResponse.json(
    {
      schemaVersion: manifest.schemaVersion,
      appId: manifest.appId,
      serverTime: new Date().toISOString(),
      channel,
      release: effectiveRelease,
      evaluation: {
        currentVersion: currentVersion || null,
        currentVersionCode: currentVersionCode || null,
        updateAvailable,
        isMandatory,
        isSupported: !belowMinimum,
      },
    },
    {
      status: 200,
      headers: CORS_HEADERS,
    }
  );
}
