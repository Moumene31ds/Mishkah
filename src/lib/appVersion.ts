export const APP_VERSION = '7.13.1';
export const APP_VERSION_CODE = 7131;
export const APP_RELEASE_DATE = '2026-12-23T20:05:00Z';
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
  // SemVer 2.0.0: strip +build metadata before comparing
  const withoutBuild = cleaned.split('+')[0] || '';
  const dashIdx = withoutBuild.indexOf('-');
  const core = dashIdx >= 0 ? withoutBuild.slice(0, dashIdx) : withoutBuild;
  const prerelease = dashIdx >= 0 ? withoutBuild.slice(dashIdx + 1) : '';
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

function comparePrerelease(a: string, b: string): number {
  if (a === b) return 0;
  if (!a && b) return 1;
  if (a && !b) return -1;
  const aIds = a.split('.');
  const bIds = b.split('.');
  const len = Math.max(aIds.length, bIds.length);
  const numericRe = /^\d+$/;
  for (let i = 0; i < len; i += 1) {
    const ai = aIds[i];
    const bi = bIds[i];
    if (ai === undefined) return -1;
    if (bi === undefined) return 1;
    if (ai === bi) continue;
    const aNum = numericRe.test(ai);
    const bNum = numericRe.test(bi);
    if (aNum && bNum) {
      const diff = Number(ai) - Number(bi);
      if (diff !== 0) return diff;
    } else if (aNum && !bNum) {
      return -1;
    } else if (!aNum && bNum) {
      return 1;
    } else {
      return ai < bi ? -1 : 1;
    }
  }
  return 0;
}

/**
 * Returns > 0 if `a > b`, < 0 if `a < b`, 0 if equal (SemVer 2.0.0).
 */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  if (pa.patch !== pb.patch) return pa.patch - pb.patch;
  return comparePrerelease(pa.prerelease, pb.prerelease);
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
