#!/usr/bin/env node
/**
 * Converts Mishkah Adhan & alert tones into iOS-compliant `.caf` notification sounds
 * (trimmed to <= 29.5s per Apple UNNotificationSound 30-second limit).
 *
 * Usage on macOS (uses built-in `afconvert` or `ffmpeg`) or Linux (`ffmpeg`):
 *   node scripts/prepare-ios-audio.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const SOURCE_DIRS = [
  path.join(ROOT, 'android', 'app', 'src', 'main', 'res', 'raw'),
  path.join(ROOT, 'public', 'audio', 'adhan'),
  path.join(ROOT, 'public', 'audio', 'tones'),
];
const OUT_DIR = path.join(ROOT, 'ios-native', 'sounds');

fs.mkdirSync(OUT_DIR, { recursive: true });

function normalizeIOSName(fileName) {
  return fileName
    .replace(/\.(mp3|wav|m4a)$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function hasBinary(bin) {
  try {
    execFileSync('which', [bin], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const useFfmpeg = hasBinary('ffmpeg');
const useFfprobe = hasBinary('ffprobe');
const useAfconvert = hasBinary('afconvert');

function probeDurationSec(filePath) {
  if (!useFfprobe) return null;
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
      { encoding: 'utf8' }
    ).trim();
    const num = Number.parseFloat(out);
    return Number.isFinite(num) ? num : null;
  } catch {
    return null;
  }
}

if (!useFfmpeg && !useAfconvert) {
  console.error('❌ Neither `ffmpeg` nor macOS `afconvert` was found in PATH.');
  console.error('   Run this script on macOS (uses built-in afconvert) or install ffmpeg.');
  process.exit(1);
}

const sources = [];
const seenNames = new Set();
for (const dir of SOURCE_DIRS) {
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir)) {
    if (!/\.(mp3|wav|m4a)$/i.test(file)) continue;
    const baseName = normalizeIOSName(file);
    if (!baseName || seenNames.has(baseName)) continue;
    seenNames.add(baseName);
    sources.push({ srcPath: path.join(dir, file), file, baseName });
  }
}

if (sources.length === 0) {
  console.error('❌ No source audio files found in android/raw or public/audio.');
  process.exit(1);
}

let converted = 0;
for (const { srcPath, file, baseName } of sources) {
  const outPath = path.join(OUT_DIR, `${baseName}.caf`);

  try {
    if (useFfmpeg) {
      const dur = probeDurationSec(srcPath);
      const ffmpegArgs = ['-y', '-i', srcPath, '-t', '29.2'];
      if (dur === null || dur > 27.5) {
        ffmpegArgs.push('-af', 'afade=t=out:st=27.5:d=1.7');
      }
      ffmpegArgs.push('-acodec', 'pcm_s16le', '-ar', '22050', '-ac', '1', outPath);
      execFileSync('ffmpeg', ffmpegArgs, { stdio: 'ignore' });
    } else if (useAfconvert) {
      console.warn(
        `⚠️ afconvert cannot trim ${file} to <=29.2s automatically; install ffmpeg for guaranteed iOS 30s notification compliance.`
      );
      execFileSync(
        'afconvert',
        ['-f', 'caff', '-d', 'LEI16@22050', '-c', '1', srcPath, outPath],
        { stdio: 'ignore' }
      );
    }
    converted += 1;
    console.log(`✓ ${file} -> ios-native/sounds/${baseName}.caf`);
  } catch (err) {
    console.warn(`⚠️ Failed to convert ${file}:`, err instanceof Error ? err.message : err);
  }
}

console.log(`\nDone: converted ${converted}/${sources.length} audio files to ${OUT_DIR}`);
