export type PrayerPhase = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'tahajjud';
export type StandByThemeId = 'red' | 'amber' | 'emerald';

export interface CircadianPalette {
  phase: PrayerPhase;
  labelAr: string;
  labelEn: string;
  labelFr: string;
  bgGradient: [string, string, string];
  accent: string;
  accentSoft: string;
  emerald: string;
  glassBg: string;
  glassBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
}

export const CIRCADIAN_PALETTES: Record<PrayerPhase, CircadianPalette> = {
  fajr: {
    phase: 'fajr',
    labelAr: 'الفجر المبارك',
    labelEn: 'Blessed Dawn',
    labelFr: 'Aube Bénie',
    bgGradient: ['#060d1f', '#102446', '#050814'],
    accent: '#93c5fd',
    accentSoft: 'rgba(147, 197, 253, 0.16)',
    emerald: '#6ee7b7',
    glassBg: 'rgba(15, 29, 56, 0.56)',
    glassBorder: 'rgba(191, 219, 254, 0.22)',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
  },
  dhuhr: {
    phase: 'dhuhr',
    labelAr: 'نور الظهر',
    labelEn: 'Midday Light',
    labelFr: 'Lumière du Zénith',
    bgGradient: ['#051121', '#0d2e4c', '#050912'],
    accent: '#fde68a',
    accentSoft: 'rgba(253, 230, 138, 0.16)',
    emerald: '#5eead4',
    glassBg: 'rgba(12, 31, 51, 0.56)',
    glassBorder: 'rgba(253, 230, 138, 0.24)',
    textPrimary: '#fefce8',
    textSecondary: '#e2e8f0',
    textMuted: '#94a3b8',
  },
  asr: {
    phase: 'asr',
    labelAr: 'سكينة العصر',
    labelEn: 'Golden Afternoon',
    labelFr: 'Après-midi Doré',
    bgGradient: ['#120e09', '#2b1e10', '#060508'],
    accent: '#f5c77e',
    accentSoft: 'rgba(245, 199, 126, 0.18)',
    emerald: '#6ee7b7',
    glassBg: 'rgba(34, 24, 15, 0.56)',
    glassBorder: 'rgba(245, 199, 126, 0.26)',
    textPrimary: '#fffbeb',
    textSecondary: '#e7e5e4',
    textMuted: '#a8a29e',
  },
  maghrib: {
    phase: 'maghrib',
    labelAr: 'شفق المغرب',
    labelEn: 'Crimson Dusk',
    labelFr: 'Crépuscule Doré',
    bgGradient: ['#140a16', '#331528', '#06050b'],
    accent: '#fdba74',
    accentSoft: 'rgba(253, 186, 116, 0.18)',
    emerald: '#6ee7b7',
    glassBg: 'rgba(38, 17, 30, 0.56)',
    glassBorder: 'rgba(253, 186, 116, 0.25)',
    textPrimary: '#fff7ed',
    textSecondary: '#f1d9d0',
    textMuted: '#bda3a8',
  },
  isha: {
    phase: 'isha',
    labelAr: 'هدوء العشاء',
    labelEn: 'Tranquil Night',
    labelFr: 'Nuit Paisible',
    bgGradient: ['#04070f', '#0b1730', '#02040a'],
    accent: '#fde68a',
    accentSoft: 'rgba(253, 230, 138, 0.14)',
    emerald: '#6ee7b7',
    glassBg: 'rgba(10, 18, 36, 0.6)',
    glassBorder: 'rgba(255, 255, 255, 0.16)',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
  },
  tahajjud: {
    phase: 'tahajjud',
    labelAr: 'قيام الليل والسحر',
    labelEn: 'Last Third · Tahajjud',
    labelFr: 'Dernier Tiers · Qiyâm',
    bgGradient: ['#03050a', '#0a1026', '#010205'],
    accent: '#f5c77e',
    accentSoft: 'rgba(245, 199, 126, 0.14)',
    emerald: '#34d399',
    glassBg: 'rgba(8, 12, 26, 0.64)',
    glassBorder: 'rgba(245, 199, 126, 0.2)',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#8896ae',
  },
};

export const STANDBY_THEMES: Record<
  StandByThemeId,
  {
    primary: string;
    secondary: string;
    muted: string;
    border: string;
    cardBg: string;
    pillActiveBg: string;
  }
> = {
  red: {
    primary: '#ff453a',
    secondary: '#ff6961',
    muted: 'rgba(255, 69, 58, 0.62)',
    border: 'rgba(255, 69, 58, 0.34)',
    cardBg: '#120303',
    pillActiveBg: 'rgba(255, 69, 58, 0.24)',
  },
  amber: {
    primary: '#fde68a',
    secondary: '#fef3c7',
    muted: 'rgba(253, 230, 138, 0.62)',
    border: 'rgba(253, 230, 138, 0.32)',
    cardBg: '#0c0903',
    pillActiveBg: 'rgba(251, 191, 36, 0.22)',
  },
  emerald: {
    primary: '#6ee7b7',
    secondary: '#a7f3d0',
    muted: 'rgba(110, 231, 183, 0.62)',
    border: 'rgba(110, 231, 183, 0.32)',
    cardBg: '#030d09',
    pillActiveBg: 'rgba(52, 211, 153, 0.22)',
  },
};

export const TAJWEED_COLORS = {
  normal: '#f8fafc',
  ghunnah: '#34d399', // Green — nasalization
  qalqalah: '#60a5fa', // Blue — echoing stops
  madd: '#fb7185', // Rose — elongated vowels
  ikhfa: '#fbbf24', // Amber — concealment / Iqlab
} as const;
