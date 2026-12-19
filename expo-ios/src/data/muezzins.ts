export interface QuranReciter {
  id: string;
  nameAr: string;
  styleAr: string;
  bitrate: 64 | 128;
}

export const QURAN_RECITERS: QuranReciter[] = [
  { id: 'ar.alafasy', nameAr: 'مشاري راشد العفاسي', styleAr: 'مرتل — تلاوة ندية خاشعة', bitrate: 128 },
  { id: 'ar.husary', nameAr: 'محمود خليل الحصري', styleAr: 'مرتل — إمام المتقنين', bitrate: 128 },
  { id: 'ar.mahermuaiqly', nameAr: 'ماهر المعيقلي', styleAr: 'مرتل — المسجد الحرام', bitrate: 128 },
  { id: 'ar.minshawi', nameAr: 'محمد صديق المنشاوي', styleAr: 'مرتل — الصوت الخاشع', bitrate: 128 },
  { id: 'ar.shaatree', nameAr: 'أبو بكر الشاطري', styleAr: 'مرتل — أسلوب حجازي هادئ', bitrate: 128 },
  { id: 'ar.saoodshuraym', nameAr: 'سعود الشريم', styleAr: 'مرتل — تلاوة الحرم المكي', bitrate: 64 },
];

export interface MuezzinItem {
  id: string;
  nameAr: string;
  mosqueAr: string;
  streamUrl: string;
}

export const MUEZZINS: MuezzinItem[] = [
  {
    id: 'ali-mulla',
    nameAr: 'أذان المسجد الحرام (علي ملا)',
    mosqueAr: 'مكة المكرمة',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Makkah.mp3',
  },
  {
    id: 'madinah',
    nameAr: 'أذان المسجد النبوي الشريف',
    mosqueAr: 'المدينة المنورة',
    streamUrl: 'https://ia801606.us.archive.org/14/items/ilmoe.com-kumpulan-adzan/adzan-masjid-nabawiy-madinah-mp3.mp3',
  },
  {
    id: 'fajr-malek',
    nameAr: 'أذان الفجر — مالك شيبة',
    mosqueAr: 'أذان الفجر العذب',
    streamUrl: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3',
  },
];
