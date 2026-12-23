import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const outRoot = process.env.MISHKAH_TEST_OUT || '/tmp/mishkah-test-build';

const { calculateIslamicMirath, DEFAULT_MIRATH_INPUT } = require(path.join(outRoot, 'lib/mirathEngine.js'));
const { computeSolarWindows, computeSolarPrecisionTelemetry, refreshSnapshotTick, getLocalizedOccasion, computePrayerSnapshot } = require(path.join(outRoot, 'lib/prayerEngine.js'));
const { tokenizeWordTajweed } = require(path.join(outRoot, 'lib/tajweedHighlighter.js'));
const { createHifzCard, gradeHifzCardSM2, computeHifzStats } = require(path.join(outRoot, 'lib/hifzEngine.js'));
const { createBoundedRateLimiter, resolveTrustedClientIp, resolveAllowedApiCorsOrigin } = require(path.join(outRoot, 'lib/adminServerAuth.js'));
const { APP_VERSION, APP_VERSION_CODE } = require(path.join(outRoot, 'lib/appVersion.js'));

// ===== Version Sync =====
test('appVersion matches v7.10.1 release', () => {
  assert.equal(APP_VERSION, '7.10.1');
  assert.equal(APP_VERSION_CODE, 7101);
});

// ===== Mirath Engine (Exact BigInt Rational + Extended Fiqh Heirs) =====
test('Mirath: Al-Minbariyyah (Wife + 2 Daughters + Father + Mother -> Awl 24 to 27)', () => {
  const res = calculateIslamicMirath({
    ...DEFAULT_MIRATH_INPUT,
    grossEstate: 270000,
    deceasedGender: 'male',
    spouseCount: 1,
    fatherAlive: true,
    motherAlive: true,
    sonsCount: 0,
    daughtersCount: 2,
  }, 'ar');
  assert.equal(res.aslAlMasala, 24);
  assert.equal(res.awlBase, 27);
  const wives = res.shares.find((s) => s.id === 'wives');
  assert.equal(wives.totalAmount, 30000); // 3/27 of 270000
  const daughters = res.shares.find((s) => s.id === 'daughters');
  assert.equal(daughters.totalAmount, 160000); // 16/27 of 270000
  const sum = res.shares.reduce((a, s) => a + s.totalAmount, 0);
  assert.equal(Math.round(sum), 270000);
});

test('Mirath: Al-Umariyyatan (Husband + Mother + Father)', () => {
  const res = calculateIslamicMirath({
    ...DEFAULT_MIRATH_INPUT,
    grossEstate: 60000,
    deceasedGender: 'female',
    spouseCount: 1,
    fatherAlive: true,
    motherAlive: true,
    sonsCount: 0,
    daughtersCount: 0,
  }, 'en');
  assert.match(res.caseClassification, /Umariyyatan/i);
  assert.equal(res.shares.find((s) => s.id === 'husband').totalAmount, 30000);
  assert.equal(res.shares.find((s) => s.id === 'mother').totalAmount, 10000);
  assert.equal(res.shares.find((s) => s.id === 'father-asabah').totalAmount, 20000);
});

test('Mirath: Kalalah with 2 Maternal Half-Siblings (4:12 -> 1/3 shared equally)', () => {
  const res = calculateIslamicMirath({
    ...DEFAULT_MIRATH_INPUT,
    grossEstate: 90000,
    deceasedGender: 'male',
    spouseCount: 0,
    fatherAlive: false,
    motherAlive: false,
    sonsCount: 0,
    daughtersCount: 0,
    maternalSiblingsCount: 2,
    fullBrothersCount: 1,
  }, 'ar');
  const mat = res.shares.find((s) => s.id === 'maternal-siblings');
  assert.ok(mat);
  assert.equal(mat.totalAmount, 30000);
  assert.equal(mat.perPersonAmount, 15000);
  assert.equal(res.shares.find((s) => s.id === 'brothers').totalAmount, 60000);
});

test('Mirath: Daughter + Son Daughter (1/6 completing 2/3) + Radd', () => {
  const res = calculateIslamicMirath({
    ...DEFAULT_MIRATH_INPUT,
    grossEstate: 40000,
    spouseCount: 0,
    fatherAlive: false,
    motherAlive: false,
    sonsCount: 0,
    daughtersCount: 1,
    daughtersOfSonCount: 1,
  }, 'ar');
  const d = res.shares.find((s) => s.id === 'daughters');
  const dos = res.shares.find((s) => s.id === 'daughters-of-son');
  assert.ok(d && dos);
  assert.equal(d.totalAmount, 30000); // 3/4 after Radd (1/2 : 1/6 = 3 : 1)
  assert.equal(dos.totalAmount, 10000);
});

test('Mirath: Debt-exhausted estate returns explicit empty shares classification', () => {
  const res = calculateIslamicMirath({
    ...DEFAULT_MIRATH_INPUT,
    grossEstate: 50000,
    debts: 60000,
  }, 'ar');
  assert.equal(res.netDistributableEstate, 0);
  assert.equal(res.shares.length, 0);
  assert.match(res.caseClassification, /مستغرقة/);
});

// ===== Prayer Engine =====
test('Prayer: computeSolarWindows guards polar Invalid Date (NaN)', () => {
  const win = computeSolarWindows(new Date('2026-06-21T12:00:00Z'), {
    sunrise: new Date(NaN),
    dhuhr: new Date(NaN),
    maghrib: new Date(NaN),
  });
  assert.equal(Number.isFinite(win.daylightProgressPct), true);
  assert.equal(win.daylightProgressPct, 0);
  assert.equal(win.isDaytime, false);
});

test('Prayer: computeSolarPrecisionTelemetry produces finite values on leap-year Dec 31', () => {
  const tel = computeSolarPrecisionTelemetry(new Date(2024, 11, 31, 12, 0, 0), 21.4225, 300, {
    useAtmosphericRefraction: true,
    pressureHpa: 1013,
    temperatureC: 25,
  });
  assert.equal(Number.isFinite(tel.equationOfTimeMin), true);
  assert.equal(Number.isFinite(tel.solarDeclinationDeg), true);
  assert.equal(Number.isFinite(tel.elevationShiftSec), true);
});

test('Prayer: getLocalizedOccasion handles tashreeq & 9-Muharram tasua for all locales', () => {
  const tasuaFr = getLocalizedOccasion({
    id: 'ashura',
    titleAr: 'يوم تاسوعاء',
    badgeAr: '9 محرم',
    descriptionAr: 'صيام',
    isFastingRecommended: true,
    isRamadan: false,
    isLaylatAlQadrCandidate: false,
    hijriDay: 9,
  }, 9, 'fr');
  assert.match(tasuaFr.title, /9 Mouharram/);

  const tashreeqTr = getLocalizedOccasion({
    id: 'tashreeq',
    titleAr: 'أيام التشريق',
    badgeAr: '11-13',
    descriptionAr: 'تكبير',
    isFastingRecommended: false,
    isRamadan: false,
    isLaylatAlQadrCandidate: false,
  }, 11, 'tr');
  assert.match(tashreeqTr.title, /Teşrik/);
});

test('Prayer: refreshSnapshotTick guards backward NTP jump & updates progressRatio', () => {
  const base = computePrayerSnapshot({
    now: new Date('2026-05-10T10:00:00Z'),
    latitude: 21.4225241,
    longitude: 39.8261818,
    cityAr: 'مكة',
    method: 'UmmAlQura',
    madhab: 'Shafi',
    timeZone: 'Asia/Riyadh',
  });
  const jumpedBack = refreshSnapshotTick(base, new Date(base.timestamp - 5000));
  assert.equal(jumpedBack, null);
  const ticked = refreshSnapshotTick(base, new Date(base.timestamp + 15000));
  assert.ok(ticked);
  assert.ok(ticked.nextPrayer.progressRatio >= base.nextPrayer.progressRatio);
});

// ===== Tajweed Highlighter =====
test('Tajweed: excludes small high rounded zero (\u06DF) and handles Meem Sakinah', () => {
  const qalu = tokenizeWordTajweed('قَالُوا۟', 'أ');
  const wawSeg = qalu.find((s) => s.text.includes('و'));
  assert.ok(wawSeg);
  assert.equal(wawSeg.rule, 'normal');

  const meemIkhfa = tokenizeWordTajweed('تَرْمِيهِم', 'ب');
  assert.equal(meemIkhfa[meemIkhfa.length - 1].rule, 'ikhfa');

  const meemIdgham = tokenizeWordTajweed('لَهُم', 'م');
  assert.equal(meemIdgham[meemIdgham.length - 1].rule, 'ghunnah');
});

test('Tajweed: protects Lam-Alif (لا) ligature from splitting across spans', () => {
  const segs = tokenizeWordTajweed('لَآ', 'إ');
  assert.equal(segs.length, 1);
  assert.equal(segs[0].rule, 'madd');
});

// ===== Hifz SM-2 Engine =====
test('Hifz SM-2: same-day guard prevents exploit & grade 0 keeps card due today', () => {
  const today = '2026-12-22';
  const fresh = createHifzCard(1, 1, 3, today);
  assert.equal(fresh.lastReviewedAt, 0);

  const g1 = gradeHifzCardSM2(fresh, 5, today);
  assert.equal(g1.repetitions, 1);
  assert.equal(g1.intervalDays, 3);

  const g2 = gradeHifzCardSM2(g1, 5, today);
  assert.equal(g2.repetitions, 1); // Guarded!
  assert.equal(g2.intervalDays, 3);

  const lapsed = gradeHifzCardSM2(g1, 0, today);
  assert.equal(lapsed.intervalDays, 0);
  assert.equal(lapsed.nextReviewDateKey, today);

  const stats = computeHifzStats([fresh], today);
  assert.equal(stats.averageRetentionPct, 0); // Unreviewed card has 0% real retention, not synthetic 89%
});

// ===== Security / Auth Server Helpers =====
test('Security: bounded rate limiter & platform-gated IP resolution', () => {
  const allow = createBoundedRateLimiter({ windowMs: 60_000, maxRequests: 2, maxBuckets: 10 });
  assert.equal(allow('ip:1'), true);
  assert.equal(allow('ip:1'), true);
  assert.equal(allow('ip:1'), false);

  const origVercel = process.env.VERCEL;
  delete process.env.VERCEL;
  const fakeReq = {
    headers: {
      get(k) {
        if (k === 'x-vercel-forwarded-for') return '1.2.3.4';
        return null;
      },
    },
  };
  assert.equal(resolveTrustedClientIp(fakeReq), 'unknown');
  process.env.VERCEL = '1';
  assert.equal(resolveTrustedClientIp(fakeReq), '1.2.3.4');
  if (origVercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = origVercel;

  const origEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const httpSameHost = {
    headers: {
      get(k) {
        if (k === 'origin') return 'http://mishkah-six.vercel.app';
        if (k === 'host') return 'mishkah-six.vercel.app';
        return null;
      },
    },
  };
  assert.equal(resolveAllowedApiCorsOrigin(httpSameHost).allowed, false);

  // Mobile Capacitor http://localhost & Vercel preview/production env URLs
  const capHttpLocal = {
    headers: {
      get(k) {
        if (k === 'origin') return 'http://localhost';
        if (k === 'host') return 'mishkah-six.vercel.app';
        return null;
      },
    },
  };
  assert.equal(resolveAllowedApiCorsOrigin(capHttpLocal).allowed, true);

  const origVercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'mishkah-prod.vercel.app';
  const prodEnvReq = {
    headers: {
      get(k) {
        if (k === 'origin') return 'https://mishkah-prod.vercel.app';
        if (k === 'host') return 'internal-deployment.vercel.app';
        return null;
      },
    },
  };
  assert.equal(resolveAllowedApiCorsOrigin(prodEnvReq).allowed, true);
  if (origVercelUrl === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  else process.env.VERCEL_PROJECT_PRODUCTION_URL = origVercelUrl;

  const noOriginFetchNone = {
    headers: {
      get(k) {
        if (k === 'sec-fetch-site') return 'none';
        return null;
      },
    },
  };
  assert.equal(resolveAllowedApiCorsOrigin(noOriginFetchNone).allowed, true);

  const noOriginCrossSite = {
    headers: {
      get(k) {
        if (k === 'sec-fetch-site') return 'cross-site';
        return null;
      },
    },
  };
  assert.equal(resolveAllowedApiCorsOrigin(noOriginCrossSite).allowed, false);

  process.env.NODE_ENV = origEnv;
});
