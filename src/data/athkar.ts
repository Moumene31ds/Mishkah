export type ThikrCategory =
  | 'morning'
  | 'evening'
  | 'afterPrayer'
  | 'sleep'
  | 'ramadan'
  | 'tasbih'
  | 'duas';

export interface ThikrItem {
  id: string;
  category: ThikrCategory;
  title: string;
  arabicText: string;
  targetCount: number;
  virtue: string;
  source: string;
}

export const ATHKAR_CATEGORIES: { id: ThikrCategory; label: string }[] = [
  { id: 'morning', label: 'أذكار الصباح' },
  { id: 'evening', label: 'أذكار المساء' },
  { id: 'afterPrayer', label: 'بعد الصلاة' },
  { id: 'ramadan', label: 'رمضان وليلة القدر' },
  { id: 'sleep', label: 'أذكار النوم' },
  { id: 'tasbih', label: 'تسابيح مأثورة' },
  { id: 'duas', label: 'جوامع الدعاء' },
];

export const SEEDED_ATHKAR: ThikrItem[] = [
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
    id: 'ayat-kursi-morning',
    category: 'morning',
    title: 'آية الكرسي',
    arabicText: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ.',
    targetCount: 1,
    virtue: 'من قالها حين يصبح أُجير من الجن حتى يمسي.',
    source: 'الحاكم وصححه الألباني',
  },
  {
    id: 'subhan-bihamdihi-morning',
    category: 'morning',
    title: 'التسبيح والتحميد',
    arabicText: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ.',
    targetCount: 3,
    virtue: 'ذكر مضاعف الأجر يوازن ساعات طويلة من الذكر.',
    source: 'صحيح مسلم',
  },
  {
    id: 'hasbi-allah-morning',
    category: 'morning',
    title: 'كفاية الهم والغم',
    arabicText: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.',
    targetCount: 7,
    virtue: 'كفاه الله ما أهمه من أمر الدنيا والآخرة.',
    source: 'سنن أبي داود',
  },
  {
    id: 'amsayna-evening',
    category: 'evening',
    title: 'دعاء المساء',
    arabicText: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    targetCount: 1,
    virtue: 'إعلان العبودية والتوكل عند إقبال الليل.',
    source: 'صحيح مسلم',
  },
  {
    id: 'bismillah-evening',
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
    id: 'laylat-qadr-dua',
    category: 'ramadan',
    title: 'دعاء ليلة القدر المأثور',
    arabicText: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
    targetCount: 33,
    virtue: 'أوصى به النبي ﷺ عائشة رضي الله عنها إذا أدركت ليلة القدر.',
    source: 'سنن الترمذي وابن ماجه',
  },
  {
    id: 'iftar-dua',
    category: 'ramadan',
    title: 'دعاء الإفطار',
    arabicText: 'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ.',
    targetCount: 1,
    virtue: 'سنة نبوية عند غروب الشمس وإفطار الصائم.',
    source: 'سنن أبي داود',
  },
  {
    id: 'suhoor-dua',
    category: 'ramadan',
    title: 'نية الصيام وبركة السحور',
    arabicText: 'اللَّهُمَّ بَارِكْ لَنَا فِي سَحُورِنَا، وَأَعِنَّا عَلَى صِيَامِنَا وَقِيَامِنَا، وَتَقَبَّلْهُ مِنَّا خَالِصًا لِوَجْهِكَ الْكَرِيمِ.',
    targetCount: 1,
    virtue: 'تسحّروا فإن في السحور بركة — مع استحضار نية الصيام بالقلب.',
    source: 'متفق عليه (في فضل السحور)',
  },
  {
    id: 'arafah-dua',
    category: 'duas',
    title: 'خير الدعاء يوم عرفة',
    arabicText: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    targetCount: 33,
    virtue: 'خير ما قلت أنا والنبيون من قبلي يوم عرفة.',
    source: 'موطأ مالك والترمذي',
  },
  {
    id: 'bismika-sleep',
    category: 'sleep',
    title: 'دعاء النوم',
    arabicText: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا.',
    targetCount: 1,
    virtue: 'تفويض الروح إلى الله عند المنام.',
    source: 'صحيح البخاري',
  },
  {
    id: 'fatima-tasbih',
    category: 'sleep',
    title: 'تسبيح ما قبل النوم (١٠٠)',
    arabicText: 'سُبْحَانَ اللَّهِ (٣٣) — الْحَمْدُ لِلَّهِ (٣٣) — اللَّهُ أَكْبَرُ (٣٤).',
    targetCount: 100,
    virtue: 'خير من خادم كما أوصى النبي ﷺ عليًّا وفاطمة رضي الله عنهما.',
    source: 'متفق عليه',
  },
  {
    id: 'baqiyat-salihat',
    category: 'tasbih',
    title: 'الباقيات الصالحات',
    arabicText: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.',
    targetCount: 33,
    virtue: 'أحب الكلام إلى الله وغراس الجنة.',
    source: 'صحيح مسلم',
  },
  {
    id: 'subhan-azim',
    category: 'tasbih',
    title: 'كلمتان حبيبتان إلى الرحمن',
    arabicText: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ.',
    targetCount: 100,
    virtue: 'خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن.',
    source: 'متفق عليه',
  },
  {
    id: 'after-prayer-istighfar',
    category: 'afterPrayer',
    title: 'الاستغفار والسلام دبر الصلاة',
    arabicText: 'أَسْتَغْفِرُ اللَّهَ (ثلاثًا) — اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ.',
    targetCount: 1,
    virtue: 'أول ما كان النبي ﷺ يفتتح به أذكاره عقب التسليم من الفريضة.',
    source: 'صحيح مسلم',
  },
  {
    id: 'after-prayer-muawwidhat',
    category: 'afterPrayer',
    title: 'التهليل ووصية معاذ دبر الصلاة',
    arabicText: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
    targetCount: 1,
    virtue: 'وصية نبوية عظيمة لمعاذ بن جبل رضي الله عنه دبر كل صلاة.',
    source: 'سنن أبي داود والنسائي',
  },
  {
    id: 'after-prayer-tasbih-33',
    category: 'afterPrayer',
    title: 'التسبيح المئة دبر كل صلاة',
    arabicText: 'سُبْحَانَ اللَّهِ (٣٣) — الْحَمْدُ لِلَّهِ (٣٣) — اللَّهُ أَكْبَرُ (٣٣) — وتمام المئة: لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    targetCount: 100,
    virtue: 'غُفرت خطاياه وإن كانت مثل زبد البحر.',
    source: 'صحيح مسلم',
  },
  {
    id: 'post-adhan-dua',
    category: 'afterPrayer',
    title: 'الدعاء عقب سماع الأذان',
    arabicText: 'اللَّهُمَّ رَبَّ هَٰذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ.',
    targetCount: 1,
    virtue: 'من قالها حين يسمع النداء حلّت له شفاعة النبي ﷺ يوم القيامة.',
    source: 'صحيح البخاري',
  },
  {
    id: 'yunus-dua',
    category: 'duas',
    title: 'دعوة ذي النون لتفريج الكرب',
    arabicText: 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ.',
    targetCount: 7,
    virtue: 'فإنه لم يدعُ بها رجل مسلم في شيء قط إلا استجاب الله له.',
    source: 'سنن الترمذي وصححه الألباني',
  },
  {
    id: 'khatm-quran-dua',
    category: 'duas',
    title: 'دعاء الأُنس بالقرآن الكريم',
    arabicText: 'اللَّهُمَّ اجْعَلِ الْقُرْآنَ الْعَظِيمَ رَبِيعَ قُلُوبِنَا، وَنُورَ صُدُورِنَا، وَجَلَاءَ أَحْزَانِنَا، وَذَهَابَ هُمُومِنَا وَغُمُومِنَا.',
    targetCount: 3,
    virtue: 'دعاء جامع مأثور لتفريج الهم وإحياء القلب بنور الوحي.',
    source: 'مسند أحمد وصححه الألباني',
  },
  {
    id: 'rabban-atina-dua',
    category: 'duas',
    title: 'أكثر دعاء النبي ﷺ',
    arabicText: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.',
    targetCount: 7,
    virtue: 'دعاء جامع لخير الدنيا والآخرة كان يكثر منه النبي ﷺ في الطواف وسائر أحواله.',
    source: 'متفق عليه',
  },
];

import type { AppLocale } from '@/data/translations';

const CATEGORY_I18N: Record<ThikrCategory, { fr: string; en: string }> = {
  morning: { fr: 'Invocations du matin', en: 'Morning Athkar' },
  evening: { fr: 'Invocations du soir', en: 'Evening Athkar' },
  afterPrayer: { fr: 'Après la prière', en: 'After Prayer' },
  ramadan: { fr: 'Ramadan & Al-Qadr', en: 'Ramadan & Al-Qadr' },
  sleep: { fr: 'Avant de dormir', en: 'Before Sleep' },
  tasbih: { fr: 'Tasbih prophétique', en: 'Prophetic Tasbih' },
  duas: { fr: 'Dou‘as complets', en: 'Comprehensive Duas' },
};

const THIKR_I18N: Record<
  string,
  {
    fr: { title: string; translation: string; virtue: string; source: string };
    en: { title: string; translation: string; virtue: string; source: string };
  }
> = {
  'sayyid-istighfar': {
    fr: {
      title: 'Maîtresse demande de pardon (Sayyid al-Istighfâr)',
      translation: 'Ô Allah, Tu es mon Seigneur, nul n’est digne d’adoration sauf Toi. Tu m’as créé et je suis Ton serviteur... Pardonne-moi car nul autre que Toi ne pardonne les péchés.',
      virtue: 'Quiconque la prononce avec certitude le matin et meurt ce jour entre au Paradis.',
      source: 'Sahih Al-Boukhari',
    },
    en: {
      title: 'Master Supplication for Forgiveness',
      translation: 'O Allah, You are my Lord, none has the right to be worshiped except You. You created me and I am Your servant... Forgive me, for none forgives sins except You.',
      virtue: 'Whoever recites it with conviction in the morning and passes away that day enters Paradise.',
      source: 'Sahih Al-Bukhari',
    },
  },
  'ayat-kursi-morning': {
    fr: {
      title: 'Verset du Trône (Âyat al-Koursî)',
      translation: 'Allah ! Point de divinité à part Lui, le Vivant, Celui qui subsiste par Lui-même. Ni somnolence ni sommeil ne Le saisissent...',
      virtue: 'Protège le croyant du matin jusqu’au soir.',
      source: 'Al-Hakim (Authentifié)',
    },
    en: {
      title: 'Verse of the Throne (Ayat al-Kursi)',
      translation: 'Allah — there is no deity except Him, the Ever-Living, the Sustainer of existence. Neither drowsiness overtakes Him nor sleep...',
      virtue: 'Grants divine protection from morning until evening.',
      source: 'Al-Hakim (Authenticated)',
    },
  },
  'subhan-bihamdihi-morning': {
    fr: {
      title: 'Glorification & Louange multipliée',
      translation: 'Gloire et louange à Allah autant de fois que Sa création, selon Sa satisfaction, le poids de Son Trône et l’encre de Ses paroles.',
      virtue: 'Un dhikr bref à la récompense incommensurable.',
      source: 'Sahih Mouslim',
    },
    en: {
      title: 'Glorification Matching Creation',
      translation: 'Glory and praise be to Allah by the number of His creation, His pleasure, the weight of His Throne, and the ink of His words.',
      virtue: 'Concise remembrance weighing hours of devotion.',
      source: 'Sahih Muslim',
    },
  },
  'hasbi-allah-morning': {
    fr: {
      title: 'Confiance totale en Allah',
      translation: 'Allah me suffit ; il n’est de divinité que Lui. En Lui je place ma confiance et Il est le Seigneur du Trône immense.',
      virtue: 'Allah se charge de tout souci d’ici-bas et de l’au-delà.',
      source: 'Sounan Abou Dawoud',
    },
    en: {
      title: 'Reliance Against Anxiety',
      translation: 'Sufficient for me is Allah; there is no deity except Him. On Him I rely, and He is the Lord of the Great Throne.',
      virtue: 'Allah suffices whoever recites it 7 times against all worldly and spiritual worries.',
      source: 'Sunan Abi Dawud',
    },
  },
  'amsayna-evening': {
    fr: {
      title: 'Invocation de l’entrée du soir',
      translation: 'Nous voici au soir et le royaume appartient à Allah, louange à Allah ; nul n’est digne d’adoration sauf Allah Seul sans associé.',
      virtue: 'Renouveler la servitude et la gratitude à la tombée de la nuit.',
      source: 'Sahih Mouslim',
    },
    en: {
      title: 'Evening Remembrance of Dominion',
      translation: 'We have reached evening and the dominion belongs to Allah, all praise to Allah; none has the right to be worshiped except Allah alone.',
      virtue: 'Declaring gratitude and trust as night descends.',
      source: 'Sahih Muslim',
    },
  },
  'bismillah-evening': {
    fr: {
      title: 'La Forteresse protectrice',
      translation: 'Au Nom d’Allah, par Lequel rien sur terre ni au ciel ne peut nuire, et Il est l’Audient, l’Omniscient.',
      virtue: 'Aucune nuisance soudaine ne l’atteindra jusqu’au matin.',
      source: 'At-Tirmidhi & Abou Dawoud',
    },
    en: {
      title: 'Protection in the Name of Allah',
      translation: 'In the Name of Allah, with whose Name nothing on earth or in heaven can cause harm, and He is the All-Hearing, All-Knowing.',
      virtue: 'Safeguards the believer throughout the night until dawn.',
      source: 'At-Tirmidhi & Abu Dawud',
    },
  },
  'kalimat-tammah': {
    fr: {
      title: 'Refuge dans les Paroles parfaites',
      translation: 'Je cherche refuge auprès des Paroles parfaites d’Allah contre le mal de ce qu’Il a créé.',
      virtue: 'Protection paisible durant la nuit et les voyages.',
      source: 'Sahih Mouslim',
    },
    en: {
      title: 'Refuge in Allah’s Perfect Words',
      translation: 'I seek refuge in the perfect words of Allah from the evil of what He has created.',
      virtue: 'Shield from harm during night and travel.',
      source: 'Sahih Muslim',
    },
  },
  'laylat-qadr-dua': {
    fr: {
      title: 'Invocation de Laylat al-Qadr',
      translation: 'Ô Allah, Tu es certes Pardonneur et Tu aimes le pardon ; alors pardonne-moi.',
      virtue: 'Enseignée par le Prophète ﷺ à ‘Aïcha pour la Nuit du Destin.',
      source: 'At-Tirmidhi & Ibn Majah',
    },
    en: {
      title: 'Dua of Laylat al-Qadr',
      translation: 'O Allah, You are Pardoning and love to pardon, so pardon me.',
      virtue: 'Recommended by the Prophet ﷺ specifically for Laylat al-Qadr.',
      source: 'At-Tirmidhi & Ibn Majah',
    },
  },
  'iftar-dua': {
    fr: {
      title: 'Invocation de rupture du jeûne (Iftar)',
      translation: 'La soif s’est dissipée, les veines se sont désaltérées et la récompense demeure, si Allah le veut.',
      virtue: 'Souna prophétique prononcée juste après le coucher du soleil.',
      source: 'Sounan Abou Dawoud',
    },
    en: {
      title: 'Dua Upon Breaking the Fast',
      translation: 'The thirst is gone, the veins are moistened, and the reward is assured, Allah willing.',
      virtue: 'Prophetic Sunnah when breaking fast at Maghrib.',
      source: 'Sunan Abi Dawud',
    },
  },
  'arafah-dua': {
    fr: {
      title: 'Meilleure invocation du Jour de ‘Arafat',
      translation: 'Il n’est de divinité qu’Allah Seul sans associé ; à Lui la royauté, à Lui la louange et Il est Omnipotent.',
      virtue: 'La meilleure parole des prophètes le jour de ‘Arafat.',
      source: 'Al-Mouwatta & At-Tirmidhi',
    },
    en: {
      title: 'Best Dhikr of the Day of Arafah',
      translation: 'None has the right to be worshiped except Allah alone; His is the dominion, His is the praise, and He is over all things competent.',
      virtue: 'Proclaimed by all Prophets on the blessed Day of Arafah.',
      source: 'Muwatta Malik & At-Tirmidhi',
    },
  },
  'bismika-sleep': {
    fr: {
      title: 'Invocation au moment de dormir',
      translation: 'C’est en Ton Nom, ô Allah, que je meurs (m’endors) et que je vis (me réveille).',
      virtue: 'Remettre son âme entre les mains d’Allah avant le sommeil.',
      source: 'Sahih Al-Boukhari',
    },
    en: {
      title: 'Dua Before Sleep',
      translation: 'In Your Name, O Allah, I die (sleep) and I live (wake).',
      virtue: 'Entrusting one’s soul cleanly to Allah upon resting.',
      source: 'Sahih Al-Bukhari',
    },
  },
  'fatima-tasbih': {
    fr: {
      title: 'Tasbih avant le sommeil',
      translation: 'SoubhânAllah (33) — Al-Hamdou lillâh (33) — Allâhou Akbar (34).',
      virtue: 'Donne force physique et paix du cœur, enseigné à Fatima et Ali.',
      source: 'Al-Boukhari & Mouslim',
    },
    en: {
      title: 'Tasbih Fatimah Before Rest',
      translation: 'SubhanAllah (33) — Alhamdulillah (33) — Allahu Akbar (34).',
      virtue: 'Bestows strength and calm better than any worldly helper.',
      source: 'Al-Bukhari & Muslim',
    },
  },
  'baqiyat-salihat': {
    fr: {
      title: 'Les œuvres durables (Al-Bâqiyât as-Sâlihât)',
      translation: 'SoubhânAllah, Al-Hamdou lillâh, Lâ ilâha illaLlâh, Allâhou Akbar, Lâ hawla wa lâ qouwwata illa biLlâh.',
      virtue: 'Les paroles les plus aimées d’Allah et plantations du Paradis.',
      source: 'Sahih Mouslim',
    },
    en: {
      title: 'The Enduring Good Words',
      translation: 'SubhanAllah, Alhamdulillah, La ilaha illa Allah, Allahu Akbar, La hawla wa la quwwata illa billah.',
      virtue: 'Most beloved speech to Allah and saplings of Paradise.',
      source: 'Sahih Muslim',
    },
  },
  'subhan-azim': {
    fr: {
      title: 'Deux paroles légères sur la langue, lourdes dans la Balance',
      translation: 'SoubhânAllâhi wa bihamdihi, SoubhânAllâhi l-‘Adhîm.',
      virtue: 'Très aimées du Tout Miséricordieux et lourdes sur la Balance.',
      source: 'Al-Boukhari & Mouslim',
    },
    en: {
      title: 'Beloved Words Heavy on the Scale',
      translation: 'SubhanAllahi wa bihamdihi, SubhanAllahil-Azim.',
      virtue: 'Light on the tongue, heavy on the Scale of deeds, dear to Ar-Rahman.',
      source: 'Al-Bukhari & Muslim',
    },
  },
  'after-prayer-istighfar': {
    fr: {
      title: 'Pardon & Paix après le Salâm',
      translation: 'AstaghfirouLlâh (3×) — Ô Allah, Tu es la Paix et de Toi vient la Paix ; béni sois-Tu, ô Détenteur de majesté et de générosité.',
      virtue: 'Première parole prononcée par le Prophète ﷺ après chaque prière.',
      source: 'Sahih Mouslim',
    },
    en: {
      title: 'Istighfar & Peace After Salah',
      translation: 'Astaghfirullah (3x) — O Allah, You are Peace and from You comes Peace; blessed are You, O Possessor of Majesty and Honor.',
      virtue: 'First remembrance after completing obligatory prayers.',
      source: 'Sahih Muslim',
    },
  },
  'after-prayer-muawwidhat': {
    fr: {
      title: 'Unicité (Tahlîl) & Conseil à Mou‘âdh après la prière',
      translation: 'Il n’est de divinité qu’Allah Seul sans associé ; à Lui la royauté, à Lui la louange et Il est Omnipotent. Ô Allah, aide-moi à me souvenir de Toi, à Te remercier et à T’adorer de la meilleure manière.',
      virtue: 'Précieux conseil transmis à Mou‘âdh ibn Jabal après chaque prière.',
      source: 'Abou Dawoud & An-Nasaï',
    },
    en: {
      title: 'Tahlil & Mu‘adh’s Supplication for Excellence in Worship',
      translation: 'None has the right to be worshiped except Allah alone, without partner; to Him belongs all dominion and praise, and He is over all things competent. O Allah, assist me in remembering You, thanking You, and worshiping You in the best manner.',
      virtue: 'Prophetic counsel entrusted to Mu‘adh ibn Jabal after every Salah.',
      source: 'Abu Dawud & An-Nasa’i',
    },
  },
  'suhoor-dua': {
    fr: {
      title: 'Intention du jeûne & bénédiction du Sahour',
      translation: 'Ô Allah, bénis notre Sahour, aide-nous dans notre jeûne et nos prières nocturnes, et accepte-les sincèrement pour Ta Noble Face.',
      virtue: '« Prenez le repas du Sahour, car il y a dans le Sahour une bénédiction. »',
      source: 'Al-Boukhari & Mouslim',
    },
    en: {
      title: 'Fasting Intention & Blessing of Suhoor',
      translation: 'O Allah, bless our Suhoor, aid us in our fasting and night prayer, and accept it purely for Your Noble Face.',
      virtue: '“Partake in Suhoor, for indeed in Suhoor there is blessing.”',
      source: 'Al-Bukhari & Muslim',
    },
  },
  'post-adhan-dua': {
    fr: {
      title: 'Invocation authentique après l’Adhan',
      translation: 'Ô Allah, Seigneur de cet appel parfait et de la prière qui va s’accomplir, accorde à Mouhammad al-Wasîlah et l’excellence, et élève-le au rang louable que Tu lui as promis.',
      virtue: 'Quiconque la récite après l’Adhan obtient l’intercession du Prophète ﷺ au Jour de la Résurrection.',
      source: 'Sahih Al-Boukhari',
    },
    en: {
      title: 'Authentic Supplication After Hearing the Adhan',
      translation: 'O Allah, Lord of this perfect call and established prayer, grant Muhammad Al-Wasilah and eminence, and raise him to the praised station You promised him.',
      virtue: 'Whoever recites it upon hearing the call is assured the intercession of the Prophet ﷺ.',
      source: 'Sahih Al-Bukhari',
    },
  },
  'yunus-dua': {
    fr: {
      title: 'Invocation de Dhou n-Noûn (Prophète Younous) contre l’affliction',
      translation: 'Il n’est de divinité que Toi ! Gloire et pureté à Toi ! J’étais certes parmi les injustes.',
      virtue: 'Aucun musulman n’invoque Allah par ces paroles pour une affaire sans qu’Allah ne l’exauce.',
      source: 'At-Tirmidhi (Authentifié)',
    },
    en: {
      title: 'Supplication of Prophet Yunus for Relief',
      translation: 'There is no deity except You; exalted are You! Indeed, I have been of the wrongdoers.',
      virtue: 'No Muslim supplicates with it concerning any matter except that Allah answers him.',
      source: 'At-Tirmidhi (Authenticated)',
    },
  },
  'after-prayer-tasbih-33': {
    fr: {
      title: 'Le Tasbih complet après la prière (100)',
      translation: 'SoubhânAllah (33), Al-Hamdou lillâh (33), Allâhou Akbar (33), puis : Lâ ilâha illaLlâh wahdahou lâ charîka lah.',
      virtue: 'Les péchés sont pardonnés fussent-ils autant que l’écume de la mer.',
      source: 'Sahih Mouslim',
    },
    en: {
      title: 'Complete Post-Salah Tasbih (100)',
      translation: 'SubhanAllah (33), Alhamdulillah (33), Allahu Akbar (33), completed with La ilaha illa Allah wahdahu la sharika lah.',
      virtue: 'Minor sins are forgiven even if abundant as sea foam.',
      source: 'Sahih Muslim',
    },
  },
  'khatm-quran-dua': {
    fr: {
      title: 'Invocation du printemps des cœurs par le Coran',
      translation: 'Ô Allah, fais du Noble Coran le printemps de nos cœurs, la lumière de nos poitrines et le remède à nos chagrins.',
      virtue: 'Dissipe l’angoisse et vivifie le cœur par la lumière de la Révélation.',
      source: 'Mousnad Ahmad (Authentifié)',
    },
    en: {
      title: 'Dua for Light & Joy in the Quran',
      translation: 'O Allah, make the Noble Quran the spring of our hearts, light of our chests, and removal of our sorrows.',
      virtue: 'Authentic Dua reviving the heart with Revelation’s light.',
      source: 'Musnad Ahmad (Authenticated)',
    },
  },
  'rabban-atina-dua': {
    fr: {
      title: 'L’invocation la plus fréquente du Prophète ﷺ',
      translation: 'Seigneur, accorde-nous un bien ici-bas et un bien dans l’au-delà, et préserve-nous du châtiment du Feu.',
      virtue: 'Réunit tout le bien des deux mondes.',
      source: 'Al-Boukhari & Mouslim',
    },
    en: {
      title: 'The Most Frequent Prophetic Dua',
      translation: 'Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
      virtue: 'Encompasses every good of both worlds.',
      source: 'Al-Bukhari & Muslim',
    },
  },
};

export function getLocalizedAthkarCategory(id: ThikrCategory, locale: AppLocale): string {
  if (locale === 'ar') {
    return ATHKAR_CATEGORIES.find((c) => c.id === id)?.label ?? id;
  }
  const key: 'fr' | 'en' = locale === 'fr' ? 'fr' : 'en';
  return CATEGORY_I18N[id]?.[key] ?? id;
}

export function getLocalizedThikr(item: ThikrItem, locale: AppLocale): {
  title: string;
  translation: string | null;
  virtue: string;
  source: string;
} {
  if (locale === 'ar') {
    return {
      title: item.title,
      translation: null,
      virtue: item.virtue,
      source: item.source,
    };
  }
  const key: 'fr' | 'en' = locale === 'fr' ? 'fr' : 'en';
  const entry = THIKR_I18N[item.id]?.[key];
  if (!entry) {
    return {
      title: item.title,
      translation: null,
      virtue: item.virtue,
      source: item.source,
    };
  }
  return {
    title: entry.title,
    translation: entry.translation,
    virtue: entry.virtue,
    source: entry.source,
  };
}
