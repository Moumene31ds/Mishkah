import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  Prayer,
  PrayerTimes,
  Qibla,
  Rounding,
  Shafaq,
  SunnahTimes,
} from 'adhan';
import { toHijri } from 'hijri-converter';
import type { AppLocale } from '@/data/translations';

export type CalculationMethodId =
  | 'MuslimWorldLeague'
  | 'UmmAlQura'
  | 'Egyptian'
  | 'NorthAmerica'
  | 'Algerian'
  | 'Moroccan'
  | 'Tunisian'
  | 'LibyaAwqaf'
  | 'JordanAwqaf'
  | 'FranceUOIF'
  | 'FranceGMP'
  | 'France15'
  | 'LondonUnified'
  | 'GermanyIZM'
  | 'RussiaSAMR'
  | 'MoonsightingCommittee'
  | 'Singapore'
  | 'IndonesiaKemenag'
  | 'MalaysiaJAKIM'
  | 'Karachi'
  | 'Kuwait'
  | 'Qatar'
  | 'Dubai'
  | 'Turkey'
  | 'CustomAngles';

export type PrayerRoundingMode = 'official' | 'sharia_precaution' | 'exact_seconds';
export type ShafaqRuleId = 'general' | 'ahmer' | 'abyad';
export type PolarResolutionId = 'aqrabBalad' | 'aqrabYaum' | 'unresolved';

export interface PrayerPrecisionConfig {
  roundingMode: PrayerRoundingMode;
  useElevationDip: boolean;
  customElevationMeters: number | null;
  customFajrAngle: number;
  customIshaAngle: number;
  useAtmosphericRefraction?: boolean;
  pressureHpa?: number;
  temperatureC?: number;
  shafaqRule?: ShafaqRuleId;
  polarResolution?: PolarResolutionId;
}

export const DEFAULT_PRECISION_CONFIG: PrayerPrecisionConfig = {
  roundingMode: 'official',
  useElevationDip: false,
  customElevationMeters: null,
  customFajrAngle: 18.0,
  customIshaAngle: 17.0,
  useAtmosphericRefraction: false,
  pressureHpa: 1010,
  temperatureC: 15,
  shafaqRule: 'general',
  polarResolution: 'aqrabBalad',
};

export interface AstronomyDiagnostics {
  equationOfTimeMin: number;
  solarDeclinationDeg: number;
  elevationMeters: number;
  horizonDipDeg: number;
  elevationShiftSec: number;
  atmosphericRefractionArcmin?: number;
  qiblaMagneticDeclinationDeg?: number;
  fajrAngle: number;
  ishaAngleLabel: string;
  roundingMode: PrayerRoundingMode;
}

export type HighLatitudeRuleId =
  | 'auto'
  | 'middleOfTheNight'
  | 'seventhOfTheNight'
  | 'twilightAngle';

export interface PrayerMinuteAdjustments {
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

export const DEFAULT_PRAYER_ADJUSTMENTS: PrayerMinuteAdjustments = {
  fajr: 0,
  sunrise: 0,
  dhuhr: 0,
  asr: 0,
  maghrib: 0,
  isha: 0,
};

export type MadhabId = 'shafi' | 'hanafi';

export type PrayerPhase =
  | 'fajr'
  | 'dhuhr'
  | 'asr'
  | 'maghrib'
  | 'isha'
  | 'tahajjud';

export interface CircadianPalette {
  phase: PrayerPhase;
  labelAr: string;
  subtitleAr: string;
  colorDeep: [number, number, number];
  colorMid: [number, number, number];
  colorGlow: [number, number, number];
  colorAccent: [number, number, number];
  fluidColor: [number, number, number];
  accentHex: string;
}

export interface IslamicOccasion {
  id: string;
  titleAr: string;
  badgeAr: string;
  descriptionAr: string;
  isFastingRecommended: boolean;
  isRamadan: boolean;
  isLaylatAlQadrCandidate: boolean;
  hijriDay?: number;
}

export interface MoonAstronomy {
  azimuthDeg: number;
  altitudeDeg: number;
  illuminationPct: number;
  lunarAgeDays: number;
  phaseNameAr: string;
  isWaxing: boolean;
  crescentTiltDeg: number;
  elongationDeg: number;
  visibilityStatus: 'naked_eye' | 'optical_aid' | 'not_visible';
}

export interface PrayerEntry {
  key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  nameAr: string;
  time: Date;
  formattedTime: string;
}

export interface PrayerScheduleSnapshot {
  timestamp: number;
  coordinates: {
    latitude: number;
    longitude: number;
    cityAr: string;
    timeZone?: string;
    altitudeMeters?: number | null;
  };
  method: CalculationMethodId;
  madhab: MadhabId;
  highLatitudeRule: HighLatitudeRuleId;
  adjustments: PrayerMinuteAdjustments;
  precisionConfig?: Partial<PrayerPrecisionConfig>;
  prayers: {
    fajr: Date;
    sunrise: Date;
    dhuhr: Date;
    asr: Date;
    maghrib: Date;
    isha: Date;
  };
  entries: PrayerEntry[];
  sunnah: {
    middleOfTheNight: Date;
    lastThirdOfTheNight: Date;
    nightStart: Date;
    nightEnd: Date;
  };
  nextPrayer: {
    key: string;
    nameAr: string;
    time: Date;
    remainingMs: number;
    formattedCountdown: string;
    progressRatio: number;
  };
  ramadanFasting: {
    active: boolean;
    targetLabelAr: string;
    remainingMs: number;
    formattedCountdown: string;
    isFastingWindow: boolean;
  };
  qiblaBearing: number;
  solarElevationDeg: number;
  phase: PrayerPhase;
  palette: CircadianPalette;
  hijri: { year: number; month: number; day: number; monthNameAr: string };
  hijriFormatted: string;
  occasions: IslamicOccasion[];
  moon: MoonAstronomy;
  astronomyDiagnostics?: AstronomyDiagnostics;
}

export const CALCULATION_METHODS: { id: CalculationMethodId; labelAr: string }[] = [
  { id: 'MuslimWorldLeague', labelAr: 'رابطة العالم الإسلامي (١٨° / ١٧°)' },
  { id: 'UmmAlQura', labelAr: 'أم القرى — مكة المكرمة (١٨.٥° / ٩٠ د)' },
  { id: 'Algerian', labelAr: 'وزارة الشؤون الدينية والأوقاف — الجزائر (١٨° / ١٧° رسمي)' },
  { id: 'Moroccan', labelAr: 'وزارة الأوقاف والشؤون الإسلامية — المغرب (١٩° / ١٧° رسمي)' },
  { id: 'Tunisian', labelAr: 'وزارة الشؤون الدينية — تونس (١٨° / ١٨°)' },
  { id: 'LibyaAwqaf', labelAr: 'الهيئة العامة للأوقاف — ليبيا (١٨° / ١٨°)' },
  { id: 'Egyptian', labelAr: 'الهيئة المصرية العامة للمساحة (١٩.٥° / ١٧.٥°)' },
  { id: 'JordanAwqaf', labelAr: 'وزارة الأوقاف — الأردن وفلسطين (١٨° / ١٨° + تمكين المغرب)' },
  { id: 'FranceGMP', labelAr: 'مسجد باريس الكبير — فرنسا (١٨° / ١٨°)' },
  { id: 'France15', labelAr: 'التقويم الموحد — فرنسا وأوروبا (١٥° / ١٥°)' },
  { id: 'FranceUOIF', labelAr: 'مسلمو فرنسا UOIF (١٢° / ١٢°)' },
  { id: 'LondonUnified', labelAr: 'التقويم الموحد — لندن والمملكة المتحدة (١٨° / ١٧°)' },
  { id: 'GermanyIZM', labelAr: 'المجلس الإسلامي / DITIB — ألمانيا (١٨° / ١٧°)' },
  { id: 'RussiaSAMR', labelAr: 'الإدارة الدينية لمسلمي روسيا (١٦° / ١٥°)' },
  { id: 'NorthAmerica', labelAr: 'ISNA — أمريكا الشمالية وكندا (١٥° / ١٥°)' },
  { id: 'MoonsightingCommittee', labelAr: 'لجنة تحري الهلال العالمية' },
  { id: 'Kuwait', labelAr: 'وزارة الأوقاف — الكويت (١٨° / ١٧.٥°)' },
  { id: 'Qatar', labelAr: 'دار التقويم القطري (١٨° / ٩٠ د)' },
  { id: 'Dubai', labelAr: 'الشؤون الإسلامية — الإمارات (١٨.٢° / ١٨.٢°)' },
  { id: 'Turkey', labelAr: 'رئاسة الشؤون الدينية Diyanet — تركيا' },
  { id: 'IndonesiaKemenag', labelAr: 'وزارة الشؤون الدينية — إندونيسيا Kemenag (٢٠° / ١٨°)' },
  { id: 'MalaysiaJAKIM', labelAr: 'إدارة التنمية الإسلامية — ماليزيا JAKIM (٢٠° / ١٨°)' },
  { id: 'Singapore', labelAr: 'سنغافورة MUIS (٢٠° / ١٨°)' },
  { id: 'Karachi', labelAr: 'جامعة العلوم الإسلامية — كراتشي (١٨° / ١٨°)' },
  { id: 'CustomAngles', labelAr: 'زوايا فلكية مخصصة دقيقة (٠.١°)' },
];

export const HIGH_LATITUDE_RULES: { id: HighLatitudeRuleId; labelAr: string }[] = [
  { id: 'auto', labelAr: 'تلقائي حسب خط العرض' },
  { id: 'middleOfTheNight', labelAr: 'تقدير نصف الليل (حنابلة/أوروبا)' },
  { id: 'seventhOfTheNight', labelAr: 'تقدير سُبع الليل (فوق ٤٨° شمالًا)' },
  { id: 'twilightAngle', labelAr: 'تناسب زاوية الشفق النسبي' },
];

export const HIJRI_MONTHS_AR = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الآخر',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة',
];

export const CIRCADIAN_PALETTES: Record<PrayerPhase, CircadianPalette> = {
  fajr: {
    phase: 'fajr',
    labelAr: 'شفق الفجر',
    subtitleAr: 'نور الفجر الصادق وسكينة البكور',
    colorDeep: [0.024, 0.032, 0.098],
    colorMid: [0.22, 0.14, 0.36],
    colorGlow: [0.58, 0.71, 0.98],
    colorAccent: [0.89, 0.56, 0.72],
    fluidColor: [0.36, 0.48, 0.86],
    accentHex: '#a5b4fc',
  },
  dhuhr: {
    phase: 'dhuhr',
    labelAr: 'صفاء الظهر',
    subtitleAr: 'ضياء الظهيرة ووضوح النهار',
    colorDeep: [0.028, 0.082, 0.17],
    colorMid: [0.09, 0.27, 0.49],
    colorGlow: [0.46, 0.79, 0.98],
    colorAccent: [0.85, 0.94, 1.0],
    fluidColor: [0.18, 0.58, 0.84],
    accentHex: '#7dd3fc',
  },
  asr: {
    phase: 'asr',
    labelAr: 'دفء العصر',
    subtitleAr: 'انكسار الضوء وهدوء ما قبل الغروب',
    colorDeep: [0.062, 0.078, 0.145],
    colorMid: [0.36, 0.23, 0.15],
    colorGlow: [0.95, 0.74, 0.42],
    colorAccent: [0.68, 0.82, 0.92],
    fluidColor: [0.84, 0.61, 0.31],
    accentHex: '#fcd34d',
  },
  maghrib: {
    phase: 'maghrib',
    labelAr: 'وهج المغرب والإفطار',
    subtitleAr: 'شفق الغروب الذهبي واستجابة الدعاء',
    colorDeep: [0.09, 0.032, 0.075],
    colorMid: [0.49, 0.18, 0.11],
    colorGlow: [0.98, 0.64, 0.25],
    colorAccent: [0.95, 0.37, 0.38],
    fluidColor: [0.92, 0.49, 0.18],
    accentHex: '#fbbf24',
  },
  isha: {
    phase: 'isha',
    labelAr: 'سكون العشاء',
    subtitleAr: 'عمق الليل النيلي وأنس المناجاة',
    colorDeep: [0.016, 0.022, 0.068],
    colorMid: [0.07, 0.11, 0.27],
    colorGlow: [0.48, 0.56, 0.96],
    colorAccent: [0.32, 0.81, 0.74],
    fluidColor: [0.29, 0.38, 0.82],
    accentHex: '#818cf8',
  },
  tahajjud: {
    phase: 'tahajjud',
    labelAr: 'الثلث الأخير والتهجد',
    subtitleAr: 'تجلي السحر ونور القيام الخفي',
    colorDeep: [0.012, 0.032, 0.048],
    colorMid: [0.055, 0.25, 0.23],
    colorGlow: [0.22, 0.88, 0.69],
    colorAccent: [0.56, 0.34, 0.92],
    fluidColor: [0.14, 0.71, 0.57],
    accentHex: '#34d399',
  },
};

export function getCalculationParameters(
  methodId: CalculationMethodId,
  madhabId: MadhabId,
  options?: {
    latitude?: number;
    highLatitudeRule?: HighLatitudeRuleId;
    adjustments?: Partial<PrayerMinuteAdjustments>;
    isRamadan?: boolean;
    customFajrAngle?: number;
    customIshaAngle?: number;
    shafaqRule?: ShafaqRuleId;
    polarResolution?: PolarResolutionId;
    unrounded?: boolean;
  }
): CalculationParameters {
  let params: CalculationParameters;
  switch (methodId) {
    case 'UmmAlQura':
      params = CalculationMethod.UmmAlQura();
      if (options?.isRamadan) {
        params.ishaInterval = 120;
      }
      break;
    case 'Egyptian':
      params = CalculationMethod.Egyptian();
      break;
    case 'NorthAmerica':
      params = CalculationMethod.NorthAmerica();
      break;
    case 'Algerian': {
      // Algerian Ministry of Religious Affairs (MARA): Fajr 18°, Isha 17°, +1m Dhuhr post-Zawal safety
      params = CalculationMethod.Other();
      params.fajrAngle = 18;
      params.ishaAngle = 17;
      params.methodAdjustments.dhuhr = 1;
      break;
    }
    case 'Moroccan': {
      // Ministry of Habous & Islamic Affairs (Morocco): Fajr 19°, Isha 17° + Official Habous tamkin offsets
      params = CalculationMethod.Other();
      params.fajrAngle = 19;
      params.ishaAngle = 17;
      params.methodAdjustments = {
        ...params.methodAdjustments,
        sunrise: -4,
        dhuhr: 5,
        asr: 1,
        maghrib: 4,
      };
      break;
    }
    case 'Tunisian': {
      params = CalculationMethod.Other();
      params.fajrAngle = 18;
      params.ishaAngle = 18;
      params.methodAdjustments.dhuhr = 1;
      break;
    }
    case 'LibyaAwqaf': {
      params = CalculationMethod.Other();
      params.fajrAngle = 18;
      params.ishaAngle = 18;
      params.methodAdjustments.dhuhr = 1;
      break;
    }
    case 'JordanAwqaf': {
      // Jordanian & Palestinian Ministry of Awqaf: Fajr 18°, Isha 18°, +1m Dhuhr, +5m Maghrib horizon safety
      params = CalculationMethod.Other();
      params.fajrAngle = 18;
      params.ishaAngle = 18;
      params.methodAdjustments = {
        ...params.methodAdjustments,
        dhuhr: 1,
        maghrib: 5,
      };
      break;
    }
    case 'FranceGMP': {
      // Grande Mosquée de Paris: 18° / 18°
      params = CalculationMethod.Other();
      params.fajrAngle = 18;
      params.ishaAngle = 18;
      params.methodAdjustments.dhuhr = 1;
      break;
    }
    case 'France15': {
      // Unified French/European 15° / 15° standard
      params = CalculationMethod.Other();
      params.fajrAngle = 15;
      params.ishaAngle = 15;
      params.methodAdjustments.dhuhr = 1;
      break;
    }
    case 'FranceUOIF': {
      params = CalculationMethod.Other();
      params.fajrAngle = 12;
      params.ishaAngle = 12;
      params.methodAdjustments.dhuhr = 1;
      break;
    }
    case 'LondonUnified': {
      params = CalculationMethod.Other();
      params.fajrAngle = 18;
      params.ishaAngle = 17;
      params.methodAdjustments.dhuhr = 1;
      break;
    }
    case 'GermanyIZM': {
      params = CalculationMethod.Other();
      params.fajrAngle = 18;
      params.ishaAngle = 17;
      params.methodAdjustments.dhuhr = 1;
      break;
    }
    case 'RussiaSAMR': {
      params = CalculationMethod.Other();
      params.fajrAngle = 16;
      params.ishaAngle = 15;
      params.methodAdjustments.dhuhr = 1;
      break;
    }
    case 'IndonesiaKemenag': {
      // Kementerian Agama RI: 20° / 18° + 2m ihtiyat precaution
      params = CalculationMethod.Other();
      params.fajrAngle = 20;
      params.ishaAngle = 18;
      params.methodAdjustments = {
        ...params.methodAdjustments,
        fajr: 2,
        dhuhr: 2,
        asr: 2,
        maghrib: 2,
        isha: 2,
      };
      break;
    }
    case 'MalaysiaJAKIM': {
      // JAKIM Malaysia: 20° / 18° + 2m ihtiyat
      params = CalculationMethod.Other();
      params.fajrAngle = 20;
      params.ishaAngle = 18;
      params.methodAdjustments = {
        ...params.methodAdjustments,
        fajr: 2,
        dhuhr: 2,
        asr: 2,
        maghrib: 2,
        isha: 2,
      };
      break;
    }
    case 'CustomAngles': {
      params = CalculationMethod.Other();
      params.fajrAngle = Math.max(9, Math.min(24, Number(options?.customFajrAngle) || 18));
      params.ishaAngle = Math.max(9, Math.min(24, Number(options?.customIshaAngle) || 17));
      params.methodAdjustments.dhuhr = 1;
      break;
    }
    case 'Singapore':
      params = CalculationMethod.Singapore();
      break;
    case 'MoonsightingCommittee':
      params = CalculationMethod.MoonsightingCommittee();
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
    case 'MuslimWorldLeague':
    default:
      params = CalculationMethod.MuslimWorldLeague();
      break;
  }

  params.madhab = madhabId === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  if (options?.shafaqRule === 'ahmer') {
    params.shafaq = Shafaq.Ahmer;
  } else if (options?.shafaqRule === 'abyad') {
    params.shafaq = Shafaq.Abyad;
  } else {
    params.shafaq = Shafaq.General;
  }
  if (options?.unrounded) {
    params.rounding = Rounding.None;
  } else if (methodId !== 'Singapore') {
    params.rounding = Rounding.Nearest;
  }
  if (options?.polarResolution === 'aqrabYaum') {
    params.polarCircleResolution = PolarCircleResolution.AqrabYaum;
  } else if (options?.polarResolution === 'unresolved') {
    params.polarCircleResolution = PolarCircleResolution.Unresolved;
  } else {
    params.polarCircleResolution = PolarCircleResolution.AqrabBalad;
  }

  const latForRule = options?.latitude ?? 21.4;
  switch (options?.highLatitudeRule) {
    case 'middleOfTheNight':
      params.highLatitudeRule = HighLatitudeRule.MiddleOfTheNight;
      break;
    case 'seventhOfTheNight':
      params.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
      break;
    case 'twilightAngle':
      params.highLatitudeRule = HighLatitudeRule.TwilightAngle;
      break;
    case 'auto':
    default:
      params.highLatitudeRule = HighLatitudeRule.recommended(
        new Coordinates(Math.abs(latForRule), 0)
      );
      break;
  }

  if (options?.adjustments) {
    params.adjustments = {
      fajr: options.adjustments.fajr ?? 0,
      sunrise: options.adjustments.sunrise ?? 0,
      dhuhr: options.adjustments.dhuhr ?? 0,
      asr: options.adjustments.asr ?? 0,
      maghrib: options.adjustments.maghrib ?? 0,
      isha: options.adjustments.isha ?? 0,
    };
  }

  return params;
}

export function formatCountdown(ms: number): string {
  if (!Number.isFinite(ms)) return '--:--:--';
  const safe = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hours, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

const TZ_PARTS_FMT_CACHE = new Map<string, Intl.DateTimeFormat>();
const CLOCK_FMT_CACHE = new Map<string, Intl.DateTimeFormat>();
let HIJRI_FALLBACK_FMT: Intl.DateTimeFormat | null = null;

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getCalendarPartsInTimeZone(
  date: Date,
  timeZone?: string
): { year: number; month: number; day: number; weekday: number } {
  if (timeZone) {
    try {
      let fmt = TZ_PARTS_FMT_CACHE.get(timeZone);
      if (!fmt) {
        fmt = new Intl.DateTimeFormat('en-CA', {
          timeZone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          weekday: 'short',
        });
        TZ_PARTS_FMT_CACHE.set(timeZone, fmt);
      }
      const parts = fmt.formatToParts(date);
      let year = 0;
      let month = 0;
      let day = 0;
      let wkStr = 'Sun';
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.type === 'year') year = Number(p.value);
        else if (p.type === 'month') month = Number(p.value);
        else if (p.type === 'day') day = Number(p.value);
        else if (p.type === 'weekday') wkStr = p.value;
      }
      if (year > 1900 && month >= 1 && day >= 1) {
        return { year, month, day, weekday: WEEKDAY_MAP[wkStr] ?? date.getDay() };
      }
    } catch {
      // Invalid IANA timezone falls back cleanly below
    }
  }
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    weekday: date.getDay(),
  };
}

export function formatClockAr(
  date: Date,
  timeZone?: string,
  includeSeconds = false
): string {
  if (Number.isNaN(date.getTime())) return includeSeconds ? '--:--:--' : '--:--';
  const cacheKey = `${timeZone || 'local'}|${includeSeconds ? '1' : '0'}`;
  try {
    let fmt = CLOCK_FMT_CACHE.get(cacheKey);
    if (!fmt) {
      fmt = new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        ...(includeSeconds ? { second: '2-digit' } : {}),
        hour12: false,
        ...(timeZone ? { timeZone } : {}),
      });
      CLOCK_FMT_CACHE.set(cacheKey, fmt);
    }
    return fmt.format(date);
  } catch {
    const fallbackKey = `local|${includeSeconds ? '1' : '0'}`;
    let fmt = CLOCK_FMT_CACHE.get(fallbackKey);
    if (!fmt) {
      fmt = new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        ...(includeSeconds ? { second: '2-digit' } : {}),
        hour12: false,
      });
      CLOCK_FMT_CACHE.set(fallbackKey, fmt);
    }
    return fmt.format(date);
  }
}

/**
 * Computes Equation of Time (minutes), Solar Declination (deg), and exact spherical
 * horizon dip time shift (seconds) caused by observer elevation above sea level:
 *   dipDeg = 0.0347 * sqrt(max(0, elevationMeters))
 */
export function computeSolarPrecisionTelemetry(
  date: Date,
  latitude: number,
  elevationMeters: number,
  options?: {
    useAtmosphericRefraction?: boolean;
    pressureHpa?: number;
    temperatureC?: number;
  }
): {
  equationOfTimeMin: number;
  solarDeclinationDeg: number;
  horizonDipDeg: number;
  elevationShiftSec: number;
  atmosphericRefractionArcmin: number;
} {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  const start = new Date(date.getFullYear(), 0, 0);
  const diffMs =
    date.getTime() -
    start.getTime() +
    (start.getTimezoneOffset() - date.getTimezoneOffset()) * 60_000;
  const dayOfYear = Math.max(1, Math.min(366, Math.floor(diffMs / 86400000)));
  const yr = date.getFullYear();
  const isLeapYear = (yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0;
  const gamma = ((2 * Math.PI) / (isLeapYear ? 366 : 365)) * (dayOfYear - 1);

  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const declRad =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  // Standard horizon refraction is 34 arcmin at 1010 hPa, 10°C.
  // Bennett's pressure/temperature correction factor: (P / 1010) * (283 / (273 + T))
  const rawPressure = Number(options?.pressureHpa);
  const rawTemp = Number(options?.temperatureC);
  const safePressure = Math.max(650, Math.min(1080, Number.isFinite(rawPressure) ? rawPressure : 1010));
  const safeTemp = Math.max(-40, Math.min(60, Number.isFinite(rawTemp) ? rawTemp : 15));
  const refractionArcmin = options?.useAtmosphericRefraction
    ? 34.0 * (safePressure / 1010) * (283 / (273 + safeTemp))
    : 34.0;
  const refractionDeltaDeg = (refractionArcmin - 34.0) / 60;

  const safeElev = Math.max(0, Math.min(6000, Number(elevationMeters) || 0));
  const dipDeg = safeElev > 2 ? 0.0347 * Math.sqrt(safeElev) : 0;
  const totalExtraDipDeg = dipDeg + refractionDeltaDeg;

  if (Math.abs(totalExtraDipDeg) < 1e-5) {
    return {
      equationOfTimeMin: Number(eqTime.toFixed(2)),
      solarDeclinationDeg: Number((declRad * deg).toFixed(2)),
      horizonDipDeg: 0,
      elevationShiftSec: 0,
      atmosphericRefractionArcmin: Number(refractionArcmin.toFixed(2)),
    };
  }

  const phi = latitude * rad;
  const denom = Math.cos(phi) * Math.cos(declRad);
  if (Math.abs(denom) < 1e-4) {
    return {
      equationOfTimeMin: Number(eqTime.toFixed(2)),
      solarDeclinationDeg: Number((declRad * deg).toFixed(2)),
      horizonDipDeg: Number(dipDeg.toFixed(3)),
      elevationShiftSec: 0,
      atmosphericRefractionArcmin: Number(refractionArcmin.toFixed(2)),
    };
  }

  const altSea = (-50 / 60) * rad;
  const altElev = (-50 / 60 - totalExtraDipDeg) * rad;
  const cosH0 = (Math.sin(altSea) - Math.sin(phi) * Math.sin(declRad)) / denom;
  const cosHe = (Math.sin(altElev) - Math.sin(phi) * Math.sin(declRad)) / denom;

  if (Math.abs(cosH0) >= 1 || Math.abs(cosHe) >= 1) {
    return {
      equationOfTimeMin: Number(eqTime.toFixed(2)),
      solarDeclinationDeg: Number((declRad * deg).toFixed(2)),
      horizonDipDeg: Number(dipDeg.toFixed(3)),
      elevationShiftSec: 0,
      atmosphericRefractionArcmin: Number(refractionArcmin.toFixed(2)),
    };
  }

  const h0Deg = Math.acos(cosH0) * deg;
  const heDeg = Math.acos(cosHe) * deg;
  // 1 degree of hour angle = 4 minutes = 240 seconds
  const shiftSec = Math.round((heDeg - h0Deg) * 240);

  return {
    equationOfTimeMin: Number(eqTime.toFixed(2)),
    solarDeclinationDeg: Number((declRad * deg).toFixed(2)),
    horizonDipDeg: Number(dipDeg.toFixed(3)),
    elevationShiftSec: shiftSec,
    atmosphericRefractionArcmin: Number(refractionArcmin.toFixed(2)),
  };
}

function refinePrayerTimesWithPrecision(
  rawTimes: PrayerTimes,
  mode: PrayerRoundingMode,
  elevationShiftSec: number,
  isSingaporeUp = false
): {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
} {
  const shiftMs = elevationShiftSec * 1000;
  const raw = {
    fajr: rawTimes.fajr.getTime(),
    sunrise: rawTimes.sunrise.getTime() - shiftMs,
    dhuhr: rawTimes.dhuhr.getTime(),
    asr: rawTimes.asr.getTime(),
    maghrib: rawTimes.maghrib.getTime() + shiftMs,
    isha: rawTimes.isha.getTime(),
  };

  if (mode === 'exact_seconds') {
    const roundSec = (ms: number) => new Date(Math.round(ms / 1000) * 1000);
    return {
      fajr: roundSec(raw.fajr),
      sunrise: roundSec(raw.sunrise),
      dhuhr: roundSec(raw.dhuhr),
      asr: roundSec(raw.asr),
      maghrib: roundSec(raw.maghrib),
      isha: roundSec(raw.isha),
    };
  }

  if (mode === 'sharia_precaution') {
    // Precautionary Sharia rounding:
    // - Fajr & Sunrise floored to full minute so Imsak & prohibited sunrise window are never entered late
    // - Dhuhr, Asr, Maghrib, Isha ceiled to next minute so Adhan/Iftar never precedes true astronomical entry
    const safeFloor = (ms: number) =>
      Number.isFinite(ms) ? new Date(Math.floor(ms / 60_000) * 60_000) : new Date(NaN);
    const safeCeil = (ms: number) =>
      Number.isFinite(ms) ? new Date(Math.ceil(ms / 60_000) * 60_000) : new Date(NaN);
    return {
      fajr: safeFloor(raw.fajr),
      sunrise: safeFloor(raw.sunrise),
      dhuhr: safeCeil(raw.dhuhr),
      asr: safeCeil(raw.asr),
      maghrib: safeCeil(raw.maghrib),
      isha: safeCeil(raw.isha),
    };
  }

  // 'official': matches official Ministry calendars (Rounding.Up for Singapore, Rounding.Nearest otherwise)
  const roundMin = (ms: number) =>
    new Date(
      (isSingaporeUp ? Math.ceil(ms / 60_000) : Math.round(ms / 60_000)) * 60_000
    );
  return {
    fajr: roundMin(raw.fajr),
    sunrise: roundMin(raw.sunrise),
    dhuhr: roundMin(raw.dhuhr),
    asr: roundMin(raw.asr),
    maghrib: roundMin(raw.maghrib),
    isha: roundMin(raw.isha),
  };
}

/**
 * Computes real astronomical solar elevation (degrees) for a given timestamp & GPS coordinate.
 */
export function computeSolarElevationDeg(date: Date, lat: number, lon: number): number {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 0));
  const diff = date.getTime() - start.getTime();
  const dayOfYear = Math.floor(diff / 86400000);
  const utcHours =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;

  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (utcHours - 12) / 24);
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const trueSolarTimeMin = ((utcHours * 60 + eqTime + 4 * lon) % 1440 + 1440) % 1440;
  const hourAngleRad = (trueSolarTimeMin / 4 - 180) * rad;
  const latRad = lat * rad;

  const sinAlt =
    Math.sin(latRad) * Math.sin(decl) +
    Math.cos(latRad) * Math.cos(decl) * Math.cos(hourAngleRad);
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) * deg;
}

/**
 * Computes real-time Lunar (Hilal) azimuth, altitude, age, and illumination %.
 */
export function computeMoonAstronomy(date: Date, lat: number, lon: number): MoonAstronomy {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  // Days since J2000.0
  const d = date.getTime() / 86400000 - 10957.5;

  // Sun mean anomaly & ecliptic longitude
  const Ms = (357.5291 + 0.98560028 * d) * rad;
  const Ls = (280.459 + 0.98564736 * d) * rad + (1.9148 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms)) * rad;

  // Moon orbital elements
  const Lm = (218.316 + 13.176396 * d) * rad;
  const Mm = (134.963 + 13.064993 * d) * rad;
  const Fm = (93.272 + 13.22935 * d) * rad;

  const lonMoon = Lm + 6.289 * Math.sin(Mm) * rad;
  const latMoon = 5.128 * Math.sin(Fm) * rad;
  const obliquity = 23.4397 * rad;

  const ra = Math.atan2(
    Math.sin(lonMoon) * Math.cos(obliquity) - Math.tan(latMoon) * Math.sin(obliquity),
    Math.cos(lonMoon)
  );
  const dec = Math.asin(
    Math.max(
      -1,
      Math.min(
        1,
        Math.sin(latMoon) * Math.cos(obliquity) +
          Math.cos(latMoon) * Math.sin(obliquity) * Math.sin(lonMoon)
      )
    )
  );

  const gmst = (280.16 + 360.9856235 * d) * rad;
  const lst = gmst + lon * rad;
  const ha = lst - ra;
  const latRad = lat * rad;

  const altitude = Math.asin(
    Math.max(
      -1,
      Math.min(1, Math.sin(latRad) * Math.sin(dec) + Math.cos(latRad) * Math.cos(dec) * Math.cos(ha))
    )
  );
  const azimuth = Math.atan2(
    Math.sin(ha),
    Math.cos(ha) * Math.sin(latRad) - Math.tan(dec) * Math.cos(latRad)
  );

  // Synodic lunar phase calculation
  const synodicPeriod = 29.53058867;
  const knownNewMoonJ2000 = 5.597; // Jan 6 2000 18:14 UTC approx
  const lunarAge = (((d - knownNewMoonJ2000) % synodicPeriod) + synodicPeriod) % synodicPeriod;
  const elongation = (((lonMoon - Ls) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const illuminationPct = Math.round(((1 - Math.cos(elongation)) / 2) * 100);
  const isWaxing = lunarAge <= synodicPeriod / 2;

  let phaseNameAr = 'هلال متزايد';
  if (lunarAge < 1.3 || lunarAge > 28.2) phaseNameAr = 'محاق';
  else if (lunarAge < 6.4) phaseNameAr = 'هلال أول الشهر';
  else if (lunarAge < 8.4) phaseNameAr = 'تربيع أول';
  else if (lunarAge < 13.5) phaseNameAr = 'أحدب متزايد';
  else if (lunarAge < 16.0) phaseNameAr = 'بدر مكتمل';
  else if (lunarAge < 21.2) phaseNameAr = 'أحدب متناقص';
  else if (lunarAge < 23.2) phaseNameAr = 'تربيع ثانٍ';
  else phaseNameAr = 'هلال آخر الشهر';

  const azDeg = ((azimuth * deg + 180) % 360 + 360) % 360;
  const altDeg = altitude * deg;
  const elongationDeg = Number((Math.min(elongation, 2 * Math.PI - elongation) * deg).toFixed(1));

  // Parallactic crescent tilt angle driven by observer latitude (boat-like near equator, flipped in southern hemisphere)
  const parallacticRad = Math.atan2(
    Math.sin(ha),
    Math.tan(latRad) * Math.cos(dec) - Math.sin(dec) * Math.cos(ha)
  );
  const rawTilt = Math.max(-68, Math.min(68, Math.round(parallacticRad * deg * 0.65)));
  const crescentTiltDeg = Number.isFinite(rawTilt)
    ? rawTilt
    : lat >= 0
      ? isWaxing
        ? -24
        : 24
      : isWaxing
        ? 24
        : -24;

  // Odeh-inspired Hilal visibility classification (requires sun below horizon & outside conjunction window)
  const solarAltDeg = computeSolarElevationDeg(date, lat, lon);
  const synodicAgeOk = lunarAge >= 0.85 && lunarAge <= synodicPeriod - 0.85;
  const synodicOpticalOk = lunarAge >= 0.55 && lunarAge <= synodicPeriod - 0.55;
  let visibilityStatus: 'naked_eye' | 'optical_aid' | 'not_visible' = 'not_visible';
  if (solarAltDeg <= -1 && altDeg > 3 && elongationDeg >= 10.5 && synodicAgeOk) {
    visibilityStatus = 'naked_eye';
  } else if (solarAltDeg <= 0 && altDeg > 0 && elongationDeg >= 6.8 && synodicOpticalOk) {
    visibilityStatus = 'optical_aid';
  }

  return {
    azimuthDeg: Number(azDeg.toFixed(1)),
    altitudeDeg: Number(altDeg.toFixed(1)),
    illuminationPct,
    lunarAgeDays: Number(lunarAge.toFixed(1)),
    phaseNameAr,
    isWaxing,
    crescentTiltDeg,
    elongationDeg,
    visibilityStatus,
  };
}

/**
 * Lightweight dipole-based geomagnetic declination estimate (degrees East of True North)
 * to improve compass accuracy offline when raw magnetic heading is reported.
 */
export function estimateMagneticDeclinationDeg(lat: number, lon: number): number {
  const rad = Math.PI / 180;
  // Approximate 2026 geomagnetic north pole (80.8°N, 72.7°W)
  const poleLat = 80.8 * rad;
  const poleLon = -72.7 * rad;
  const phi = lat * rad;
  const dLon = poleLon - lon * rad;
  const y = Math.sin(dLon) * Math.cos(poleLat);
  const x =
    Math.cos(phi) * Math.sin(poleLat) -
    Math.sin(phi) * Math.cos(poleLat) * Math.cos(dLon);
  const decl = (Math.atan2(y, x) * 180) / Math.PI;
  return Number(Math.max(-35, Math.min(35, decl)).toFixed(1));
}

/**
 * Safe Hijri conversion with Intl Umm al-Qura fallback for dates outside hijri-converter bounds (1356-1500 AH).
 */
export function safeToHijri(
  year: number,
  month: number,
  day: number
): { hy: number; hm: number; hd: number } {
  const raw = toHijri(year, month, day);
  if (Number.isFinite(raw.hy) && Number.isFinite(raw.hm) && Number.isFinite(raw.hd)) {
    return raw;
  }
  try {
    const dt = new Date(year, month - 1, day, 12, 0, 0);
    if (!HIJRI_FALLBACK_FMT) {
      HIJRI_FALLBACK_FMT = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      });
    }
    const parts = HIJRI_FALLBACK_FMT.formatToParts(dt);
    const getNum = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? NaN);
    const hy = getNum('year');
    const hm = getNum('month');
    const hd = getNum('day');
    if (Number.isFinite(hy) && Number.isFinite(hm) && Number.isFinite(hd)) {
      return { hy, hm, hd };
    }
  } catch {
    // Fallback below
  }
  return { hy: 1448, hm: 1, hd: 1 };
}

export function detectIslamicOccasions(
  date: Date,
  hijri: { year: number; month: number; day: number },
  options?: { isNightWindow?: boolean }
): IslamicOccasion[] {
  const occasions: IslamicOccasion[] = [];
  const weekday = date.getDay(); // 0 = Sun, 1 = Mon, 4 = Thu
  const isEidAlFitr = hijri.month === 10 && hijri.day === 1;
  const isEidAlAdha = hijri.month === 12 && hijri.day === 10;
  const isTashreeq = hijri.month === 12 && hijri.day >= 11 && hijri.day <= 13;
  const isForbiddenFastDay = isEidAlFitr || isEidAlAdha || isTashreeq;
  const isNightWindow = options?.isNightWindow ?? true;

  if (hijri.month === 9) {
    const isLastTen = hijri.day >= 21;
    const isOddNight = isLastTen && hijri.day % 2 === 1 && isNightWindow;
    occasions.push({
      id: 'ramadan',
      titleAr: isLastTen ? 'العشر الأواخر من رمضان' : 'شهر رمضان المبارك',
      badgeAr: isOddNight ? `ليلة ${hijri.day} — تحرّ ليلة القدر` : `${hijri.day} رمضان`,
      descriptionAr: isOddNight
        ? 'ليلة وترية مباركة في العشر الأواخر؛ أكثر من الدعاء: اللهم إنك عفو تحب العفو فاعف عنا.'
        : 'شهر القرآن والعتق من النيران — الصيام والقيام وتلاوة الورد اليومي.',
      isFastingRecommended: true,
      isRamadan: true,
      isLaylatAlQadrCandidate: isOddNight,
    });
  }

  if (isEidAlFitr) {
    occasions.push({
      id: 'eid-fitr',
      titleAr: 'عيد الفطر المبارك',
      badgeAr: '١ شوال — عيد الفطر (يحرم صيامه)',
      descriptionAr: 'تقبّل الله طاعتكم وأتمّ فرحتكم بصلاة العيد وصلة الأرحام — يحرم صيام يوم العيد.',
      isFastingRecommended: false,
      isRamadan: false,
      isLaylatAlQadrCandidate: false,
      hijriDay: hijri.day,
    });
  }

  if (hijri.month === 12 && hijri.day >= 1 && hijri.day <= 10) {
    const isArafah = hijri.day === 9;
    occasions.push({
      id: isArafah ? 'arafah' : isEidAlAdha ? 'eid-adha' : 'dhul-hijjah-10',
      titleAr: isArafah
        ? 'يوم عرفة المبارك'
        : isEidAlAdha
        ? 'عيد الأضحى المبارك'
        : 'عشر ذي الحجة المباركة',
      badgeAr: isArafah
        ? '٩ ذو الحجة — صيام عرفة'
        : isEidAlAdha
        ? '١٠ ذو الحجة — يوم النحر (يحرم صيامه)'
        : `${hijri.day} ذو الحجة — خير أيام الدنيا`,
      descriptionAr: isArafah
        ? 'صيام يوم عرفة يكفّر السنة الماضية والسنة الباقية، وخير الدعاء دعاء يوم عرفة.'
        : isEidAlAdha
        ? 'يوم الحج الأكبر والتكبير والأضحية والفرح بفضل الله — يحرم صيام يوم العيد.'
        : 'ما من أيام العمل الصالح فيها أحب إلى الله من هذه الأيام العشر — أكثروا من التكبير والتهليل.',
      isFastingRecommended: hijri.day <= 9,
      isRamadan: false,
      isLaylatAlQadrCandidate: false,
      hijriDay: hijri.day,
    });
  }

  if (isTashreeq) {
    occasions.push({
      id: 'tashreeq',
      titleAr: 'أيام التشريق المباركة',
      badgeAr: `${hijri.day} ذو الحجة — أيام التشريق (يحرم صيامها)`,
      descriptionAr: 'أيام أكل وشرب وذكر لله عز وجل — لا يُشرع صيام أيام التشريق.',
      isFastingRecommended: false,
      isRamadan: false,
      isLaylatAlQadrCandidate: false,
      hijriDay: hijri.day,
    });
  }

  // White days (13, 14, 15) — strictly exclude 13 Dhul-Hijjah (3rd day of Tashreeq) & Ramadan
  if (
    !isForbiddenFastDay &&
    hijri.month !== 9 &&
    (hijri.day === 13 || hijri.day === 14 || hijri.day === 15)
  ) {
    occasions.push({
      id: 'white-days',
      titleAr: 'الأيام البيض',
      badgeAr: `${hijri.day} من الشهر — الأيام البيض`,
      descriptionAr: 'صيام ثلاثة أيام من كل شهر هجري يعدل صيام الدهر كله.',
      isFastingRecommended: true,
      isRamadan: false,
      isLaylatAlQadrCandidate: false,
      hijriDay: hijri.day,
    });
  }

  if (hijri.month === 1 && (hijri.day === 9 || hijri.day === 10)) {
    occasions.push({
      id: 'ashura',
      titleAr: hijri.day === 10 ? 'يوم عاشوراء' : 'يوم تاسوعاء',
      badgeAr: `${hijri.day} محرم`,
      descriptionAr: 'صيام يوم عاشوراء يكفر السنة الماضية بإذن الله.',
      isFastingRecommended: true,
      isRamadan: false,
      isLaylatAlQadrCandidate: false,
      hijriDay: hijri.day,
    });
  }

  // Monday & Thursday Sunnah fasting — strictly exclude Eid/Tashreeq & Ramadan
  if (!isForbiddenFastDay && hijri.month !== 9 && (weekday === 1 || weekday === 4)) {
    occasions.push({
      id: weekday === 1 ? 'monday-sunnah' : 'thursday-sunnah',
      titleAr: weekday === 1 ? 'صيام يوم الإثنين' : 'صيام يوم الخميس',
      badgeAr: weekday === 1 ? 'سنة الإثنين' : 'سنة الخميس',
      descriptionAr: 'تُعرض الأعمال على الله يومي الإثنين والخميس، وكان النبي ﷺ يتحرى صيامهما.',
      isFastingRecommended: true,
      isRamadan: false,
      isLaylatAlQadrCandidate: false,
      hijriDay: hijri.day,
    });
  }

  return occasions;
}

export interface SolarWindows {
  duhaStart: Date;
  duhaEnd: Date;
  zawalStart: Date;
  zawalEnd: Date;
  postSunriseProhibitedEnd: Date;
  preMaghribProhibitedStart: Date;
  isDuhaActive: boolean;
  isZawalProhibited: boolean;
  isSunriseProhibited: boolean;
  isPreSunsetProhibited: boolean;
  isDaytime: boolean;
  daylightProgressPct: number;
}

export function computeSolarWindows(
  now: Date,
  prayers: Pick<PrayerTimes, 'sunrise' | 'dhuhr' | 'maghrib'>
): SolarWindows {
  const t = now.getTime();
  const sunriseMs = prayers.sunrise.getTime();
  const dhuhrMs = prayers.dhuhr.getTime();
  const maghribMs = prayers.maghrib.getTime();

  // Guard unresolved polar Invalid Date (NaN) so NaN never leaks into UI percentages or solar windows
  if (!Number.isFinite(sunriseMs) || !Number.isFinite(dhuhrMs) || !Number.isFinite(maghribMs)) {
    const safeNow = new Date(Number.isFinite(t) ? t : Date.now());
    return {
      duhaStart: safeNow,
      duhaEnd: safeNow,
      zawalStart: safeNow,
      zawalEnd: safeNow,
      postSunriseProhibitedEnd: safeNow,
      preMaghribProhibitedStart: safeNow,
      isDuhaActive: false,
      isZawalProhibited: false,
      isSunriseProhibited: false,
      isPreSunsetProhibited: false,
      isDaytime: false,
      daylightProgressPct: 0,
    };
  }

  // Sharia window for Salat al-Duha: ~15 mins after sunrise until ~10 mins before Dhuhr (Zawal)
  const duhaStartMs = sunriseMs + 15 * 60 * 1000;
  const zawalStartMs = dhuhrMs - 10 * 60 * 1000;
  const preMaghribProhibitedMs = maghribMs - 15 * 60 * 1000;
  const duhaEndMs = Math.max(duhaStartMs, zawalStartMs);

  const isDaytime = t >= sunriseMs && t < maghribMs;
  const daylightSpan = Math.max(1, maghribMs - sunriseMs);
  const daylightProgressPct = isDaytime
    ? Math.min(100, Math.max(0, ((t - sunriseMs) / daylightSpan) * 100))
    : t < sunriseMs
      ? 0
      : 100;

  return {
    duhaStart: new Date(duhaStartMs),
    duhaEnd: new Date(duhaEndMs),
    zawalStart: new Date(zawalStartMs),
    zawalEnd: new Date(dhuhrMs),
    postSunriseProhibitedEnd: new Date(duhaStartMs),
    preMaghribProhibitedStart: new Date(preMaghribProhibitedMs),
    isDuhaActive: t >= duhaStartMs && t < duhaEndMs,
    isZawalProhibited: t >= zawalStartMs && t < dhuhrMs,
    isSunriseProhibited: t >= sunriseMs && t < duhaStartMs,
    isPreSunsetProhibited: t >= preMaghribProhibitedMs && t < maghribMs,
    isDaytime,
    daylightProgressPct,
  };
}

export interface JumuahWindowInfo {
  isFriday: boolean;
  kahfReminderTime: Date;
  hourOfResponseStart: Date;
  hourOfResponseEnd: Date;
  isInHourOfResponse: boolean;
}

export function computeJumuahWindows(
  now: Date,
  prayers: Pick<PrayerTimes, 'sunrise' | 'dhuhr' | 'maghrib'>,
  timeZone?: string
): JumuahWindowInfo {
  const cal = getCalendarPartsInTimeZone(now, timeZone);
  const isFriday = cal.weekday === 5;
  const kahfReminderTime = new Date(prayers.sunrise.getTime() + 90 * 60 * 1000);
  const hourOfResponseEnd = prayers.maghrib;
  const hourOfResponseStart = new Date(prayers.maghrib.getTime() - 45 * 60 * 1000);
  const t = now.getTime();
  return {
    isFriday,
    kahfReminderTime,
    hourOfResponseStart,
    hourOfResponseEnd,
    isInHourOfResponse: isFriday && t >= hourOfResponseStart.getTime() && t < hourOfResponseEnd.getTime(),
  };
}

export function computePrayerEndTimes(
  prayers: Pick<PrayerTimes, 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'>,
  middleOfTheNight: Date,
  tomorrowFajr?: Date
): Record<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', Date> {
  const ishaMs = prayers.isha.getTime();
  const midMs = middleOfTheNight.getTime();
  const safeIshaEnd =
    Number.isFinite(midMs) && (!Number.isFinite(ishaMs) || midMs > ishaMs)
      ? middleOfTheNight
      : tomorrowFajr && Number.isFinite(tomorrowFajr.getTime())
        ? tomorrowFajr
        : Number.isFinite(ishaMs)
          ? new Date(ishaMs + 60 * 60_000)
          : middleOfTheNight;
  return {
    fajr: prayers.sunrise,
    dhuhr: prayers.asr,
    asr: prayers.maghrib,
    maghrib: prayers.isha,
    isha: safeIshaEnd,
  };
}

const PRAYER_NAMES_I18N: Record<string, Record<AppLocale, string>> = {
  fajr: { ar: 'الفجر', fr: 'Fajr', en: 'Fajr', tr: 'İmsak / Fecir', id: 'Subuh', ur: 'فجر' },
  sunrise: { ar: 'الشروق', fr: 'Chourouq', en: 'Sunrise', tr: 'Güneş', id: 'Syuruq', ur: 'طلوعِ آفتاب' },
  dhuhr: { ar: 'الظهر', fr: 'Dhouhr', en: 'Dhuhr', tr: 'Öğle', id: 'Dzuhur', ur: 'ظہر' },
  asr: { ar: 'العصر', fr: 'Asr', en: 'Asr', tr: 'İkindi', id: 'Ashar', ur: 'عصر' },
  maghrib: { ar: 'المغرب', fr: 'Maghrib', en: 'Maghrib', tr: 'Akşam', id: 'Maghrib', ur: 'مغرب' },
  isha: { ar: 'العشاء', fr: 'Icha', en: 'Isha', tr: 'Yatsı', id: 'Isya', ur: 'عشاء' },
};

export function getLocalizedPrayerName(key: string, locale: AppLocale): string {
  return PRAYER_NAMES_I18N[key]?.[locale] ?? PRAYER_NAMES_I18N[key]?.en ?? key;
}

const CALC_METHODS_I18N: Record<CalculationMethodId, { fr: string; en: string; tr?: string; id?: string; ur?: string }> = {
  MuslimWorldLeague: { fr: 'Ligue Islamique Mondiale (18° / 17°)', en: 'Muslim World League (18° / 17°)', tr: 'Dünya İslam Birliği (18° / 17°)', id: 'Liga Muslim Dunia (18° / 17°)', ur: 'رابطہ عالم اسلامی (18° / 17°)' },
  UmmAlQura: { fr: 'Oumm al-Qoura — La Mecque (18.5° / 90m)', en: 'Umm al-Qura — Makkah (18.5° / 90m)', tr: 'Ümmü’l-Kurâ — Mekke (18.5° / 90 dk)', id: 'Ummul Qura — Makkah (18.5° / 90m)', ur: 'ام القریٰ — مکہ مکرمہ (18.5° / 90m)' },
  Algerian: { fr: 'Ministère des Affaires Religieuses — Algérie (18° / 17° officiel)', en: 'Ministry of Religious Affairs — Algeria (18° / 17° Official)' },
  Moroccan: { fr: 'Ministère des Habous — Maroc (19° / 17° officiel)', en: 'Ministry of Habous — Morocco (19° / 17° Official)' },
  Tunisian: { fr: 'Ministère des Affaires Religieuses — Tunisie (18° / 18°)', en: 'Ministry of Religious Affairs — Tunisia (18° / 18°)' },
  LibyaAwqaf: { fr: 'Autorité Générale des Awqaf — Libye (18° / 18°)', en: 'General Authority of Awqaf — Libya (18° / 18°)' },
  JordanAwqaf: { fr: 'Ministère des Awqaf — Jordanie & Palestine (18° / 18°)', en: 'Ministry of Awqaf — Jordan & Palestine (18° / 18°)' },
  Egyptian: { fr: 'Autorité Égyptienne de Topographie (19.5° / 17.5°)', en: 'Egyptian General Authority (19.5° / 17.5°)' },
  FranceGMP: { fr: 'Grande Mosquée de Paris — France (18° / 18°)', en: 'Grand Mosque of Paris — France (18° / 18°)' },
  France15: { fr: 'Calendrier Unifié — France & Europe (15° / 15°)', en: 'Unified European / France Standard (15° / 15°)' },
  FranceUOIF: { fr: 'Musulmans de France / UOIF (12° / 12°)', en: 'UOIF — Musulmans de France (12° / 12°)' },
  LondonUnified: { fr: 'Calendrier Unifié de Londres — UK (18° / 17°)', en: 'London Unified Prayer Timetable — UK (18° / 17°)' },
  GermanyIZM: { fr: 'DITIB / IZM — Allemagne (18° / 17°)', en: 'Germany DITIB / IZM (18° / 17°)', tr: 'DİTİB / Almanya (18° / 17°)' },
  RussiaSAMR: { fr: 'Administration Spirituelle — Russie (16° / 15°)', en: 'Spiritual Administration of Muslims — Russia (16° / 15°)' },
  NorthAmerica: { fr: 'ISNA — Amérique du Nord (15° / 15°)', en: 'ISNA — North America (15° / 15°)' },
  MoonsightingCommittee: { fr: 'Comité Mondial d’Observation du Croissant', en: 'Moonsighting Committee Worldwide' },
  Kuwait: { fr: 'Ministère des Awqaf — Koweït', en: 'Ministry of Awqaf — Kuwait' },
  Qatar: { fr: 'Calendrier Officiel du Qatar', en: 'Qatar Calendar Authority' },
  Dubai: { fr: 'Affaires Islamiques — Dubaï', en: 'Islamic Affairs — Dubai' },
  Turkey: { fr: 'Diyanet — Turquie', en: 'Diyanet — Presidency of Religious Affairs', tr: 'T.C. Diyanet İşleri Başkanlığı (Resmi)' },
  IndonesiaKemenag: { fr: 'Kemenag RI — Indonésie (20° / 18°)', en: 'Kemenag RI — Indonesia Official (20° / 18°)', id: 'Kementerian Agama RI — Resmi (20° / 18°)' },
  MalaysiaJAKIM: { fr: 'JAKIM — Malaisie (20° / 18°)', en: 'JAKIM — Malaysia Official (20° / 18°)', id: 'JAKIM — Malaysia Resmi (20° / 18°)' },
  Singapore: { fr: 'MUIS — Singapour (20° / 18°)', en: 'MUIS — Singapore (20° / 18°)', id: 'MUIS — Singapura (20° / 18°)' },
  Karachi: { fr: 'Université des Sciences Islamiques — Karachi', en: 'University of Islamic Sciences — Karachi', ur: 'جامعہ علومِ اسلامیہ کراچی (18° / 18°)' },
  CustomAngles: { fr: 'Angles astronomiques personnalisés (0.1°)', en: 'Custom Astronomical Angles (0.1°)', tr: 'Özel Astronomik Açılar (0.1°)', id: 'Sudut Astronomi Kustom (0.1°)', ur: 'مخصوص فلکیاتی زاویے (0.1°)' },
};

export function getLocalizedMethodLabel(id: CalculationMethodId, locale: AppLocale, fallbackAr?: string): string {
  if (locale === 'ar') return fallbackAr || id;
  const row = CALC_METHODS_I18N[id];
  if (!row) return fallbackAr || id;
  if (locale === 'fr') return row.fr;
  if (locale === 'tr') return row.tr || row.en;
  if (locale === 'id') return row.id || row.en;
  if (locale === 'ur') return row.ur || fallbackAr || row.en;
  return row.en;
}

const HIGH_LAT_I18N: Record<HighLatitudeRuleId, { fr: string; en: string; tr?: string; id?: string; ur?: string }> = {
  auto: { fr: 'Automatique selon la latitude', en: 'Automatic by latitude', tr: 'Enleme göre otomatik', id: 'Otomatis sesuai lintang', ur: 'عرضِ بلد کے مطابق خودکار' },
  middleOfTheNight: { fr: 'Milieu de la nuit (Europe)', en: 'Middle of the Night', tr: 'Gece Yarısı Yöntemi', id: 'Pertengahan Malam', ur: 'نصف شب کا اصول' },
  seventhOfTheNight: { fr: 'Septième de la nuit (> 48° N)', en: 'One-Seventh of Night (> 48° N)', tr: 'Gecenin Yedide Biri', id: 'Sepertujuh Malam', ur: 'رات کا ساتواں حصہ' },
  twilightAngle: { fr: 'Proportionnel à l’angle du crépuscule', en: 'Twilight Angle Proportional', tr: 'Şafak Açısı Orantılı', id: 'Proporsional Sudut Senja', ur: 'زاویہ شفق کے مطابق' },
};

export function getLocalizedHighLatLabel(id: HighLatitudeRuleId, locale: AppLocale, fallbackAr?: string): string {
  if (locale === 'ar') return fallbackAr || id;
  const row = HIGH_LAT_I18N[id];
  if (!row) return fallbackAr || id;
  if (locale === 'fr') return row.fr;
  if (locale === 'tr') return row.tr || row.en;
  if (locale === 'id') return row.id || row.en;
  if (locale === 'ur') return row.ur || fallbackAr || row.en;
  return row.en;
}

const PHASE_I18N: Record<PrayerPhase, { fr: string; en: string; subFr: string; subEn: string; tr?: string; id?: string; ur?: string }> = {
  fajr: { fr: 'Aube & Fajr', en: 'Fajr & First Light', subFr: 'Crépuscule indigo et premières lueurs d’orient', subEn: 'Deep indigo twilight with gentle horizon rose', tr: 'Fecir Şafağı', id: 'Fajar & Subuh', ur: 'شفقِ فجر' },
  dhuhr: { fr: 'Clarté du Zénith', en: 'Midday Radiance', subFr: 'Zénith serein et souffle diurne lumineux', subEn: 'Crisp sapphire sky with radiant clarity', tr: 'Öğle Aydınlığı', id: 'Cahaya Dzuhur', ur: 'روشنیِ ظہر' },
  asr: { fr: 'Dorure de l’Asr', en: 'Golden Asr', subFr: 'Ambre chaleureux annonçant le déclin du jour', subEn: 'Warm afternoon amber with softening shadows', tr: 'İkindi Sıcaklığı', id: 'Senja Ashar', ur: 'عصر کی دھوپ' },
  maghrib: { fr: 'Crépuscule du Maghrib', en: 'Maghrib Twilight', subFr: 'Horizon pourpre et recueillement du soir', subEn: 'Crimson twilight hues into serene dusk', tr: 'Akşam Kızıllığı', id: 'Ufuk Maghrib', ur: 'شفقِ مغرب' },
  isha: { fr: 'Sérénité d’Icha', en: 'Tranquil Isha', subFr: 'Voûte étoilée et paix nocturne profonde', subEn: 'Starlit obsidian vault and nocturnal calm', tr: 'Yatsı Sükûneti', id: 'Ketenangan Isya', ur: 'سکونِ عشاء' },
  tahajjud: { fr: 'Tiers du Tahajjoud', en: 'Last Third & Tahajjud', subFr: 'L’heure d’exaucement dans le silence sacré', subEn: 'Sacred stillness of the final third of night', tr: 'Teheccüd Vakti', id: 'Sepertiga Malam', ur: 'وقتِ تہجد' },
};

export function getLocalizedPhaseLabel(phase: PrayerPhase, locale: AppLocale, fallbackAr?: string): string {
  if (locale === 'ar') return fallbackAr || phase;
  const entry = PHASE_I18N[phase];
  if (!entry) return fallbackAr || phase;
  if (locale === 'fr') return entry.fr;
  if (locale === 'tr') return entry.tr || entry.en;
  if (locale === 'id') return entry.id || entry.en;
  if (locale === 'ur') return entry.ur || fallbackAr || entry.en;
  return entry.en;
}

export function getLocalizedPhaseSubtitle(phase: PrayerPhase, locale: AppLocale, fallbackAr?: string): string {
  if (locale === 'ar' || locale === 'ur') return fallbackAr || '';
  const entry = PHASE_I18N[phase];
  if (!entry) return fallbackAr || '';
  return locale === 'fr' ? entry.subFr : entry.subEn;
}

const HIJRI_MONTHS_FR = [
  'Mouharram',
  'Safar',
  'Rabî‘ al-Awwal',
  'Rabî‘ ath-Thânî',
  'Joumâdâ al-Oûlâ',
  'Joumâdâ ath-Thâniyah',
  'Rajab',
  'Cha‘bân',
  'Ramadan',
  'Chawwâl',
  'Dhou al-Qi‘dah',
  'Dhou al-Hijjah',
];

const HIJRI_MONTHS_EN = [
  'Muharram',
  'Safar',
  'Rabi al-Awwal',
  'Rabi al-Thani',
  'Jumada al-Ula',
  'Jumada al-Thani',
  'Rajab',
  'Shaban',
  'Ramadan',
  'Shawwal',
  'Dhul-Qidah',
  'Dhul-Hijjah',
];

const HIJRI_MONTHS_TR = [
  'Muharrem',
  'Safer',
  'Rebiülevvel',
  'Rebiülahir',
  'Cemaziyelevvel',
  'Cemaziyelahir',
  'Recep',
  'Şaban',
  'Ramazan',
  'Şevval',
  'Zilkade',
  'Zilhicce',
];

const HIJRI_MONTHS_ID = [
  'Muharram',
  'Safar',
  'Rabiul Awal',
  'Rabiul Akhir',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  'Syaban',
  'Ramadhan',
  'Syawal',
  'Dzulqaidah',
  'Dzulhijjah',
];

export function getLocalizedHijriMonth(month1Based: number, locale: AppLocale, arFallback = ''): string {
  const idx = Math.max(0, Math.min(11, month1Based - 1));
  if (locale === 'fr') return HIJRI_MONTHS_FR[idx] || arFallback;
  if (locale === 'tr') return HIJRI_MONTHS_TR[idx] || arFallback;
  if (locale === 'id') return HIJRI_MONTHS_ID[idx] || arFallback;
  if (locale === 'en') return HIJRI_MONTHS_EN[idx] || arFallback;
  return arFallback;
}

export function formatLocalizedHijriDate(
  hijri: { year: number; month: number; day: number; monthNameAr: string },
  locale: AppLocale
): string {
  if (locale === 'ar' || locale === 'ur') {
    return `${hijri.day} ${hijri.monthNameAr} ${hijri.year} هـ`;
  }
  const monthName = getLocalizedHijriMonth(hijri.month, locale, hijri.monthNameAr);
  return `${hijri.day} ${monthName} ${hijri.year} H`;
}

export function getLocalizedMoonPhaseName(lunarAgeDays: number, locale: AppLocale, arName: string): string {
  if (locale === 'ar') return arName;
  if (lunarAgeDays < 1.3 || lunarAgeDays > 28.2) return locale === 'fr' ? 'Nouvelle Lune' : 'New Moon';
  if (lunarAgeDays < 6.4) return locale === 'fr' ? 'Croissant naissant' : 'Waxing Crescent';
  if (lunarAgeDays < 8.4) return locale === 'fr' ? 'Premier quartier' : 'First Quarter';
  if (lunarAgeDays < 13.5) return locale === 'fr' ? 'Lune gibbeuse croissante' : 'Waxing Gibbous';
  if (lunarAgeDays < 16.0) return locale === 'fr' ? 'Pleine Lune' : 'Full Moon';
  if (lunarAgeDays < 21.2) return locale === 'fr' ? 'Lune gibbeuse décroissante' : 'Waning Gibbous';
  if (lunarAgeDays < 23.2) return locale === 'fr' ? 'Dernier quartier' : 'Last Quarter';
  return locale === 'fr' ? 'Dernier croissant' : 'Waning Crescent';
}

export function getLocalizedOccasion(
  occ: IslamicOccasion,
  hijriDay: number,
  locale: AppLocale
): { title: string; badge: string; description: string } {
  if (locale === 'ar') {
    return { title: occ.titleAr, badge: occ.badgeAr, description: occ.descriptionAr };
  }
  if (occ.id === 'ramadan') {
    return locale === 'fr'
      ? {
          title: `Mois béni de Ramadan — Jour ${hijriDay}`,
          badge: occ.isLaylatAlQadrCandidate ? 'Nuit impaire des dix dernières' : 'Mois du Coran',
          description: 'Jours de jeûne sincère, nuits de prière et cœurs apaisés par le Coran.',
        }
      : {
          title: `Blessed Month of Ramadan — Day ${hijriDay}`,
          badge: occ.isLaylatAlQadrCandidate ? 'Odd Night of Last Ten' : 'Month of the Quran',
          description: 'Days of mindful fasting, night prayer, and illuminated hearts.',
        };
  }
  if (occ.id === 'eid-fitr') {
    return locale === 'fr'
      ? { title: 'Aïd el-Fitr Béni', badge: 'Takbîr & Joie', description: 'TaqabbalAllâhou minnâ wa minkoum — joie, gratitude et solidarité fraternelle.' }
      : { title: 'Blessed Eid al-Fitr', badge: 'Takbir & Gratitude', description: 'TaqabbalAllahu minna wa minkum — joy, gratitude, and fellowship.' };
  }
  if (occ.id === 'arafah') {
    return locale === 'fr'
      ? { title: 'Jour de ‘Arafah (9 Dhou al-Hijjah)', badge: 'Grand Jour d’Exaucement', description: 'Le jeûne de ce jour expie les fautes de l’année écoulée et de l’année à venir.' }
      : { title: 'Day of Arafah (9 Dhul-Hijjah)', badge: 'Pinnacle of Supplication', description: 'Fasting the Day of Arafah expiates the sins of the previous and coming year.' };
  }
  if (occ.id === 'eid-adha') {
    return locale === 'fr'
      ? { title: 'Aïd el-Adhâ Béni', badge: 'Dévotion & Partage', description: 'Souvenir d’Ibrahim et d’Ismaïl — jours de Takbîr et de générosité.' }
      : { title: 'Blessed Eid al-Adha', badge: 'Sacrifice & Takbir', description: 'Days of remembrance, Takbir, and sharing generosity.' };
  }
  if (occ.id === 'dhul-hijjah-10') {
    return locale === 'fr'
      ? { title: 'Les dix jours bénis de Dhou al-Hijjah', badge: 'Jours Suprêmes', description: 'Aucune œuvre pieuse n’est plus aimée d’Allah que durant ces jours bénis.' }
      : { title: 'Ten Sacred Days of Dhul-Hijjah', badge: 'Unmatched Virtue', description: 'No days hold righteous deeds more beloved to Allah than these ten days.' };
  }
  if (occ.id === 'white-days') {
    return locale === 'fr'
      ? { title: 'Les Jours Blancs (13–15)', badge: 'Jeûne Prophétique', description: 'Les nuits de pleine lune ; leur jeûne équivaut au jeûne de l’année entière.' }
      : { title: 'The White Days (13th–15th)', badge: 'Prophetic Fasting', description: 'Full-moon nights whose fast carries the reward of fasting the whole month.' };
  }
  if (occ.id === 'ashura') {
    const isTasua = (occ.hijriDay ?? hijriDay) === 9;
    return locale === 'fr'
      ? {
          title: isTasua ? 'Jour de Tâsou‘â (9 Mouharram)' : 'Jour de ‘Âchourâ (10 Mouharram)',
          badge: 'Jeûne Recommandé',
          description: isTasua
            ? 'Il est recommandé de jeûner le 9e jour de Mouharram avec ‘Âchourâ.'
            : 'Le jeûne de ‘Âchourâ expie les péchés mineurs de l’année écoulée.',
        }
      : locale === 'tr'
        ? {
            title: isTasua ? 'Tasua Günü (9 Muharrem)' : 'Aşure Günü (10 Muharrem)',
            badge: 'Müekked Oruç',
            description: isTasua
              ? 'Aşure ile birlikte 9 Muharrem orucunu tutmak sünnettir.'
              : 'Aşure orucu geçmiş yılın günahlarına kefarettir.',
          }
        : locale === 'id'
          ? {
              title: isTasua ? 'Hari Tasu’a (9 Muharram)' : 'Hari Asyura (10 Muharram)',
              badge: 'Puasa Sunnah',
              description: isTasua
                ? 'Disunnahkan berpuasa 9 Muharram mengiringi Asyura.'
                : 'Puasa Asyura menghapus dosa tahun sebelumnya.',
            }
          : locale === 'ur'
            ? {
                title: occ.titleAr,
                badge: occ.badgeAr,
                description: occ.descriptionAr,
              }
            : {
                title: isTasua ? 'Day of Tasu’a (9 Muharram)' : 'Day of Ashura (10 Muharram)',
                badge: 'Recommended Fast',
                description: isTasua
                  ? 'It is recommended to fast the 9th of Muharram alongside Ashura.'
                  : 'Fasting Ashura expiates the sins of the preceding year.',
              };
  }
  if (occ.id === 'tashreeq') {
    return locale === 'fr'
      ? { title: 'Jours de Tachrîq (11–13)', badge: 'Takbîr & Gratitude', description: 'Jours de manger, boire et invoquer abondamment Allah.' }
      : locale === 'tr'
        ? { title: 'Teşrik Günleri (11–13 Zilhicce)', badge: 'Tekbir & Şükür', description: 'Yeme, içme ve Allah’ı çokça zikretme günleri.' }
        : locale === 'id'
          ? { title: 'Hari Tasyrik (11–13 Dzulhijjah)', badge: 'Takbir & Syukur', description: 'Hari makan, minum, dan memperbanyak dzikir kepada Allah.' }
          : locale === 'ur'
            ? { title: occ.titleAr, badge: occ.badgeAr, description: occ.descriptionAr }
            : { title: 'Days of Tashreeq (11th–13th)', badge: 'Takbir & Remembrance', description: 'Days of eating, drinking, and abundant remembrance of Allah.' };
  }
  if (occ.id === 'monday-sunnah' || occ.id === 'thursday-sunnah') {
    const isMon = occ.id === 'monday-sunnah';
    return locale === 'fr'
      ? {
          title: isMon ? 'Jeûne Sounnah du Lundi' : 'Jeûne Sounnah du Jeudi',
          badge: 'Sounnah Hebdomadaire',
          description: 'Les œuvres sont élevées devant Allah le lundi et le jeudi ; le Prophète ﷺ aimait être à jeun.',
        }
      : {
          title: isMon ? 'Monday Sunnah Fast' : 'Thursday Sunnah Fast',
          badge: 'Weekly Sunnah',
          description: 'Deeds are presented on Mondays and Thursdays, and the Prophet ﷺ loved to be fasting.',
        };
  }
  return { title: occ.titleAr, badge: occ.badgeAr, description: occ.descriptionAr };
}

export function determinePrayerPhase(
  now: Date,
  prayers: PrayerTimes,
  activeSunnah: SunnahTimes
): PrayerPhase {
  const t = now.getTime();
  // Pre-Fajr or deep-night Last Third check using the currently active night's SunnahTimes
  if (
    t >= activeSunnah.lastThirdOfTheNight.getTime() &&
    t < prayers.fajr.getTime()
  ) {
    return 'tahajjud';
  }
  if (t < prayers.fajr.getTime()) {
    return 'isha';
  }
  if (t >= prayers.fajr.getTime() && t < prayers.dhuhr.getTime()) {
    return t < prayers.sunrise.getTime() + 45 * 60 * 1000 ? 'fajr' : 'dhuhr';
  }
  if (t >= prayers.dhuhr.getTime() && t < prayers.asr.getTime()) {
    return 'dhuhr';
  }
  if (t >= prayers.asr.getTime() && t < prayers.maghrib.getTime()) {
    const minsToMaghrib = (prayers.maghrib.getTime() - t) / 60000;
    return minsToMaghrib <= 25 ? 'maghrib' : 'asr';
  }
  if (t >= prayers.maghrib.getTime() && t < prayers.isha.getTime()) {
    return 'maghrib';
  }
  if (t >= prayers.isha.getTime()) {
    return t >= activeSunnah.lastThirdOfTheNight.getTime() ? 'tahajjud' : 'isha';
  }
  return 'isha';
}

export function computePrayerSnapshot(options: {
  now?: Date;
  latitude: number;
  longitude: number;
  altitudeMeters?: number | null;
  cityAr: string;
  timeZone?: string;
  method: CalculationMethodId;
  madhab: MadhabId;
  highLatitudeRule?: HighLatitudeRuleId;
  adjustments?: Partial<PrayerMinuteAdjustments>;
  precisionConfig?: Partial<PrayerPrecisionConfig>;
  hijriOffsetDays?: number;
  hijriRolloverAtMaghrib?: boolean;
  phaseOverride?: PrayerPhase | null;
  customFastingActive?: boolean;
}): PrayerScheduleSnapshot {
  const now = options.now ?? new Date();
  const coordinates = new Coordinates(options.latitude, options.longitude);
  const timeZone = options.timeZone;
  const precision: PrayerPrecisionConfig = {
    ...DEFAULT_PRECISION_CONFIG,
    ...(options.precisionConfig || {}),
  };

  // Determine exact calendar date in target city's timezone (prevents off-by-1-day mismatch)
  const localCal = getCalendarPartsInTimeZone(now, timeZone);
  const cityAnchorDate = new Date(
    localCal.year,
    localCal.month - 1,
    localCal.day,
    12,
    0,
    0
  );

  const effectiveElevation =
    precision.customElevationMeters !== null && precision.customElevationMeters !== undefined
      ? precision.customElevationMeters
      : options.altitudeMeters ?? 0;
  const solarTelemetry = computeSolarPrecisionTelemetry(
    cityAnchorDate,
    options.latitude,
    precision.useElevationDip ? effectiveElevation : 0,
    {
      useAtmosphericRefraction: precision.useAtmosphericRefraction,
      pressureHpa: precision.pressureHpa,
      temperatureC: precision.temperatureC,
    }
  );
  const activeShiftSec =
    precision.useElevationDip || precision.useAtmosphericRefraction
      ? solarTelemetry.elevationShiftSec
      : 0;
  const isSingaporeUp = options.method === 'Singapore';
  const showSeconds = precision.roundingMode === 'exact_seconds';

  const rolloverAtMaghrib = options.hijriRolloverAtMaghrib ?? true;
  const hijriOffset = options.hijriOffsetDays ?? 0;

  const eveningHijriDate = new Date(
    localCal.year,
    localCal.month - 1,
    localCal.day + hijriOffset + (rolloverAtMaghrib ? 1 : 0),
    12,
    0,
    0
  );
  const eveningHijriRaw = safeToHijri(
    eveningHijriDate.getFullYear(),
    eveningHijriDate.getMonth() + 1,
    eveningHijriDate.getDate()
  );

  // In Umm al-Qura jurisprudence, Ramadan nights (120m Isha) always begin at Maghrib
  // regardless of the user's UI Hijri rollover display toggle.
  const ummAlQuraNightDate = new Date(
    localCal.year,
    localCal.month - 1,
    localCal.day + hijriOffset + 1,
    12,
    0,
    0
  );
  const ummAlQuraNightHijri = safeToHijri(
    ummAlQuraNightDate.getFullYear(),
    ummAlQuraNightDate.getMonth() + 1,
    ummAlQuraNightDate.getDate()
  );
  const isRamadanNightForUmmAlQura =
    options.method === 'UmmAlQura'
      ? ummAlQuraNightHijri.hm === 9
      : eveningHijriRaw.hm === 9;

  const resolvedAdjustments: PrayerMinuteAdjustments = {
    ...DEFAULT_PRAYER_ADJUSTMENTS,
    ...(options.adjustments || {}),
  };
  const resolvedHighLat = options.highLatitudeRule ?? 'auto';

  const params = getCalculationParameters(options.method, options.madhab, {
    latitude: options.latitude,
    highLatitudeRule: resolvedHighLat,
    adjustments: resolvedAdjustments,
    isRamadan: isRamadanNightForUmmAlQura,
    customFajrAngle: precision.customFajrAngle,
    customIshaAngle: precision.customIshaAngle,
    shafaqRule: precision.shafaqRule,
    polarResolution: precision.polarResolution,
    unrounded: true,
  });

  const rawTodayTimes = new PrayerTimes(coordinates, cityAnchorDate, params);
  const todayRefined = refinePrayerTimesWithPrecision(
    rawTodayTimes,
    precision.roundingMode,
    activeShiftSec,
    isSingaporeUp
  );
  // Keep PrayerTimes compatibility for SunnahTimes & phase helpers while honoring exact refined timestamps
  rawTodayTimes.fajr = todayRefined.fajr;
  rawTodayTimes.sunrise = todayRefined.sunrise;
  rawTodayTimes.dhuhr = todayRefined.dhuhr;
  rawTodayTimes.asr = todayRefined.asr;
  rawTodayTimes.maghrib = todayRefined.maghrib;
  rawTodayTimes.isha = todayRefined.isha;
  const todayTimes = rawTodayTimes;

  // Islamic Hijri night begins at Maghrib (ensures Laylat al-Qadr odd nights start at sunset!)
  const extraMaghribDay =
    rolloverAtMaghrib && now.getTime() >= todayTimes.maghrib.getTime() ? 1 : 0;
  const hijriCalDate = new Date(
    localCal.year,
    localCal.month - 1,
    localCal.day + hijriOffset + extraMaghribDay,
    12,
    0,
    0
  );
  const hijriRaw = safeToHijri(
    hijriCalDate.getFullYear(),
    hijriCalDate.getMonth() + 1,
    hijriCalDate.getDate()
  );
  const hijri = {
    year: hijriRaw.hy,
    month: hijriRaw.hm,
    day: hijriRaw.hd,
    monthNameAr: HIJRI_MONTHS_AR[hijriRaw.hm - 1] || '',
  };
  const hijriFormatted = `${hijri.day} ${hijri.monthNameAr} ${hijri.year} هـ`;

  const yesterdayHijriDate = new Date(
    localCal.year,
    localCal.month - 1,
    localCal.day - 1 + hijriOffset + (rolloverAtMaghrib ? 1 : 0),
    12,
    0,
    0
  );
  const yesterdayParams = getCalculationParameters(options.method, options.madhab, {
    latitude: options.latitude,
    highLatitudeRule: resolvedHighLat,
    adjustments: resolvedAdjustments,
    isRamadan:
      safeToHijri(
        yesterdayHijriDate.getFullYear(),
        yesterdayHijriDate.getMonth() + 1,
        yesterdayHijriDate.getDate()
      ).hm === 9,
    customFajrAngle: precision.customFajrAngle,
    customIshaAngle: precision.customIshaAngle,
    shafaqRule: precision.shafaqRule,
    polarResolution: precision.polarResolution,
    unrounded: true,
  });
  const yesterdayAnchor = new Date(cityAnchorDate);
  yesterdayAnchor.setDate(yesterdayAnchor.getDate() - 1);
  const yesterdayTimes = new PrayerTimes(coordinates, yesterdayAnchor, yesterdayParams);
  const yRefined = refinePrayerTimesWithPrecision(
    yesterdayTimes,
    precision.roundingMode,
    activeShiftSec,
    isSingaporeUp
  );
  yesterdayTimes.fajr = yRefined.fajr;
  yesterdayTimes.maghrib = yRefined.maghrib;
  yesterdayTimes.isha = yRefined.isha;

  const tomorrowHijriDate = new Date(
    localCal.year,
    localCal.month - 1,
    localCal.day + 1 + hijriOffset + (rolloverAtMaghrib ? 1 : 0),
    12,
    0,
    0
  );
  const tomorrowParams = getCalculationParameters(options.method, options.madhab, {
    latitude: options.latitude,
    highLatitudeRule: resolvedHighLat,
    adjustments: resolvedAdjustments,
    isRamadan:
      safeToHijri(
        tomorrowHijriDate.getFullYear(),
        tomorrowHijriDate.getMonth() + 1,
        tomorrowHijriDate.getDate()
      ).hm === 9,
    customFajrAngle: precision.customFajrAngle,
    customIshaAngle: precision.customIshaAngle,
    shafaqRule: precision.shafaqRule,
    polarResolution: precision.polarResolution,
    unrounded: true,
  });
  const tomorrowAnchor = new Date(cityAnchorDate);
  tomorrowAnchor.setDate(tomorrowAnchor.getDate() + 1);
  const tomorrowTimes = new PrayerTimes(coordinates, tomorrowAnchor, tomorrowParams);
  const tRefined = refinePrayerTimesWithPrecision(
    tomorrowTimes,
    precision.roundingMode,
    activeShiftSec,
    isSingaporeUp
  );
  tomorrowTimes.fajr = tRefined.fajr;
  tomorrowTimes.maghrib = tRefined.maghrib;
  tomorrowTimes.isha = tRefined.isha;

  // Active Night SunnahTimes computed directly from refined nightStart & nightEnd so they honor precision & exact_seconds
  const isBeforeTodayFajr =
    Number.isFinite(todayTimes.fajr.getTime()) && now.getTime() < todayTimes.fajr.getTime();
  const nightStart = isBeforeTodayFajr ? yesterdayTimes.maghrib : todayTimes.maghrib;
  const nightEnd = isBeforeTodayFajr ? todayTimes.fajr : tomorrowTimes.fajr;
  const roundNightMark = (ms: number): Date => {
    if (!Number.isFinite(ms)) return new Date(NaN);
    if (precision.roundingMode === 'exact_seconds') return new Date(Math.round(ms / 1000) * 1000);
    return new Date(Math.round(ms / 60_000) * 60_000);
  };
  const nightDurationMs = nightEnd.getTime() - nightStart.getTime();
  const fallbackSunnah = isBeforeTodayFajr
    ? new SunnahTimes(yesterdayTimes)
    : new SunnahTimes(todayTimes);
  const activeSunnah =
    Number.isFinite(nightDurationMs) && nightDurationMs > 0
      ? ({
          middleOfTheNight: roundNightMark(nightStart.getTime() + nightDurationMs / 2),
          lastThirdOfTheNight: roundNightMark(nightStart.getTime() + (nightDurationMs * 2) / 3),
        } as SunnahTimes)
      : fallbackSunnah;

  const entries: PrayerEntry[] = [
    { key: 'fajr', nameAr: 'الفجر', time: todayTimes.fajr, formattedTime: formatClockAr(todayTimes.fajr, timeZone, showSeconds) },
    { key: 'sunrise', nameAr: 'الشروق', time: todayTimes.sunrise, formattedTime: formatClockAr(todayTimes.sunrise, timeZone, showSeconds) },
    { key: 'dhuhr', nameAr: 'الظهر', time: todayTimes.dhuhr, formattedTime: formatClockAr(todayTimes.dhuhr, timeZone, showSeconds) },
    { key: 'asr', nameAr: 'العصر', time: todayTimes.asr, formattedTime: formatClockAr(todayTimes.asr, timeZone, showSeconds) },
    { key: 'maghrib', nameAr: 'المغرب', time: todayTimes.maghrib, formattedTime: formatClockAr(todayTimes.maghrib, timeZone, showSeconds) },
    { key: 'isha', nameAr: 'العشاء', time: todayTimes.isha, formattedTime: formatClockAr(todayTimes.isha, timeZone, showSeconds) },
  ];

  // Determine exact next prayer & interval progress for fluid level
  // Check yesterday's post-midnight Maghrib/Isha FIRST (critical for summer high latitudes like Paris/London/Reykjavik)
  const nowMs = now.getTime();
  const yMaghribMs = yesterdayTimes.maghrib.getTime();
  const yIshaMs = yesterdayTimes.isha.getTime();
  const nextAdhanPrayer = todayTimes.nextPrayer(now);
  let nextKey = 'fajr';
  let nextNameAr = 'الفجر';
  let nextTime = tomorrowTimes.fajr;
  let prevTime = todayTimes.isha;

  if (Number.isFinite(yMaghribMs) && yMaghribMs > nowMs) {
    nextKey = 'maghrib';
    nextNameAr = 'المغرب';
    nextTime = yesterdayTimes.maghrib;
    prevTime = yesterdayTimes.asr;
  } else if (Number.isFinite(yIshaMs) && yIshaMs > nowMs) {
    nextKey = 'isha';
    nextNameAr = 'العشاء';
    nextTime = yesterdayTimes.isha;
    prevTime = yesterdayTimes.maghrib;
  } else if (nextAdhanPrayer === Prayer.Fajr) {
    nextKey = 'fajr';
    nextNameAr = 'الفجر';
    nextTime = todayTimes.fajr;
    prevTime = yesterdayTimes.isha;
  } else if (nextAdhanPrayer === Prayer.Sunrise) {
    nextKey = 'sunrise';
    nextNameAr = 'الشروق';
    nextTime = todayTimes.sunrise;
    prevTime = todayTimes.fajr;
  } else if (nextAdhanPrayer === Prayer.Dhuhr) {
    nextKey = 'dhuhr';
    nextNameAr = 'الظهر';
    nextTime = todayTimes.dhuhr;
    prevTime = todayTimes.sunrise;
  } else if (nextAdhanPrayer === Prayer.Asr) {
    nextKey = 'asr';
    nextNameAr = 'العصر';
    nextTime = todayTimes.asr;
    prevTime = todayTimes.dhuhr;
  } else if (nextAdhanPrayer === Prayer.Maghrib) {
    nextKey = 'maghrib';
    nextNameAr = 'المغرب';
    nextTime = todayTimes.maghrib;
    prevTime = todayTimes.asr;
  } else if (nextAdhanPrayer === Prayer.Isha) {
    nextKey = 'isha';
    nextNameAr = 'العشاء';
    nextTime = todayTimes.isha;
    prevTime = todayTimes.maghrib;
  } else {
    nextKey = 'fajr';
    nextNameAr = 'الفجر';
    nextTime = tomorrowTimes.fajr;
    prevTime = todayTimes.isha;
  }

  const nextTimeMs = nextTime.getTime();
  const prevTimeMs = prevTime.getTime();
  const remainingMs = Number.isFinite(nextTimeMs) ? Math.max(0, nextTimeMs - nowMs) : NaN;
  const totalSpanMs =
    Number.isFinite(nextTimeMs) && Number.isFinite(prevTimeMs)
      ? Math.max(1, nextTimeMs - prevTimeMs)
      : NaN;
  const progressRatio =
    Number.isFinite(remainingMs) && Number.isFinite(totalSpanMs)
      ? Math.max(0.05, Math.min(0.97, 1 - remainingMs / totalSpanMs))
      : 0.5;

  // Align weekday anchor with post-Maghrib rollover so Monday/Thursday fasting & Laylat al-Qadr match tonight/tomorrow's fast
  const isNightWindow =
    (Number.isFinite(todayTimes.maghrib.getTime()) && nowMs >= todayTimes.maghrib.getTime()) ||
    (Number.isFinite(todayTimes.fajr.getTime()) && nowMs < todayTimes.fajr.getTime());
  const occasionAnchor = new Date(
    localCal.year,
    localCal.month - 1,
    localCal.day + extraMaghribDay,
    12,
    0,
    0
  );
  const occasions = detectIslamicOccasions(occasionAnchor, hijri, { isNightWindow });
  const isFastingOccasion =
    Boolean(options.customFastingActive) || occasions.some((o) => o.isFastingRecommended);
  const isFastingWindow =
    Number.isFinite(todayTimes.fajr.getTime()) &&
    Number.isFinite(todayTimes.maghrib.getTime()) &&
    nowMs >= todayTimes.fajr.getTime() &&
    nowMs < todayTimes.maghrib.getTime();
  const fastingTarget = isFastingWindow
    ? todayTimes.maghrib
    : Number.isFinite(nextTimeMs) && Number.isFinite(todayTimes.fajr.getTime()) && nextTimeMs <= todayTimes.fajr.getTime()
    ? todayTimes.fajr
    : tomorrowTimes.fajr;
  const fastingRemainingMs = Number.isFinite(fastingTarget.getTime())
    ? Math.max(0, fastingTarget.getTime() - nowMs)
    : 0;

  const naturalPhase = determinePrayerPhase(now, todayTimes, activeSunnah);
  const phase = options.phaseOverride || naturalPhase;
  const palette = CIRCADIAN_PALETTES[phase] || CIRCADIAN_PALETTES[naturalPhase] || CIRCADIAN_PALETTES.isha;

  const solarElevationDeg = computeSolarElevationDeg(now, options.latitude, options.longitude);
  const moon = computeMoonAstronomy(now, options.latitude, options.longitude);
  let qiblaBearing = 0;
  if (Number.isFinite(options.latitude) && Number.isFinite(options.longitude)) {
    const dLatKaaba = Math.abs(options.latitude - 21.4225241);
    const dLonKaaba = Math.abs(options.longitude - 39.8261818);
    // Antipode of Kaaba (-21.4225241, -140.1738182): great-circle bearing is undefined/unstable
    const dLatAntipode = Math.abs(options.latitude + 21.4225241);
    let dLonAntipode = Math.abs(options.longitude - -140.1738182);
    if (dLonAntipode > 180) dLonAntipode = 360 - dLonAntipode;
    if ((dLatKaaba < 0.001 && dLonKaaba < 0.001) || (dLatAntipode < 0.01 && dLonAntipode < 0.01)) {
      qiblaBearing = 0;
    } else if (options.latitude >= 89.999) {
      qiblaBearing = 180;
    } else if (options.latitude <= -89.999) {
      qiblaBearing = 0;
    } else {
      const rawQibla = Qibla(coordinates);
      qiblaBearing = Number.isFinite(rawQibla) ? Number(rawQibla.toFixed(1)) : 0;
    }
  }

  return {
    timestamp: now.getTime(),
    coordinates: {
      latitude: options.latitude,
      longitude: options.longitude,
      cityAr: options.cityAr,
      timeZone,
      altitudeMeters: options.altitudeMeters,
    },
    method: options.method,
    madhab: options.madhab,
    highLatitudeRule: resolvedHighLat,
    adjustments: resolvedAdjustments,
    precisionConfig: options.precisionConfig,
    prayers: {
      fajr: todayTimes.fajr,
      sunrise: todayTimes.sunrise,
      dhuhr: todayTimes.dhuhr,
      asr: todayTimes.asr,
      maghrib: todayTimes.maghrib,
      isha: todayTimes.isha,
    },
    entries,
    sunnah: {
      middleOfTheNight: activeSunnah.middleOfTheNight,
      lastThirdOfTheNight: activeSunnah.lastThirdOfTheNight,
      nightStart,
      nightEnd,
    },
    nextPrayer: {
      key: nextKey,
      nameAr: nextNameAr,
      time: nextTime,
      remainingMs,
      formattedCountdown: formatCountdown(remainingMs),
      progressRatio,
    },
    ramadanFasting: {
      active: isFastingOccasion,
      targetLabelAr: isFastingWindow ? 'المتبقي للإفطار' : 'المتبقي للإمساك',
      remainingMs: fastingRemainingMs,
      formattedCountdown: formatCountdown(fastingRemainingMs),
      isFastingWindow,
    },
    qiblaBearing,
    solarElevationDeg,
    phase,
    palette,
    hijri,
    hijriFormatted,
    occasions,
    moon,
    astronomyDiagnostics: {
      equationOfTimeMin: solarTelemetry.equationOfTimeMin,
      solarDeclinationDeg: solarTelemetry.solarDeclinationDeg,
      elevationMeters: Math.max(0, Math.round(Number(effectiveElevation) || 0)),
      horizonDipDeg: solarTelemetry.horizonDipDeg,
      elevationShiftSec: activeShiftSec,
      atmosphericRefractionArcmin: solarTelemetry.atmosphericRefractionArcmin,
      qiblaMagneticDeclinationDeg: estimateMagneticDeclinationDeg(options.latitude, options.longitude),
      fajrAngle: params.fajrAngle,
      ishaAngleLabel: params.ishaInterval > 0 ? `${params.ishaInterval}m` : `${params.ishaAngle}°`,
      roundingMode: precision.roundingMode,
    },
  };
}

export interface DailyPrayerCacheRow {
  dateKey: string; // YYYY-MM-DD
  latitude: number;
  longitude: number;
  method: CalculationMethodId;
  madhab: MadhabId;
  fajr: number;
  sunrise: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
  lastThird: number;
  middleOfTheNight?: number;
  hijriYear?: number;
  hijriMonth?: number;
  hijriDay?: number;
  weekday?: number;
}

/**
 * Generates an N-day (default 30-day) offline astronomical prayer schedule for IndexedDB caching
 * and Rolling Multi-Day Smart Notification scheduling.
 */
export function generateMonthlyPrayerSchedule(
  latitude: number,
  longitude: number,
  method: CalculationMethodId,
  madhab: MadhabId,
  startDate = new Date(),
  options?: {
    timeZone?: string;
    highLatitudeRule?: HighLatitudeRuleId;
    adjustments?: Partial<PrayerMinuteAdjustments>;
    precisionConfig?: Partial<PrayerPrecisionConfig>;
    altitudeMeters?: number | null;
    hijriOffsetDays?: number;
    days?: number;
  }
): DailyPrayerCacheRow[] {
  const coordinates = new Coordinates(latitude, longitude);
  const cal = getCalendarPartsInTimeZone(startDate, options?.timeZone);
  const rows: DailyPrayerCacheRow[] = [];
  const totalDays = Math.max(1, Math.min(60, options?.days ?? 30));
  const hijriOffset = options?.hijriOffsetDays ?? 0;
  const precision: PrayerPrecisionConfig = {
    ...DEFAULT_PRECISION_CONFIG,
    ...(options?.precisionConfig || {}),
  };
  const effectiveElevation =
    precision.customElevationMeters !== null && precision.customElevationMeters !== undefined
      ? precision.customElevationMeters
      : options?.altitudeMeters ?? 0;
  const isSingaporeUp = method === 'Singapore';

  for (let i = 0; i < totalDays; i++) {
    const d = new Date(cal.year, cal.month - 1, cal.day + i, 12, 0, 0);
    const hDate = new Date(cal.year, cal.month - 1, cal.day + i + hijriOffset, 12, 0, 0);
    const hEvening = new Date(cal.year, cal.month - 1, cal.day + i + hijriOffset + 1, 12, 0, 0);
    const h = safeToHijri(hDate.getFullYear(), hDate.getMonth() + 1, hDate.getDate());
    const hIsha = safeToHijri(hEvening.getFullYear(), hEvening.getMonth() + 1, hEvening.getDate());
    const params = getCalculationParameters(method, madhab, {
      latitude,
      highLatitudeRule: options?.highLatitudeRule,
      adjustments: options?.adjustments,
      isRamadan: hIsha.hm === 9,
      customFajrAngle: precision.customFajrAngle,
      customIshaAngle: precision.customIshaAngle,
      shafaqRule: precision.shafaqRule,
      polarResolution: precision.polarResolution,
      unrounded: true,
    });
    const rawTimes = new PrayerTimes(coordinates, d, params);
    const shiftSec =
      precision.useElevationDip || precision.useAtmosphericRefraction
        ? computeSolarPrecisionTelemetry(
            d,
            latitude,
            precision.useElevationDip ? effectiveElevation : 0,
            {
              useAtmosphericRefraction: precision.useAtmosphericRefraction,
              pressureHpa: precision.pressureHpa,
              temperatureC: precision.temperatureC,
            }
          ).elevationShiftSec
        : 0;
    const refined = refinePrayerTimesWithPrecision(
      rawTimes,
      precision.roundingMode,
      shiftSec,
      isSingaporeUp
    );
    rawTimes.fajr = refined.fajr;
    rawTimes.sunrise = refined.sunrise;
    rawTimes.dhuhr = refined.dhuhr;
    rawTimes.asr = refined.asr;
    rawTimes.maghrib = refined.maghrib;
    rawTimes.isha = refined.isha;
    const times = rawTimes;
    const validForSunnah =
      Number.isFinite(times.maghrib.getTime()) && Number.isFinite(times.fajr.getTime());
    const sunnah = validForSunnah ? new SunnahTimes(times) : null;
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    rows.push({
      dateKey,
      latitude,
      longitude,
      method,
      madhab,
      fajr: times.fajr.getTime(),
      sunrise: times.sunrise.getTime(),
      dhuhr: times.dhuhr.getTime(),
      asr: times.asr.getTime(),
      maghrib: times.maghrib.getTime(),
      isha: times.isha.getTime(),
      lastThird: sunnah ? sunnah.lastThirdOfTheNight.getTime() : NaN,
      middleOfTheNight: sunnah ? sunnah.middleOfTheNight.getTime() : NaN,
      hijriYear: h.hy,
      hijriMonth: h.hm,
      hijriDay: h.hd,
      weekday: d.getDay(),
    });
  }
  return rows;
}

/**
 * Lightweight 1-second countdown refresh derived from a cached PrayerScheduleSnapshot
 * without re-running astronomical PrayerTimes / SunnahTimes / Hijri calculations every second.
 * Returns null if the current time has crossed the next prayer boundary (caller recomputes full snapshot).
 */
export function refreshSnapshotTick(
  base: PrayerScheduleSnapshot,
  now: Date
): PrayerScheduleSnapshot | null {
  const nowMs = now.getTime();
  const nextPrayerMs = base.nextPrayer.time.getTime();
  const baseCal = getCalendarPartsInTimeZone(new Date(base.timestamp), base.coordinates.timeZone);
  const nowCal = getCalendarPartsInTimeZone(now, base.coordinates.timeZone);
  // Crossed next prayer, unresolved polar NaN, backward clock jump (NTP sync), midnight boundary, or 60s elapsed
  if (
    !Number.isFinite(nextPrayerMs) ||
    nowMs >= nextPrayerMs ||
    nowMs < base.timestamp - 500 ||
    nowMs - base.timestamp >= 60_000 ||
    baseCal.day !== nowCal.day ||
    baseCal.month !== nowCal.month ||
    baseCal.year !== nowCal.year
  ) {
    return null;
  }

  const remainingMs = Math.max(0, nextPrayerMs - nowMs);
  const elapsedSinceBase = Math.max(0, nowMs - base.timestamp);
  const nextFastingMs = Math.max(0, base.ramadanFasting.remainingMs - elapsedSinceBase);
  const updatedProgressRatio =
    base.nextPrayer.progressRatio < 0.9999 && base.nextPrayer.remainingMs > 0
      ? Math.min(
          1,
          Math.max(
            base.nextPrayer.progressRatio,
            1 - remainingMs / (base.nextPrayer.remainingMs / (1 - base.nextPrayer.progressRatio))
          )
        )
      : base.nextPrayer.progressRatio;

  return {
    ...base,
    timestamp: nowMs,
    nextPrayer: {
      ...base.nextPrayer,
      remainingMs,
      progressRatio: updatedProgressRatio,
      formattedCountdown: formatCountdown(remainingMs),
    },
    ramadanFasting: {
      ...base.ramadanFasting,
      remainingMs: nextFastingMs,
      formattedCountdown: formatCountdown(nextFastingMs),
    },
  };
}
