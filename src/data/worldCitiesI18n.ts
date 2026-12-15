import type { AppLocale } from '@/data/translations';
import type { GeoLocationRecord, WorldCityPreset } from '@/lib/locationEngine';

export interface CityI18nEntry {
  cityFr: string;
  countryFr: string;
  cityEn: string;
  countryEn: string;
}

export const WORLD_CITY_I18N: Record<string, CityI18nEntry> = {
  makkah: { cityFr: 'La Mecque', countryFr: 'Arabie Saoudite', cityEn: 'Makkah', countryEn: 'Saudi Arabia' },
  madinah: { cityFr: 'Médine', countryFr: 'Arabie Saoudite', cityEn: 'Madinah', countryEn: 'Saudi Arabia' },
  riyadh: { cityFr: 'Riyad', countryFr: 'Arabie Saoudite', cityEn: 'Riyadh', countryEn: 'Saudi Arabia' },
  jeddah: { cityFr: 'Djeddah', countryFr: 'Arabie Saoudite', cityEn: 'Jeddah', countryEn: 'Saudi Arabia' },
  dammam: { cityFr: 'Dammam', countryFr: 'Arabie Saoudite', cityEn: 'Dammam', countryEn: 'Saudi Arabia' },
  abha: { cityFr: 'Abha', countryFr: 'Arabie Saoudite', cityEn: 'Abha', countryEn: 'Saudi Arabia' },
  taif: { cityFr: 'Taëf', countryFr: 'Arabie Saoudite', cityEn: 'Taif', countryEn: 'Saudi Arabia' },
  buraydah: { cityFr: 'Buraydah', countryFr: 'Arabie Saoudite', cityEn: 'Buraydah', countryEn: 'Saudi Arabia' },
  tabuk: { cityFr: 'Tabouk', countryFr: 'Arabie Saoudite', cityEn: 'Tabuk', countryEn: 'Saudi Arabia' },

  algiers: { cityFr: 'Alger', countryFr: 'Algérie', cityEn: 'Algiers', countryEn: 'Algeria' },
  oran: { cityFr: 'Oran', countryFr: 'Algérie', cityEn: 'Oran', countryEn: 'Algeria' },
  constantine: { cityFr: 'Constantine', countryFr: 'Algérie', cityEn: 'Constantine', countryEn: 'Algeria' },
  annaba: { cityFr: 'Annaba', countryFr: 'Algérie', cityEn: 'Annaba', countryEn: 'Algeria' },
  setif: { cityFr: 'Sétif', countryFr: 'Algérie', cityEn: 'Setif', countryEn: 'Algeria' },
  tlemcen: { cityFr: 'Tlemcen', countryFr: 'Algérie', cityEn: 'Tlemcen', countryEn: 'Algeria' },
  bejaia: { cityFr: 'Béjaïa', countryFr: 'Algérie', cityEn: 'Bejaia', countryEn: 'Algeria' },
  blida: { cityFr: 'Blida', countryFr: 'Algérie', cityEn: 'Blida', countryEn: 'Algeria' },
  batna: { cityFr: 'Batna', countryFr: 'Algérie', cityEn: 'Batna', countryEn: 'Algeria' },
  biskra: { cityFr: 'Biskra', countryFr: 'Algérie', cityEn: 'Biskra', countryEn: 'Algeria' },
  ghardaia: { cityFr: 'Ghardaïa', countryFr: 'Algérie', cityEn: 'Ghardaia', countryEn: 'Algeria' },
  ouargla: { cityFr: 'Ouargla', countryFr: 'Algérie', cityEn: 'Ouargla', countryEn: 'Algeria' },
  tamanrasset: { cityFr: 'Tamanrasset', countryFr: 'Algérie', cityEn: 'Tamanrasset', countryEn: 'Algeria' },
  adrar: { cityFr: 'Adrar', countryFr: 'Algérie', cityEn: 'Adrar', countryEn: 'Algeria' },
  tiziouzou: { cityFr: 'Tizi Ouzou', countryFr: 'Algérie', cityEn: 'Tizi Ouzou', countryEn: 'Algeria' },
  chlef: { cityFr: 'Chlef', countryFr: 'Algérie', cityEn: 'Chlef', countryEn: 'Algeria' },
  djelfa: { cityFr: 'Djelfa', countryFr: 'Algérie', cityEn: 'Djelfa', countryEn: 'Algeria' },
  medea: { cityFr: 'Médéa', countryFr: 'Algérie', cityEn: 'Medea', countryEn: 'Algeria' },
  sidibelabbes: { cityFr: 'Sidi Bel Abbès', countryFr: 'Algérie', cityEn: 'Sidi Bel Abbes', countryEn: 'Algeria' },
  mostaganem: { cityFr: 'Mostaganem', countryFr: 'Algérie', cityEn: 'Mostaganem', countryEn: 'Algeria' },
  skikda: { cityFr: 'Skikda', countryFr: 'Algérie', cityEn: 'Skikda', countryEn: 'Algeria' },
  msila: { cityFr: "M'Sila", countryFr: 'Algérie', cityEn: "M'Sila", countryEn: 'Algeria' },
  bba: { cityFr: 'Bordj Bou Arréridj', countryFr: 'Algérie', cityEn: 'Bordj Bou Arreridj', countryEn: 'Algeria' },
  eloued: { cityFr: 'El Oued', countryFr: 'Algérie', cityEn: 'El Oued', countryEn: 'Algeria' },
  bechar: { cityFr: 'Béchar', countryFr: 'Algérie', cityEn: 'Bechar', countryEn: 'Algeria' },
  tiaret: { cityFr: 'Tiaret', countryFr: 'Algérie', cityEn: 'Tiaret', countryEn: 'Algeria' },
  laghouat: { cityFr: 'Laghouat', countryFr: 'Algérie', cityEn: 'Laghouat', countryEn: 'Algeria' },
  boumerdes: { cityFr: 'Boumerdès', countryFr: 'Algérie', cityEn: 'Boumerdes', countryEn: 'Algeria' },
  tipaza: { cityFr: 'Tipaza', countryFr: 'Algérie', cityEn: 'Tipaza', countryEn: 'Algeria' },

  tunis: { cityFr: 'Tunis', countryFr: 'Tunisie', cityEn: 'Tunis', countryEn: 'Tunisia' },
  sfax: { cityFr: 'Sfax', countryFr: 'Tunisie', cityEn: 'Sfax', countryEn: 'Tunisia' },
  sousse: { cityFr: 'Sousse', countryFr: 'Tunisie', cityEn: 'Sousse', countryEn: 'Tunisia' },
  kairouan: { cityFr: 'Kairouan', countryFr: 'Tunisie', cityEn: 'Kairouan', countryEn: 'Tunisia' },
  rabat: { cityFr: 'Rabat', countryFr: 'Maroc', cityEn: 'Rabat', countryEn: 'Morocco' },
  casablanca: { cityFr: 'Casablanca', countryFr: 'Maroc', cityEn: 'Casablanca', countryEn: 'Morocco' },
  marrakech: { cityFr: 'Marrakech', countryFr: 'Maroc', cityEn: 'Marrakesh', countryEn: 'Morocco' },
  fes: { cityFr: 'Fès', countryFr: 'Maroc', cityEn: 'Fez', countryEn: 'Morocco' },
  tangier: { cityFr: 'Tanger', countryFr: 'Maroc', cityEn: 'Tangier', countryEn: 'Morocco' },
  agadir: { cityFr: 'Agadir', countryFr: 'Maroc', cityEn: 'Agadir', countryEn: 'Morocco' },
  oujda: { cityFr: 'Oujda', countryFr: 'Maroc', cityEn: 'Oujda', countryEn: 'Morocco' },
  tripoli: { cityFr: 'Tripoli', countryFr: 'Libye', cityEn: 'Tripoli', countryEn: 'Libya' },
  nouakchott: { cityFr: 'Nouakchott', countryFr: 'Mauritanie', cityEn: 'Nouakchott', countryEn: 'Mauritania' },

  dubai: { cityFr: 'Dubaï', countryFr: 'Émirats arabes unis', cityEn: 'Dubai', countryEn: 'UAE' },
  abudhabi: { cityFr: 'Abou Dabi', countryFr: 'Émirats arabes unis', cityEn: 'Abu Dhabi', countryEn: 'UAE' },
  doha: { cityFr: 'Doha', countryFr: 'Qatar', cityEn: 'Doha', countryEn: 'Qatar' },
  kuwait: { cityFr: 'Koweït', countryFr: 'Koweït', cityEn: 'Kuwait City', countryEn: 'Kuwait' },
  manama: { cityFr: 'Manama', countryFr: 'Bahreïn', cityEn: 'Manama', countryEn: 'Bahrain' },
  muscat: { cityFr: 'Mascate', countryFr: 'Oman', cityEn: 'Muscat', countryEn: 'Oman' },

  cairo: { cityFr: 'Le Caire', countryFr: 'Égypte', cityEn: 'Cairo', countryEn: 'Egypt' },
  alexandria: { cityFr: 'Alexandrie', countryFr: 'Égypte', cityEn: 'Alexandria', countryEn: 'Egypt' },
  aswan: { cityFr: 'Assouan', countryFr: 'Égypte', cityEn: 'Aswan', countryEn: 'Egypt' },
  jerusalem: { cityFr: 'Jérusalem (Al-Qods)', countryFr: 'Palestine', cityEn: 'Jerusalem (Al-Quds)', countryEn: 'Palestine' },
  gaza: { cityFr: 'Gaza', countryFr: 'Palestine', cityEn: 'Gaza', countryEn: 'Palestine' },
  amman: { cityFr: 'Amman', countryFr: 'Jordanie', cityEn: 'Amman', countryEn: 'Jordan' },
  irbid: { cityFr: 'Irbid', countryFr: 'Jordanie', cityEn: 'Irbid', countryEn: 'Jordan' },
  beirut: { cityFr: 'Beyrouth', countryFr: 'Liban', cityEn: 'Beirut', countryEn: 'Lebanon' },
  damascus: { cityFr: 'Damas', countryFr: 'Syrie', cityEn: 'Damascus', countryEn: 'Syria' },
  baghdad: { cityFr: 'Bagdad', countryFr: 'Irak', cityEn: 'Baghdad', countryEn: 'Iraq' },
  erbil: { cityFr: 'Erbil', countryFr: 'Irak', cityEn: 'Erbil', countryEn: 'Iraq' },
  sanaa: { cityFr: 'Sanaa', countryFr: 'Yémen', cityEn: "Sana'a", countryEn: 'Yemen' },

  istanbul: { cityFr: 'Istanbul', countryFr: 'Turquie', cityEn: 'Istanbul', countryEn: 'Turkey' },
  ankara: { cityFr: 'Ankara', countryFr: 'Turquie', cityEn: 'Ankara', countryEn: 'Turkey' },
  paris: { cityFr: 'Paris', countryFr: 'France', cityEn: 'Paris', countryEn: 'France' },
  marseille: { cityFr: 'Marseille', countryFr: 'France', cityEn: 'Marseille', countryEn: 'France' },
  lyon: { cityFr: 'Lyon', countryFr: 'France', cityEn: 'Lyon', countryEn: 'France' },
  london: { cityFr: 'Londres', countryFr: 'Royaume-Uni', cityEn: 'London', countryEn: 'United Kingdom' },
  birmingham: { cityFr: 'Birmingham', countryFr: 'Royaume-Uni', cityEn: 'Birmingham', countryEn: 'United Kingdom' },
  berlin: { cityFr: 'Berlin', countryFr: 'Allemagne', cityEn: 'Berlin', countryEn: 'Germany' },
  brussels: { cityFr: 'Bruxelles', countryFr: 'Belgique', cityEn: 'Brussels', countryEn: 'Belgium' },
  amsterdam: { cityFr: 'Amsterdam', countryFr: 'Pays-Bas', cityEn: 'Amsterdam', countryEn: 'Netherlands' },
  madrid: { cityFr: 'Madrid', countryFr: 'Espagne', cityEn: 'Madrid', countryEn: 'Spain' },
  rome: { cityFr: 'Rome', countryFr: 'Italie', cityEn: 'Rome', countryEn: 'Italy' },
  stockholm: { cityFr: 'Stockholm', countryFr: 'Suède', cityEn: 'Stockholm', countryEn: 'Sweden' },
  newyork: { cityFr: 'New York', countryFr: 'États-Unis', cityEn: 'New York', countryEn: 'United States' },
  chicago: { cityFr: 'Chicago', countryFr: 'États-Unis', cityEn: 'Chicago', countryEn: 'United States' },
  losangeles: { cityFr: 'Los Angeles', countryFr: 'États-Unis', cityEn: 'Los Angeles', countryEn: 'United States' },
  toronto: { cityFr: 'Toronto', countryFr: 'Canada', cityEn: 'Toronto', countryEn: 'Canada' },
  montreal: { cityFr: 'Montréal', countryFr: 'Canada', cityEn: 'Montreal', countryEn: 'Canada' },
  kualalumpur: { cityFr: 'Kuala Lumpur', countryFr: 'Malaisie', cityEn: 'Kuala Lumpur', countryEn: 'Malaysia' },
  jakarta: { cityFr: 'Jakarta', countryFr: 'Indonésie', cityEn: 'Jakarta', countryEn: 'Indonesia' },
  karachi: { cityFr: 'Karachi', countryFr: 'Pakistan', cityEn: 'Karachi', countryEn: 'Pakistan' },
  islamabad: { cityFr: 'Islamabad', countryFr: 'Pakistan', cityEn: 'Islamabad', countryEn: 'Pakistan' },
  dhaka: { cityFr: 'Dacca', countryFr: 'Bangladesh', cityEn: 'Dhaka', countryEn: 'Bangladesh' },
  sydney: { cityFr: 'Sydney', countryFr: 'Australie', cityEn: 'Sydney', countryEn: 'Australia' },
};

function haversineDistanceKm(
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
  return 6371 * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a))));
}

export function getLocalizedCityPreset(
  city: WorldCityPreset,
  locale: AppLocale
): { cityName: string; countryName: string } {
  if (locale === 'ar' || locale === 'ur') {
    return { cityName: city.cityAr, countryName: city.countryAr };
  }
  const entry = WORLD_CITY_I18N[city.id];
  if (!entry) {
    return { cityName: city.cityAr, countryName: city.countryAr };
  }
  return locale === 'fr'
    ? { cityName: entry.cityFr, countryName: entry.countryFr }
    : { cityName: entry.cityEn, countryName: entry.countryEn };
}

export function getLocalizedLocationDisplay(
  loc: GeoLocationRecord,
  allCities: WorldCityPreset[],
  locale: AppLocale
): { cityName: string; countryName: string } {
  if (locale === 'ar' || locale === 'ur') {
    return { cityName: loc.cityAr, countryName: loc.countryAr };
  }
  if (locale === 'fr' && loc.cityFr) {
    return { cityName: loc.cityFr, countryName: loc.countryFr || loc.countryEn || loc.countryAr };
  }
  if (locale !== 'fr' && loc.cityEn) {
    return { cityName: loc.cityEn, countryName: loc.countryEn || loc.countryAr };
  }
  // Match exact Arabic city name first
  const byName = allCities.find((c) => c.cityAr === loc.cityAr);
  if (byName) {
    return getLocalizedCityPreset(byName, locale);
  }
  // Proximity matching fallback when within <= 35 km of a known city preset
  if (
    Number.isFinite(loc.latitude) &&
    Number.isFinite(loc.longitude) &&
    allCities.length > 0
  ) {
    let nearest: WorldCityPreset | null = null;
    let minKm = Infinity;
    for (const city of allCities) {
      const km = haversineDistanceKm(
        loc.latitude,
        loc.longitude,
        city.latitude,
        city.longitude
      );
      if (km < minKm) {
        minKm = km;
        nearest = city;
      }
    }
    if (nearest && minKm <= 35) {
      return getLocalizedCityPreset(nearest, locale);
    }
  }
  if (loc.cityEn) {
    return { cityName: loc.cityEn, countryName: loc.countryEn || loc.countryAr };
  }
  return { cityName: loc.cityAr, countryName: loc.countryAr };
}
