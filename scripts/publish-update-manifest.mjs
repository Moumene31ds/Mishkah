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
  versionCode = (parts[0] || 0) * 100 + (parts[1] || 0) * 10 + (parts[2] || 0);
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

const apkUrlArg = process.argv.find((a) => a.startsWith('--apk-url='));
const channelArg = process.argv.find((a) => a.startsWith('--channel='));
const mandatoryArg = process.argv.includes('--mandatory');

const targetChannel = channelArg ? channelArg.split('=')[1] : 'stable';
const customApkUrl = apkUrlArg ? apkUrlArg.slice('--apk-url='.length) : '';

const manifest = fs.existsSync(manifestPath)
  ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  : { schemaVersion: 1, appId: 'app.mishkah.spiritual', channels: {} };

manifest.generatedAt = new Date().toISOString();
const prev = manifest.channels?.[targetChannel] || manifest.channels?.stable || {};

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
    sha256: sha256 || prev.android?.sha256 || '',
    fileSizeBytes: fileSizeBytes || prev.android?.fileSizeBytes || 0,
    minSdk: prev.android?.minSdk || 24,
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
