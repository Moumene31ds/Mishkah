import type { AppLocale } from '@/data/translations';
import type {
  BackdropAnimatedOverlay,
  BackdropColorPreset,
  BackdropScrimTone,
} from '@/lib/offlineStore';

export type SacredBackdropCategory =
  | 'all'
  | 'haramain'
  | 'quds-sham'
  | 'world-mosques'
  | 'andalus-maghreb'
  | 'cosmic'
  | 'favorites';

export type SacredBackdropMood = 'day' | 'night' | 'golden';
export type SacredBackdropMediaKind = 'photo' | 'artwork' | 'cosmic';

export interface SacredBackdropTemplate {
  id: string;
  category: Exclude<SacredBackdropCategory, 'all' | 'favorites'>;
  mood: SacredBackdropMood;
  kind: SacredBackdropMediaKind;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleFr: string;
  subtitleEn: string;
  locationAr: string;
  locationEn: string;
  imageUrl: string;
  aspect: number;
  portraitImageUrl?: string;
  portraitAspect?: number;
  portraitFocal?: { x: number; y: number };
  landscapeFocal?: { x: number; y: number };
  resolutionLabel?: '4K UHD' | '2.5K QHD';
  recommendedDim: number;
  recommendedBlur: number;
  recommendedAtmoMix: number;
  recommendedScrim: BackdropScrimTone;
  recommendedOverlay: BackdropAnimatedOverlay;
  pairedId?: string;
}

export interface SacredBackdropPair {
  id: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  lightId: string;
  darkId: string;
}

export interface ColorGradingPresetMeta {
  id: BackdropColorPreset;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  vignette: number;
  swatch: string;
}

export interface ScrimToneMeta {
  id: BackdropScrimTone;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  darkRgb: [number, number, number];
  lightRgb: [number, number, number];
  swatch: string;
}

export interface AnimatedOverlayMeta {
  id: BackdropAnimatedOverlay;
  labelAr: string;
  labelFr: string;
  labelEn: string;
}

export const SACRED_CATEGORIES: ReadonlyArray<{
  id: SacredBackdropCategory;
  labelAr: string;
  labelFr: string;
  labelEn: string;
}> = [
  { id: 'all', labelAr: 'الكل', labelFr: 'Tout', labelEn: 'All' },
  { id: 'haramain', labelAr: 'الحرمين الشريفين', labelFr: 'Haramain', labelEn: 'Haramain' },
  { id: 'quds-sham', labelAr: 'القدس والشام', labelFr: 'Al-Qods & Cham', labelEn: 'Al-Quds & Sham' },
  { id: 'world-mosques', labelAr: 'المساجد الكبرى', labelFr: 'Grandes Mosquées', labelEn: 'Grand Mosques' },
  { id: 'andalus-maghreb', labelAr: 'الأندلس والمغرب', labelFr: 'Andalousie & Maghreb', labelEn: 'Andalus & Maghreb' },
  { id: 'cosmic', labelAr: 'روحاني وفلكي', labelFr: 'Cosmique', labelEn: 'Celestial' },
  { id: 'favorites', labelAr: 'المفضلة', labelFr: 'Favoris', labelEn: 'Favorites' },
];

export const COLOR_GRADING_PRESETS: ReadonlyArray<ColorGradingPresetMeta> = [
  {
    id: 'original',
    labelAr: 'أصلي نقي',
    labelFr: 'Original',
    labelEn: 'Original',
    brightness: 1,
    contrast: 1,
    saturation: 1,
    warmth: 0,
    vignette: 0.14,
    swatch: 'linear-gradient(135deg, #64748b, #cbd5e1)',
  },
  {
    id: 'golden-hour',
    labelAr: 'ساعة الذهب',
    labelFr: 'Heure dorée',
    labelEn: 'Golden Hour',
    brightness: 1.04,
    contrast: 1.08,
    saturation: 1.18,
    warmth: 0.48,
    vignette: 0.24,
    swatch: 'linear-gradient(135deg, #b45309, #fde68a)',
  },
  {
    id: 'emerald-noor',
    labelAr: 'نور الزمرد',
    labelFr: 'Émeraude',
    labelEn: 'Emerald Noor',
    brightness: 0.98,
    contrast: 1.06,
    saturation: 1.14,
    warmth: -0.22,
    vignette: 0.28,
    swatch: 'linear-gradient(135deg, #065f46, #34d399)',
  },
  {
    id: 'royal-indigo',
    labelAr: 'سكون النيلي',
    labelFr: 'Indigo royal',
    labelEn: 'Royal Indigo',
    brightness: 0.9,
    contrast: 1.12,
    saturation: 1.08,
    warmth: -0.45,
    vignette: 0.36,
    swatch: 'linear-gradient(135deg, #1e1b4b, #60a5fa)',
  },
  {
    id: 'warm-parchment',
    labelAr: 'مخطوطة دافئة',
    labelFr: 'Parchemin',
    labelEn: 'Warm Parchment',
    brightness: 1.08,
    contrast: 0.96,
    saturation: 0.85,
    warmth: 0.34,
    vignette: 0.16,
    swatch: 'linear-gradient(135deg, #d6c5a9, #fef3c7)',
  },
  {
    id: 'noir-sacred',
    labelAr: 'تأمل ليلي',
    labelFr: 'Noir sacré',
    labelEn: 'Sacred Noir',
    brightness: 0.78,
    contrast: 1.2,
    saturation: 0.55,
    warmth: 0.08,
    vignette: 0.48,
    swatch: 'linear-gradient(135deg, #020617, #475569)',
  },
  {
    id: 'crystal-dawn',
    labelAr: 'صفاء الفجر',
    labelFr: 'Aube cristal',
    labelEn: 'Crystal Dawn',
    brightness: 1.12,
    contrast: 1.04,
    saturation: 1.06,
    warmth: -0.1,
    vignette: 0.1,
    swatch: 'linear-gradient(135deg, #bae6fd, #ffffff)',
  },
];

export const SCRIM_TONE_OPTIONS: ReadonlyArray<ScrimToneMeta> = [
  {
    id: 'auto',
    labelAr: 'تلقائي ذكي',
    labelFr: 'Auto',
    labelEn: 'Auto',
    darkRgb: [5, 7, 14],
    lightRgb: [244, 248, 252],
    swatch: 'linear-gradient(135deg, #0f172a 50%, #f1f5f9 50%)',
  },
  {
    id: 'dark',
    labelAr: 'أوبسيديان داكن',
    labelFr: 'Sombre',
    labelEn: 'Obsidian',
    darkRgb: [4, 7, 15],
    lightRgb: [10, 14, 26],
    swatch: '#060a16',
  },
  {
    id: 'light',
    labelAr: 'لؤلؤي فاتح',
    labelFr: 'Perle',
    labelEn: 'Pearl',
    darkRgb: [242, 247, 252],
    lightRgb: [248, 250, 253],
    swatch: '#f1f5f9',
  },
  {
    id: 'emerald',
    labelAr: 'زمرد المسجد النبوي',
    labelFr: 'Émeraude',
    labelEn: 'Emerald',
    darkRgb: [3, 36, 28],
    lightRgb: [224, 247, 238],
    swatch: '#065f46',
  },
  {
    id: 'gold',
    labelAr: 'ذهب الحرم',
    labelFr: 'Or Haram',
    labelEn: 'Sacred Gold',
    darkRgb: [34, 22, 6],
    lightRgb: [254, 246, 222],
    swatch: '#b45309',
  },
  {
    id: 'indigo',
    labelAr: 'نيلي السَّحر',
    labelFr: 'Indigo',
    labelEn: 'Tahajjud Indigo',
    darkRgb: [14, 18, 48],
    lightRgb: [226, 234, 252],
    swatch: '#312e81',
  },
];

export const ANIMATED_OVERLAY_OPTIONS: ReadonlyArray<AnimatedOverlayMeta> = [
  { id: 'none', labelAr: 'بدون', labelFr: 'Aucun', labelEn: 'None' },
  { id: 'stars', labelAr: 'نجوم متلألئة', labelFr: 'Étoiles', labelEn: 'Twinkling Stars' },
  { id: 'gold-dust', labelAr: 'ذرات نور ذهبية', labelFr: 'Poussière d’or', labelEn: 'Golden Dust' },
  { id: 'aurora', labelAr: 'شفق روحاني', labelFr: 'Aurore', labelEn: 'Sacred Aurora' },
  { id: 'light-rays', labelAr: 'أشعة الفجر', labelFr: 'Rayons d’aube', labelEn: 'Dawn Rays' },
];

export const SACRED_DAY_NIGHT_PAIRS: ReadonlyArray<SacredBackdropPair> = [
  {
    id: 'kaaba-pair',
    titleAr: 'الكعبة المشرفة (نهار / ليل)',
    titleFr: 'La Kaaba (Jour / Nuit)',
    titleEn: 'Holy Kaaba (Day / Night)',
    lightId: 'kaaba-day',
    darkId: 'kaaba-night',
  },
  {
    id: 'nabawi-pair',
    titleAr: 'المسجد النبوي (ضحى / ليل)',
    titleFr: 'Mosquée du Prophète (Jour / Nuit)',
    titleEn: 'Al-Masjid an-Nabawi (Day / Night)',
    lightId: 'nabawi-day',
    darkId: 'nabawi-night',
  },
  {
    id: 'aqsa-pair',
    titleAr: 'المسجد الأقصى (شروق / صفاء)',
    titleFr: 'Al-Aqsa (Aube / Nuit)',
    titleEn: 'Al-Aqsa Sanctuary (Dawn / Night)',
    lightId: 'aqsa-day',
    darkId: 'aqsa-night',
  },
  {
    id: 'sheikh-zayed-pair',
    titleAr: 'جامع الشيخ زايد (رخام / انعكاس)',
    titleFr: 'Cheikh Zayed (Jour / Nuit)',
    titleEn: 'Sheikh Zayed Mosque (Day / Night)',
    lightId: 'sheikh-zayed-day',
    darkId: 'sheikh-zayed-night',
  },
];

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const SACRED_BACKDROP_TEMPLATES: SacredBackdropTemplate[] = [
  // ==================== 1. HARAMAIN (Authentic Photography + Historic Sites) ====================
  {
    id: 'kaaba-night',
    category: 'haramain',
    mood: 'night',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'الكعبة المشرفة — ليالي السكينة',
    titleFr: 'La Kaaba — Nuit de Sérénité',
    titleEn: 'Holy Kaaba — Night Serenity',
    subtitleAr: 'تصوير فائق الدقة للمسجد الحرام والمطاف ليلاً',
    subtitleFr: 'Photographie haute résolution du Masjid al-Haram la nuit',
    subtitleEn: 'Ultra-HD photography of Masjid al-Haram under serene night sky',
    locationAr: 'مكة المكرمة',
    locationEn: 'Makkah',
    imageUrl: '/backdrops/kaaba-night.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/kaaba-night-portrait.webp',
    portraitAspect: 9 / 16,
    portraitFocal: { x: 50, y: 58 },
    landscapeFocal: { x: 50, y: 58 },
    recommendedDim: 0.22,
    recommendedBlur: 0.04,
    recommendedAtmoMix: 0.12,
    recommendedScrim: 'dark',
    recommendedOverlay: 'stars',
    pairedId: 'kaaba-day',
  },
  {
    id: 'kaaba-day',
    category: 'haramain',
    mood: 'day',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'الكعبة المشرفة — إشراقة الصباح',
    titleFr: 'La Kaaba — Matin Lumineux',
    titleEn: 'Holy Kaaba — Morning Radiance',
    subtitleAr: 'رخام المطاف المشرق تحت سماء الفجر الصافية',
    subtitleFr: 'Marbre éclatant du Mataf sous la lumière du matin',
    subtitleEn: 'Luminous white marble Mataf under crisp sunrise skies',
    locationAr: 'مكة المكرمة',
    locationEn: 'Makkah',
    imageUrl: '/backdrops/kaaba-day.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/kaaba-day-portrait.webp',
    portraitAspect: 9 / 16,
    portraitFocal: { x: 50, y: 58 },
    landscapeFocal: { x: 52, y: 58 },
    recommendedDim: 0.12,
    recommendedBlur: 0.03,
    recommendedAtmoMix: 0.08,
    recommendedScrim: 'auto',
    recommendedOverlay: 'light-rays',
    pairedId: 'kaaba-night',
  },
  {
    id: 'kaaba-dawn',
    category: 'haramain',
    mood: 'golden',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'الكعبة المشرفة — فجر الذهب',
    titleFr: 'La Kaaba — Aube Dorée',
    titleEn: 'Holy Kaaba — Golden Dawn',
    subtitleAr: 'غيوم الفجر الذهبية فوق المسجد الحرام والمآذن',
    subtitleFr: 'Nuages dorés de l’aube au-dessus des minarets sacrés',
    subtitleEn: 'Golden dawn clouds crowning the sacred minarets of Makkah',
    locationAr: 'مكة المكرمة',
    locationEn: 'Makkah',
    imageUrl: '/backdrops/kaaba-dawn.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/kaaba-dawn-portrait.webp',
    portraitAspect: 9 / 16,
    portraitFocal: { x: 50, y: 56 },
    landscapeFocal: { x: 50, y: 55 },
    recommendedDim: 0.14,
    recommendedBlur: 0.03,
    recommendedAtmoMix: 0.12,
    recommendedScrim: 'auto',
    recommendedOverlay: 'gold-dust',
    pairedId: 'kaaba-night',
  },
  {
    id: 'nabawi-day',
    category: 'haramain',
    mood: 'day',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'المسجد النبوي — نور الضحى',
    titleFr: 'Masjid an-Nabawi — Lumière du Jour',
    titleEn: 'Al-Masjid an-Nabawi — Daylight',
    subtitleAr: 'القبة الخضراء ومظلات الساحات في صباح المدينة',
    subtitleFr: 'Dôme Vert et ombrelles ouvertes dans la paix de Médine',
    subtitleEn: 'Iconic Green Dome & open courtyard canopies in crisp morning light',
    locationAr: 'المدينة المنورة',
    locationEn: 'Madinah',
    imageUrl: '/backdrops/nabawi-day.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/nabawi-day-portrait.webp',
    portraitAspect: 9 / 16,
    portraitFocal: { x: 50, y: 54 },
    landscapeFocal: { x: 42, y: 50 },
    recommendedDim: 0.1,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.06,
    recommendedScrim: 'auto',
    recommendedOverlay: 'light-rays',
    pairedId: 'nabawi-night',
  },
  {
    id: 'nabawi-night',
    category: 'haramain',
    mood: 'night',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'المسجد النبوي — ليالي القبة الخضراء',
    titleFr: 'Masjid an-Nabawi — Nuit Émeraude',
    titleEn: 'Al-Masjid an-Nabawi — Night Glow',
    subtitleAr: 'هلال السحر والقبة الخضراء المضاءة فوق الرخام',
    subtitleFr: 'Croissant de lune et Dôme Vert illuminé sous la nuit',
    subtitleEn: 'Serene crescent moon above the softly lit Green Dome & marble court',
    locationAr: 'المدينة المنورة',
    locationEn: 'Madinah',
    imageUrl: '/backdrops/nabawi-night.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/nabawi-night-portrait.webp',
    portraitAspect: 9 / 16,
    portraitFocal: { x: 50, y: 54 },
    landscapeFocal: { x: 56, y: 50 },
    recommendedDim: 0.18,
    recommendedBlur: 0.03,
    recommendedAtmoMix: 0.14,
    recommendedScrim: 'emerald',
    recommendedOverlay: 'stars',
    pairedId: 'nabawi-day',
  },
  {
    id: 'quba-morning',
    category: 'haramain',
    mood: 'day',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'مسجد قباء — بياض الفجر',
    titleFr: 'Mosquée de Quba — Matin Pur',
    titleEn: 'Quba Mosque — Pure Morning',
    subtitleAr: 'تصوير فائق الدقة 4K لمئذنة مسجد قباء في المدينة المنورة',
    subtitleFr: 'Photographie 4K UHD du minaret de la mosquée de Quba',
    subtitleEn: 'Ultra-HD 4K photograph of Quba Mosque minaret in Madinah',
    locationAr: 'المدينة المنورة',
    locationEn: 'Madinah',
    imageUrl: '/backdrops/quba-morning.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/quba-morning-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.06,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.12,
    recommendedScrim: 'light',
    recommendedOverlay: 'light-rays',
    pairedId: 'hira-dawn',
  },
  {
    id: 'arafat-sunset',
    category: 'haramain',
    mood: 'golden',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'جبل عرفات — غروب الرحمة',
    titleFr: 'Mont Arafat — Crépuscule',
    titleEn: 'Mount Arafat — Sunset of Mercy',
    subtitleAr: 'تصوير فائق الدقة 4K لجبل الرحمة في مشعر عرفات المبارك',
    subtitleFr: 'Photographie 4K UHD du mont Arafat (Jabal al-Rahmah)',
    subtitleEn: 'Ultra-HD 4K photograph of Jabal al-Rahmah at Mount Arafat',
    locationAr: 'مكة المكرمة',
    locationEn: 'Makkah',
    imageUrl: '/backdrops/arafat-sunset.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/arafat-sunset-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.16,
    recommendedBlur: 0.04,
    recommendedAtmoMix: 0.16,
    recommendedScrim: 'gold',
    recommendedOverlay: 'gold-dust',
    pairedId: 'hira-dawn',
  },
  {
    id: 'hira-dawn',
    category: 'haramain',
    mood: 'night',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'جبل النور وغار حراء',
    titleFr: 'Jabal an-Nour & Grotte de Hira',
    titleEn: 'Jabal al-Nour & Hira Dawn',
    subtitleAr: 'تصوير فائق الدقة 4K لجبل النور في مكة المكرمة',
    subtitleFr: 'Photographie 4K UHD de Jabal al-Nour à La Mecque',
    subtitleEn: 'Ultra-HD 4K photograph of Jabal al-Nour in Makkah',
    locationAr: 'مكة المكرمة',
    locationEn: 'Makkah',
    imageUrl: '/backdrops/hira-dawn.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/hira-dawn-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.14,
    recommendedBlur: 0.03,
    recommendedAtmoMix: 0.22,
    recommendedScrim: 'indigo',
    recommendedOverlay: 'stars',
    pairedId: 'arafat-sunset',
  },

  // ==================== 2. AL-QUDS & LEVANT ====================
  {
    id: 'aqsa-day',
    category: 'quds-sham',
    mood: 'day',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'قبة الصخرة والأقصى — شروق الذهب',
    titleFr: 'Dôme du Rocher — Aube Dorée',
    titleEn: 'Al-Aqsa & Dome of the Rock — Dawn',
    subtitleAr: 'تصوير فائق الدقة للمسجد الأقصى وأشجار الزيتون المباركة',
    subtitleFr: 'Photographie haute résolution du sanctuaire d’Al-Aqsa à l’aube',
    subtitleEn: 'Ultra-HD sunrise over the golden dome, limestone arches & olive trees',
    locationAr: 'القدس الشريف',
    locationEn: 'Jerusalem',
    imageUrl: '/backdrops/aqsa-day.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/aqsa-day-portrait.webp',
    portraitAspect: 9 / 16,
    portraitFocal: { x: 50, y: 50 },
    landscapeFocal: { x: 58, y: 46 },
    recommendedDim: 0.1,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.08,
    recommendedScrim: 'auto',
    recommendedOverlay: 'gold-dust',
    pairedId: 'aqsa-night',
  },
  {
    id: 'aqsa-night',
    category: 'quds-sham',
    mood: 'night',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'قبة الصخرة والأقصى — ساعة الصفاء',
    titleFr: 'Dôme du Rocher — Heure Bleue',
    titleEn: 'Al-Aqsa & Dome of the Rock — Night',
    subtitleAr: 'القبة الذهبية المضاءة تحت سماء القدس الزرقاء',
    subtitleFr: 'Le dôme d’or illuminé sous le ciel indigo de Jérusalem',
    subtitleEn: 'Illuminated golden dome set against a tranquil sapphire twilight sky',
    locationAr: 'القدس الشريف',
    locationEn: 'Jerusalem',
    imageUrl: '/backdrops/aqsa-night.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/aqsa-night-portrait.webp',
    portraitAspect: 9 / 16,
    portraitFocal: { x: 50, y: 50 },
    landscapeFocal: { x: 50, y: 46 },
    recommendedDim: 0.16,
    recommendedBlur: 0.03,
    recommendedAtmoMix: 0.12,
    recommendedScrim: 'indigo',
    recommendedOverlay: 'stars',
    pairedId: 'aqsa-day',
  },
  {
    id: 'umayyad-courtyard',
    category: 'quds-sham',
    mood: 'day',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'الجامع الأموي — دمشق العريقة',
    titleFr: 'Grande Mosquée des Omeyyades',
    titleEn: 'Umayyad Mosque — Damascus',
    subtitleAr: 'تصوير فائق الدقة 4K لصحن الجامع الأموي ومئذنة العروس',
    subtitleFr: 'Photographie 4K UHD de la cour de la mosquée des Omeyyades',
    subtitleEn: 'Ultra-HD 4K photograph of the Umayyad Mosque courtyard in Damascus',
    locationAr: 'دمشق',
    locationEn: 'Damascus',
    imageUrl: '/backdrops/umayyad-courtyard.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/umayyad-courtyard-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.08,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.12,
    recommendedScrim: 'light',
    recommendedOverlay: 'light-rays',
  },

  // ==================== 3. HISTORIC WORLD MOSQUES ====================
  {
    id: 'sheikh-zayed-day',
    category: 'world-mosques',
    mood: 'day',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'جامع الشيخ زايد — ضياء الرخام',
    titleFr: 'Mosquée Cheikh Zayed — Jour',
    titleEn: 'Sheikh Zayed Mosque — Daylight',
    subtitleAr: 'تصوير فائق الدقة 4K لقبة الرخام المزخرفة وثريا جامع الشيخ زايد',
    subtitleFr: 'Photographie 4K UHD du dôme de marbre et du lustre de Cheikh Zayed',
    subtitleEn: 'Ultra-HD 4K photograph of the carved marble dome & chandelier',
    locationAr: 'أبوظبي',
    locationEn: 'Abu Dhabi',
    imageUrl: '/backdrops/sheikh-zayed-day.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/sheikh-zayed-day-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.06,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.1,
    recommendedScrim: 'light',
    recommendedOverlay: 'light-rays',
    pairedId: 'sheikh-zayed-night',
  },
  {
    id: 'sheikh-zayed-night',
    category: 'world-mosques',
    mood: 'night',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'جامع الشيخ زايد — سكون الليل',
    titleFr: 'Mosquée Cheikh Zayed — Nuit',
    titleEn: 'Sheikh Zayed Mosque — Night',
    subtitleAr: 'تصوير فائق الدقة 4K بإضاءة زرقاء سماوية دافئة ليلاً',
    subtitleFr: 'Photographie 4K UHD de Cheikh Zayed en tonalité nocturne',
    subtitleEn: 'Ultra-HD 4K photograph graded in serene sapphire twilight tones',
    locationAr: 'أبوظبي',
    locationEn: 'Abu Dhabi',
    imageUrl: '/backdrops/sheikh-zayed-night.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/sheikh-zayed-night-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.14,
    recommendedBlur: 0.03,
    recommendedAtmoMix: 0.18,
    recommendedScrim: 'indigo',
    recommendedOverlay: 'stars',
    pairedId: 'sheikh-zayed-day',
  },
  {
    id: 'al-azhar-night',
    category: 'world-mosques',
    mood: 'night',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'الجامع الأزهر — سماء القاهرة',
    titleFr: 'Mosquée Al-Azhar — Le Caire',
    titleEn: 'Al-Azhar Mosque — Cairo Twilight',
    subtitleAr: 'تصوير فائق الدقة 4K لمآذن وقباب الجامع الأزهر التاريخية',
    subtitleFr: 'Photographie 4K UHD des minarets mamelouks d’Al-Azhar',
    subtitleEn: 'Ultra-HD 4K photograph of Al-Azhar Mamluk minarets & domes',
    locationAr: 'القاهرة',
    locationEn: 'Cairo',
    imageUrl: '/backdrops/al-azhar-night.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/al-azhar-night-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.14,
    recommendedBlur: 0.03,
    recommendedAtmoMix: 0.16,
    recommendedScrim: 'gold',
    recommendedOverlay: 'gold-dust',
  },
  {
    id: 'blue-mosque-twilight',
    category: 'world-mosques',
    mood: 'night',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'الجامع الأزرق — ليل إسطنبول',
    titleFr: 'Mosquée Bleue — Istanbul',
    titleEn: 'Blue Mosque — Istanbul Night',
    subtitleAr: 'تصوير فائق الدقة 4K للجامع الأزرق مع الهلال والمحيا المضيئة',
    subtitleFr: 'Photographie 4K UHD de la Mosquée Bleue sous le croissant',
    subtitleEn: 'Ultra-HD 4K photograph of the Blue Mosque glowing under crescent moon',
    locationAr: 'إسطنبول',
    locationEn: 'Istanbul',
    imageUrl: '/backdrops/blue-mosque-twilight.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/blue-mosque-twilight-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.16,
    recommendedBlur: 0.03,
    recommendedAtmoMix: 0.2,
    recommendedScrim: 'indigo',
    recommendedOverlay: 'stars',
  },
  {
    id: 'samarkand-turquoise',
    category: 'world-mosques',
    mood: 'night',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'ساحة ريجستان — سمرقند',
    titleFr: 'Place du Régistan — Samarcande',
    titleEn: 'Registan Square — Samarkand',
    subtitleAr: 'تصوير فائق الدقة 4K لساحة ريجستان المضيئة ليلاً بالذهب والفيروز',
    subtitleFr: 'Photographie 4K UHD du Régistan illuminé à Samarcande',
    subtitleEn: 'Ultra-HD 4K photograph of Registan Square glowing at night',
    locationAr: 'سمرقند',
    locationEn: 'Samarkand',
    imageUrl: '/backdrops/samarkand-turquoise.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/samarkand-turquoise-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.08,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.12,
    recommendedScrim: 'light',
    recommendedOverlay: 'light-rays',
  },

  // ==================== 4. ANDALUS & MAGHREB ====================
  {
    id: 'cordoba-arches',
    category: 'andalus-maghreb',
    mood: 'golden',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'جامع قرطبة — عقود النور',
    titleFr: 'Mosquée de Cordoue — Arches d’Or',
    titleEn: 'Great Mosque of Córdoba',
    subtitleAr: 'تصوير فائق الدقة 4K للأقواس الأندلسية المزدوجة التاريخية',
    subtitleFr: 'Photographie 4K UHD des doubles arcs rouges et blancs',
    subtitleEn: 'Ultra-HD 4K photograph of Córdoba’s iconic double horseshoe arches',
    locationAr: 'الأندلس',
    locationEn: 'Andalusia',
    imageUrl: '/backdrops/cordoba-arches.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/cordoba-arches-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.2,
    recommendedBlur: 0.04,
    recommendedAtmoMix: 0.16,
    recommendedScrim: 'gold',
    recommendedOverlay: 'gold-dust',
  },
  {
    id: 'qarawiyyin-fes',
    category: 'andalus-maghreb',
    mood: 'day',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'جامع القرويين — فاس العريقة',
    titleFr: 'Mosquée Al-Quaraouiyine — Fès',
    titleEn: 'Al-Qarawiyyin — Fes Sanctuary',
    subtitleAr: 'تصوير فائق الدقة 4K لزخارف الخشب والزليج المغربي وألوان الطيف',
    subtitleFr: 'Photographie 4K UHD des boiseries et zelliges d’Al-Quaraouiyine',
    subtitleEn: 'Ultra-HD 4K photograph of carved cedar & zellij prism light in Fes',
    locationAr: 'فاس',
    locationEn: 'Fes',
    imageUrl: '/backdrops/qarawiyyin-fes.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/qarawiyyin-fes-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.06,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.1,
    recommendedScrim: 'light',
    recommendedOverlay: 'light-rays',
  },
  {
    id: 'kairouan-morning',
    category: 'andalus-maghreb',
    mood: 'day',
    kind: 'photo',
    resolutionLabel: '4K UHD',
    titleAr: 'جامع عقبة بن نافع — القيروان',
    titleFr: 'Grande Mosquée de Kairouan',
    titleEn: 'Great Mosque of Kairouan',
    subtitleAr: 'تصوير فائق الدقة 4K للمئذنة المربعة وصحن جامع القيروان العريق',
    subtitleFr: 'Photographie 4K UHD de la cour et du minaret carré de Kairouan',
    subtitleEn: 'Ultra-HD 4K photograph of Kairouan’s iconic courtyard & square minaret',
    locationAr: 'القيروان',
    locationEn: 'Kairouan',
    imageUrl: '/backdrops/kairouan-morning.webp',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/kairouan-morning-portrait.webp',
    portraitAspect: 9 / 16,
    recommendedDim: 0.08,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.12,
    recommendedScrim: 'light',
    recommendedOverlay: 'light-rays',
  },

  // ==================== NEW DUAL-ORIENTATION ADAPTIVE PLATES (9:16 + 16:9) ====================
  {
    id: 'ramadan-lanterns',
    category: 'haramain',
    mood: 'night',
    kind: 'artwork',
    titleAr: 'فوانيس الحرم الرمضانية',
    titleFr: 'Lanternes du Haram',
    titleEn: 'Haram Ramadan Lanterns',
    subtitleAr: 'فوانيس نحاسية دافئة وهلال الليل مصممة للهاتف والحاسوب',
    subtitleFr: 'Lanternes dorées et croissant adaptées à tout écran',
    subtitleEn: 'Warm brass lanterns & crescent moon framed for every screen',
    locationAr: 'متكيّف 9:16 + 16:9',
    locationEn: 'Adaptive 9:16 + 16:9',
    imageUrl: '/backdrops/ramadan-lanterns.svg',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/ramadan-lanterns-portrait.svg',
    portraitAspect: 9 / 16,
    recommendedDim: 0.12,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.14,
    recommendedScrim: 'dark',
    recommendedOverlay: 'gold-dust',
  },
  {
    id: 'golden-mihrab',
    category: 'andalus-maghreb',
    mood: 'golden',
    kind: 'artwork',
    titleAr: 'محراب النور والفسيفساء',
    titleFr: 'Mihrab de Lumière',
    titleEn: 'Golden Mihrab of Light',
    subtitleAr: 'محراب مذهّب وزخارف هندسية تتكيّف مع أبعاد الشاشة',
    subtitleFr: 'Arche dorée géométrique adaptée portrait et paysage',
    subtitleEn: 'Illuminated golden mihrab arch tailored to portrait & landscape',
    locationAr: 'متكيّف 9:16 + 16:9',
    locationEn: 'Adaptive 9:16 + 16:9',
    imageUrl: '/backdrops/golden-mihrab.svg',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/golden-mihrab-portrait.svg',
    portraitAspect: 9 / 16,
    recommendedDim: 0.14,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.16,
    recommendedScrim: 'gold',
    recommendedOverlay: 'gold-dust',
  },
  {
    id: 'aqsa-mosaic',
    category: 'quds-sham',
    mood: 'night',
    kind: 'artwork',
    titleAr: 'فسيفساء القدس والذهب',
    titleFr: 'Mosaïque d’Al-Qods',
    titleEn: 'Al-Quds Golden Mosaic',
    subtitleAr: 'نجمة إسلامية فيروزية مذهّبة بتوازن كامل لكل الشاشات',
    subtitleFr: 'Étoile islamique turquoise et or pour tous les écrans',
    subtitleEn: 'Sacred turquoise-and-gold rosette balanced for every display',
    locationAr: 'متكيّف 9:16 + 16:9',
    locationEn: 'Adaptive 9:16 + 16:9',
    imageUrl: '/backdrops/aqsa-mosaic.svg',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/aqsa-mosaic-portrait.svg',
    portraitAspect: 9 / 16,
    recommendedDim: 0.14,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.14,
    recommendedScrim: 'emerald',
    recommendedOverlay: 'stars',
  },
  {
    id: 'nabawi-arches',
    category: 'haramain',
    mood: 'day',
    kind: 'artwork',
    titleAr: 'أروقة المسجد النبوي',
    titleFr: 'Arches de Médine',
    titleEn: 'Nabawi Marble Arches',
    subtitleAr: 'أروقة رخامية بيضاء ناعمة مثالية للوضع النهاري على جميع الشاشات',
    subtitleFr: 'Arches de marbre blanc idéales pour le mode clair',
    subtitleEn: 'Minimalist white marble arches crafted for daylight clarity',
    locationAr: 'متكيّف 9:16 + 16:9',
    locationEn: 'Adaptive 9:16 + 16:9',
    imageUrl: '/backdrops/nabawi-arches.svg',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/nabawi-arches-portrait.svg',
    portraitAspect: 9 / 16,
    recommendedDim: 0.04,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.08,
    recommendedScrim: 'light',
    recommendedOverlay: 'light-rays',
    pairedId: 'makkah-hilal',
  },
  {
    id: 'makkah-hilal',
    category: 'haramain',
    mood: 'night',
    kind: 'artwork',
    titleAr: 'مآذن مكة وهلال الفجر',
    titleFr: 'Minarets & Croissant',
    titleEn: 'Makkah Minarets & Hilal',
    subtitleAr: 'مئذنتان متماثلتان وهلال الفجر بتكوين عمودي وأفقي مخصص',
    subtitleFr: 'Minarets symétriques et croissant composés portrait/paysage',
    subtitleEn: 'Symmetrical minarets & golden crescent in portrait & landscape',
    locationAr: 'متكيّف 9:16 + 16:9',
    locationEn: 'Adaptive 9:16 + 16:9',
    imageUrl: '/backdrops/makkah-hilal.svg',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/makkah-hilal-portrait.svg',
    portraitAspect: 9 / 16,
    recommendedDim: 0.14,
    recommendedBlur: 0.02,
    recommendedAtmoMix: 0.16,
    recommendedScrim: 'dark',
    recommendedOverlay: 'stars',
    pairedId: 'nabawi-arches',
  },
  {
    id: 'pearl-sanctuary',
    category: 'world-mosques',
    mood: 'day',
    kind: 'artwork',
    titleAr: 'رواق السكينة اللؤلؤي',
    titleFr: 'Sanctuaire Nacré',
    titleEn: 'Pearl Daylight Sanctuary',
    subtitleAr: 'خلفية نهارية لؤلؤية فائقة النقاء بزخرفة إسلامية هادئة',
    subtitleFr: 'Fond clair nacré minimaliste à géométrie sacrée',
    subtitleEn: 'Ultra-clean pearl daylight backdrop with subtle sacred geometry',
    locationAr: 'متكيّف 9:16 + 16:9',
    locationEn: 'Adaptive 9:16 + 16:9',
    imageUrl: '/backdrops/pearl-sanctuary.svg',
    aspect: 16 / 9,
    portraitImageUrl: '/backdrops/pearl-sanctuary-portrait.svg',
    portraitAspect: 9 / 16,
    recommendedDim: 0.0,
    recommendedBlur: 0.0,
    recommendedAtmoMix: 0.06,
    recommendedScrim: 'light',
    recommendedOverlay: 'light-rays',
    pairedId: 'ramadan-lanterns',
  },

  // ==================== 5. COSMIC & SPIRITUAL CLASSICS ====================
  {
    id: 'makkah-dawn',
    category: 'cosmic',
    mood: 'golden',
    kind: 'cosmic',
    titleAr: 'فجر الحرمين الطيفي',
    titleFr: 'Aube des deux Sanctuaires',
    titleEn: 'Haramain Dawn Horizon',
    subtitleAr: 'نور الفجر البنفسجي المذهّب مع أقواس ومآذن',
    subtitleFr: 'Aurore dorée-violette avec coupoles et minarets',
    subtitleEn: 'Violet-gold dawn sky over sacred arches & minarets',
    locationAr: 'لوحة طيفية',
    locationEn: 'Spectral Art',
    aspect: 16 / 10,
    recommendedDim: 0.14,
    recommendedBlur: 0.08,
    recommendedAtmoMix: 0.25,
    recommendedScrim: 'auto',
    recommendedOverlay: 'gold-dust',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
        <defs>
          <radialGradient id="dawnSun" cx="50%" cy="42%" r="60%">
            <stop offset="0%" stop-color="#fde68a" stop-opacity="0.95"/>
            <stop offset="32%" stop-color="#d97706" stop-opacity="0.65"/>
            <stop offset="70%" stop-color="#3b276b" stop-opacity="0.95"/>
            <stop offset="100%" stop-color="#090b1a"/>
          </radialGradient>
          <linearGradient id="archGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1e1638" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#050711"/>
          </linearGradient>
        </defs>
        <rect width="1600" height="1000" fill="url(#dawnSun)"/>
        <circle cx="800" cy="400" r="240" fill="#fef3c7" opacity="0.22"/>
        <path d="M0 1000 V680 Q200 580 400 680 Q600 560 800 660 Q1000 560 1200 680 Q1400 580 1600 680 V1000 Z" fill="url(#archGrad)"/>
        <path d="M760 660 V420 L800 330 L840 420 V660 Z" fill="#130f26" opacity="0.9"/>
        <circle cx="800" cy="308" r="14" fill="#fde68a" opacity="0.9"/>
      </svg>
    `),
  },
  {
    id: 'madinah-night',
    category: 'cosmic',
    mood: 'night',
    kind: 'cosmic',
    titleAr: 'سكون الزمرد والهلال',
    titleFr: 'Émeraude & Croissant',
    titleEn: 'Emerald Crescent Night',
    subtitleAr: 'زمرد هادئ وهلال ذهبي تحت سماء السكينة',
    subtitleFr: 'Émeraude paisible et croissant doré sous la nuit',
    subtitleEn: 'Serene emerald glow & golden crescent twilight',
    locationAr: 'لوحة طيفية',
    locationEn: 'Spectral Art',
    aspect: 16 / 10,
    recommendedDim: 0.12,
    recommendedBlur: 0.08,
    recommendedAtmoMix: 0.25,
    recommendedScrim: 'emerald',
    recommendedOverlay: 'stars',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
        <defs>
          <radialGradient id="madinahGlow" cx="50%" cy="38%" r="68%">
            <stop offset="0%" stop-color="#34d399" stop-opacity="0.5"/>
            <stop offset="45%" stop-color="#065f46" stop-opacity="0.82"/>
            <stop offset="100%" stop-color="#031317"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="1000" fill="url(#madinahGlow)"/>
        <path d="M630 820 Q800 440 970 820 Z" fill="#064e3b" opacity="0.85"/>
        <circle cx="800" cy="240" r="56" fill="#fef08a" opacity="0.85"/>
        <circle cx="820" cy="230" r="48" fill="#064e3b"/>
        <rect x="0" y="810" width="1600" height="190" fill="#021014"/>
      </svg>
    `),
  },
  {
    id: 'andalus-sunset',
    category: 'cosmic',
    mood: 'golden',
    kind: 'cosmic',
    titleAr: 'غروب القصور الأندلسية',
    titleFr: 'Crépuscule d’Andalousie',
    titleEn: 'Andalusian Geometry',
    subtitleAr: 'دفء العنبر والعقيق مع هندسة إسلامية متناغمة',
    subtitleFr: 'Chaleur d’ambre et géométrie islamique harmonieuse',
    subtitleEn: 'Warm amber sunset with sacred geometric harmony',
    locationAr: 'لوحة طيفية',
    locationEn: 'Spectral Art',
    aspect: 16 / 10,
    recommendedDim: 0.16,
    recommendedBlur: 0.08,
    recommendedAtmoMix: 0.25,
    recommendedScrim: 'gold',
    recommendedOverlay: 'gold-dust',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
        <defs>
          <linearGradient id="andalusSky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1a0c26"/>
            <stop offset="48%" stop-color="#9a3412"/>
            <stop offset="100%" stop-color="#fbbf24"/>
          </linearGradient>
        </defs>
        <rect width="1600" height="1000" fill="url(#andalusSky)"/>
        <g stroke="#fde68a" stroke-opacity="0.18" fill="none" stroke-width="2">
          <circle cx="800" cy="480" r="220"/>
          <circle cx="800" cy="480" r="340"/>
          <rect x="560" y="240" width="480" height="480" transform="rotate(45 800 480)"/>
          <rect x="560" y="240" width="480" height="480"/>
        </g>
        <path d="M0 1000 V740 C300 660 500 780 800 710 C1100 640 1320 770 1600 720 V1000 Z" fill="#170907" opacity="0.9"/>
      </svg>
    `),
  },
  {
    id: 'emerald-qadr',
    category: 'cosmic',
    mood: 'night',
    kind: 'cosmic',
    titleAr: 'سماء التهجد والسديم',
    titleFr: 'Ciel du Tahajjoud',
    titleEn: 'Tahajjud Nebula',
    subtitleAr: 'نيلي عميق مع هالة شفقية روحانية',
    subtitleFr: 'Indigo profond et aurore émeraude spirituelle',
    subtitleEn: 'Deep cosmic indigo & emerald auroral glow',
    locationAr: 'لوحة طيفية',
    locationEn: 'Spectral Art',
    aspect: 16 / 10,
    recommendedDim: 0.1,
    recommendedBlur: 0.06,
    recommendedAtmoMix: 0.25,
    recommendedScrim: 'indigo',
    recommendedOverlay: 'aurora',
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
        <defs>
          <radialGradient id="qadrCenter" cx="52%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#60a5fa" stop-opacity="0.45"/>
            <stop offset="38%" stop-color="#312e81" stop-opacity="0.88"/>
            <stop offset="100%" stop-color="#020617"/>
          </radialGradient>
        </defs>
        <rect width="1600" height="1000" fill="url(#qadrCenter)"/>
        <ellipse cx="420" cy="280" rx="440" ry="180" fill="#2dd4bf" opacity="0.16"/>
        <ellipse cx="1180" cy="640" rx="520" ry="220" fill="#a78bfa" opacity="0.18"/>
      </svg>
    `),
  },
];

export const REMOTE_BACKDROP_ORIGIN = 'https://mishkah-six.vercel.app';
export const REMOTE_BACKDROP_CACHE_BUST = 'v=782';

export function resolveRemoteBackdropUrl(localPath: string | null | undefined): string | null {
  if (!localPath || !localPath.startsWith('/backdrops/')) return null;
  return `${REMOTE_BACKDROP_ORIGIN}${localPath}?${REMOTE_BACKDROP_CACHE_BUST}`;
}

/**
 * Returns a deduplicated ordered fallback chain for a sacred backdrop image:
 * 1. Primary (adaptive portrait or landscape URL)
 * 2. Local landscape fallback (if primary was portrait)
 * 3. Remote CDN primary fallback (for OTA-updated APKs missing local 4K webp assets)
 * 4. Remote CDN landscape fallback
 */
export function getBackdropFallbackChain(
  tpl: SacredBackdropTemplate | undefined,
  primaryUrl: string | null | undefined
): string[] {
  const candidates: Array<string | null | undefined> = [
    primaryUrl,
    tpl?.imageUrl,
    resolveRemoteBackdropUrl(primaryUrl),
    resolveRemoteBackdropUrl(tpl?.imageUrl),
  ];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const url of candidates) {
    if (url && !seen.has(url)) {
      seen.add(url);
      result.push(url);
    }
  }
  return result;
}

export function getSacredTemplateById(id: string | undefined): SacredBackdropTemplate | undefined {
  if (!id) return undefined;
  return SACRED_BACKDROP_TEMPLATES.find((t) => t.id === id);
}

export function getLocalizedSacredTemplate(item: SacredBackdropTemplate, locale: AppLocale) {
  if (locale === 'ar') {
    return { title: item.titleAr, subtitle: item.subtitleAr, location: item.locationAr };
  }
  if (locale === 'fr') {
    return { title: item.titleFr, subtitle: item.subtitleFr, location: item.locationEn };
  }
  return { title: item.titleEn, subtitle: item.subtitleEn, location: item.locationEn };
}

export function resolveScrimColorRgb(
  scrimTone: BackdropScrimTone | undefined,
  isLightTheme: boolean
): [number, number, number] {
  const found = SCRIM_TONE_OPTIONS.find((s) => s.id === (scrimTone || 'auto'));
  if (!found) return isLightTheme ? [244, 248, 252] : [5, 7, 14];
  return isLightTheme ? found.lightRgb : found.darkRgb;
}

export function getColorPresetValues(presetId: BackdropColorPreset | undefined): ColorGradingPresetMeta {
  return (
    COLOR_GRADING_PRESETS.find((p) => p.id === (presetId || 'original')) ??
    COLOR_GRADING_PRESETS[0]
  );
}

export interface AdaptiveTemplateMedia {
  url: string;
  aspect: number;
  focalX: number;
  focalY: number;
  orientation: 'portrait' | 'landscape';
  hasDualVariant: boolean;
}

/**
 * Selects the optimal wallpaper asset (9:16 portrait for phones/vertical viewports
 * or 16:9 landscape for tablets/desktop/TV) along with ideal focal framing.
 */
export function resolveAdaptiveTemplateMedia(
  tpl: SacredBackdropTemplate,
  viewportWidth: number,
  viewportHeight: number,
  autoAdaptScreen = true
): AdaptiveTemplateMedia {
  const ratio = viewportWidth / Math.max(1, viewportHeight);
  const usePortrait = autoAdaptScreen && ratio < 0.85 && Boolean(tpl.portraitImageUrl);
  if (usePortrait && tpl.portraitImageUrl) {
    return {
      url: tpl.portraitImageUrl,
      aspect: tpl.portraitAspect ?? 9 / 16,
      focalX: tpl.portraitFocal?.x ?? 50,
      focalY: tpl.portraitFocal?.y ?? 50,
      orientation: 'portrait',
      hasDualVariant: true,
    };
  }
  return {
    url: tpl.imageUrl,
    aspect: tpl.aspect,
    focalX: tpl.landscapeFocal?.x ?? 50,
    focalY: tpl.landscapeFocal?.y ?? 50,
    orientation: 'landscape',
    hasDualVariant: Boolean(tpl.portraitImageUrl),
  };
}
