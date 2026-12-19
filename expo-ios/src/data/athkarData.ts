export type ThikrCategory = 'morning' | 'evening' | 'afterPrayer' | 'sleep' | 'ramadan' | 'duas';

export interface ThikrItem {
  id: string;
  category: ThikrCategory;
  title: string;
  arabicText: string;
  targetCount: number;
  virtue: string;
  source: string;
}

export const ATHKAR_CATEGORIES: { id: ThikrCategory; labelAr: string }[] = [
  { id: 'morning', labelAr: 'الصباح' },
  { id: 'evening', labelAr: 'المساء' },
  { id: 'afterPrayer', labelAr: 'بعد الصلاة' },
  { id: 'sleep', labelAr: 'النوم' },
  { id: 'ramadan', labelAr: 'رمضان' },
  { id: 'duas', labelAr: 'جوامع الدعاء' },
];

export const ATHKAR_LIST: ThikrItem[] = [
  {
    id: 'sayyid-istighfar',
    category: 'morning',
    title: 'سيد الاستغفار',
    arabicText: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.',
    targetCount: 1,
    virtue: 'من قالها موقنًا بها حين يصبح فمات من يومه دخل الجنة.',
    source: 'صحيح البخاري',
  },
  {
    id: 'ayat-kursi-m',
    category: 'morning',
    title: 'آية الكرسي',
    arabicText: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ.',
    targetCount: 1,
    virtue: 'من قالها حين يصبح أُجير من الجن حتى يمسي.',
    source: 'الحاكم',
  },
  {
    id: 'subhan-3x',
    category: 'morning',
    title: 'التسبيح المضاعف',
    arabicText: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ.',
    targetCount: 3,
    virtue: 'ذكر مضاعف الأجر يوازن ساعات طويلة من الذكر.',
    source: 'صحيح مسلم',
  },
  {
    id: 'hasbi-7x',
    category: 'morning',
    title: 'كفاية الهم والغم',
    arabicText: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.',
    targetCount: 7,
    virtue: 'كفاه الله ما أهمه من أمر الدنيا والآخرة.',
    source: 'سنن أبي داود',
  },
  {
    id: 'amsayna',
    category: 'evening',
    title: 'دعاء المساء',
    arabicText: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    targetCount: 1,
    virtue: 'إعلان العبودية والتوكل عند إقبال الليل.',
    source: 'صحيح مسلم',
  },
  {
    id: 'bismillah-3x',
    category: 'evening',
    title: 'الحصن الحصين',
    arabicText: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ.',
    targetCount: 3,
    virtue: 'لم يضره شيء بإذن الله حتى يصبح.',
    source: 'الترمذي وأبو داود',
  },
  {
    id: 'kalimat-tammah',
    category: 'evening',
    title: 'الاستعاذة بكلمات الله',
    arabicText: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    targetCount: 3,
    virtue: 'حماية من شرور الليل والهوام.',
    source: 'صحيح مسلم',
  },
  {
    id: 'astaghfirullah-3',
    category: 'afterPrayer',
    title: 'الاستغفار بعد السلام',
    arabicText: 'أَسْتَغْفِرُ اللَّهَ (ثلاثًا) اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ.',
    targetCount: 3,
    virtue: 'سنة النبي ﷺ عقب السلام من كل فريضة.',
    source: 'صحيح مسلم',
  },
  {
    id: 'tasbihat-33',
    category: 'afterPrayer',
    title: 'تسبيح دُبُر كل صلاة',
    arabicText: 'سُبْحَانَ اللَّهِ (٣٣) · الْحَمْدُ لِلَّهِ (٣٣) · اللَّهُ أَكْبَرُ (٣٣)',
    targetCount: 33,
    virtue: 'غُفرت خطاياه وإن كانت مثل زبد البحر.',
    source: 'صحيح مسلم',
  },
  {
    id: 'sleep-dua',
    category: 'sleep',
    title: 'دعاء النوم',
    arabicText: 'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ.',
    targetCount: 1,
    virtue: 'حفظ وطمأنينة للروح عند المنام.',
    source: 'متفق عليه',
  },
  {
    id: 'laylat-qadr',
    category: 'ramadan',
    title: 'دعاء ليلة القدر المأثور',
    arabicText: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
    targetCount: 33,
    virtue: 'أوصى به النبي ﷺ عائشة رضي الله عنها.',
    source: 'سنن الترمذي',
  },
  {
    id: 'dua-afiyah',
    category: 'duas',
    title: 'سؤال العفو والعافية',
    arabicText: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ.',
    targetCount: 3,
    virtue: 'من أجمع الأدعية وأكثرها بركة.',
    source: 'سنن ابن ماجه',
  },
  {
    id: 'dua-dunya-akhirah',
    category: 'duas',
    title: 'الدعاء القرآني الجامع',
    arabicText: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.',
    targetCount: 3,
    virtue: 'أكثر دعاء النبي ﷺ.',
    source: 'سورة البقرة · متفق عليه',
  },
];

export const TASBIH_PRESETS = [
  { label: 'سُبْحَانَ اللَّهِ', meaning: 'Glory be to Allah' },
  { label: 'الْحَمْدُ لِلَّهِ', meaning: 'All praise is due to Allah' },
  { label: 'اللَّهُ أَكْبَرُ', meaning: 'Allah is the Greatest' },
  { label: 'لَا إِلَهَ إِلَّا اللَّهُ', meaning: 'There is no god worthy of worship except Allah' },
  { label: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ', meaning: 'I seek forgiveness from Allah the Almighty' },
  { label: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', meaning: 'O Allah, send blessings upon Muhammad ﷺ' },
];
