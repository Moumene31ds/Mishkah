'use client';

import { Geolocation } from '@capacitor/geolocation';
import { isCapacitorNative } from '@/lib/nativeBridge';
import type { CalculationMethodId, HighLatitudeRuleId } from '@/lib/prayerEngine';
import type { AppLocale } from '@/data/translations';
import { WORLD_CITY_I18N } from '@/data/worldCitiesI18n';

export type LocationSource = 'gps' | 'network' | 'preset' | 'manual';

export interface GeoLocationRecord {
  cityAr: string;
  countryAr: string;
  cityFr?: string;
  countryFr?: string;
  cityEn?: string;
  countryEn?: string;
  latitude: number;
  longitude: number;
  altitudeMeters?: number | null;
  accuracyMeters?: number | null;
  timeZone: string;
  recommendedMethod: CalculationMethodId;
  highLatRule: HighLatitudeRuleId;
  source: LocationSource;
  updatedAt: number;
}

export interface WorldCityPreset {
  id: string;
  cityAr: string;
  countryAr: string;
  latitude: number;
  longitude: number;
  altitudeMeters?: number;
  timeZone: string;
  recommendedMethod: CalculationMethodId;
}

export type GpsProgressStage =
  | 'checking_permission'
  | 'acquiring_gps'
  | 'refining_precision'
  | 'reverse_geocoding'
  | 'completed';

const KAABA_LAT = 21.4225241;
const KAABA_LON = 39.8261818;

export const DEFAULT_LOCATION_RECORD: GeoLocationRecord = {
  cityAr: 'مكة المكرمة',
  countryAr: 'المملكة العربية السعودية',
  cityFr: 'La Mecque',
  countryFr: 'Arabie Saoudite',
  cityEn: 'Makkah',
  countryEn: 'Saudi Arabia',
  latitude: 21.4225,
  longitude: 39.8262,
  timeZone: 'Asia/Riyadh',
  recommendedMethod: 'UmmAlQura',
  highLatRule: 'auto',
  source: 'preset',
  updatedAt: 0,
};

/**
 * Offline Gazetteer of 75+ Islamic & Global Cities with verified coordinates,
 * IANA Timezones, and official Fiqh Calculation Methods.
 */
export const WORLD_CITIES: WorldCityPreset[] = [
  // Haramain & Saudi Arabia
  { id: 'makkah', cityAr: 'مكة المكرمة', countryAr: 'السعودية', latitude: 21.4225, longitude: 39.8262, altitudeMeters: 277, timeZone: 'Asia/Riyadh', recommendedMethod: 'UmmAlQura' },
  { id: 'madinah', cityAr: 'المدينة المنورة', countryAr: 'السعودية', latitude: 24.4672, longitude: 39.6112, altitudeMeters: 608, timeZone: 'Asia/Riyadh', recommendedMethod: 'UmmAlQura' },
  { id: 'riyadh', cityAr: 'الرياض', countryAr: 'السعودية', latitude: 24.7136, longitude: 46.6753, altitudeMeters: 612, timeZone: 'Asia/Riyadh', recommendedMethod: 'UmmAlQura' },
  { id: 'jeddah', cityAr: 'جدة', countryAr: 'السعودية', latitude: 21.4858, longitude: 39.1925, altitudeMeters: 12, timeZone: 'Asia/Riyadh', recommendedMethod: 'UmmAlQura' },
  { id: 'dammam', cityAr: 'الدمام', countryAr: 'السعودية', latitude: 26.4207, longitude: 50.0888, altitudeMeters: 10, timeZone: 'Asia/Riyadh', recommendedMethod: 'UmmAlQura' },
  { id: 'abha', cityAr: 'أبها', countryAr: 'السعودية', latitude: 18.2164, longitude: 42.5053, altitudeMeters: 2270, timeZone: 'Asia/Riyadh', recommendedMethod: 'UmmAlQura' },
  { id: 'taif', cityAr: 'الطائف', countryAr: 'السعودية', latitude: 21.2703, longitude: 40.4158, altitudeMeters: 1879, timeZone: 'Asia/Riyadh', recommendedMethod: 'UmmAlQura' },
  { id: 'buraydah', cityAr: 'بريدة', countryAr: 'السعودية', latitude: 26.326, longitude: 43.975, altitudeMeters: 606, timeZone: 'Asia/Riyadh', recommendedMethod: 'UmmAlQura' },
  { id: 'tabuk', cityAr: 'تبوك', countryAr: 'السعودية', latitude: 28.3838, longitude: 36.555, altitudeMeters: 768, timeZone: 'Asia/Riyadh', recommendedMethod: 'UmmAlQura' },

  // Algeria (Official Ministry of Religious Affairs MARA: 18°/17° +1m Dhuhr)
  { id: 'algiers', cityAr: 'الجزائر العاصمة', countryAr: 'الجزائر', latitude: 36.7538, longitude: 3.0588, altitudeMeters: 40, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'oran', cityAr: 'وهران', countryAr: 'الجزائر', latitude: 35.6969, longitude: -0.6331, altitudeMeters: 101, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'constantine', cityAr: 'قسنطينة', countryAr: 'الجزائر', latitude: 36.365, longitude: 6.6147, altitudeMeters: 694, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'annaba', cityAr: 'عنابة', countryAr: 'الجزائر', latitude: 36.9, longitude: 7.7667, altitudeMeters: 18, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'setif', cityAr: 'سطيف', countryAr: 'الجزائر', latitude: 36.1898, longitude: 5.4108, altitudeMeters: 1096, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'tlemcen', cityAr: 'تلمسان', countryAr: 'الجزائر', latitude: 34.8783, longitude: -1.315, altitudeMeters: 842, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'bejaia', cityAr: 'بجاية', countryAr: 'الجزائر', latitude: 36.7509, longitude: 5.0567, altitudeMeters: 21, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'blida', cityAr: 'البليدة', countryAr: 'الجزائر', latitude: 36.47, longitude: 2.8277, altitudeMeters: 260, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'batna', cityAr: 'باتنة', countryAr: 'الجزائر', latitude: 35.5559, longitude: 6.1741, altitudeMeters: 1048, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'biskra', cityAr: 'بسكرة', countryAr: 'الجزائر', latitude: 34.8504, longitude: 5.728, altitudeMeters: 120, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'ghardaia', cityAr: 'غرداية', countryAr: 'الجزائر', latitude: 32.4909, longitude: 3.6735, altitudeMeters: 526, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'ouargla', cityAr: 'ورقلة', countryAr: 'الجزائر', latitude: 31.9493, longitude: 5.325, altitudeMeters: 138, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'tamanrasset', cityAr: 'تمنراست', countryAr: 'الجزائر', latitude: 22.785, longitude: 5.5228, altitudeMeters: 1378, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'adrar', cityAr: 'أدرار', countryAr: 'الجزائر', latitude: 27.8743, longitude: -0.2939, altitudeMeters: 258, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'tiziouzou', cityAr: 'تيزي وزو', countryAr: 'الجزائر', latitude: 36.7169, longitude: 4.0497, altitudeMeters: 220, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'chlef', cityAr: 'الشلف', countryAr: 'الجزائر', latitude: 36.1652, longitude: 1.3345, altitudeMeters: 114, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'djelfa', cityAr: 'الجلفة', countryAr: 'الجزائر', latitude: 34.6728, longitude: 3.263, altitudeMeters: 1138, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'medea', cityAr: 'المدية', countryAr: 'الجزائر', latitude: 36.2642, longitude: 2.7539, altitudeMeters: 920, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'sidibelabbes', cityAr: 'سيدي بلعباس', countryAr: 'الجزائر', latitude: 35.1977, longitude: -0.6308, altitudeMeters: 486, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'mostaganem', cityAr: 'مستغانم', countryAr: 'الجزائر', latitude: 35.9311, longitude: 0.0892, altitudeMeters: 104, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'skikda', cityAr: 'سكيكدة', countryAr: 'الجزائر', latitude: 36.8764, longitude: 6.9092, altitudeMeters: 25, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'msila', cityAr: 'المسيلة', countryAr: 'الجزائر', latitude: 35.7058, longitude: 4.5419, altitudeMeters: 471, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'bba', cityAr: 'برج بوعريريج', countryAr: 'الجزائر', latitude: 36.0731, longitude: 4.7611, altitudeMeters: 916, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'eloued', cityAr: 'الوادي', countryAr: 'الجزائر', latitude: 33.3683, longitude: 6.8674, altitudeMeters: 80, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'bechar', cityAr: 'بشار', countryAr: 'الجزائر', latitude: 31.6167, longitude: -2.2167, altitudeMeters: 747, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'tiaret', cityAr: 'تيارت', countryAr: 'الجزائر', latitude: 35.371, longitude: 1.317, altitudeMeters: 1023, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'laghouat', cityAr: 'الأغواط', countryAr: 'الجزائر', latitude: 33.8, longitude: 2.8651, altitudeMeters: 769, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'boumerdes', cityAr: 'بومرداس', countryAr: 'الجزائر', latitude: 36.7664, longitude: 3.4772, altitudeMeters: 45, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },
  { id: 'tipaza', cityAr: 'تيبازة', countryAr: 'الجزائر', latitude: 36.5897, longitude: 2.4475, altitudeMeters: 30, timeZone: 'Africa/Algiers', recommendedMethod: 'Algerian' },

  // Maghreb
  { id: 'tunis', cityAr: 'تونس', countryAr: 'تونس', latitude: 36.8065, longitude: 10.1815, altitudeMeters: 10, timeZone: 'Africa/Tunis', recommendedMethod: 'Tunisian' },
  { id: 'sfax', cityAr: 'صفاقس', countryAr: 'تونس', latitude: 34.7406, longitude: 10.7603, altitudeMeters: 15, timeZone: 'Africa/Tunis', recommendedMethod: 'Tunisian' },
  { id: 'sousse', cityAr: 'سوسة', countryAr: 'تونس', latitude: 35.8256, longitude: 10.6369, altitudeMeters: 12, timeZone: 'Africa/Tunis', recommendedMethod: 'Tunisian' },
  { id: 'kairouan', cityAr: 'القيروان', countryAr: 'تونس', latitude: 35.6781, longitude: 10.0963, altitudeMeters: 68, timeZone: 'Africa/Tunis', recommendedMethod: 'Tunisian' },
  { id: 'rabat', cityAr: 'الرباط', countryAr: 'المغرب', latitude: 34.0209, longitude: -6.8416, altitudeMeters: 75, timeZone: 'Africa/Casablanca', recommendedMethod: 'Moroccan' },
  { id: 'casablanca', cityAr: 'الدار البيضاء', countryAr: 'المغرب', latitude: 33.5731, longitude: -7.5898, altitudeMeters: 27, timeZone: 'Africa/Casablanca', recommendedMethod: 'Moroccan' },
  { id: 'marrakech', cityAr: 'مراكش', countryAr: 'المغرب', latitude: 31.6295, longitude: -7.9811, altitudeMeters: 466, timeZone: 'Africa/Casablanca', recommendedMethod: 'Moroccan' },
  { id: 'fes', cityAr: 'فاس', countryAr: 'المغرب', latitude: 34.0181, longitude: -5.0078, altitudeMeters: 410, timeZone: 'Africa/Casablanca', recommendedMethod: 'Moroccan' },
  { id: 'tangier', cityAr: 'طنجة', countryAr: 'المغرب', latitude: 35.7595, longitude: -5.834, altitudeMeters: 45, timeZone: 'Africa/Casablanca', recommendedMethod: 'Moroccan' },
  { id: 'agadir', cityAr: 'أكادير', countryAr: 'المغرب', latitude: 30.4278, longitude: -9.5981, altitudeMeters: 40, timeZone: 'Africa/Casablanca', recommendedMethod: 'Moroccan' },
  { id: 'oujda', cityAr: 'وجدة', countryAr: 'المغرب', latitude: 34.6814, longitude: -1.9086, altitudeMeters: 550, timeZone: 'Africa/Casablanca', recommendedMethod: 'Moroccan' },
  { id: 'tripoli', cityAr: 'طرابلس', countryAr: 'ليبيا', latitude: 32.8872, longitude: 13.1913, altitudeMeters: 21, timeZone: 'Africa/Tripoli', recommendedMethod: 'LibyaAwqaf' },
  { id: 'nouakchott', cityAr: 'نواكشوط', countryAr: 'موريتانيا', latitude: 18.0735, longitude: -15.9582, altitudeMeters: 7, timeZone: 'Africa/Nouakchott', recommendedMethod: 'MuslimWorldLeague' },

  // Gulf
  { id: 'dubai', cityAr: 'دبي', countryAr: 'الإمارات', latitude: 25.2048, longitude: 55.2708, altitudeMeters: 16, timeZone: 'Asia/Dubai', recommendedMethod: 'Dubai' },
  { id: 'abudhabi', cityAr: 'أبو ظبي', countryAr: 'الإمارات', latitude: 24.4539, longitude: 54.3773, altitudeMeters: 14, timeZone: 'Asia/Dubai', recommendedMethod: 'Dubai' },
  { id: 'doha', cityAr: 'الدوحة', countryAr: 'قطر', latitude: 25.2854, longitude: 51.531, altitudeMeters: 10, timeZone: 'Asia/Qatar', recommendedMethod: 'Qatar' },
  { id: 'kuwait', cityAr: 'مدينة الكويت', countryAr: 'الكويت', latitude: 29.3759, longitude: 47.9774, altitudeMeters: 16, timeZone: 'Asia/Kuwait', recommendedMethod: 'Kuwait' },
  { id: 'manama', cityAr: 'المنامة', countryAr: 'البحرين', latitude: 26.2285, longitude: 50.586, altitudeMeters: 15, timeZone: 'Asia/Bahrain', recommendedMethod: 'UmmAlQura' },
  { id: 'muscat', cityAr: 'مسقط', countryAr: 'عُمان', latitude: 23.588, longitude: 58.3829, altitudeMeters: 25, timeZone: 'Asia/Muscat', recommendedMethod: 'UmmAlQura' },

  // Egypt, Levant, Iraq, Yemen
  { id: 'cairo', cityAr: 'القاهرة', countryAr: 'مصر', latitude: 30.0444, longitude: 31.2357, altitudeMeters: 38, timeZone: 'Africa/Cairo', recommendedMethod: 'Egyptian' },
  { id: 'alexandria', cityAr: 'الإسكندرية', countryAr: 'مصر', latitude: 31.2001, longitude: 29.9187, altitudeMeters: 12, timeZone: 'Africa/Cairo', recommendedMethod: 'Egyptian' },
  { id: 'aswan', cityAr: 'أسوان', countryAr: 'مصر', latitude: 24.0889, longitude: 32.8998, altitudeMeters: 106, timeZone: 'Africa/Cairo', recommendedMethod: 'Egyptian' },
  { id: 'jerusalem', cityAr: 'القدس الشريف', countryAr: 'فلسطين', latitude: 31.7767, longitude: 35.2345, altitudeMeters: 754, timeZone: 'Asia/Jerusalem', recommendedMethod: 'JordanAwqaf' },
  { id: 'gaza', cityAr: 'غزة', countryAr: 'فلسطين', latitude: 31.5017, longitude: 34.4668, altitudeMeters: 34, timeZone: 'Asia/Gaza', recommendedMethod: 'Egyptian' },
  { id: 'amman', cityAr: 'عمّان', countryAr: 'الأردن', latitude: 31.9454, longitude: 35.9284, altitudeMeters: 780, timeZone: 'Asia/Amman', recommendedMethod: 'JordanAwqaf' },
  { id: 'irbid', cityAr: 'إربد', countryAr: 'الأردن', latitude: 32.5568, longitude: 35.8469, altitudeMeters: 620, timeZone: 'Asia/Amman', recommendedMethod: 'JordanAwqaf' },
  { id: 'beirut', cityAr: 'بيروت', countryAr: 'لبنان', latitude: 33.8938, longitude: 35.5018, altitudeMeters: 40, timeZone: 'Asia/Beirut', recommendedMethod: 'MuslimWorldLeague' },
  { id: 'damascus', cityAr: 'دمشق', countryAr: 'سوريا', latitude: 33.5138, longitude: 36.2765, altitudeMeters: 690, timeZone: 'Asia/Damascus', recommendedMethod: 'MuslimWorldLeague' },
  { id: 'baghdad', cityAr: 'بغداد', countryAr: 'العراق', latitude: 33.3152, longitude: 44.3661, altitudeMeters: 34, timeZone: 'Asia/Baghdad', recommendedMethod: 'MuslimWorldLeague' },
  { id: 'erbil', cityAr: 'أربيل', countryAr: 'العراق', latitude: 36.1911, longitude: 44.0092, altitudeMeters: 420, timeZone: 'Asia/Baghdad', recommendedMethod: 'MuslimWorldLeague' },
  { id: 'sanaa', cityAr: 'صنعاء', countryAr: 'اليمن', latitude: 15.3694, longitude: 44.191, altitudeMeters: 2250, timeZone: 'Asia/Aden', recommendedMethod: 'UmmAlQura' },

  // Turkey, Europe, Americas, Asia, Oceania
  { id: 'istanbul', cityAr: 'إسطنبول', countryAr: 'تركيا', latitude: 41.0082, longitude: 28.9784, timeZone: 'Europe/Istanbul', recommendedMethod: 'Turkey' },
  { id: 'ankara', cityAr: 'أنقرة', countryAr: 'تركيا', latitude: 39.9334, longitude: 32.8597, timeZone: 'Europe/Istanbul', recommendedMethod: 'Turkey' },
  { id: 'paris', cityAr: 'باريس', countryAr: 'فرنسا', latitude: 48.8566, longitude: 2.3522, timeZone: 'Europe/Paris', recommendedMethod: 'FranceUOIF' },
  { id: 'marseille', cityAr: 'مرسيليا', countryAr: 'فرنسا', latitude: 43.2965, longitude: 5.3698, timeZone: 'Europe/Paris', recommendedMethod: 'FranceUOIF' },
  { id: 'lyon', cityAr: 'ليون', countryAr: 'فرنسا', latitude: 45.764, longitude: 4.8357, timeZone: 'Europe/Paris', recommendedMethod: 'FranceUOIF' },
  { id: 'london', cityAr: 'لندن', countryAr: 'المملكة المتحدة', latitude: 51.5072, longitude: -0.1276, timeZone: 'Europe/London', recommendedMethod: 'LondonUnified' },
  { id: 'birmingham', cityAr: 'برمنغهام', countryAr: 'المملكة المتحدة', latitude: 52.4862, longitude: -1.8904, timeZone: 'Europe/London', recommendedMethod: 'LondonUnified' },
  { id: 'berlin', cityAr: 'برلين', countryAr: 'ألمانيا', latitude: 52.52, longitude: 13.405, timeZone: 'Europe/Berlin', recommendedMethod: 'GermanyIZM' },
  { id: 'brussels', cityAr: 'بروكسل', countryAr: 'بلجيكا', latitude: 50.8503, longitude: 4.3517, timeZone: 'Europe/Brussels', recommendedMethod: 'MuslimWorldLeague' },
  { id: 'amsterdam', cityAr: 'أمستردام', countryAr: 'هولندا', latitude: 52.3676, longitude: 4.9041, timeZone: 'Europe/Amsterdam', recommendedMethod: 'MuslimWorldLeague' },
  { id: 'madrid', cityAr: 'مدريد', countryAr: 'إسبانيا', latitude: 40.4168, longitude: -3.7038, timeZone: 'Europe/Madrid', recommendedMethod: 'MuslimWorldLeague' },
  { id: 'rome', cityAr: 'روما', countryAr: 'إيطاليا', latitude: 41.9028, longitude: 12.4964, timeZone: 'Europe/Rome', recommendedMethod: 'MuslimWorldLeague' },
  { id: 'stockholm', cityAr: 'ستوكهولم', countryAr: 'السويد', latitude: 59.3293, longitude: 18.0686, timeZone: 'Europe/Stockholm', recommendedMethod: 'MoonsightingCommittee' },
  { id: 'newyork', cityAr: 'نيويورك', countryAr: 'الولايات المتحدة', latitude: 40.7128, longitude: -74.006, timeZone: 'America/New_York', recommendedMethod: 'NorthAmerica' },
  { id: 'chicago', cityAr: 'شيكاغو', countryAr: 'الولايات المتحدة', latitude: 41.8781, longitude: -87.6298, timeZone: 'America/Chicago', recommendedMethod: 'NorthAmerica' },
  { id: 'losangeles', cityAr: 'لوس أنجلوس', countryAr: 'الولايات المتحدة', latitude: 34.0522, longitude: -118.2437, timeZone: 'America/Los_Angeles', recommendedMethod: 'NorthAmerica' },
  { id: 'toronto', cityAr: 'تورونتو', countryAr: 'كندا', latitude: 43.6532, longitude: -79.3832, timeZone: 'America/Toronto', recommendedMethod: 'NorthAmerica' },
  { id: 'montreal', cityAr: 'مونتريال', countryAr: 'كندا', latitude: 45.5017, longitude: -73.5673, timeZone: 'America/Toronto', recommendedMethod: 'NorthAmerica' },
  { id: 'kualalumpur', cityAr: 'كوالالمبور', countryAr: 'ماليزيا', latitude: 3.139, longitude: 101.6869, timeZone: 'Asia/Kuala_Lumpur', recommendedMethod: 'MalaysiaJAKIM' },
  { id: 'jakarta', cityAr: 'جاكرتا', countryAr: 'إندونيسيا', latitude: -6.2088, longitude: 106.8456, timeZone: 'Asia/Jakarta', recommendedMethod: 'IndonesiaKemenag' },
  { id: 'karachi', cityAr: 'كراتشي', countryAr: 'باكستان', latitude: 24.8607, longitude: 67.0011, timeZone: 'Asia/Karachi', recommendedMethod: 'Karachi' },
  { id: 'islamabad', cityAr: 'إسلام أباد', countryAr: 'باكستان', latitude: 33.6844, longitude: 73.0479, timeZone: 'Asia/Karachi', recommendedMethod: 'Karachi' },
  { id: 'dhaka', cityAr: 'دكا', countryAr: 'بنغلاديش', latitude: 23.8103, longitude: 90.4125, timeZone: 'Asia/Dhaka', recommendedMethod: 'Karachi' },
  { id: 'sydney', cityAr: 'سيدني', countryAr: 'أستراليا', latitude: -33.8688, longitude: 151.2093, timeZone: 'Australia/Sydney', recommendedMethod: 'MuslimWorldLeague' },
];

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * rad) *
      Math.cos(lat2 * rad) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const clampedA = Math.min(1, Math.max(0, a));
  return 6371 * (2 * Math.atan2(Math.sqrt(clampedA), Math.sqrt(1 - clampedA)));
}

export function computeDistanceToKaabaKm(lat: number, lon: number): number {
  return Math.round(haversineKm(lat, lon, KAABA_LAT, KAABA_LON));
}

export function findNearestWorldCity(
  lat: number,
  lon: number
): { city: WorldCityPreset; distanceKm: number } {
  let best = WORLD_CITIES[0];
  let minKm = Infinity;
  for (const city of WORLD_CITIES) {
    const d = haversineKm(lat, lon, city.latitude, city.longitude);
    if (d < minKm) {
      minKm = d;
      best = city;
    }
  }
  return { city: best, distanceKm: minKm };
}

/**
 * Infers official Calculation Method, IANA Timezone, and localized place metadata
 * completely offline from geographic coordinates.
 */
export function inferRegionalProfile(
  lat: number,
  lon: number
): {
  cityAr: string;
  countryAr: string;
  cityFr: string;
  countryFr: string;
  cityEn: string;
  countryEn: string;
  timeZone: string;
  recommendedMethod: CalculationMethodId;
  highLatRule: HighLatitudeRuleId;
  distanceKm: number;
  altitudeMeters: number | null;
} {
  const { city, distanceKm } = findNearestWorldCity(lat, lon);
  const deviceTz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : city.timeZone;

  let recommendedMethod: CalculationMethodId = city.recommendedMethod;
  let countryAr = city.countryAr;
  const hasRealDeviceTz = Boolean(deviceTz && deviceTz !== 'UTC');
  // Only adopt deviceTz for distant unknown coordinates if longitude wraps reasonably close to device UTC offset
  const deviceOffsetHours = -new Date().getTimezoneOffset() / 60;
  const expectedDeviceLon = deviceOffsetHours * 15;
  let lonDelta = Math.abs(lon - expectedDeviceLon);
  if (lonDelta > 180) lonDelta = 360 - lonDelta;
  const lonNearDeviceTz = lonDelta <= 35;

  // Estimate solar UTC-offset IANA zone (Etc/GMT±N has inverted sign by POSIX spec) when far from any preset city
  const approxUtcOffset = Math.max(-12, Math.min(14, Math.round(lon / 15)));
  const estimatedSolarTz =
    approxUtcOffset === 0
      ? 'UTC'
      : `Etc/GMT${approxUtcOffset > 0 ? '-' : '+'}${Math.abs(approxUtcOffset)}`;

  let timeZone =
    distanceKm <= 65
      ? city.timeZone
      : hasRealDeviceTz && lonNearDeviceTz
        ? deviceTz
        : distanceKm <= 450
          ? city.timeZone
          : estimatedSolarTz;

  // Classify regions strictly from geographic coordinates (never from deviceTz)
  const inMainlandEurope = lat >= 36.2 && lat <= 71.0 && lon >= -10.0 && lon <= 40.0;

  // Regional boundary refinements ONLY when far from a known gazetteer city (> 115 km)
  // Refined polygons exclude Canary Islands, Mauritania, Western Libya, and Northern Mali/Niger
  if (distanceKm > 115 && !inMainlandEurope) {
    const inCanaryIslands = lat >= 27.5 && lat <= 29.5 && lon >= -18.5 && lon <= -13.3;
    const inMauritania = lat < 27.3 && lon < -8.7;
    if (lat >= 21.0 && lat <= 35.9 && lon >= -13.2 && lon <= 11.5 && !inCanaryIslands && !inMauritania) {
      if (lon < -1.5 && (lon < -2.2 || lat < 32.0) && !(lat < 27.9 && lon >= -8.7)) {
        recommendedMethod = 'Moroccan';
        countryAr = 'المملكة المغربية';
        timeZone = 'Africa/Casablanca';
      } else if (lon >= 8.2 && lon <= 11.1 && lat >= 32.0 && lat <= 37.2) {
        recommendedMethod = 'Tunisian';
        countryAr = 'الجمهورية التونسية';
        timeZone = 'Africa/Tunis';
      } else if (lat >= 21.5 && lon >= -8.7 && lon <= 11.5) {
        recommendedMethod = 'Algerian';
        countryAr = 'الجزائر';
        timeZone = 'Africa/Algiers';
      }
    } else if (lat >= 16.5 && lat <= 29.0 && lon >= 36.5 && lon <= 50.8) {
      recommendedMethod = 'UmmAlQura';
    } else if (lat >= 22.5 && lat <= 26.2 && lon >= 51.8 && lon <= 56.3) {
      recommendedMethod = 'Dubai';
    } else if (lat >= 24.0 && lat <= 60.0 && lon >= -140.0 && lon <= -52.0) {
      recommendedMethod = 'NorthAmerica';
    }
  } else if (inMainlandEurope && distanceKm > 35 && lat >= 41.3 && lat <= 51.1 && lon >= -4.8 && lon <= 8.2) {
    recommendedMethod = 'FranceUOIF';
  }

  const i18n = WORLD_CITY_I18N[city.id];
  const cityAr =
    distanceKm <= 35
      ? city.cityAr
      : `بالقرب من ${city.cityAr}`;
  const cityFr =
    distanceKm <= 35
      ? i18n?.cityFr || city.cityAr
      : `Près de ${i18n?.cityFr || city.cityAr}`;
  const cityEn =
    distanceKm <= 35
      ? i18n?.cityEn || city.cityAr
      : `Near ${i18n?.cityEn || city.cityAr}`;
  const countryFr = i18n?.countryFr || countryAr;
  const countryEn = i18n?.countryEn || countryAr;

  return {
    cityAr,
    countryAr,
    cityFr,
    countryFr,
    cityEn,
    countryEn,
    timeZone,
    recommendedMethod,
    highLatRule: 'auto',
    distanceKm,
    altitudeMeters: distanceKm <= 35 ? (city.altitudeMeters ?? null) : null,
  };
}

const reverseGeocodeCache = new Map<string, { cityName?: string; countryName?: string } | null>();

/**
 * Queries reverse geocoding cleanly using privacy-coarsened (~1.1 km) 2-decimal coordinates
 * and an in-memory cache with a strict 2.5s timeout; never blocks or throws.
 */
async function tryOnlineReverseGeocode(
  lat: number,
  lon: number,
  locale: AppLocale = 'ar'
): Promise<{ cityName?: string; countryName?: string } | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  const coarseLat = Number(lat.toFixed(2));
  const coarseLon = Number(lon.toFixed(2));
  const cacheKey = `${coarseLat},${coarseLon},${locale}`;
  if (reverseGeocodeCache.has(cacheKey)) {
    return reverseGeocodeCache.get(cacheKey) ?? null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      coarseLat
    )}&longitude=${encodeURIComponent(coarseLon)}&localityLanguage=${locale}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
      countryName?: string;
    };
    const cityPart = json.locality || json.city || json.principalSubdivision;
    const countryPart = json.countryName;
    if (cityPart) {
      const val = {
        cityName: cityPart.trim(),
        countryName: countryPart?.trim(),
      };
      if (reverseGeocodeCache.size > 100) reverseGeocodeCache.clear();
      reverseGeocodeCache.set(cacheKey, val);
      return val;
    }
    // Do not permanently cache null results (transient missing city fields)
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface RawReading {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude: number | null;
  source: 'gps' | 'network';
}

/**
 * Multi-stage progressive high-accuracy location acquisition supporting:
 * 1) Capacitor Native Android/iOS GPS + Fused Location Provider (via @capacitor/geolocation)
 * 2) Browser High-Accuracy Watch refinement (collects best satellite accuracy in <= 3.8s)
 * 3) Graceful indoor network fallback when GPS signal is obstructed
 */
export async function acquireHighPrecisionLocation(
  onStage?: (stage: GpsProgressStage) => void,
  locale: AppLocale = 'ar'
): Promise<GeoLocationRecord> {
  const L = (ar: string, fr: string, en: string) =>
    locale === 'fr' ? fr : locale === 'ar' || locale === 'ur' ? ar : en;
  const nativePermDeniedMsg = L(
    'تم رفض صلاحية الموقع — يرجى تفعيل إذن الموقع الجغرافي من إعدادات الجهاز.',
    'Autorisation de localisation refusée — veuillez activer le GPS dans les paramètres.',
    'Location permission denied — please enable location access in device settings.'
  );
  const noSignalMsg = L(
    'تعذر التقاط إشارة GPS حاليًا — تأكد من تفعيل خدمة الموقع (GPS) في الهاتف أو اختر مدينتك من القائمة.',
    'Signal GPS indisponible pour le moment — vérifiez le GPS ou choisissez votre ville dans la liste.',
    'Unable to acquire a GPS signal right now — ensure GPS is enabled or pick your city from the list.'
  );
  const browserUnsupportedMsg = L(
    'هذا المتصفح لا يدعم خدمة تحديد الموقع الجغرافي (GPS).',
    'Ce navigateur ne prend pas en charge la géolocalisation (GPS).',
    'This browser does not support geolocation (GPS).'
  );
  const browserDeniedMsg = L(
    'صلاحية الموقع مرفوضة في المتصفح — يرجى تفعيل الموقع من أيقونة القفل بجانب الرابط.',
    'Localisation bloquée dans le navigateur — autorisez-la depuis l’icône à côté de l’adresse.',
    'Browser location permission is blocked — enable it from the site lock icon near the URL bar.'
  );
  const appDeniedMsg = L(
    'تم رفض إذن الموقع الجغرافي — يرجى السماح لتطبيق مِشكاة بالوصول للموقع.',
    'Accès à la localisation refusé — veuillez autoriser Mishkah à accéder au GPS.',
    'Location permission denied — please allow Mishkah to access your location.'
  );

  onStage?.('checking_permission');

  let raw: RawReading | null = null;

  if (isCapacitorNative()) {
    try {
      const perms = await Geolocation.checkPermissions();
      if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
        const req = await Geolocation.requestPermissions({
          permissions: ['location', 'coarseLocation'],
        });
        if (req.location !== 'granted' && req.coarseLocation !== 'granted') {
          throw new Error(nativePermDeniedMsg);
        }
      }

      onStage?.('acquiring_gps');
      // First quick read + precision watch refinement up to 3.8s or accuracy <= 22m
      let best: RawReading | null = null;
      let watchId: string | null = null;

      try {
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (!settled) {
              settled = true;
              resolve();
            }
          };

          const maxTimer = setTimeout(finish, 4200);

          void Geolocation.watchPosition(
            {
              enableHighAccuracy: true,
              timeout: 10000,
              maximumAge: 0,
              minimumUpdateInterval: 400,
              interval: 800,
              enableLocationFallback: true,
            },
            (pos, err) => {
              if (err || !pos) return;
              onStage?.('refining_precision');
              const acc = pos.coords.accuracy ?? 999;
              if (!best || acc <= best.accuracy) {
                best = {
                  latitude: pos.coords.latitude,
                  longitude: pos.coords.longitude,
                  accuracy: Math.round(acc),
                  altitude:
                    typeof pos.coords.altitude === 'number'
                      ? Math.round(pos.coords.altitude)
                      : null,
                  source: acc <= 85 ? 'gps' : 'network',
                };
              }
              if (acc <= 22) {
                clearTimeout(maxTimer);
                finish();
              }
            }
          )
            .then((id) => {
              watchId = id;
              if (settled && watchId) {
                void Geolocation.clearWatch({ id: watchId });
              }
            })
            .catch(() => {
              clearTimeout(maxTimer);
              finish();
            });
        });
      } finally {
        if (watchId) {
          await Geolocation.clearWatch({ id: watchId }).catch(() => {});
        }
      }

      if (!best) {
        const fallbackPos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 120000,
          enableLocationFallback: true,
        });
        best = {
          latitude: fallbackPos.coords.latitude,
          longitude: fallbackPos.coords.longitude,
          accuracy: Math.round(fallbackPos.coords.accuracy ?? 250),
          altitude:
            typeof fallbackPos.coords.altitude === 'number'
              ? Math.round(fallbackPos.coords.altitude)
              : null,
          source: 'network',
        };
      }
      raw = best;
    } catch (err) {
      if (err instanceof Error && err.message === nativePermDeniedMsg) {
        throw err;
      }
      // On native Android/iOS, WebView geolocation is intentionally disabled; throw an accurate GPS signal error
      throw new Error(noSignalMsg);
    }
  }

  if (!raw) {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      throw new Error(browserUnsupportedMsg);
    }

    if (navigator.permissions?.query) {
      try {
        const status = await navigator.permissions.query({
          name: 'geolocation',
        });
        if (status.state === 'denied') {
          throw new Error(browserDeniedMsg);
        }
      } catch (e) {
        if (e instanceof Error && e.message === browserDeniedMsg) throw e;
      }
    }

    onStage?.('acquiring_gps');
    raw = await new Promise<RawReading>((resolve, reject) => {
      let best: RawReading | null = null;
      let watchId = -1;
      let done = false;

      const cleanup = () => {
        if (watchId !== -1) {
          navigator.geolocation.clearWatch(watchId);
          watchId = -1;
        }
      };

      const finishBest = () => {
        if (done) return;
        done = true;
        cleanup();
        if (best) {
          resolve(best);
          return;
        }
        // Indoor/Desktop quick network fallback
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            resolve({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: Math.round(pos.coords.accuracy || 150),
              altitude:
                typeof pos.coords.altitude === 'number'
                  ? Math.round(pos.coords.altitude)
                  : null,
              source: (pos.coords.accuracy || 999) <= 85 ? 'gps' : 'network',
            });
          },
          (err) => {
            if (err.code === 1) {
              reject(new Error(appDeniedMsg));
            } else {
              reject(new Error(noSignalMsg));
            }
          },
          { enableHighAccuracy: false, timeout: 7000, maximumAge: 180000 }
        );
      };

      const maxWindow = globalThis.setTimeout(finishBest, 3800);

      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          onStage?.('refining_precision');
          const acc = pos.coords.accuracy || 999;
          if (!best || acc <= best.accuracy) {
            best = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: Math.round(acc),
              altitude:
                typeof pos.coords.altitude === 'number'
                  ? Math.round(pos.coords.altitude)
                  : null,
              source: acc <= 85 ? 'gps' : 'network',
            };
          }
          if (acc <= 12) {
            globalThis.clearTimeout(maxWindow);
            done = true;
            cleanup();
            resolve(best);
          }
        },
        (err) => {
          globalThis.clearTimeout(maxWindow);
          if (err && err.code === 1) {
            done = true;
            cleanup();
            reject(new Error(appDeniedMsg));
            return;
          }
          finishBest();
        },
        { enableHighAccuracy: true, timeout: 9000, maximumAge: 0 }
      );
    });
  }

  onStage?.('reverse_geocoding');
  const lat = Number(raw.latitude.toFixed(5));
  const lon = Number(raw.longitude.toFixed(5));
  const regional = inferRegionalProfile(lat, lon);
  const onlineName =
    regional.distanceKm <= 15
      ? null
      : await tryOnlineReverseGeocode(lat, lon, locale);

  onStage?.('completed');
  return {
    cityAr: (locale === 'ar' ? onlineName?.cityName : undefined) || regional.cityAr,
    countryAr: (locale === 'ar' ? onlineName?.countryName : undefined) || regional.countryAr,
    cityFr: (locale === 'fr' ? onlineName?.cityName : undefined) || regional.cityFr,
    countryFr: (locale === 'fr' ? onlineName?.countryName : undefined) || regional.countryFr,
    cityEn: (locale !== 'ar' && locale !== 'fr' ? onlineName?.cityName : undefined) || regional.cityEn,
    countryEn: (locale !== 'ar' && locale !== 'fr' ? onlineName?.countryName : undefined) || regional.countryEn,
    latitude: lat,
    longitude: lon,
    altitudeMeters: raw.altitude ?? regional.altitudeMeters,
    accuracyMeters: raw.accuracy,
    timeZone: regional.timeZone,
    recommendedMethod: regional.recommendedMethod,
    highLatRule: regional.highLatRule,
    source: raw.source,
    updatedAt: Date.now(),
  };
}

/**
 * Infers an immediate, zero-permission initial city & official national CalculationMethod
 * from the browser/device IANA Timezone (e.g., Africa/Algiers -> Algiers + MARA 18°/17°)
 * so first-time visitors never see Makkah times in another country before GPS finishes!
 */
export function inferInitialLocationFromBrowserTimezone(): GeoLocationRecord {
  if (typeof Intl === 'undefined') return DEFAULT_LOCATION_RECORD;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz || tz === 'UTC') return DEFAULT_LOCATION_RECORD;

    const matched = WORLD_CITIES.find((c) => c.timeZone === tz);
    if (matched) {
      const i18n = WORLD_CITY_I18N[matched.id];
      return {
        cityAr: matched.cityAr,
        countryAr: matched.countryAr,
        cityFr: i18n?.cityFr || matched.cityAr,
        countryFr: i18n?.countryFr || matched.countryAr,
        cityEn: i18n?.cityEn || matched.cityAr,
        countryEn: i18n?.countryEn || matched.countryAr,
        latitude: matched.latitude,
        longitude: matched.longitude,
        altitudeMeters: matched.altitudeMeters ?? null,
        accuracyMeters: null,
        timeZone: matched.timeZone,
        recommendedMethod: matched.recommendedMethod,
        highLatRule: 'auto',
        source: 'preset',
        updatedAt: 0,
      };
    }
  } catch {
    // Ignore
  }
  return DEFAULT_LOCATION_RECORD;
}

/**
 * Silently upgrades to exact GPS satellite coordinates if permission was already granted
 * (never triggers an intrusive browser popup without user click).
 */
export async function trySilentGrantedGpsUpgrade(
  locale: AppLocale = 'ar'
): Promise<GeoLocationRecord | null> {
  if (typeof window === 'undefined') return null;
  try {
    if (isCapacitorNative()) {
      const perms = await Geolocation.checkPermissions();
      if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
        return null;
      }
      return await acquireHighPrecisionLocation(undefined, locale);
    }
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      const st = await navigator.permissions.query({ name: 'geolocation' });
      if (st.state === 'granted') {
        return await acquireHighPrecisionLocation(undefined, locale);
      }
    }
  } catch {
    // Ignore silent background GPS errors
  }
  return null;
}
