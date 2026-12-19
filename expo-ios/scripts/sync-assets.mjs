#!/usr/bin/env node
/**
 * Syncs offline Quran Uthmani, Tafsir Muyassar, adaptive iOS icons & optional .caf Adhan tones
 * from the main Mishkah repository into `expo-ios/` so the Expo app stays 100% self-contained
 * for EAS cloud builds from Linux/Windows/macOS.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXPO_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(EXPO_ROOT, '..');

function copyIfExists(src, dst) {
  if (!fs.existsSync(src)) {
    console.warn(`[sync-assets] skipped missing: ${path.relative(REPO_ROOT, src)}`);
    return false;
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  console.log(`[sync-assets] ✓ ${path.relative(EXPO_ROOT, dst)}`);
  return true;
}

// 1. Offline Quran & Tafsir JSON bundles (for 100% offline Mushaf inside Expo iOS)
copyIfExists(
  path.join(REPO_ROOT, 'public', 'data', 'quran-uthmani.json'),
  path.join(EXPO_ROOT, 'data', 'quran-uthmani.json')
);
copyIfExists(
  path.join(REPO_ROOT, 'public', 'data', 'tafsir-muyassar.json'),
  path.join(EXPO_ROOT, 'data', 'tafsir-muyassar.json')
);

// 2. Adaptive iOS 18/26 AppIcons (Light / Dark / Tinted) + Splash
copyIfExists(
  path.join(REPO_ROOT, 'ios-native', 'AppIcon.appiconset', 'AppIcon-1024.png'),
  path.join(EXPO_ROOT, 'assets', 'icon.png')
);
copyIfExists(
  path.join(REPO_ROOT, 'ios-native', 'AppIcon.appiconset', 'AppIcon-Dark-1024.png'),
  path.join(EXPO_ROOT, 'assets', 'icon-dark.png')
);
copyIfExists(
  path.join(REPO_ROOT, 'ios-native', 'AppIcon.appiconset', 'AppIcon-Tinted-1024.png'),
  path.join(EXPO_ROOT, 'assets', 'icon-tinted.png')
);
copyIfExists(
  path.join(REPO_ROOT, 'public', 'icons', 'mishkah-icon-512.png'),
  path.join(EXPO_ROOT, 'assets', 'splash-icon.png')
);

// 3. Stage Swift extensions from ios-native/ for Expo config plugin reference
const swiftSrcDir = path.join(REPO_ROOT, 'ios-native');
const swiftDstDir = path.join(EXPO_ROOT, 'plugins', 'ios-swift');
if (fs.existsSync(swiftSrcDir)) {
  fs.mkdirSync(swiftDstDir, { recursive: true });
  for (const file of fs.readdirSync(swiftSrcDir)) {
    if (file.endsWith('.swift')) {
      copyIfExists(path.join(swiftSrcDir, file), path.join(swiftDstDir, file));
    }
  }
}

// 4. Copy any prepared .caf notification tones if already converted by scripts/prepare-ios-audio.mjs
const cafSrcDir = path.join(REPO_ROOT, 'ios-native', 'sounds');
const cafDstDir = path.join(EXPO_ROOT, 'assets', 'sounds');
if (fs.existsSync(cafSrcDir)) {
  const cafs = fs.readdirSync(cafSrcDir).filter((f) => f.endsWith('.caf'));
  if (cafs.length > 0) {
    fs.mkdirSync(cafDstDir, { recursive: true });
    for (const f of cafs) {
      copyIfExists(path.join(cafSrcDir, f), path.join(cafDstDir, f));
    }
  }
}

console.log('[sync-assets] Done.');
