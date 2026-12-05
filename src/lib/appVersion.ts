export const APP_VERSION = '6.6.0';
export const APP_VERSION_CODE = 660;
export const APP_RELEASE_DATE = '2026-12-05T18:35:00Z';
export const APP_DEFAULT_CHANNEL = 'stable' as const;
export const APP_PACKAGE_ID = 'app.mishkah.spiritual';

export type UpdateChannel = 'stable' | 'beta';

export interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string;
}

export function parseSemver(input: string): ParsedSemver {
  const cleaned = String(input || '')
    .trim()
    .replace(/^v/i, '');
  const [core, prerelease = ''] = cleaned.split('-');
  const parts = core.split('.').map((p) => {
    const n = Number.parseInt(p, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  return {
    major: parts[0] || 0,
    minor: parts[1] || 0,
    patch: parts[2] || 0,
    prerelease,
  };
}

/**
 * Returns > 0 if `a > b`, < 0 if `a < b`, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  if (pa.patch !== pb.patch) return pa.patch - pb.patch;
  if (!pa.prerelease && pb.prerelease) return 1;
  if (pa.prerelease && !pb.prerelease) return -1;
  return pa.prerelease.localeCompare(pb.prerelease);
}

export function isNewerVersion(
  remoteVersion: string,
  currentVersion: string,
  remoteVersionCode?: number,
  currentVersionCode?: number
): boolean {
  const semverDiff = compareSemver(remoteVersion, currentVersion);
  if (semverDiff !== 0) return semverDiff > 0;
  if (
    typeof remoteVersionCode === 'number' &&
    typeof currentVersionCode === 'number' &&
    remoteVersionCode > 0 &&
    currentVersionCode > 0
  ) {
    return remoteVersionCode > currentVersionCode;
  }
  return false;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}
