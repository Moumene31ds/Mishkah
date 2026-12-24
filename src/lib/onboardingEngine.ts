'use client';

import type { CalculationMethodId } from '@/lib/prayerEngine';

export type SpiritualIntentId =
  | 'khatmah'
  | 'prayers'
  | 'hifz'
  | 'sakinah'
  | 'ramadan_prep';

export interface OnboardingProfile {
  intents: SpiritualIntentId[];
  dailyQuranPages: 5 | 10 | 20;
  preferredCityId?: string;
  preferredBackdropId?: string;
  preferredMuezzinId?: string;
  completedAt?: number;
}

export interface QuickCityPreset {
  id: string;
  cityAr: string;
  cityEn: string;
  cityFr: string;
  countryAr: string;
  countryEn: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  method: CalculationMethodId;
}

export interface SpiritualIntentMeta {
  id: SpiritualIntentId;
  emoji: string;
  recommendedPages: 5 | 10 | 20;
  titleAr: string;
  titleEn: string;
  titleFr: string;
  titleTr: string;
  titleId: string;
  titleUr: string;
  descAr: string;
  descEn: string;
  descFr: string;
}

export const ONBOARDING_PROFILE_STORAGE_KEY = 'mishkah_onboarding_profile_v2';

export const DEFAULT_ONBOARDING_PROFILE: OnboardingProfile = {
  intents: ['prayers', 'khatmah'],
  dailyQuranPages: 10,
};

export const QUICK_ONBOARDING_CITIES: readonly QuickCityPreset[] = [
  {
    id: 'makkah',
    cityAr: 'مكة المكرمة',
    cityEn: 'Makkah',
    cityFr: 'La Mecque',
    countryAr: 'السعودية',
    countryEn: 'Saudi Arabia',
    latitude: 21.4225,
    longitude: 39.8262,
    timeZone: 'Asia/Riyadh',
    method: 'UmmAlQura',
  },
  {
    id: 'madinah',
    cityAr: 'المدينة المنورة',
    cityEn: 'Madinah',
    cityFr: 'Médine',
    countryAr: 'السعودية',
    countryEn: 'Saudi Arabia',
    latitude: 24.4672,
    longitude: 39.6111,
    timeZone: 'Asia/Riyadh',
    method: 'UmmAlQura',
  },
  {
    id: 'al-quds',
    cityAr: 'القدس الشريف',
    cityEn: 'Al-Quds',
    cityFr: 'Al-Qods',
    countryAr: 'فلسطين',
    countryEn: 'Palestine',
    latitude: 31.7767,
    longitude: 35.2345,
    timeZone: 'Asia/Jerusalem',
    method: 'MuslimWorldLeague',
  },
  {
    id: 'algiers',
    cityAr: 'الجزائر',
    cityEn: 'Algiers',
    cityFr: 'Alger',
    countryAr: 'الجزائر',
    countryEn: 'Algeria',
    latitude: 36.7538,
    longitude: 3.0588,
    timeZone: 'Africa/Algiers',
    method: 'MuslimWorldLeague',
  },
  {
    id: 'cairo',
    cityAr: 'القاهرة',
    cityEn: 'Cairo',
    cityFr: 'Le Caire',
    countryAr: 'مصر',
    countryEn: 'Egypt',
    latitude: 30.0444,
    longitude: 31.2357,
    timeZone: 'Africa/Cairo',
    method: 'Egyptian',
  },
  {
    id: 'riyadh',
    cityAr: 'الرياض',
    cityEn: 'Riyadh',
    cityFr: 'Riyad',
    countryAr: 'السعودية',
    countryEn: 'Saudi Arabia',
    latitude: 24.7136,
    longitude: 46.6753,
    timeZone: 'Asia/Riyadh',
    method: 'UmmAlQura',
  },
  {
    id: 'istanbul',
    cityAr: 'إسطنبول',
    cityEn: 'Istanbul',
    cityFr: 'Istanbul',
    countryAr: 'تركيا',
    countryEn: 'Türkiye',
    latitude: 41.0082,
    longitude: 28.9784,
    timeZone: 'Europe/Istanbul',
    method: 'Turkey',
  },
  {
    id: 'rabat',
    cityAr: 'الرباط',
    cityEn: 'Rabat',
    cityFr: 'Rabat',
    countryAr: 'المغرب',
    countryEn: 'Morocco',
    latitude: 34.0209,
    longitude: -6.8416,
    timeZone: 'Africa/Casablanca',
    method: 'MuslimWorldLeague',
  },
  {
    id: 'doha',
    cityAr: 'الدوحة',
    cityEn: 'Doha',
    cityFr: 'Doha',
    countryAr: 'قطر',
    countryEn: 'Qatar',
    latitude: 25.2854,
    longitude: 51.531,
    timeZone: 'Asia/Qatar',
    method: 'Qatar',
  },
  {
    id: 'dubai',
    cityAr: 'دبي',
    cityEn: 'Dubai',
    cityFr: 'Dubaï',
    countryAr: 'الإمارات',
    countryEn: 'UAE',
    latitude: 25.2048,
    longitude: 55.2708,
    timeZone: 'Asia/Dubai',
    method: 'Dubai',
  },
  {
    id: 'london',
    cityAr: 'لندن',
    cityEn: 'London',
    cityFr: 'Londres',
    countryAr: 'بريطانيا',
    countryEn: 'United Kingdom',
    latitude: 51.5072,
    longitude: -0.1276,
    timeZone: 'Europe/London',
    method: 'MoonsightingCommittee',
  },
  {
    id: 'paris',
    cityAr: 'باريس',
    cityEn: 'Paris',
    cityFr: 'Paris',
    countryAr: 'فرنسا',
    countryEn: 'France',
    latitude: 48.8566,
    longitude: 2.3522,
    timeZone: 'Europe/Paris',
    method: 'MuslimWorldLeague',
  },
];

export const SPIRITUAL_INTENTS: readonly SpiritualIntentMeta[] = [
  {
    id: 'prayers',
    emoji: '🕌',
    recommendedPages: 5,
    titleAr: 'المحافظة على الصلوات',
    titleEn: 'Consistent Prayers',
    titleFr: 'Assiduité aux prières',
    titleTr: 'Namazlarda İstikrar',
    titleId: 'Istiqamah Shalat',
    titleUr: 'نمازوں کی پابندی',
    descAr: 'تنبيهات دقيقة قبل الأذان والخشوع في وقتها',
    descEn: 'Timely pre-Adhan alerts and calm focus',
    descFr: 'Alertes précises avant l’Adhan',
  },
  {
    id: 'khatmah',
    emoji: '📖',
    recommendedPages: 20,
    titleAr: 'ختم القرآن الكريم',
    titleEn: 'Complete a Khatmah',
    titleFr: 'Terminer une Khatmah',
    titleTr: 'Hatim Tamamlamak',
    titleId: 'Menyelesaikan Khatam',
    titleUr: 'ختمِ قرآن مکمل کرنا',
    descAr: 'ورد يومي منظم ومجالس ختمة تفاعلية',
    descEn: 'Structured daily wird and Khatmah pacing',
    descFr: 'Lecture quotidienne structurée',
  },
  {
    id: 'hifz',
    emoji: '🧠',
    recommendedPages: 10,
    titleAr: 'الحفظ والتجويد الذكي',
    titleEn: 'Hifz & Smart Tajweed',
    titleFr: 'Mémorisation & Tajwid',
    titleTr: 'Hafızlık ve Tecvid',
    titleId: 'Hafalan & Tajwid',
    titleUr: 'حفظ اور اسمارٹ تجوید',
    descAr: 'مراجعة متباعدة وتلوين أحكام التجويد',
    descEn: 'Spaced repetition and color-coded Tajweed',
    descFr: 'Répétition espacée et Tajwid coloré',
  },
  {
    id: 'sakinah',
    emoji: '🌿',
    recommendedPages: 5,
    titleAr: 'السكينة والأذكار',
    titleEn: 'Serenity & Adhkar',
    titleFr: 'Sérénité & Adhkar',
    titleTr: 'Huzur ve Zikir',
    titleId: 'Ketenangan & Dzikir',
    titleUr: 'سکون اور اذکار',
    descAr: 'أذكار الصباح والمساء وملاذ السكينة الصوتي',
    descEn: 'Daily Adhkar and serene audio sanctuary',
    descFr: 'Adhkar quotidiens et sanctuaire audio',
  },
  {
    id: 'ramadan_prep',
    emoji: '🌙',
    recommendedPages: 20,
    titleAr: 'اغتنام موسم رمضان',
    titleEn: 'Ramadan Spirit',
    titleFr: 'Esprit de Ramadan',
    titleTr: 'Ramazan Hazırlığı',
    titleId: 'Persiapan Ramadhan',
    titleUr: 'رمضان کی تیاری',
    descAr: 'إمساكية 30 يوماً، تراويح، وتحديات إيمانية',
    descEn: '30-day Imsakiyah, Taraweeh & daily challenges',
    descFr: 'Imsakiyah, Tarawih et défis quotidiens',
  },
];

export const ONBOARDING_STARTER_BACKDROPS: readonly string[] = [
  'kaaba-night',
  'nabawi-night',
  'aqsa-night',
  'kaaba-dawn',
  'al-azhar-night',
  'ramadan-lanterns',
];

const VALID_INTENTS = new Set<SpiritualIntentId>([
  'khatmah',
  'prayers',
  'hifz',
  'sakinah',
  'ramadan_prep',
]);

export function sanitizeOnboardingProfile(raw: unknown): OnboardingProfile {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_ONBOARDING_PROFILE, intents: [...DEFAULT_ONBOARDING_PROFILE.intents] };
  }
  const obj = raw as Record<string, unknown>;

  const intents = Array.isArray(obj.intents)
    ? Array.from(
        new Set(
          obj.intents
            .map((x) => String(x))
            .filter((x): x is SpiritualIntentId => VALID_INTENTS.has(x as SpiritualIntentId))
        )
      )
    : [...DEFAULT_ONBOARDING_PROFILE.intents];

  const dailyQuranPages: 5 | 10 | 20 =
    obj.dailyQuranPages === 5 || obj.dailyQuranPages === 20 ? obj.dailyQuranPages : 10;

  const profile: OnboardingProfile = {
    intents: intents.length > 0 ? intents : ['prayers'],
    dailyQuranPages,
  };

  if (typeof obj.preferredCityId === 'string' && obj.preferredCityId.trim()) {
    profile.preferredCityId = obj.preferredCityId.trim().slice(0, 48);
  }
  if (typeof obj.preferredBackdropId === 'string' && obj.preferredBackdropId.trim()) {
    profile.preferredBackdropId = obj.preferredBackdropId.trim().slice(0, 48);
  }
  if (typeof obj.preferredMuezzinId === 'string' && obj.preferredMuezzinId.trim()) {
    profile.preferredMuezzinId = obj.preferredMuezzinId.trim().slice(0, 48);
  }
  if (typeof obj.completedAt === 'number' && Number.isFinite(obj.completedAt) && obj.completedAt > 0) {
    profile.completedAt = Math.round(obj.completedAt);
  }
  return profile;
}

export function loadOnboardingProfile(): OnboardingProfile {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_ONBOARDING_PROFILE, intents: [...DEFAULT_ONBOARDING_PROFILE.intents] };
  }
  try {
    const raw = window.localStorage.getItem(ONBOARDING_PROFILE_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_ONBOARDING_PROFILE, intents: [...DEFAULT_ONBOARDING_PROFILE.intents] };
    }
    return sanitizeOnboardingProfile(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_ONBOARDING_PROFILE, intents: [...DEFAULT_ONBOARDING_PROFILE.intents] };
  }
}

export function saveOnboardingProfile(profile: OnboardingProfile): void {
  if (typeof window === 'undefined') return;
  try {
    const sanitized = sanitizeOnboardingProfile(profile);
    window.localStorage.setItem(ONBOARDING_PROFILE_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota errors
  }
}

export function getTimeAwareGreeting(
  hour24: number,
  isRamadan: boolean
): {
  badgeAr: string;
  badgeEn: string;
  badgeFr: string;
  titleAr: string;
  titleEn: string;
  titleFr: string;
} {
  const h = ((Math.floor(Number.isFinite(hour24) ? hour24 : 12) % 24) + 24) % 24;

  if (isRamadan) {
    if (h >= 3 && h < 6) {
      return {
        badgeAr: 'رمضان كريم — نفحات السحر والقيام',
        badgeEn: 'Ramadan Kareem — Blessed Suhoor Hours',
        badgeFr: 'Ramadan Kareem — Heures bénies du Suhoor',
        titleAr: 'مبارك عليك السحر، وأهلاً بك في مِشكاة',
        titleEn: 'Blessed Suhoor, Welcome to Mishkah',
        titleFr: 'Suhoor béni, bienvenue dans Mishkah',
      };
    }
    return {
      badgeAr: 'رمضان كريم — نسخة رمضان الكبرى مفعّلة',
      badgeEn: 'Ramadan Kareem — Mega Edition Active',
      badgeFr: 'Ramadan Kareem — Édition Majeure Active',
      titleAr: 'أهلاً برمضان في رحاب مِشكاة',
      titleEn: 'Welcome Ramadan Inside Mishkah',
      titleFr: 'Bienvenue au Ramadan dans Mishkah',
    };
  }

  if (h >= 4 && h < 12) {
    return {
      badgeAr: 'نورٌ على نور — إشراقة صباح مبارك',
      badgeEn: 'Light Upon Light — Blessed Morning',
      badgeFr: 'Lumière sur Lumière — Matinée bénie',
      titleAr: 'صباح السكينة، أهلاً بك في مِشكاة',
      titleEn: 'Peaceful Morning, Welcome to Mishkah',
      titleFr: 'Matinée sereine, bienvenue dans Mishkah',
    };
  }
  if (h >= 12 && h < 18) {
    return {
      badgeAr: 'نورٌ على نور — رفيقك الروحي المتكامل',
      badgeEn: 'Light Upon Light — Spiritual Companion',
      badgeFr: 'Lumière sur Lumière — Compagnon spirituel',
      titleAr: 'أهلاً بك في مِشكاة',
      titleEn: 'Welcome to Mishkah',
      titleFr: 'Bienvenue dans Mishkah',
    };
  }
  return {
    badgeAr: 'نورٌ على نور — هدوء المساء وذكر الليل',
    badgeEn: 'Light Upon Light — Tranquil Evening',
    badgeFr: 'Lumière sur Lumière — Soirée paisible',
    titleAr: 'مساء الطمأنينة، أهلاً بك في مِشكاة',
    titleEn: 'Tranquil Evening, Welcome to Mishkah',
    titleFr: 'Soirée paisible, bienvenue dans Mishkah',
  };
}
