import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const apiDir = path.join(root, 'src', 'app', 'api');
const stashDir = path.join(root, '.capacitor_api_stash');

let movedApi = false;

function restoreApi() {
  if (movedApi && fs.existsSync(stashDir) && !fs.existsSync(apiDir)) {
    fs.renameSync(stashDir, apiDir);
    movedApi = false;
  }
}

process.on('SIGINT', () => {
  restoreApi();
  process.exit(130);
});
process.on('SIGTERM', () => {
  restoreApi();
  process.exit(143);
});

try {
  // Auto-recover if a previous build was killed via SIGKILL/OOM while src/app/api was stashed
  if (!fs.existsSync(apiDir) && fs.existsSync(stashDir)) {
    console.warn('[Mishkah Capacitor Export] Restoring stashed src/app/api from interrupted build...');
    fs.renameSync(stashDir, apiDir);
  }

  if (!process.env.NEXT_PUBLIC_API_BASE_URL) {
    console.warn(
      '[Mishkah Capacitor Export] Warning: NEXT_PUBLIC_API_BASE_URL is not set. Mobile AI calls will require a backend base URL or user-entered BYOK key inside Security Vault.'
    );
  }

  // Next.js static export (`output: 'export'`) does not include server API route handlers.
  // Stash `src/app/api` cleanly during the Capacitor static bundle build and restore immediately.
  if (fs.existsSync(apiDir)) {
    if (fs.existsSync(stashDir)) {
      throw new Error('Found leftover .capacitor_api_stash directory alongside src/app/api; aborting to protect src/app/api.');
    }
    fs.renameSync(apiDir, stashDir);
    movedApi = true;
  }

  // Clear .next and .next/dev types cache referencing API routes before static export
  for (const relDir of ['.next/types', '.next/dev/types']) {
    const absTypesDir = path.join(root, relDir);
    if (fs.existsSync(absTypesDir)) {
      fs.rmSync(absTypesDir, { recursive: true, force: true });
    }
  }

  const sanitizedEnv = { ...process.env, CAPACITOR_BUILD: 'true' };
  // Never inline server secrets or legacy mobile Gemini keys into the static Capacitor JS bundle
  delete sanitizedEnv.NEXT_PUBLIC_MOBILE_GEMINI_KEY;
  delete sanitizedEnv.NEXT_PUBLIC_GEMINI_API_KEY;

  const res = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['next', 'build', '--webpack'],
    {
      cwd: root,
      stdio: 'inherit',
      env: sanitizedEnv,
    }
  );

  // Strip public/ota/*.zip from static export so stale multi-MB OTA zips are never bundled inside APK/AAB
  const exportedOtaDir = path.join(root, 'out', 'ota');
  if (fs.existsSync(exportedOtaDir)) {
    fs.rmSync(exportedOtaDir, { recursive: true, force: true });
  }

  restoreApi();
  process.exit(res.status ?? 1);
} catch (err) {
  restoreApi();
  console.error(err);
  process.exit(1);
} finally {
  restoreApi();
}
