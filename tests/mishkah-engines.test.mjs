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
const {
  countArabicLetters,
  computeHasanatFromText,
  computeTeleprompterPxPerSec,
  estimateReadingPace,
  getLineHeightValue,
  formatSessionClock,
} = require(path.join(outRoot, 'lib/readingSessionEngine.js'));
const {
  getActiveAdhanPhrase,
  computeIqamaCountdown,
  ADHAN_FAJR_PHRASES,
  ADHAN_STANDARD_PHRASES,
} = require(path.join(outRoot, 'lib/adhanCeremonyEngine.js'));
const {
  evaluateAlertDeliveryPolicy,
  analyzeNotificationScheduleHealth,
} = require(path.join(outRoot, 'lib/notificationIntelligence.js'));
const {
  DEFAULT_NOTIFICATION_SETTINGS,
  mergeNotificationSettings,
  resolvePrayerAdhanSound,
  buildSmartAlertTimeline,
} = require(path.join(outRoot, 'lib/notifications.js'));
const {
  DEFAULT_RAMADAN_STATE,
  isRamadanEditionEnabled,
  computeZakatFitrTotal,
  computeRamadanStats,
  computeFastingJourneyPhase,
  computeKhatmahPacingPlan,
  computeRamadanAnalytics,
  computeRamadanNightThirds,
  generateImsakiyahCsv,
  generateImsakiyahIcs,
  exportRamadanStateJson,
  parseRamadanStateJson,
} = require(path.join(outRoot, 'lib/ramadanEngine.js'));
const {
  QUICK_ONBOARDING_CITIES,
  SPIRITUAL_INTENTS,
  ONBOARDING_STARTER_BACKDROPS,
  sanitizeOnboardingProfile,
  getTimeAwareGreeting,
} = require(path.join(outRoot, 'lib/onboardingEngine.js'));

// ===== Version Sync =====
test('appVersion matches v7.14.0 release', () => {
  assert.equal(APP_VERSION, '7.14.0');
  assert.equal(APP_VERSION_CODE, 7140);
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

// ===== Reading Session Engine =====
test('ReadingSession: Arabic letter counting excludes diacritics and multiplies Hasanat by 10', () => {
  const basmalah = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
  const letters = countArabicLetters(basmalah);
  assert.equal(letters, 19);
  assert.equal(computeHasanatFromText(basmalah), 190);
});

test('ReadingSession: teleprompter speed bounds, line height & reading pace estimate', () => {
  assert.equal(computeTeleprompterPxPerSec(0.1), 11);
  assert.equal(computeTeleprompterPxPerSec(1), 22);
  assert.equal(computeTeleprompterPxPerSec(99), 55);
  assert.equal(getLineHeightValue('compact'), 1.9);
  assert.equal(getLineHeightValue('spacious'), 2.75);
  assert.equal(formatSessionClock(3665), '1:01:05');

  const emptyPace = estimateReadingPace([]);
  assert.equal(emptyPace.estimatedRemainingMinutes, 0);
  const samplePace = estimateReadingPace(['واحد اثنان ثلاثة أربعة خمسة'], 100);
  assert.equal(samplePace.remainingWords, 5);
  assert.equal(samplePace.estimatedRemainingMinutes, 1);
});

// ===== Adhan Ceremony Engine =====
test('AdhanCeremony: standard vs Fajr phrase mapping & Hayya Sunnah response', () => {
  assert.equal(ADHAN_STANDARD_PHRASES.length, 8);
  assert.equal(ADHAN_FAJR_PHRASES.length, 9);

  const hayya = getActiveAdhanPhrase(0.6, false);
  assert.equal(hayya.isHayya, true);
  assert.match(hayya.responseAr, /لا حول/);

  const fajrSpecial = getActiveAdhanPhrase(0.78, true);
  assert.equal(fajrSpecial.isFajrSpecial, true);
  assert.match(fajrSpecial.muezzinAr, /الصلاةُ خيرٌ من النوم/);
});

test('AdhanCeremony: Iqama countdown computes exact bounds and MM:SS', () => {
  const start = 1_700_000_000_000;
  const snap = computeIqamaCountdown(start, 15, start + 30_000);
  assert.equal(snap.totalSeconds, 900);
  assert.equal(snap.remainingSeconds, 870);
  assert.equal(snap.formattedMMSS, '14:30');
  assert.equal(snap.isComplete, false);

  const done = computeIqamaCountdown(start, 15, start + 20 * 60_000);
  assert.equal(done.remainingSeconds, 0);
  assert.equal(done.isComplete, true);
  assert.equal(done.formattedMMSS, '00:00');
});

// ===== Notification Intelligence Engine =====
test('NotificationIntelligence: delivery policy respects mosque quiet, Fajr bypass & anti-fatigue', () => {
  const mosqueOblig = evaluateAlertDeliveryPolicy({
    category: 'adhan',
    prayerKey: 'dhuhr',
    isWithinQuietHours: false,
    quietAllowFajr: true,
    mosqueQuietActive: true,
    pauseNonObligatoryActive: false,
    antiFatigueEnabled: true,
  });
  assert.equal(mosqueOblig.action, 'downgrade_vibrate');

  const fajrBypass = evaluateAlertDeliveryPolicy({
    category: 'adhan',
    prayerKey: 'fajr',
    isWithinQuietHours: true,
    quietAllowFajr: true,
    mosqueQuietActive: false,
    pauseNonObligatoryActive: true,
    antiFatigueEnabled: true,
  });
  assert.equal(fajrBypass.action, 'deliver');
  assert.equal(fajrBypass.recommendedEscalation, 'fajr_persistent');

  const fatigue = evaluateAlertDeliveryPolicy({
    category: 'habit_wird',
    isWithinQuietHours: false,
    quietAllowFajr: true,
    mosqueQuietActive: false,
    pauseNonObligatoryActive: false,
    antiFatigueEnabled: true,
    ignoredCount: 5,
  });
  assert.equal(fatigue.action, 'downgrade_vibrate');
});

test('NotificationIntelligence: schedule health detects disabled obligatory & clusters', () => {
  const now = 1_700_000_000_000;
  const timeline = [
    { fireAt: new Date(now + 10 * 60_000), category: 'adhan', prayerKey: 'asr', title: 'Asr' },
    { fireAt: new Date(now + 12 * 60_000), category: 'athkar', title: 'Athkar' },
  ];
  const health = analyzeNotificationScheduleHealth(
    timeline,
    {
      enabled: true,
      quietHoursEnabled: true,
      quietStartHour: 23,
      quietEndHour: 5,
      quietAllowFajr: false,
      perPrayer: {
        fajr: { enabled: false, mode: 'full_adhan' },
        dhuhr: { enabled: true, mode: 'full_adhan' },
        asr: { enabled: true, mode: 'full_adhan' },
        maghrib: { enabled: true, mode: 'full_adhan' },
        isha: { enabled: true, mode: 'full_adhan' },
      },
    },
    'ar',
    now
  );
  assert.equal(health.obligatoryCount24h, 1);
  assert.equal(health.sunnahCount24h, 1);
  assert.equal(health.healthGrade, 'needs_tuning');
  const codes = health.conflicts.map((c) => c.code);
  assert.ok(codes.includes('disabled_obligatory'));
  assert.ok(codes.includes('quiet_blocks_fajr'));
  assert.ok(codes.includes('dense_cluster'));
});

// ===== Fajr-Only Adhan & Exact Timeline Guards =====
test('Notifications: resolvePrayerAdhanSound restricts Fajr Adhan strictly to Fajr', () => {
  const settings = mergeNotificationSettings({
    ...DEFAULT_NOTIFICATION_SETTINGS,
    muezzinId: 'malek-chebae',
    fajrSpecialAdhan: true,
    perPrayer: {
      ...DEFAULT_NOTIFICATION_SETTINGS.perPrayer,
      dhuhr: { ...DEFAULT_NOTIFICATION_SETTINGS.perPrayer.dhuhr, customMuezzinId: 'malek-chebae' },
      asr: { ...DEFAULT_NOTIFICATION_SETTINGS.perPrayer.asr, customMuezzinId: 'malek-chebae' },
      maghrib: { ...DEFAULT_NOTIFICATION_SETTINGS.perPrayer.maghrib, customMuezzinId: 'malek-chebae' },
      isha: { ...DEFAULT_NOTIFICATION_SETTINGS.perPrayer.isha, customMuezzinId: 'malek-chebae' },
    },
  });

  // Legacy global/non-Fajr malek-chebae must be sanitized
  assert.equal(settings.muezzinId, 'ali-mulla');
  assert.equal(settings.fajrSpecialAdhan, true);
  for (const pk of ['dhuhr', 'asr', 'maghrib', 'isha']) {
    assert.equal(settings.perPrayer[pk].customMuezzinId, undefined);
    const resolved = resolvePrayerAdhanSound(pk, settings);
    assert.equal(resolved.useFajrSpecial, false);
    assert.notEqual(resolved.rawSoundName, 'adhan_fajr');
    assert.notEqual(resolved.rawSoundName, 'adhan_malek_chebae');
    assert.notEqual(resolved.channelId, 'mishkah_adhan_v2_fajr');
  }

  const fajrResolved = resolvePrayerAdhanSound('fajr', settings);
  assert.equal(fajrResolved.useFajrSpecial, true);
  assert.equal(fajrResolved.rawSoundName, 'adhan_fajr');
  assert.equal(fajrResolved.channelId, 'mishkah_adhan_v2_fajr');

  // Even if someone passes an unsanitized object directly into resolvePrayerAdhanSound
  const directCheck = resolvePrayerAdhanSound('dhuhr', {
    muezzinId: 'malek-chebae',
    fajrSpecialAdhan: true,
    perPrayer: {
      ...DEFAULT_NOTIFICATION_SETTINGS.perPrayer,
      dhuhr: { ...DEFAULT_NOTIFICATION_SETTINGS.perPrayer.dhuhr, customMuezzinId: 'malek-chebae' },
    },
  });
  assert.equal(directCheck.useFajrSpecial, false);
  assert.equal(directCheck.rawSoundName, 'adhan_ali_mulla');
});

test('Notifications: buildSmartAlertTimeline assigns Fajr channel ONLY to Fajr Adhan', () => {
  const now = new Date('2026-12-23T00:00:00Z');
  const schedule = computePrayerSnapshot({
    now,
    latitude: 21.4225,
    longitude: 39.8262,
    cityAr: 'مكة المكرمة',
    timeZone: 'Asia/Riyadh',
    method: 'UmmAlQura',
    madhab: 'Shafi',
  });
  const settings = mergeNotificationSettings({
    ...DEFAULT_NOTIFICATION_SETTINGS,
    enabled: true,
    muezzinId: 'malek-chebae',
    fajrSpecialAdhan: true,
  });
  const timeline = buildSmartAlertTimeline({
    schedule,
    settings,
    locale: 'ar',
    horizonDays: 2,
    nowMs: now.getTime(),
  });

  const fajrChannelAlerts = timeline.filter((a) => a.channelId === 'mishkah_adhan_v2_fajr');
  assert.ok(fajrChannelAlerts.length >= 1, 'Expected at least one Fajr Adhan alert');
  for (const a of fajrChannelAlerts) {
    assert.equal(a.category, 'adhan');
    assert.equal(a.prayerKey, 'fajr');
  }
});

// ===== Massive Ramadan Edition (Admin-Gated) =====
test('Ramadan Edition: strictly dormant unless Admin force_on or Admin preview', () => {
  // Default 'auto' and 'force_off' stay OFF for regular users and even admins without preview
  assert.equal(isRamadanEditionEnabled(undefined, false, false), false);
  assert.equal(isRamadanEditionEnabled('auto', false, false), false);
  assert.equal(isRamadanEditionEnabled('force_off', false, false), false);
  assert.equal(isRamadanEditionEnabled('auto', true, false), false);
  assert.equal(isRamadanEditionEnabled('force_off', true, false), false);

  // Non-admin user can NEVER enable preview locally
  assert.equal(isRamadanEditionEnabled('auto', false, true), false);
  assert.equal(isRamadanEditionEnabled('force_off', false, true), false);

  // Authenticated admin CAN preview privately
  assert.equal(isRamadanEditionEnabled('auto', true, true), true);

  // Global admin activation enables for everyone
  assert.equal(isRamadanEditionEnabled('force_on', false, false), true);
  assert.equal(isRamadanEditionEnabled('force_on', true, false), true);
});

test('Ramadan Edition: computeZakatFitrTotal and computeRamadanStats unlock badges accurately', () => {
  assert.equal(computeZakatFitrTotal(4, 170), 680);
  assert.equal(computeZakatFitrTotal(0, 25), 0);
  assert.equal(computeZakatFitrTotal(3, 7.5), 22.5);

  const stats = computeRamadanStats({
    ...DEFAULT_RAMADAN_STATE,
    dayLogs: {
      1: { completedItems: ['fasting', 'suhoor', 'sadaqah'], taraweehRakahs: 20, taraweehAtMosque: true, qiyamRakahs: 0, witrRakahs: 0 },
      2: { completedItems: ['fasting', 'suhoor', 'sadaqah'], taraweehRakahs: 20, taraweehAtMosque: true, qiyamRakahs: 0, witrRakahs: 0 },
      3: { completedItems: ['fasting', 'suhoor', 'sadaqah'], taraweehRakahs: 0, taraweehAtMosque: false, qiyamRakahs: 0, witrRakahs: 0 },
      4: { completedItems: ['fasting', 'suhoor', 'sadaqah'], taraweehRakahs: 0, taraweehAtMosque: false, qiyamRakahs: 0, witrRakahs: 0 },
      5: { completedItems: ['fasting', 'suhoor', 'sadaqah'], taraweehRakahs: 0, taraweehAtMosque: false, qiyamRakahs: 0, witrRakahs: 0 },
    },
    khatmah: {
      targetCount: 1,
      completedJuz: [1, 2, 3, 4, 5, 6, 7],
      extraPagesRead: 0,
    },
    qadrCounterTotal: 100,
    sadaqahDays: [1, 2, 3, 4, 5],
  });

  assert.equal(stats.daysFasted, 5);
  assert.equal(stats.suhoorDays, 5);
  assert.equal(stats.completedJuzCount, 7);
  assert.equal(stats.totalTaraweehRakahs, 40);
  assert.equal(stats.taraweehNights, 2);
  assert.equal(stats.sadaqahDaysCount, 5);
  assert.ok(stats.unlockedBadgeIds.includes('first_fast'));
  assert.ok(stats.unlockedBadgeIds.includes('suhoor_keeper'));
  assert.ok(stats.unlockedBadgeIds.includes('quran_7'));
  assert.ok(stats.unlockedBadgeIds.includes('taraweeh_knight'));
  assert.ok(stats.unlockedBadgeIds.includes('qadr_seeker'));
  assert.ok(stats.unlockedBadgeIds.includes('sadaqah_giver'));
  assert.ok(!stats.unlockedBadgeIds.includes('khatmah_master'));
});

test('Ramadan Edition v7.13.0: pacing, fasting phase, analytics, CSV/ICS & backup round-trip', () => {
  // Fasting journey phases
  const fajrMs = Date.UTC(2026, 2, 1, 5, 0, 0);
  const maghribMs = Date.UTC(2026, 2, 1, 18, 0, 0);
  const goldenPhase = computeFastingJourneyPhase({
    isFastingWindow: true,
    fajrMs,
    maghribMs,
    nowMs: maghribMs - 30 * 60_000,
  });
  assert.equal(goldenPhase.phaseId, 'golden_pre_iftar');
  assert.equal(goldenPhase.isGoldenPreIftarWindow, true);
  assert.equal(goldenPhase.minutesToMaghrib, 30);

  const iftarPhase = computeFastingJourneyPhase({
    isFastingWindow: false,
    fajrMs,
    maghribMs,
    nowMs: maghribMs + 15 * 60_000,
  });
  assert.equal(iftarPhase.phaseId, 'iftar_gratitude');

  // Khatmah adaptive pacing
  const aheadPlan = computeKhatmahPacingPlan(
    { targetCount: 1, completedJuz: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], extraPagesRead: 0 },
    5
  );
  assert.equal(aheadPlan.status, 'ahead');
  assert.ok(aheadPlan.pagesPerDayNeeded > 0);
  assert.ok(aheadPlan.pagesPerPrayerNeeded > 0);

  const donePlan = computeKhatmahPacingPlan(
    {
      targetCount: 1,
      completedJuz: Array.from({ length: 30 }, (_, i) => i + 1),
      extraPagesRead: 0,
    },
    28
  );
  assert.equal(donePlan.pagesRemaining, 0);
  assert.equal(donePlan.percentComplete, 100);

  // Analytics & new badges (streak_7, hydration_master, reflection_scribe, shawwal_planner)
  const dayLogs = {};
  const hydrationByDay = {};
  const reflectionsByDay = {};
  for (let d = 1; d <= 7; d += 1) {
    dayLogs[d] = {
      completedItems: ['fasting', 'suhoor', 'quran_juz', 'adhkar', 'sadaqah'],
      taraweehRakahs: 11,
      taraweehAtMosque: true,
      qiyamRakahs: 0,
      witrRakahs: 0,
    };
    hydrationByDay[d] = 8;
    reflectionsByDay[d] = {
      mood: 'grateful',
      gratitude: 'الحمد لله',
      duaList: 'اللهم الثبات',
      lesson: 'آية مؤثرة',
    };
  }
  const richState = {
    ...DEFAULT_RAMADAN_STATE,
    themePreset: 'makkah-marble',
    dayLogs,
    hydrationByDay,
    reflectionsByDay,
    sadaqahLedger: [
      { id: 's1', day: 1, category: 'iftar', amount: 500, note: 'إفطار', secret: true },
    ],
    shawwalFastedDays: [1, 2, 3, 4, 5, 6],
  };

  const stats = computeRamadanStats(richState);
  assert.ok(stats.unlockedBadgeIds.includes('streak_7'));
  assert.ok(stats.unlockedBadgeIds.includes('hydration_master'));
  assert.ok(stats.unlockedBadgeIds.includes('reflection_scribe'));
  assert.ok(stats.unlockedBadgeIds.includes('shawwal_planner'));

  const analytics = computeRamadanAnalytics(richState);
  assert.equal(analytics.longestFastingStreak, 7);
  assert.equal(analytics.heatmap.length, 30);
  assert.equal(analytics.totalHydrationCups, 56);
  assert.equal(analytics.totalReflections, 7);
  assert.equal(analytics.totalSadaqahAmount, 500);
  assert.ok(analytics.rank.level >= 2);

  // CSV & ICS export
  const sampleRows = [
    {
      day: 1,
      dateIso: '2026-02-18',
      weekdayLabel: 'Wed',
      imsakTime: '05:45',
      fajrTime: '05:55',
      sunriseTime: '07:20',
      dhuhrTime: '13:02',
      asrTime: '16:08',
      maghribTime: '18:35',
      ishaTime: '19:55',
      fastingDurationMinutes: 760,
      fastingDurationLabel: '12h 40m',
      isOddLastTen: false,
    },
  ];
  const csv = generateImsakiyahCsv(sampleRows, 'الجزائر');
  assert.ok(csv.startsWith('\uFEFFCity,Day,Date'));
  assert.ok(csv.includes('2026-02-18'));

  const ics = generateImsakiyahIcs(sampleRows, 'الجزائر');
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('DTSTART:20260218T054500'));
  assert.ok(ics.includes('DTSTART:20260218T183500'));
  assert.ok(ics.includes('END:VCALENDAR'));

  // JSON Backup & Restore round-trip + invalid rejection
  const exported = exportRamadanStateJson(richState);
  const restored = parseRamadanStateJson(exported);
  assert.ok(restored !== null);
  assert.equal(restored.themePreset, 'makkah-marble');
  assert.equal(restored.hydrationByDay[1], 8);
  assert.equal(restored.shawwalFastedDays.length, 6);
  assert.equal(parseRamadanStateJson('not json{{{'), null);
});

test('Onboarding v2.0: cities, intents, profile sanitization & time/Ramadan greetings', () => {
  assert.equal(QUICK_ONBOARDING_CITIES.length, 12);
  assert.equal(SPIRITUAL_INTENTS.length, 5);
  assert.equal(ONBOARDING_STARTER_BACKDROPS.length, 6);
  for (const c of QUICK_ONBOARDING_CITIES) {
    assert.ok(Number.isFinite(c.latitude) && Number.isFinite(c.longitude));
    assert.ok(typeof c.timeZone === 'string' && c.timeZone.includes('/'));
  }

  const sanitized = sanitizeOnboardingProfile({
    intents: ['khatmah', 'invalid_intent', 'khatmah', 'hifz'],
    dailyQuranPages: 20,
    preferredCityId: 'makkah',
    preferredBackdropId: 'kaaba-night',
    preferredMuezzinId: 'ali-mulla',
  });
  assert.deepEqual(sanitized.intents, ['khatmah', 'hifz']);
  assert.equal(sanitized.dailyQuranPages, 20);
  assert.equal(sanitized.preferredCityId, 'makkah');

  const fallback = sanitizeOnboardingProfile('corrupt');
  assert.equal(fallback.dailyQuranPages, 10);
  assert.ok(fallback.intents.length >= 1);

  const ramadanGreet = getTimeAwareGreeting(4, true);
  assert.ok(ramadanGreet.badgeAr.includes('رمضان'));
  const morningGreet = getTimeAwareGreeting(8, false);
  assert.ok(morningGreet.titleAr.includes('صباح'));
  const eveningGreet = getTimeAwareGreeting(21, false);
  assert.ok(eveningGreet.titleAr.includes('مساء'));
});

test('Ramadan Edition v7.14.0: night thirds, 8 themes, challenges, I’tikaf, Tasbih & backup', () => {
  // Night thirds radar handles standard & wrap-around nextFajr
  const maghribMs = Date.UTC(2026, 2, 1, 18, 0, 0);
  const nextFajrMs = Date.UTC(2026, 2, 2, 6, 0, 0); // 12h night
  const thirdsAtLast = computeRamadanNightThirds({
    maghribMs,
    nextFajrMs,
    nowMs: Date.UTC(2026, 2, 2, 3, 0, 0),
  });
  assert.equal(thirdsAtLast.nightDurationMinutes, 720);
  assert.equal(thirdsAtLast.isNightNow, true);
  assert.equal(thirdsAtLast.isLastThirdNow, true);
  assert.equal(thirdsAtLast.lastThirdStartMs, Date.UTC(2026, 2, 2, 2, 0, 0));

  const thirdsReversed = computeRamadanNightThirds({
    maghribMs,
    nextFajrMs: Date.UTC(2026, 2, 1, 6, 0, 0), // earlier timestamp wraps +24h
    nowMs: Date.UTC(2026, 2, 1, 19, 0, 0),
  });
  assert.equal(thirdsReversed.nightDurationMinutes, 720);
  assert.equal(thirdsReversed.isNightNow, true);
  assert.equal(thirdsReversed.isLastThirdNow, false);

  const megaState = {
    ...DEFAULT_RAMADAN_STATE,
    themePreset: 'madinah-noor',
    completedChallengeDays: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    itikafCompletedBlocks: ['isha_adhkar', 'taraweeh_block', 'quran_block', 'tahajjud_block'],
    itikafFocusMinutesTotal: 45,
    tasbihCountsByPreset: { qadr_dua: 300, sahar_istighfar: 250 },
    tasbihActivePresetId: 'sahar_istighfar',
    suhoorAlertEnabled: false,
  };

  const stats = computeRamadanStats(megaState);
  assert.equal(stats.completedChallengesCount, 10);
  assert.equal(stats.totalRamadanTasbih, 550);
  assert.equal(stats.itikafFocusMinutesTotal, 45);
  assert.ok(stats.unlockedBadgeIds.includes('challenge_hero'));
  assert.ok(stats.unlockedBadgeIds.includes('itikaf_guardian'));
  assert.ok(stats.unlockedBadgeIds.includes('tasbih_crescent'));

  const analytics = computeRamadanAnalytics(megaState);
  assert.ok(analytics.rank.level >= 3);

  const exported = exportRamadanStateJson(megaState);
  const restored = parseRamadanStateJson(exported);
  assert.ok(restored !== null);
  assert.equal(restored.themePreset, 'madinah-noor');
  assert.equal(restored.completedChallengeDays.length, 10);
  assert.equal(restored.itikafFocusMinutesTotal, 45);
  assert.equal(restored.tasbihCountsByPreset.qadr_dua, 300);
  assert.equal(restored.suhoorAlertEnabled, false);

  // Verify new theme validation accepts aqsa-amber & fajr-velvet
  assert.equal(
    parseRamadanStateJson(JSON.stringify({ themePreset: 'aqsa-amber' })).themePreset,
    'aqsa-amber'
  );
  assert.equal(
    parseRamadanStateJson(JSON.stringify({ themePreset: 'fajr-velvet' })).themePreset,
    'fajr-velvet'
  );
});
