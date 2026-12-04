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

  // Resolve mobile Gemini key from env or .env.local for standalone Capacitor APK/AAB AI support
  let mobileGeminiKey =
    process.env.NEXT_PUBLIC_MOBILE_GEMINI_KEY ||
    process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    '';
  const envLocalPath = path.join(root, '.env.local');
  if (!mobileGeminiKey && fs.existsSync(envLocalPath)) {
    const envContent = fs.readFileSync(envLocalPath, 'utf8');
    const match = envContent.match(
      /^(?:NEXT_PUBLIC_MOBILE_GEMINI_KEY|NEXT_PUBLIC_GEMINI_API_KEY|GEMINI_API_KEY|GOOGLE_API_KEY)=(.+)$/m
    );
    if (match) {
      mobileGeminiKey = match[1].trim().replace(/^['"]|['"]$/g, '');
    }
  }

  if (!process.env.NEXT_PUBLIC_API_BASE_URL && !mobileGeminiKey) {
    console.warn(
      '[Mishkah Capacitor Export] Warning: Neither NEXT_PUBLIC_API_BASE_URL nor GEMINI_API_KEY is set. Mobile AI will fall back to offline mode unless a custom key is entered in-app.'
    );
  } else if (mobileGeminiKey) {
    console.log('[Mishkah Capacitor Export] Mobile Gemini AI engine enabled for standalone native build.');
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

  const res = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['next', 'build', '--webpack'],
    {
      cwd: root,
      stdio: 'inherit',
      env: {
        ...process.env,
        CAPACITOR_BUILD: 'true',
        ...(mobileGeminiKey ? { NEXT_PUBLIC_MOBILE_GEMINI_KEY: mobileGeminiKey } : {}),
      },
    }
  );

  restoreApi();
  process.exit(res.status ?? 1);
} catch (err) {
  restoreApi();
  console.error(err);
  process.exit(1);
} finally {
  restoreApi();
}
