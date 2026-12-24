import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const outRoot = path.join('/tmp', 'mishkah-test-build');
fs.rmSync(outRoot, { recursive: true, force: true });
fs.mkdirSync(outRoot, { recursive: true });

// Compile pure-logic engines with the native TypeScript 7.x CLI (works cleanly without legacy JS compiler APIs)
const tmpTsconfigPath = path.join(outRoot, 'tsconfig.test.json');
const tsconfig = {
  compilerOptions: {
    target: 'ES2022',
    module: 'CommonJS',
    moduleResolution: 'node',
    jsx: 'react',
    esModuleInterop: true,
    skipLibCheck: true,
    strict: false,
    outDir: outRoot,
    rootDir: path.join(root, 'src'),
    paths: {
      '@/*': [path.join(root, 'src/*')],
    },
  },
  include: [
    path.join(root, 'src/lib/mirathEngine.ts'),
    path.join(root, 'src/lib/prayerEngine.ts'),
    path.join(root, 'src/lib/tajweedHighlighter.ts'),
    path.join(root, 'src/lib/hifzEngine.ts'),
    path.join(root, 'src/lib/readingSessionEngine.ts'),
    path.join(root, 'src/lib/adhanCeremonyEngine.ts'),
    path.join(root, 'src/lib/notificationIntelligence.ts'),
    path.join(root, 'src/lib/notifications.ts'),
    path.join(root, 'src/lib/adminServerAuth.ts'),
    path.join(root, 'src/lib/appVersion.ts'),
    path.join(root, 'src/lib/onboardingEngine.ts'),
    path.join(root, 'src/lib/ramadanEngine.ts'),
    path.join(root, 'src/data/ramadanData.ts'),
    path.join(root, 'src/data/muezzins.ts'),
    path.join(root, 'src/data/translations.ts'),
    path.join(root, 'src/data/translationsExtra.ts'),
    path.join(root, 'src/data/quranSeed.ts'),
    path.join(root, 'src/types/**/*.d.ts'),
  ],
};
fs.writeFileSync(tmpTsconfigPath, JSON.stringify(tsconfig, null, 2), 'utf8');

const tscBin = path.join(root, 'node_modules', '.bin', 'tsc');
try {
  execFileSync(tscBin, ['-p', tmpTsconfigPath, '--noEmitOnError', 'false'], {
    stdio: 'pipe',
  });
} catch {
  // Ignore unrelated strict emit diagnostics from transitive files if JS output was written
}

// Rewrite emitted `@/` CommonJS require paths to relative paths inside outRoot
function rewriteRequires(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      rewriteRequires(full);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      const content = fs.readFileSync(full, 'utf8');
      if (!content.includes('@/')) continue;
      const updated = content.replace(/require\((['"])@\/([^'"]+)\1\)/g, (_m, q, sub) => {
        const absTarget = path.join(outRoot, sub);
        let rel = path.relative(path.dirname(full), absTarget).replace(/\\/g, '/');
        if (!rel.startsWith('.')) rel = `./${rel}`;
        return `require(${q}${rel}${q})`;
      });
      fs.writeFileSync(full, updated, 'utf8');
    }
  }
}
rewriteRequires(outRoot);

execFileSync(process.execPath, ['--test', path.join(root, 'tests', 'mishkah-engines.test.mjs')], {
  stdio: 'inherit',
  env: {
    ...process.env,
    MISHKAH_TEST_OUT: outRoot,
    NODE_PATH: path.join(root, 'node_modules'),
  },
});
