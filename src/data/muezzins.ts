export interface MuezzinProfile {
  id: string;
  nameAr: string;
  mosqueAr: string;
  countryAr: string;
  maqamAr: string;
  descriptionAr: string;
  localUrl: string;
  fajrLocalUrl: string;
  streamUrl: string;
  fajrStreamUrl: string;
  accentHex: string;
  /** Fundamental frequency (Hz) & Maqam ratios used by offline Web Audio harmonic synthesizer */
  baseHz: number;
  maqamRatios: number[];
  /** True for recordings containing "الصلاة خير من النوم" that must only play for Fajr prayer */
  fajrOnly?: boolean;
}

export const DEFAULT_STANDARD_MUEZZIN_ID = 'ali-mulla';

export interface QuranReciterProfile {
  id: string;
  nameAr: string;
  styleAr: string;
  bitrate: 64 | 128;
}

export const QURAN_RECITERS: QuranReciterProfile[] = [
  {
    id: 'ar.alafasy',
    nameAr: 'الشيخ مشاري راشد العفاسي',
    styleAr: 'مرتل — تلاوة ندية خاشعة',
    bitrate: 128,
  },
  {
    id: 'ar.husary',
    nameAr: 'الشيخ محمود خليل الحصري',
    styleAr: 'مرتل — إمام المتقنين للتجويد',
    bitrate: 128,
  },
  {
    id: 'ar.mahermuaiqly',
    nameAr: 'الشيخ ماهر المعيقلي',
    styleAr: 'مرتل — إمام المسجد الحرام',
    bitrate: 128,
  },
  {
    id: 'ar.minshawi',
    nameAr: 'الشيخ محمد صديق المنشاوي',
    styleAr: 'مرتل — الصوت الخاشع الباكي',
    bitrate: 128,
  },
  {
    id: 'ar.shaatree',
    nameAr: 'الشيخ أبو بكر الشاطري',
    styleAr: 'مرتل — أسلوب حجازي هادئ',
    bitrate: 128,
  },
  {
    id: 'ar.saoodshuraym',
    nameAr: 'الشيخ سعود الشريم',
    styleAr: 'مرتل — تلاوة الحرم المكي',
    bitrate: 64,
  },
];

export const MUEZZINS: MuezzinProfile[] = [
  {
    id: 'ali-mulla',
    nameAr: 'أذان المسجد الحرام (مكة المكرمة)',
    mosqueAr: 'المسجد الحرام — مكة المكرمة (أسلوب الشيخ علي ملا)',
    countryAr: 'المملكة العربية السعودية',
    maqamAr: 'مقام الحجاز المكي',
    descriptionAr: 'الأذان المكي الجهوري المهيب الذي يرتبط بذكريات الطواف وليالي رمضان.',
    localUrl: '/audio/adhan/makkah-ali-mulla.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Makkah.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#f5c77e',
    baseHz: 220,
    maqamRatios: [1, 1.067, 1.25, 1.333, 1.5, 1.6, 1.875, 2],
  },
  {
    id: 'essam-bukhari',
    nameAr: 'أذان المسجد النبوي الشريف',
    mosqueAr: 'المسجد النبوي — المدينة المنورة',
    countryAr: 'المملكة العربية السعودية',
    maqamAr: 'مقام البياتي المدني',
    descriptionAr: 'أذان الحرم النبوي الشريف بنبرة شجية هادئة تبعث السكينة في أرجاء الروضة.',
    localUrl: '/audio/adhan/madinah-nabawi.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://ia801606.us.archive.org/14/items/ilmoe.com-kumpulan-adzan/adzan-masjid-nabawiy-madinah-mp3.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#6ee7b7',
    baseHz: 246.94,
    maqamRatios: [1, 1.09, 1.189, 1.333, 1.5, 1.6, 1.78, 2],
  },
  {
    id: 'abdulmajeed-alsuraihi',
    nameAr: 'الشيخ عبد المجيد السريحي',
    mosqueAr: 'المسجد النبوي الشريف — المدينة المنورة',
    countryAr: 'المملكة العربية السعودية',
    maqamAr: 'مقام الحجاز والبيات المدني',
    descriptionAr: 'صوت حجازي مدني مهيب يصدح في رحاب المسجد النبوي الشريف بعذوبة وخشوع.',
    localUrl: '/audio/adhan/abdulmajeed-alsuraihi.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://archive.org/download/Muadhins/01.Abdul%20Majeed%20Salamah%20Surahyhi.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#34d399',
    baseHz: 246,
    maqamRatios: [1, 1.09, 1.25, 1.333, 1.5, 1.667, 1.78, 2],
  },
  {
    id: 'mishary-alafasy',
    nameAr: 'الشيخ مشاري راشد العفاسي',
    mosqueAr: 'المسجد الكبير — الكويت',
    countryAr: 'دولة الكويت',
    maqamAr: 'مقام الرست الندي',
    descriptionAr: 'أداء عذب منضبط المخارج يمزج بين الخشوع وجمال النغم الشرقي الأصيل.',
    localUrl: '/audio/adhan/mishary-alafasy.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Mishary%20Alafasi.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#93c5fd',
    baseHz: 261.63,
    maqamRatios: [1, 1.125, 1.22, 1.333, 1.5, 1.68, 1.82, 2],
  },
  {
    id: 'nasser-alqatami',
    nameAr: 'الشيخ ناصر القطامي',
    mosqueAr: 'جامع الملك عبدالله — الرياض',
    countryAr: 'المملكة العربية السعودية',
    maqamAr: 'مقام الصبا الخاشع',
    descriptionAr: 'نبرة حزينة خاشعة تلامس القلوب وتهيئها للوقوف بين يدي الله.',
    localUrl: '/audio/adhan/nasser-alqatami.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Nasser%20Alqatami.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#c4b5fd',
    baseHz: 196,
    maqamRatios: [1, 1.09, 1.189, 1.26, 1.5, 1.587, 1.78, 2],
  },
  {
    id: 'al-aqsa',
    nameAr: 'أذان المسجد الأقصى المبارك',
    mosqueAr: 'المسجد الأقصى — القدس الشريف',
    countryAr: 'فلسطين',
    maqamAr: 'مقام الصبا والحجاز القدسي',
    descriptionAr: 'نداء قدسي أصيل يصدح من مآذن أولى القبلتين وثالث الحرمين الشريفين.',
    localUrl: '/audio/adhan/al-aqsa.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://ia801606.us.archive.org/14/items/ilmoe.com-kumpulan-adzan/adzan-masjid-al-alaqsa-palestina-mp3.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#fda4af',
    baseHz: 207.65,
    maqamRatios: [1, 1.067, 1.25, 1.333, 1.5, 1.6, 1.875, 2],
  },
  {
    id: 'abdulbasit',
    nameAr: 'الشيخ عبد الباسط عبد الصمد',
    mosqueAr: 'مسجد الإمام الشافعي — القاهرة',
    countryAr: 'جمهورية مصر العربية',
    maqamAr: 'مقام الحجاز والرست',
    descriptionAr: 'صوت الحنجرة الذهبية في أذانٍ يجمع بين القوة والخشوع والصفاء.',
    localUrl: '/audio/adhan/abdulbasit.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Abed%20Albase6.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#fcd34d',
    baseHz: 233.08,
    maqamRatios: [1, 1.067, 1.25, 1.333, 1.5, 1.6, 1.875, 2],
  },
  {
    id: 'minshawi',
    nameAr: 'الشيخ محمد صديق المنشاوي',
    mosqueAr: 'مدرسة التلاوة والأذان المصرية',
    countryAr: 'جمهورية مصر العربية',
    maqamAr: 'مقام البياتي الحزين',
    descriptionAr: 'نداء متفرّد في الرقة والوقار، يُعدّ من أندر التسجيلات الروحانية.',
    localUrl: '/audio/adhan/minshawi.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Mohammad%20Almenshawy.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#a5f3fc',
    baseHz: 215,
    maqamRatios: [1, 1.09, 1.189, 1.333, 1.5, 1.6, 1.78, 2],
  },
  {
    id: 'mohammad-refaat',
    nameAr: 'الشيخ محمد رفعت',
    mosqueAr: 'الإذاعة المصرية التراثية',
    countryAr: 'جمهورية مصر العربية',
    maqamAr: 'مقام البياتي التراثي',
    descriptionAr: 'قيثارة السماء في تسجيل تراثي عبق يعيد إحياء روحانية ليالي الزمن الجميل.',
    localUrl: '/audio/adhan/mohammad-refaat.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Mohammad%20Ref3at.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#fdba74',
    baseHz: 228,
    maqamRatios: [1, 1.09, 1.189, 1.333, 1.5, 1.6, 1.78, 2],
  },
  {
    id: 'hamad-deghreri',
    nameAr: 'الشيخ حمد الدغريري',
    mosqueAr: 'الأذان الحجازي السعودي',
    countryAr: 'المملكة العربية السعودية',
    maqamAr: 'مقام السيكاه الخاشع',
    descriptionAr: 'أذان سعودي صافٍ متقن الأداء، اشتهر بنبرة الخشوع والطمأنينة في الفجر والمغرب.',
    localUrl: '/audio/adhan/hamad-deghreri.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Hamad%20Deghreri.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#f59e0b',
    baseHz: 240,
    maqamRatios: [1, 1.09, 1.22, 1.333, 1.5, 1.62, 1.78, 2],
  },
  {
    id: 'mansoor-zahrani',
    nameAr: 'الشيخ منصور الزهراني',
    mosqueAr: 'مدرسة الأذان الحجازي الهادئ',
    countryAr: 'المملكة العربية السعودية',
    maqamAr: 'مقام الرست العذب',
    descriptionAr: 'نداء رخيم هادئ يجمع بين وقار الأذان الحجازي ونعومة النبرة الفجرية.',
    localUrl: '/audio/adhan/mansoor-zahrani.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Mansoor%20Az-Zahrani.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#38bdf8',
    baseHz: 235,
    maqamRatios: [1, 1.125, 1.22, 1.333, 1.5, 1.667, 1.85, 2],
  },
  {
    id: 'suhaib-khatba',
    nameAr: 'الشيخ صهيب هاني',
    mosqueAr: 'أذان فلسطين — المساجد العتيقة',
    countryAr: 'فلسطين',
    maqamAr: 'مقام الصبا المقدسي',
    descriptionAr: 'نبرة فلسطينية مؤثرة تتدرج بعذوبة تذكّر بمساجد القدس وبلاد الشام.',
    localUrl: '/audio/adhan/suhaib-khatba.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Suhaib%20Khatba.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#a78bfa',
    baseHz: 232,
    maqamRatios: [1, 1.07, 1.189, 1.333, 1.45, 1.6, 1.78, 2],
  },
  {
    id: 'ahmad-nuyne',
    nameAr: 'الدكتور أحمد نعينع',
    mosqueAr: 'مدرسة التلاوة والأذان المصرية',
    countryAr: 'جمهورية مصر العربية',
    maqamAr: 'مقام البياتي المصري الأصيل',
    descriptionAr: 'صوت مصري عريق يمتاز بالاتزان الوقور والمدود المنضبطة على الطريقة الكلاسيكية.',
    localUrl: '/audio/adhan/ahmad-nuyne.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Ahmad%20Nuyne3.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#fbbf24',
    baseHz: 226,
    maqamRatios: [1, 1.09, 1.189, 1.333, 1.5, 1.6, 1.78, 2],
  },
  {
    id: 'malek-chebae',
    nameAr: 'الشيخ مالك شيبة الحمد (أذان الفجر)',
    mosqueAr: 'الأذان الفجري الحجازي (الصلاة خير من النوم)',
    countryAr: 'المملكة العربية السعودية',
    maqamAr: 'مقام الحجاز الفجري',
    descriptionAr: 'الأذان الفجري الشهير النديّ لتنبيه السحر وصلاة الفجر بخشوع وسكينة.',
    localUrl: '/audio/adhan/fajr-adhann.mp3',
    fajrLocalUrl: '/audio/adhan/fajr-adhann.mp3',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    fajrStreamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
    accentHex: '#818cf8',
    baseHz: 242,
    maqamRatios: [1, 1.09, 1.25, 1.333, 1.5, 1.667, 1.85, 2],
    fajrOnly: true,
  },
];

export function isFajrOnlyMuezzinId(id?: string): boolean {
  return Boolean(id && MUEZZINS.some((m) => m.id === id && m.fajrOnly));
}

import type { AppLocale } from '@/data/translations';

const MUEZZIN_I18N: Record<
  string,
  {
    fr: { name: string; mosque: string; country: string; maqam: string; description: string };
    en: { name: string; mosque: string; country: string; maqam: string; description: string };
  }
> = {
  'ali-mulla': {
    fr: {
      name: 'Adhan d’Al-Masjid al-Harâm (La Mecque)',
      mosque: 'Grande Mosquée — La Mecque (Style Cheikh Ali Mulla)',
      country: 'Arabie Saoudite',
      maqam: 'Maqâm Hijaz Mecquois',
      description: 'L’appel majestueux et emblématique du Haram de La Mecque qui résonne lors du Tawaf.',
    },
    en: {
      name: 'Masjid al-Haram Adhan (Makkah)',
      mosque: 'Grand Mosque — Makkah (Shaykh Ali Mulla style)',
      country: 'Saudi Arabia',
      maqam: 'Makkan Hijaz Maqam',
      description: 'The iconic majestic Makkah Adhan etched into the hearts of pilgrims around the Kaaba.',
    },
  },
  'essam-bukhari': {
    fr: {
      name: 'Adhan d’Al-Masjid an-Nabawî (Médine)',
      mosque: 'Mosquée du Prophète — Médine',
      country: 'Arabie Saoudite',
      maqam: 'Maqâm Bayati Médinois',
      description: 'Une voix émouvante et sereine emplissant les cours lumineuses de la Mosquée du Prophète.',
    },
    en: {
      name: 'Al-Masjid an-Nabawi Adhan (Madinah)',
      mosque: 'The Prophet’s Mosque — Madinah',
      country: 'Saudi Arabia',
      maqam: 'Madinah Bayati Maqam',
      description: 'A heartfelt, tranquil call radiating peace across the illuminated Rawdah.',
    },
  },
  'mishary-alafasy': {
    fr: {
      name: 'Cheikh Mishary Rashid Alafasy',
      mosque: 'Grande Mosquée — Koweït',
      country: 'Koweït',
      maqam: 'Maqâm Rast Mélodieux',
      description: 'Une psalmodie pure et limpide unissant rigueur phonétique et beauté orientale.',
    },
    en: {
      name: 'Shaykh Mishary Rashid Alafasy',
      mosque: 'Grand Mosque — Kuwait',
      country: 'Kuwait',
      maqam: 'Melodic Rast Maqam',
      description: 'Crystal-clear, heartfelt articulation blending reverence with classical harmony.',
    },
  },
  'nasser-alqatami': {
    fr: {
      name: 'Cheikh Nasser Al-Qatami',
      mosque: 'Mosquée Roi Abdallah — Riyad',
      country: 'Arabie Saoudite',
      maqam: 'Maqâm Saba Recueilli',
      description: 'Une intonation profonde et recueillie qui prépare les cœurs à la prière.',
    },
    en: {
      name: 'Shaykh Nasser Al-Qatami',
      mosque: 'King Abdullah Mosque — Riyadh',
      country: 'Saudi Arabia',
      maqam: 'Humble Saba Maqam',
      description: 'Deeply moving tone inviting stillness and humility before standing in prayer.',
    },
  },
  'al-aqsa': {
    fr: {
      name: 'Adhan d’Al-Masjid al-Aqsa',
      mosque: 'Mosquée Al-Aqsa — Al-Qods (Jérusalem)',
      country: 'Palestine',
      maqam: 'Maqâm Saba & Hijaz Qoudsi',
      description: 'L’appel sacré s’élevant depuis les minarets du troisième lieu saint de l’Islam.',
    },
    en: {
      name: 'Al-Aqsa Mosque Adhan',
      mosque: 'Al-Aqsa Sanctuary — Jerusalem (Al-Quds)',
      country: 'Palestine',
      maqam: 'Jerusalem Saba & Hijaz',
      description: 'Sacred call echoing from the minarets of the First Qibla and Third Sanctuary.',
    },
  },
  abdulbasit: {
    fr: {
      name: 'Cheikh Abdoul-Basit Abdous-Samad',
      mosque: 'Mosquée Al-Imam Ach-Chafi‘i — Le Caire',
      country: 'Égypte',
      maqam: 'Maqâm Hijaz & Rast',
      description: 'La célèbre « Gorge d’Or » délivrant un Adhan d’une puissance et pureté inégalées.',
    },
    en: {
      name: 'Shaykh Abdulbasit Abdussamad',
      mosque: 'Imam Al-Shafi‘i Mosque — Cairo',
      country: 'Egypt',
      maqam: 'Hijaz & Rast Maqam',
      description: 'The legendary Golden Voice combining clarity, spiritual power, and serenity.',
    },
  },
  minshawi: {
    fr: {
      name: 'Cheikh Mouhammad Siddîq Al-Minshawi',
      mosque: 'École classique égyptienne',
      country: 'Égypte',
      maqam: 'Maqâm Bayati Émouvant',
      description: 'Un appel rare empreint de recueillement et de douceur spirituelle intemporelle.',
    },
    en: {
      name: 'Shaykh Muhammad Siddiq Al-Minshawi',
      mosque: 'Classical Egyptian School',
      country: 'Egypt',
      maqam: 'Soulful Bayati Maqam',
      description: 'A rare historic recording renowned for unmatched tenderness and solemnity.',
    },
  },
  'mohammad-refaat': {
    fr: {
      name: 'Cheikh Mouhammad Rif‘at',
      mosque: 'Archives historiques du Caire',
      country: 'Égypte',
      maqam: 'Maqâm Bayati Patrimonial',
      description: '« La Harpe du Ciel » dans un enregistrement historique chargé d’âme.',
    },
    en: {
      name: 'Shaykh Muhammad Rifat',
      mosque: 'Heritage Egyptian Radio Archives',
      country: 'Egypt',
      maqam: 'Heritage Bayati Maqam',
      description: 'The "Harp of Heaven" in a cherished heritage recording full of soul.',
    },
  },
  'abdulmajeed-alsuraihi': {
    fr: {
      name: 'Cheikh ‘Abd Al-Majid As-Sourayhi',
      mosque: 'Al-Masjid an-Nabawi — Médine',
      country: 'Arabie saoudite',
      maqam: 'Maqâm Hijaz & Bayati médinois',
      description: 'Voix solennelle et recueillie résonnant dans la Mosquée du Prophète à Médine.',
    },
    en: {
      name: 'Shaykh Abdulmajeed Al-Suraihi',
      mosque: 'Al-Masjid an-Nabawi — Madinah',
      country: 'Saudi Arabia',
      maqam: 'Madani Hijaz & Bayati Maqam',
      description: 'A deeply reverent Hijazi voice resonating across the Prophet’s Mosque in Madinah.',
    },
  },
  'hamad-deghreri': {
    fr: {
      name: 'Cheikh Hamad Ad-Deghreri',
      mosque: 'Style hijazi saoudien',
      country: 'Arabie saoudite',
      maqam: 'Maqâm Sikah apaisant',
      description: 'Appel saoudien limpide et profondément apaisant pour les prières quotidiennes.',
    },
    en: {
      name: 'Shaykh Hamad Al-Deghreri',
      mosque: 'Saudi Hijazi Style',
      country: 'Saudi Arabia',
      maqam: 'Serene Sikah Maqam',
      description: 'A beloved crystal-clear Saudi Adhan celebrated for its calm devotion.',
    },
  },
  'mansoor-zahrani': {
    fr: {
      name: 'Cheikh Mansour Az-Zahrani',
      mosque: 'Tradition hijazie sereine',
      country: 'Arabie saoudite',
      maqam: 'Maqâm Rast mélodieux',
      description: 'Un appel apaisant alliant noblesse hijazie et douceur matinale.',
    },
    en: {
      name: 'Shaykh Mansoor Al-Zahrani',
      mosque: 'Serene Hijazi Tradition',
      country: 'Saudi Arabia',
      maqam: 'Melodic Rast Maqam',
      description: 'A gentle, dignified call blending Hijazi nobility with tranquil resonance.',
    },
  },
  'suhaib-khatba': {
    fr: {
      name: 'Cheikh Souhaïb Hani',
      mosque: 'Adhan de Palestine — Mosquées historiques',
      country: 'Palestine',
      maqam: 'Maqâm Saba d’Al-Quds',
      description: 'Une voix palestinienne émouvante évoquant les mosquées historiques d’Al-Quds.',
    },
    en: {
      name: 'Shaykh Suhaib Hani',
      mosque: 'Adhan of Palestine — Historic Mosques',
      country: 'Palestine',
      maqam: 'Al-Quds Saba Maqam',
      description: 'A heartfelt Palestinian cadence echoing the historic mosques of Al-Quds.',
    },
  },
  'ahmad-nuyne': {
    fr: {
      name: 'Dr Ahmad Nou‘ayna‘',
      mosque: 'École classique égyptienne',
      country: 'Égypte',
      maqam: 'Maqâm Bayati égyptien',
      description: 'Voix égyptienne historique à la cadence équilibrée et solennelle.',
    },
    en: {
      name: 'Dr. Ahmad Nuyne‘',
      mosque: 'Classical Egyptian School',
      country: 'Egypt',
      maqam: 'Classic Egyptian Bayati',
      description: 'A renowned classical Egyptian voice with poised breathing and solemn warmth.',
    },
  },
  'malek-chebae': {
    fr: {
      name: 'Cheikh Malek Chebae Al-Hamd (Adhan Fajr)',
      mosque: 'Adhan hijazi de l’aube',
      country: 'Arabie saoudite',
      maqam: 'Maqâm Hijaz du Fajr',
      description: 'Le célèbre Adhan du Fajr (« La prière est meilleure que le sommeil »).',
    },
    en: {
      name: 'Shaykh Malek Chebae Al-Hamd (Fajr Adhan)',
      mosque: 'Hijazi Dawn Adhan',
      country: 'Saudi Arabia',
      maqam: 'Fajr Hijaz Maqam',
      description: 'The renowned serene dawn Adhan featuring “Prayer is better than sleep”.',
    },
  },
};

const RECITER_I18N: Record<string, { fr: { name: string; style: string }; en: { name: string; style: string } }> = {
  'ar.alafasy': {
    fr: { name: 'Cheikh Mishary Alafasy', style: 'Mourattal — Récitation limpide et recueillie' },
    en: { name: 'Shaykh Mishary Alafasy', style: 'Murattal — Melodic & Reverent' },
  },
  'ar.husary': {
    fr: { name: 'Cheikh Mahmoud Al-Housary', style: 'Mourattal — Référence absolue du Tajwid' },
    en: { name: 'Shaykh Mahmoud Al-Husary', style: 'Murattal — Master of Tajweed' },
  },
  'ar.mahermuaiqly': {
    fr: { name: 'Cheikh Maher Al-Mou‘ayqili', style: 'Mourattal — Imam du Haram de La Mecque' },
    en: { name: 'Shaykh Maher Al-Muaiqly', style: 'Murattal — Imam of Masjid al-Haram' },
  },
  'ar.minshawi': {
    fr: { name: 'Cheikh Mouhammad Al-Minshawi', style: 'Mourattal — Voix profonde et émouvante' },
    en: { name: 'Shaykh Muhammad Al-Minshawi', style: 'Murattal — Deeply Moving Voice' },
  },
  'ar.shaatree': {
    fr: { name: 'Cheikh Abou Bakr Ach-Chatiri', style: 'Mourattal — Style hijazi apaisant' },
    en: { name: 'Shaykh Abu Bakr Al-Shatri', style: 'Murattal — Serene Hijazi Tone' },
  },
  'ar.saoodshuraym': {
    fr: { name: 'Cheikh Sa‘oud Ach-Chouraïm', style: 'Mourattal — Récitation de La Mecque' },
    en: { name: 'Shaykh Saud Al-Shuraim', style: 'Murattal — Makkan Haram Recitation' },
  },
};

export function getLocalizedMuezzin(m: MuezzinProfile, locale: AppLocale) {
  if (locale === 'ar') {
    return {
      name: m.nameAr,
      mosque: m.mosqueAr,
      country: m.countryAr,
      maqam: m.maqamAr,
      description: m.descriptionAr,
    };
  }
  const key: 'fr' | 'en' = locale === 'fr' ? 'fr' : 'en';
  const entry = MUEZZIN_I18N[m.id]?.[key];
  return (
    entry ?? {
      name: m.nameAr,
      mosque: m.mosqueAr,
      country: m.countryAr,
      maqam: m.maqamAr,
      description: m.descriptionAr,
    }
  );
}

export function getLocalizedReciter(r: QuranReciterProfile, locale: AppLocale) {
  if (locale === 'ar') return { name: r.nameAr, style: r.styleAr };
  const key: 'fr' | 'en' = locale === 'fr' ? 'fr' : 'en';
  return RECITER_I18N[r.id]?.[key] ?? { name: r.nameAr, style: r.styleAr };
}
