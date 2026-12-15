import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pkgPath = path.join(root, 'package.json');
const gradlePath = path.join(root, 'android', 'app', 'build.gradle');
const manifestPath = path.join(root, 'public', 'update-manifest.json');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const version = pkg.version;

let versionCode = 0;
if (fs.existsSync(gradlePath)) {
  const gradleText = fs.readFileSync(gradlePath, 'utf8');
  const match = gradleText.match(/versionCode\s+(\d+)/);
  if (match) versionCode = Number.parseInt(match[1], 10);
}
if (!versionCode) {
  const parts = version.split('.').map((p) => Number.parseInt(p, 10) || 0);
  versionCode = (parts[0] || 0) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0);
}

const apkFilename = `Mishkah-v${version}.apk`;
const apkPath = path.join(root, apkFilename);

let sha256 = '';
let fileSizeBytes = 0;

if (fs.existsSync(apkPath)) {
  const buf = fs.readFileSync(apkPath);
  fileSizeBytes = buf.byteLength;
  sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  console.log(`[Mishkah Release] Found ${apkFilename} (${fileSizeBytes} bytes)`);
  console.log(`[Mishkah Release] SHA-256: ${sha256}`);
} else {
  console.log(`[Mishkah Release] Note: ${apkFilename} not found yet; keeping existing apk hash/size if present.`);
}

const otaFilename = `mishkah-ota-v${version}.zip`;
const otaPath = path.join(root, 'public', 'ota', otaFilename);
let otaSha256 = '';
let otaSizeBytes = 0;

if (fs.existsSync(otaPath)) {
  const otaBuf = fs.readFileSync(otaPath);
  otaSizeBytes = otaBuf.byteLength;
  otaSha256 = crypto.createHash('sha256').update(otaBuf).digest('hex');
  console.log(`[Mishkah Release] Found public/ota/${otaFilename} (${otaSizeBytes} bytes)`);
  console.log(`[Mishkah Release] OTA SHA-256: ${otaSha256}`);
}

const apkUrlArg = process.argv.find((a) => a.startsWith('--apk-url='));
const otaUrlArg = process.argv.find((a) => a.startsWith('--ota-url='));
const minNativeArg = process.argv.find((a) => a.startsWith('--min-native-code='));
const channelArg = process.argv.find((a) => a.startsWith('--channel='));
const mandatoryArg = process.argv.includes('--mandatory');

const targetChannel = channelArg ? channelArg.split('=')[1] : 'stable';
if (targetChannel !== 'stable' && targetChannel !== 'beta') {
  console.error(`[Mishkah Release] Invalid channel "${targetChannel}". Must be "stable" or "beta".`);
  process.exit(1);
}
const customApkUrl = apkUrlArg ? apkUrlArg.slice('--apk-url='.length) : '';
const customOtaUrl = otaUrlArg ? otaUrlArg.slice('--ota-url='.length) : '';
const minNativeVersionCode = minNativeArg
  ? Number.parseInt(minNativeArg.slice('--min-native-code='.length), 10) || versionCode
  : prevMinNativeOrDefault(manifestPath, targetChannel, versionCode);

function prevMinNativeOrDefault(mPath, ch, fallbackCode) {
  try {
    if (!fs.existsSync(mPath)) return fallbackCode;
    const parsed = JSON.parse(fs.readFileSync(mPath, 'utf8'));
    return parsed?.channels?.[ch]?.ota?.minNativeVersionCode || fallbackCode;
  } catch {
    return fallbackCode;
  }
}

const manifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  : { schemaVersion: 1, appId: 'app.mishkah.spiritual', channels: {} };

manifest.generatedAt = new Date().toISOString();
const prev = manifest.channels?.[targetChannel] || manifest.channels?.stable || {};

const isSameVersion = prev.version === version;
manifest.channels[targetChannel] = {
  ...prev,
  version,
  versionCode,
  channel: targetChannel,
  releasedAt: new Date().toISOString(),
  mandatory: mandatoryArg ? true : Boolean(prev.mandatory),
  android: {
    ...(prev.android || {}),
    apkUrl: customApkUrl || `https://github.com/Moumene31ds/Mishkah/releases/download/v${version}/${apkFilename}`,
    // Never pair a new version's APK URL with a stale SHA-256 from an older version!
    sha256: sha256 || (isSameVersion ? prev.android?.sha256 || '' : ''),
    fileSizeBytes: fileSizeBytes || (isSameVersion ? prev.android?.fileSizeBytes || 0 : 0),
    minSdk: prev.android?.minSdk || 24,
  },
  ota: {
    bundleUrl: customOtaUrl || `https://mishkah-six.vercel.app/ota/${otaFilename}`,
    sha256: otaSha256 || (isSameVersion ? prev.ota?.sha256 || '' : ''),
    fileSizeBytes: otaSizeBytes || (isSameVersion ? prev.ota?.fileSizeBytes || 0 : 0),
    minNativeVersionCode,
  },
  web: {
    ...(prev.web || {}),
    swVersion: `mishkah-v${version}`,
    forceReload: Boolean(prev.web?.forceReload),
  },
};

fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(
  `[Mishkah Release] Updated public/update-manifest.json -> channel=${targetChannel}, v${version} (#${versionCode})`
);
