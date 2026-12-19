import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  Prayer,
  PrayerTimes,
  Qibla,
  SunnahTimes,
} from 'adhan';
import { toHijri } from 'hijri-converter';
import type { AppLocale } from './i18n';
import type { PrayerPhase } from '@/theme/glassTheme';

export type CalculationMethodId =
  | 'MuslimWorldLeague'
  | 'UmmAlQura'
  | 'Egyptian'
  | 'NorthAmerica'
  | 'Algerian'
  | 'Moroccan'
  | 'Tunisian'
  | 'FranceUOIF'
  | 'FranceGMP'
  | 'France15'
  | 'Karachi'
  | 'Kuwait'
  | 'Qatar'
  | 'Dubai'
  | 'Turkey'
  | 'Singapore'
  | 'MoonsightingCommittee';

export type HighLatitudeRuleId = 'auto' | 'middleOfTheNight' | 'seventhOfTheNight' | 'twilightAngle';
export type MadhabId = 'shafi' | 'hanafi';

export interface PrayerMinuteAdjustments {
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

export const CALCULATION_METHODS: { id: CalculationMethodId; labelAr: string; labelEn: string }[] = [
  { id: 'UmmAlQura', labelAr: 'أم القرى — مكة المكرمة', labelEn: 'Umm al-Qura (Makkah)' },
  { id: 'MuslimWorldLeague', labelAr: 'رابطة العالم الإسلامي', labelEn: 'Muslim World League' },
  { id: 'Algerian', labelAr: 'وزارة الشؤون الدينية — الجزائر', labelEn: 'Algeria (Awqaf)' },
  { id: 'Moroccan', labelAr: 'وزارة الأوقاف — المغرب', labelEn: 'Morocco (Habous)' },
  { id: 'Tunisian', labelAr: 'وزارة الشؤون الدينية — تونس', labelEn: 'Tunisia' },
  { id: 'Egyptian', labelAr: 'الهيئة المصرية للمساحة', labelEn: 'Egyptian General Authority' },
  { id: 'FranceGMP', labelAr: 'مسجد باريس الكبير', labelEn: 'Grande Mosquée de Paris' },
  { id: 'France15', labelAr: 'فرنسا وأوروبا (١٥°)', labelEn: 'France / Europe (15°)' },
  { id: 'FranceUOIF', labelAr: 'مسلمو فرنسا UOIF (١٢°)', labelEn: 'France UOIF (12°)' },
  { id: 'Turkey', labelAr: 'رئاسة الشؤون الدينية — تركيا', labelEn: 'Diyanet (Turkey)' },
  { id: 'Kuwait', labelAr: 'وزارة الأوقاف — الكويت', labelEn: 'Kuwait' },
  { id: 'Qatar', labelAr: 'دار التقويم القطري', labelEn: 'Qatar' },
  { id: 'Dubai', labelAr: 'الشؤون الإسلامية — الإمارات', labelEn: 'Dubai / UAE' },
  { id: 'Karachi', labelAr: 'جامعة العلوم الإسلامية — كراتشي', labelEn: 'Karachi' },
  { id: 'NorthAmerica', labelAr: 'ISNA — أمريكا الشمالية', labelEn: 'ISNA (North America)' },
  { id: 'Singapore', labelAr: 'سنغافورة MUIS', labelEn: 'Singapore (MUIS)' },
  { id: 'MoonsightingCommittee', labelAr: 'لجنة تحري الهلال العالمية', labelEn: 'Moonsighting Committee' },
];

export const HIJRI_MONTHS_AR = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الثاني',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة',
];

export const HIJRI_MONTHS_EN = [
  'Muharram',
  'Safar',
  'Rabi I',
  'Rabi II',
  'Jumada I',
  'Jumada II',
  'Rajab',
  'Shaban',
  'Ramadan',
  'Shawwal',
  'Dhu al-Qadah',
  'Dhu al-Hijjah',
];

export type PrayerKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

const PRAYER_NAMES: Record<PrayerKey, { ar: string; en: string; fr: string }> = {
  fajr: { ar: 'الفجر', en: 'Fajr', fr: 'Fajr' },
  sunrise: { ar: 'الشروق', en: 'Sunrise', fr: 'Lever' },
  dhuhr: { ar: 'الظهر', en: 'Dhuhr', fr: 'Dhuhr' },
  asr: { ar: 'العصر', en: 'Asr', fr: 'Asr' },
  maghrib: { ar: 'المغرب', en: 'Maghrib', fr: 'Maghrib' },
  isha: { ar: 'العشاء', en: 'Isha', fr: 'Isha' },
};

export function getPrayerName(key: PrayerKey, locale: AppLocale): string {
  return PRAYER_NAMES[key][locale];
}

function buildParams(
  method: CalculationMethodId,
  madhab: MadhabId,
  highLatitudeRule: HighLatitudeRuleId,
  adjustments: PrayerMinuteAdjustments,
  latitude: number
): CalculationParameters {
  let params: CalculationParameters;
  switch (method) {
    case 'UmmAlQura':
      params = CalculationMethod.UmmAlQura();
      break;
    case 'Egyptian':
      params = CalculationMethod.Egyptian();
      break;
    case 'NorthAmerica':
      params = CalculationMethod.NorthAmerica();
      break;
    case 'Algerian':
      params = CalculationMethod.MuslimWorldLeague();
      params.fajrAngle = 18;
      params.ishaAngle = 17;
      break;
    case 'Moroccan':
      params = CalculationMethod.MuslimWorldLeague();
      params.fajrAngle = 19;
      params.ishaAngle = 17;
      break;
    case 'Tunisian':
    case 'FranceGMP':
      params = CalculationMethod.MuslimWorldLeague();
      params.fajrAngle = 18;
      params.ishaAngle = 18;
      break;
    case 'France15':
      params = CalculationMethod.NorthAmerica();
      params.fajrAngle = 15;
      params.ishaAngle = 15;
      break;
    case 'FranceUOIF':
      params = CalculationMethod.NorthAmerica();
      params.fajrAngle = 12;
      params.ishaAngle = 12;
      break;
    case 'Karachi':
      params = CalculationMethod.Karachi();
      break;
    case 'Kuwait':
      params = CalculationMethod.Kuwait();
      break;
    case 'Qatar':
      params = CalculationMethod.Qatar();
      break;
    case 'Dubai':
      params = CalculationMethod.Dubai();
      break;
    case 'Turkey':
      params = CalculationMethod.Turkey();
      break;
    case 'Singapore':
      params = CalculationMethod.Singapore();
      break;
    case 'MoonsightingCommittee':
      params = CalculationMethod.MoonsightingCommittee();
      break;
    default:
      params = CalculationMethod.MuslimWorldLeague();
      break;
  }

  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  if (highLatitudeRule === 'middleOfTheNight') {
    params.highLatitudeRule = HighLatitudeRule.MiddleOfTheNight;
  } else if (highLatitudeRule === 'seventhOfTheNight') {
    params.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
  } else if (highLatitudeRule === 'twilightAngle') {
    params.highLatitudeRule = HighLatitudeRule.TwilightAngle;
  } else if (Math.abs(latitude) >= 48) {
    params.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
  }

  params.adjustments.fajr = (params.adjustments.fajr || 0) + (adjustments.fajr || 0);
  params.adjustments.sunrise = (params.adjustments.sunrise || 0) + (adjustments.sunrise || 0);
  params.adjustments.dhuhr = (params.adjustments.dhuhr || 0) + (adjustments.dhuhr || 0);
  params.adjustments.asr = (params.adjustments.asr || 0) + (adjustments.asr || 0);
  params.adjustments.maghrib = (params.adjustments.maghrib || 0) + (adjustments.maghrib || 0);
  params.adjustments.isha = (params.adjustments.isha || 0) + (adjustments.isha || 0);
  return params;
}

export interface MoonInfo {
  lunarAgeDays: number;
  illuminationPct: number;
  phaseNameAr: string;
  phaseNameEn: string;
  isWhiteDay: boolean;
  isWaxing: boolean;
}

export function computeMoonInfo(date: Date, hijriDay: number): MoonInfo {
  const synodic = 29.53058867;
  const refNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const diffDays = (date.getTime() - refNewMoonMs) / 86_400_000;
  const age = ((diffDays % synodic) + synodic) % synodic;
  const phase = age / synodic;
  const illuminationPct = Math.round(((1 - Math.cos(2 * Math.PI * phase)) / 2) * 100);
  const isWaxing = phase < 0.5;

  let phaseNameAr = 'محاق';
  let phaseNameEn = 'New Moon';
  if (age < 1.8 || age > 27.7) {
    phaseNameAr = 'محاق';
    phaseNameEn = 'New Moon';
  } else if (age < 6.4) {
    phaseNameAr = 'هلال متزايد';
    phaseNameEn = 'Waxing Crescent';
  } else if (age < 8.4) {
    phaseNameAr = 'تربيع أول';
    phaseNameEn = 'First Quarter';
  } else if (age < 13.7) {
    phaseNameAr = 'أحدب متزايد';
    phaseNameEn = 'Waxing Gibbous';
  } else if (age < 15.8) {
    phaseNameAr = 'بدر مكتمل';
    phaseNameEn = 'Full Moon';
  } else if (age < 21.1) {
    phaseNameAr = 'أحدب متناقص';
    phaseNameEn = 'Waning Gibbous';
  } else if (age < 23.1) {
    phaseNameAr = 'تربيع أخير';
    phaseNameEn = 'Last Quarter';
  } else {
    phaseNameAr = 'هلال متناقص';
    phaseNameEn = 'Waning Crescent';
  }

  return {
    lunarAgeDays: Math.round(age * 10) / 10,
    illuminationPct,
    phaseNameAr,
    phaseNameEn,
    isWhiteDay: hijriDay === 13 || hijriDay === 14 || hijriDay === 15,
    isWaxing,
  };
}

export function safeToHijri(date: Date, offsetDays = 0): { year: number; month: number; day: number } {
  const shifted = new Date(date.getTime() + offsetDays * 86_400_000);
  try {
    const h = toHijri(shifted.getFullYear(), shifted.getMonth() + 1, shifted.getDate());
    return { year: h.hy, month: h.hm, day: h.hd };
  } catch {
    return { year: 1448, month: 1, day: 1 };
  }
}

export function formatHijri(hijri: { year: number; month: number; day: number }, locale: AppLocale): string {
  const monthName =
    locale === 'ar' ? HIJRI_MONTHS_AR[hijri.month - 1] ?? '' : HIJRI_MONTHS_EN[hijri.month - 1] ?? '';
  return locale === 'ar'
    ? `${hijri.day} ${monthName} ${hijri.year} هـ`
    : `${hijri.day} ${monthName} ${hijri.year} AH`;
}

export function formatClock(date: Date, timeZone?: string): string {
  const opts: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  };
  if (timeZone) opts.timeZone = timeZone;
  try {
    return date.toLocaleTimeString('en-GB', opts);
  } catch {
    return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  }
}

export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function computeKaabaDistanceKm(lat: number, lon: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const kLat = 21.4225;
  const kLon = 39.8262;
  const R = 6371;
  const dLat = toRad(kLat - lat);
  const dLon = toRad(kLon - lon);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat)) * Math.cos(toRad(kLat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export interface PrayerSchedule {
  now: Date;
  prayers: Record<PrayerKey, Date>;
  sunnah: { middleOfTheNight: Date; lastThirdOfTheNight: Date };
  nextKey: PrayerKey;
  nextTime: Date;
  prevTime: Date;
  remainingMs: number;
  progressRatio: number;
  phase: PrayerPhase;
  hijri: { year: number; month: number; day: number };
  moon: MoonInfo;
  qiblaBearing: number;
  kaabaDistanceKm: number;
  ramadan: {
    active: boolean;
    isFastingWindow: boolean;
    targetTime: Date;
  };
  occasionBadgeAr: string | null;
}

export function computePrayerSchedule(options: {
  latitude: number;
  longitude: number;
  timeZone?: string;
  method: CalculationMethodId;
  madhab: MadhabId;
  highLatitudeRule: HighLatitudeRuleId;
  adjustments: PrayerMinuteAdjustments;
  hijriOffsetDays?: number;
  now?: Date;
}): PrayerSchedule {
  const now = options.now ?? new Date();
  const coords = new Coordinates(options.latitude, options.longitude);
  const params = buildParams(
    options.method,
    options.madhab,
    options.highLatitudeRule,
    options.adjustments,
    options.latitude
  );

  const pt = new PrayerTimes(coords, now, params);
  const sunnah = new SunnahTimes(pt);

  const prayers: Record<PrayerKey, Date> = {
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
  };

  // Next prayer (falls back to tomorrow's Fajr after Isha)
  const sequence: Array<{ key: PrayerKey; time: Date }> = [
    { key: 'fajr', time: pt.fajr },
    { key: 'sunrise', time: pt.sunrise },
    { key: 'dhuhr', time: pt.dhuhr },
    { key: 'asr', time: pt.asr },
    { key: 'maghrib', time: pt.maghrib },
    { key: 'isha', time: pt.isha },
  ];

  let nextKey: PrayerKey = 'fajr';
  let nextTime: Date;
  let prevTime: Date;

  const upcomingIdx = sequence.findIndex((item) => item.time.getTime() > now.getTime());
  if (upcomingIdx >= 0) {
    nextKey = sequence[upcomingIdx].key;
    nextTime = sequence[upcomingIdx].time;
    if (upcomingIdx > 0) {
      prevTime = sequence[upcomingIdx - 1].time;
    } else {
      const yesterday = new Date(now.getTime() - 86_400_000);
      prevTime = new PrayerTimes(coords, yesterday, params).isha;
    }
  } else {
    const tomorrow = new Date(now.getTime() + 86_400_000);
    const tomorrowPt = new PrayerTimes(coords, tomorrow, params);
    nextKey = 'fajr';
    nextTime = tomorrowPt.fajr;
    prevTime = pt.isha;
  }

  const totalSpan = Math.max(60_000, nextTime.getTime() - prevTime.getTime());
  const remainingMs = Math.max(0, nextTime.getTime() - now.getTime());
  const progressRatio = Math.min(1, Math.max(0.02, 1 - remainingMs / totalSpan));

  // Circadian phase based on active prayer window
  let phase: PrayerPhase = 'isha';
  const cur = pt.currentPrayer(now);
  if (cur === Prayer.Fajr || cur === Prayer.Sunrise) phase = 'fajr';
  else if (cur === Prayer.Dhuhr) phase = 'dhuhr';
  else if (cur === Prayer.Asr) phase = 'asr';
  else if (cur === Prayer.Maghrib) phase = 'maghrib';
  else if (now.getTime() >= sunnah.lastThirdOfTheNight.getTime() || now.getTime() < pt.fajr.getTime()) {
    phase = 'tahajjud';
  } else {
    phase = 'isha';
  }

  const hijri = safeToHijri(now, options.hijriOffsetDays ?? 0);
  const moon = computeMoonInfo(now, hijri.day);
  const qiblaBearing = Qibla(coords);
  const kaabaDistanceKm = computeKaabaDistanceKm(options.latitude, options.longitude);

  const isRamadan = hijri.month === 9;
  const isFastingWindow = now.getTime() >= pt.fajr.getTime() && now.getTime() < pt.maghrib.getTime();
  let ramadanTarget = pt.maghrib;
  if (!isFastingWindow) {
    if (now.getTime() < pt.fajr.getTime()) {
      ramadanTarget = pt.fajr;
    } else {
      const tomorrow = new Date(now.getTime() + 86_400_000);
      ramadanTarget = new PrayerTimes(coords, tomorrow, params).fajr;
    }
  }

  let occasionBadgeAr: string | null = null;
  if (isRamadan) {
    occasionBadgeAr = hijri.day >= 21 && hijri.day % 2 === 1 ? 'ليلة وترية — تحرَّ ليلة القدر' : 'شهر رمضان المبارك';
  } else if (hijri.month === 10 && hijri.day === 1) {
    occasionBadgeAr = 'عيد الفطر المبارك';
  } else if (hijri.month === 12 && hijri.day === 9) {
    occasionBadgeAr = 'يوم عرفة المبارك';
  } else if (hijri.month === 12 && hijri.day >= 10 && hijri.day <= 13) {
    occasionBadgeAr = 'عيد الأضحى وأيام التشريق';
  } else if (hijri.month === 1 && hijri.day === 10) {
    occasionBadgeAr = 'يوم عاشوراء';
  } else if (now.getDay() === 5) {
    occasionBadgeAr = 'يوم الجمعة — نور الكهف والصلاة على النبي ﷺ';
  } else if (moon.isWhiteDay) {
    occasionBadgeAr = 'الأيام البيض — يُسن صيامها';
  } else if (now.getDay() === 1 || now.getDay() === 4) {
    occasionBadgeAr = 'يُسن صيام الاثنين والخميس';
  }

  return {
    now,
    prayers,
    sunnah: {
      middleOfTheNight: sunnah.middleOfTheNight,
      lastThirdOfTheNight: sunnah.lastThirdOfTheNight,
    },
    nextKey,
    nextTime,
    prevTime,
    remainingMs,
    progressRatio,
    phase,
    hijri,
    moon,
    qiblaBearing,
    kaabaDistanceKm,
    ramadan: {
      active: isRamadan,
      isFastingWindow,
      targetTime: ramadanTarget,
    },
    occasionBadgeAr,
  };
}

export interface MonthlyDayRow {
  dateKey: string;
  dayNumber: number;
  weekday: number;
  hijriDay: number;
  hijriMonth: number;
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
  lastThird: Date;
}

export function generateMonthlyTimetable(options: {
  latitude: number;
  longitude: number;
  method: CalculationMethodId;
  madhab: MadhabId;
  highLatitudeRule: HighLatitudeRuleId;
  adjustments: PrayerMinuteAdjustments;
  hijriOffsetDays?: number;
  days?: number;
  startDate?: Date;
}): MonthlyDayRow[] {
  const days = options.days ?? 30;
  const start = options.startDate ?? new Date();
  const coords = new Coordinates(options.latitude, options.longitude);
  const params = buildParams(
    options.method,
    options.madhab,
    options.highLatitudeRule,
    options.adjustments,
    options.latitude
  );

  const rows: MonthlyDayRow[] = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12, 0, 0);
    const pt = new PrayerTimes(coords, d, params);
    const sn = new SunnahTimes(pt);
    const h = safeToHijri(d, options.hijriOffsetDays ?? 0);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    rows.push({
      dateKey,
      dayNumber: d.getDate(),
      weekday: d.getDay(),
      hijriDay: h.day,
      hijriMonth: h.month,
      fajr: pt.fajr,
      sunrise: pt.sunrise,
      dhuhr: pt.dhuhr,
      asr: pt.asr,
      maghrib: pt.maghrib,
      isha: pt.isha,
      lastThird: sn.lastThirdOfTheNight,
    });
  }
  return rows;
}
