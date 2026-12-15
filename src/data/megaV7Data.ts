/**
 * Mishkah v7.0 — Curated Mega-Suite Data Bank
 * - Mood-to-Dua Encyclopedia
 * - 40-Day Spiritual Challenges
 * - Interactive Tajweed Academy Lessons
 * - Quran & Islamic Knowledge Quiz Bank
 * - Visual Card Studio Presets & Themes
 */

export type DuaMoodId =
  | 'anxiety'
  | 'gratitude'
  | 'rizq'
  | 'healing'
  | 'istikhara'
  | 'parents'
  | 'forgiveness'
  | 'knowledge'
  | 'travel'
  | 'deceased';

export interface DuaMoodMeta {
  id: DuaMoodId;
  emoji: string;
  ar: string;
  fr: string;
  en: string;
  gradient: string;
}

export const DUA_MOODS: readonly DuaMoodMeta[] = [
  { id: 'anxiety', emoji: '🌧️', ar: 'الهمّ والضيق', fr: 'Anxiété', en: 'Anxiety & Grief', gradient: 'from-sky-500/30 to-indigo-500/20' },
  { id: 'gratitude', emoji: '✨', ar: 'الشكر والامتنان', fr: 'Gratitude', en: 'Gratitude', gradient: 'from-amber-500/30 to-yellow-500/20' },
  { id: 'rizq', emoji: '🌿', ar: 'الرزق والبركة', fr: 'Subsistance', en: 'Rizq & Barakah', gradient: 'from-emerald-500/30 to-teal-500/20' },
  { id: 'healing', emoji: '🤍', ar: 'الشفاء والعافية', fr: 'Guérison', en: 'Healing', gradient: 'from-rose-500/30 to-pink-500/20' },
  { id: 'forgiveness', emoji: '🌙', ar: 'المغفرة والتوبة', fr: 'Pardon', en: 'Forgiveness', gradient: 'from-violet-500/30 to-purple-500/20' },
  { id: 'istikhara', emoji: '🧭', ar: 'الاستخارة والقرار', fr: 'Istikhara', en: 'Guidance', gradient: 'from-cyan-500/30 to-blue-500/20' },
  { id: 'parents', emoji: '🤲', ar: 'الوالدين والأهل', fr: 'Parents', en: 'Parents & Family', gradient: 'from-orange-500/30 to-amber-500/20' },
  { id: 'knowledge', emoji: '📖', ar: 'العلم والنجاح', fr: 'Savoir', en: 'Knowledge', gradient: 'from-teal-500/30 to-emerald-500/20' },
  { id: 'travel', emoji: '✈️', ar: 'السفر والحفظ', fr: 'Voyage', en: 'Travel', gradient: 'from-blue-500/30 to-sky-500/20' },
  { id: 'deceased', emoji: '🕊️', ar: 'الدعاء للميت', fr: 'Défunts', en: 'For Deceased', gradient: 'from-slate-500/30 to-zinc-500/20' },
];

export interface CuratedDuaItem {
  id: string;
  mood: DuaMoodId;
  arabic: string;
  sourceAr: string;
  sourceEn: string;
  meaningAr: string;
  meaningFr: string;
  meaningEn: string;
  repeat: number;
}

export const MOOD_DUAS: readonly CuratedDuaItem[] = [
  {
    id: 'anx-1',
    mood: 'anxiety',
    arabic: 'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
    sourceAr: 'سورة الأنبياء: ٨٧ — دعوة ذي النون',
    sourceEn: 'Surah Al-Anbiya 21:87',
    meaningAr: 'ما دعا بها مسلم في شيء قط إلا استجاب الله له وفرّج كربه.',
    meaningFr: 'Il n’y a de divinité que Toi, Gloire à Toi, j’ai certes été parmi les injustes.',
    meaningEn: 'There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers.',
    repeat: 7,
  },
  {
    id: 'anx-2',
    mood: 'anxiety',
    arabic: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْجُبْنِ وَالْبُخْلِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ',
    sourceAr: 'صحيح البخاري',
    sourceEn: 'Sahih Al-Bukhari',
    meaningAr: 'دعاء جامع للاستعاذة من أثقال النفس وضغوط الحياة.',
    meaningFr: 'Ô Allah, je cherche refuge auprès de Toi contre l’angoisse, la tristesse, l’incapacité et la paresse.',
    meaningEn: 'O Allah, I seek refuge in You from anxiety and grief, weakness and laziness, cowardice and miserliness.',
    repeat: 3,
  },
  {
    id: 'anx-3',
    mood: 'anxiety',
    arabic: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ',
    sourceAr: 'صحيح الترغيب والترهيب',
    sourceEn: 'Sahih Al-Targhib',
    meaningAr: 'تفويض كامل للأمر إلى الحي القيوم وطلب الصلاح الشامل.',
    meaningFr: 'Ô Vivant, Ô Subsistant, par Ta miséricorde j’implore secours, réforme toute ma situation.',
    meaningEn: 'O Ever-Living, O Sustainer, in Your mercy I seek relief; rectify all my affairs and do not leave me to myself.',
    repeat: 3,
  },
  {
    id: 'grat-1',
    mood: 'gratitude',
    arabic: 'رَبِّ أَوْزِعْنِي أَنْ أَشْكُرَ نِعْمَتَكَ الَّتِي أَنْعَمْتَ عَلَيَّ وَعَلَى وَالِدَيَّ وَأَنْ أَعْمَلَ صَالِحًا تَرْضَاهُ',
    sourceAr: 'سورة النمل: ١٩',
    sourceEn: 'Surah An-Naml 27:19',
    meaningAr: 'دعاء نبي الله سليمان عليه السلام لدوام الشكر والعمل الصالح.',
    meaningFr: 'Seigneur, inspire-moi de rendre grâce pour le bienfait dont Tu m’as comblé ainsi que mes parents.',
    meaningEn: 'My Lord, enable me to be grateful for Your favor which You have bestowed upon me and my parents.',
    repeat: 3,
  },
  {
    id: 'grat-2',
    mood: 'gratitude',
    arabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ، وَشُكْرِكَ، وَحُسْنِ عِبَادَتِكَ',
    sourceAr: 'سنن أبي داود والنسائي',
    sourceEn: 'Sunan Abi Dawud',
    meaningAr: 'وصية النبي ﷺ لمعاذ بن جبل دبر كل صلاة.',
    meaningFr: 'Ô Allah, aide-moi à T’évoquer, à Te remercier et à T’adorer de la meilleure manière.',
    meaningEn: 'O Allah, help me to remember You, to give thanks to You, and to worship You in the best manner.',
    repeat: 3,
  },
  {
    id: 'rizq-1',
    mood: 'rizq',
    arabic: 'اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ',
    sourceAr: 'سنن الترمذي',
    sourceEn: 'Jami At-Tirmidhi',
    meaningAr: 'دعاء سداد الدين والغنى بالحلال والبركة في الرزق.',
    meaningFr: 'Ô Allah, suffis-moi par ce qui est licite contre l’illicite, et enrichis-moi par Ta grâce.',
    meaningEn: 'O Allah, suffice me with Your lawful provision against the unlawful, and enrich me by Your bounty.',
    repeat: 7,
  },
  {
    id: 'rizq-2',
    mood: 'rizq',
    arabic: 'رَبِّ إِنِّي لِمَا أَنْزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ',
    sourceAr: 'سورة القصص: ٢٤ — دعاء موسى عليه السلام',
    sourceEn: 'Surah Al-Qasas 28:24',
    meaningAr: 'دعاء الافتقار إلى الله، أعقبه رزق واسع وأمن وسكن.',
    meaningFr: 'Seigneur, j’ai grand besoin du bien que Tu feras descendre vers moi.',
    meaningEn: 'My Lord, indeed I am, for whatever good You would send down to me, in need.',
    repeat: 7,
  },
  {
    id: 'heal-1',
    mood: 'healing',
    arabic: 'اللَّهُمَّ رَبَّ النَّاسِ أَذْهِبِ الْبَاسَ، اشْفِهِ وَأَنْتَ الشَّافِي، لَا شِفَاءَ إِلَّا شِفَاؤُكَ، شِفَاءً لَا يُغَادِرُ سَقَمًا',
    sourceAr: 'متفق عليه (البخاري ومسلم)',
    sourceEn: 'Bukhari & Muslim',
    meaningAr: 'الرقية النبوية الشريفة لطلب الشفاء التام للمريض.',
    meaningFr: 'Ô Allah, Seigneur des hommes, éloigne le mal et guéris, Tu es le Guérisseur.',
    meaningEn: 'O Allah, Lord of mankind, remove the harm and heal, for You are the Healer; there is no healing except Yours.',
    repeat: 3,
  },
  {
    id: 'heal-2',
    mood: 'healing',
    arabic: 'أَسْأَلُ اللَّهَ الْعَظِيمَ رَبَّ الْعَرْشِ الْعَظِيمِ أَنْ يَشْفِيَكَ',
    sourceAr: 'سنن أبي داود والترمذي',
    sourceEn: 'Abu Dawud & Tirmidhi',
    meaningAr: 'يُقرأ سبع مرات عند عيادة المريض فيرجى له الشفاء بإذن الله.',
    meaningFr: 'Je demande à Allah l’Immense, Seigneur du Trône immense, de te guérir.',
    meaningEn: 'I ask Allah the Almighty, Lord of the Magnificent Throne, to heal you.',
    repeat: 7,
  },
  {
    id: 'forg-1',
    mood: 'forgiveness',
    arabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    sourceAr: 'صحيح البخاري — سيد الاستغفار',
    sourceEn: 'Sahih Al-Bukhari — Sayyid al-Istighfar',
    meaningAr: 'أعظم صيغ الاستغفار، من قالها موقناً بها صباحاً ومساءً فله الجنة.',
    meaningFr: 'Le maître des demandes de pardon (Sayyid al-Istighfar).',
    meaningEn: 'The master supplication for seeking forgiveness (Sayyid al-Istighfar).',
    repeat: 1,
  },
  {
    id: 'forg-2',
    mood: 'forgiveness',
    arabic: 'رَبَّنَا ظَلَمْنَا أَنْفُسَنَا وَإِنْ لَمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ',
    sourceAr: 'سورة الأعراف: ٢٣',
    sourceEn: 'Surah Al-Araf 7:23',
    meaningAr: 'دعاء آدم وحواء عليهما السلام في التوبة والإنابة.',
    meaningFr: 'Seigneur, nous nous sommes fait du tort à nous-mêmes ; si Tu ne nous pardonnes pas, nous serons perdants.',
    meaningEn: 'Our Lord, we have wronged ourselves, and if You do not forgive us and have mercy upon us, we will be among the losers.',
    repeat: 3,
  },
  {
    id: 'ist-1',
    mood: 'istikhara',
    arabic: 'اللَّهُمَّ إِنِّي أَسْتَخِيرُكَ بِعِلْمِكَ، وَأَسْتَقْدِرُكَ بِقُدْرَتِكَ، وَأَسْأَلُكَ مِنْ فَضْلِكَ الْعَظِيمِ، فَإِنَّكَ تَقْدِرُ وَلَا أَقْدِرُ، وَتَعْلَمُ وَلَا أَعْلَمُ، وَأَنْتَ عَلَّامُ الْغُيُوبِ',
    sourceAr: 'صحيح البخاري — دعاء الاستخارة',
    sourceEn: 'Sahih Al-Bukhari — Istikhara',
    meaningAr: 'تُقال بعد ركعتين لطلب الخيرة الإلهية في القرارات المصيرية.',
    meaningFr: 'Ô Allah, je Te consulte par Ta science et j’implore Ton pouvoir pour le meilleur choix.',
    meaningEn: 'O Allah, I seek Your counsel through Your knowledge and Your strength through Your power.',
    repeat: 1,
  },
  {
    id: 'par-1',
    mood: 'parents',
    arabic: 'رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا',
    sourceAr: 'سورة الإسراء: ٢٤',
    sourceEn: 'Surah Al-Isra 17:24',
    meaningAr: 'أعظم دعاء لبر الوالدين أحياءً وأمواتاً.',
    meaningFr: 'Seigneur, fais-leur miséricorde comme ils m’ont élevé tout petit.',
    meaningEn: 'My Lord, have mercy upon them as they brought me up when I was small.',
    repeat: 7,
  },
  {
    id: 'par-2',
    mood: 'parents',
    arabic: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا',
    sourceAr: 'سورة الفرقان: ٧٤',
    sourceEn: 'Surah Al-Furqan 25:74',
    meaningAr: 'دعاء عباد الرحمن لصلاح الأسرة والذرية.',
    meaningFr: 'Seigneur, donne-nous en nos épouses et nos descendants la joie des yeux.',
    meaningEn: 'Our Lord, grant us from among our wives and offspring comfort to our eyes.',
    repeat: 3,
  },
  {
    id: 'know-1',
    mood: 'knowledge',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    sourceAr: 'سنن ابن ماجه — بعد الفجر',
    sourceEn: 'Sunan Ibn Majah',
    meaningAr: 'دعاء مبارك لطلب العلم النافع والتوفيق في الدراسة والعمل.',
    meaningFr: 'Ô Allah, je Te demande un savoir utile, une subsistance pure et une œuvre agréée.',
    meaningEn: 'O Allah, I ask You for beneficial knowledge, pure provision, and accepted deeds.',
    repeat: 3,
  },
  {
    id: 'know-2',
    mood: 'knowledge',
    arabic: 'رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي وَاحْلُلْ عُقْدَةً مِنْ لِسَانِي يَفْقَهُوا قَوْلِي',
    sourceAr: 'سورة طه: ٢٥–٢٨',
    sourceEn: 'Surah Ta-Ha 20:25-28',
    meaningAr: 'دعاء موسى عليه السلام قبل المهمات الكبيرة والامتحانات.',
    meaningFr: 'Seigneur, ouvre-moi ma poitrine, facilite ma tâche et dénoue ma langue.',
    meaningEn: 'My Lord, expand for me my breast, ease for me my task, and untie the knot from my tongue.',
    repeat: 3,
  },
  {
    id: 'trav-1',
    mood: 'travel',
    arabic: 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ، اللَّهُمَّ إِنَّا نَسْأَلُكَ فِي سَفَرِنَا هَذَا الْبِرَّ وَالتَّقْوَى',
    sourceAr: 'صحيح مسلم — دعاء السفر',
    sourceEn: 'Sahih Muslim — Travel Dua',
    meaningAr: 'دعاء الركوب والسفر لحفظ المسافر وتيسير طريقه.',
    meaningFr: 'Gloire à Celui qui nous a soumis ceci ; Ô Allah, accorde-nous piété et protection en ce voyage.',
    meaningEn: 'Glory to Him who has subjected this to us; O Allah, we ask You for righteousness and protection on this journey.',
    repeat: 1,
  },
  {
    id: 'dec-1',
    mood: 'deceased',
    arabic: 'اللَّهُمَّ اغْفِرْ لَهُ وَارْحَمْهُ وَعَافِهِ وَاعْفُ عَنْهُ، وَأَكْرِمْ نُزُلَهُ، وَوَسِّعْ مُدْخَلَهُ، وَاغْسِلْهُ بِالْمَاءِ وَالثَّلْجِ وَالْبَرَدِ',
    sourceAr: 'صحيح مسلم',
    sourceEn: 'Sahih Muslim',
    meaningAr: 'من أعظم الأدعية للميت بالرحمة والمغفرة والنعيم في قبره.',
    meaningFr: 'Ô Allah, pardonne-lui, accorde-lui Ta miséricorde, honore sa demeure et élargis sa tombe.',
    meaningEn: 'O Allah, forgive him and have mercy on him, honor his resting place, and expand his grave.',
    repeat: 3,
  },
];

export interface SpiritualChallengeMeta {
  id: string;
  days: number;
  emoji: string;
  ar: string;
  fr: string;
  en: string;
  descAr: string;
  descEn: string;
  accent: string;
}

export const SPIRITUAL_CHALLENGES: readonly SpiritualChallengeMeta[] = [
  {
    id: 'fajr-40',
    days: 40,
    emoji: '🌅',
    ar: 'تحدي 40 يوماً لصلاة الفجر في وقتها',
    fr: 'Défi 40 jours de Fajr à l’heure',
    en: '40 Days of On-Time Fajr',
    descAr: 'حافظ على صلاة الفجر في وقتها 40 يوماً متواصلة لبناء أعظم عادة إيمانية.',
    descEn: 'Keep Fajr on time for 40 consecutive days to anchor your spiritual day.',
    accent: 'from-amber-400 to-orange-500',
  },
  {
    id: 'istighfar-40',
    days: 40,
    emoji: '💧',
    ar: 'تحدي 40 يوماً للاستغفار (100 مرة يومياً)',
    fr: 'Défi 40 jours d’Istighfar (100/j)',
    en: '40 Days of 100× Istighfar',
    descAr: 'مفتاح الفرج والرزق وسكينة القلب بمئة استغفار يومياً.',
    descEn: '100 daily Istighfar for tranquility, barakah, and open doors.',
    accent: 'from-sky-400 to-cyan-500',
  },
  {
    id: 'khatmah-30',
    days: 30,
    emoji: '📖',
    ar: 'تحدي ختمة جزء يومياً (30 يوماً)',
    fr: 'Défi Khatmah 1 Juz/jour (30j)',
    en: '30-Day Full Quran Khatmah',
    descAr: 'جزء واحد يومياً (4 صفحات بعد كل صلاة) لإتمام ختمة كاملة.',
    descEn: 'One Juz per day (4 pages after each prayer) for a complete Khatmah.',
    accent: 'from-emerald-400 to-teal-500',
  },
  {
    id: 'adhkar-21',
    days: 21,
    emoji: '🛡️',
    ar: 'تحدي 21 يوماً لأذكار الصباح والمساء',
    fr: 'Défi 21 jours d’Adhkar',
    en: '21 Days Morning & Evening Adhkar',
    descAr: 'حصنك اليومي المتين من السكينة والحفظ صباحاً ومساءً.',
    descEn: 'Your daily spiritual shield every morning and evening.',
    accent: 'from-violet-400 to-purple-500',
  },
  {
    id: 'qiyam-30',
    days: 30,
    emoji: '🌌',
    ar: 'تحدي 30 ليلة من ركعتَي قيام الليل والوتر',
    fr: 'Défi 30 nuits de Qiyam & Witr',
    en: '30 Nights of Qiyam & Witr',
    descAr: 'شرف المؤمن قيامه بالليل ولو بركعتين قبل النوم أو قبل الفجر.',
    descEn: 'Even two quiet rak’ahs before sleep or before Fajr transform the heart.',
    accent: 'from-indigo-400 to-blue-500',
  },
];

export interface TajweedLesson {
  id: string;
  titleAr: string;
  titleEn: string;
  categoryAr: string;
  letters: string[];
  ruleAr: string;
  ruleEn: string;
  exampleArabic: string;
  exampleSurahAr: string;
  highlightToken: string;
  tipAr: string;
  color: string;
}

export const TAJWEED_LESSONS: readonly TajweedLesson[] = [
  {
    id: 'izhar',
    titleAr: 'الإظهار الحلقي',
    titleEn: 'Al-Izhar Al-Halqi',
    categoryAr: 'أحكام النون الساكنة والتنوين',
    letters: ['ء', 'هـ', 'ع', 'ح', 'غ', 'خ'],
    ruleAr: 'إخراج النون الساكنة أو التنوين من مخرجها بوضوح تام دون غنة زائدة إذا جاء بعدها أحد حروف الحلق الستة.',
    ruleEn: 'Pronounce Noon Sakinah or Tanween clearly without extra nasalization before the 6 throat letters.',
    exampleArabic: 'مِنْ خَوْفٍ ۝ عَلِيمٌ حَكِيمٌ',
    exampleSurahAr: 'سورة قريش / النساء',
    highlightToken: 'مِنْ خَوْفٍ',
    tipAr: 'احذر من السكت أو القلقلة عند نطق النون المظهرة.',
    color: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/15',
  },
  {
    id: 'idgham',
    titleAr: 'الإدغام (بغنة وبغير غنة)',
    titleEn: 'Al-Idgham (Merging)',
    categoryAr: 'أحكام النون الساكنة والتنوين',
    letters: ['ي', 'ن', 'م', 'و', 'ل', 'ر'],
    ruleAr: 'إدخال النون الساكنة أو التنوين في الحرف التالي ليصيرا حرفاً واحداً مشدداً: بغنة مع (ينمو) وبغير غنة مع (ل، ر).',
    ruleEn: 'Merge Noon Sakinah/Tanween into the next letter: with Ghunnah for (ي ن م و), without Ghunnah for (ل ر).',
    exampleArabic: 'مَنْ يَعْمَلْ ۝ مِنْ رَبِّهِمْ',
    exampleSurahAr: 'سورة النساء / البقرة',
    highlightToken: 'مَنْ يَعْمَلْ',
    tipAr: 'لا يحدث الإدغام في كلمة واحدة مثل (الدنيا، بنيان) بل يُظهر ويسمى إظهاراً مطلقاً.',
    color: 'text-sky-300 border-sky-400/30 bg-sky-500/15',
  },
  {
    id: 'iqlab',
    titleAr: 'الإقلاب',
    titleEn: 'Al-Iqlab (Conversion)',
    categoryAr: 'أحكام النون الساكنة والتنوين',
    letters: ['ب'],
    ruleAr: 'قلب النون الساكنة أو التنوين ميماً مخفاة بغنة بمقدار حركتين إذا جاء بعدها حرف الباء.',
    ruleEn: 'Convert Noon Sakinah or Tanween into a hidden Meem with 2-count Ghunnah before the letter Baa (ب).',
    exampleArabic: 'مِنْ بَعْدِ ۝ سَمِيعٌ بَصِيرٌ',
    exampleSurahAr: 'سورة البقرة / الحج / لقمان',
    highlightToken: 'مِنْ بَعْدِ',
    tipAr: 'تلامس الشفتين برفق دون كزّ شديد مع إخراج الغنة من الخيشوم.',
    color: 'text-amber-300 border-amber-400/30 bg-amber-500/15',
  },
  {
    id: 'ikhfa',
    titleAr: 'الإخفاء الحقيقي',
    titleEn: 'Al-Ikhfa Al-Haqiqi',
    categoryAr: 'أحكام النون الساكنة والتنوين',
    letters: ['ص', 'ذ', 'ث', 'ك', 'ج', 'ش', 'ق', 'س', 'د', 'ط', 'ز', 'ف', 'ت', 'ض', 'ظ'],
    ruleAr: 'النطق بالنون الساكنة بحالة وسط بين الإظهار والإدغام عارياً عن التشديد مع بقاء الغنة حركتين.',
    ruleEn: 'Conceal Noon Sakinah/Tanween between clear pronunciation and merging with a 2-count nasal Ghunnah.',
    exampleArabic: 'مِنْ قَبْلِ ۝ كُنْتُمْ',
    exampleSurahAr: 'سورة البقرة',
    highlightToken: 'مِنْ قَبْلِ',
    tipAr: 'تُفخّم غنة الإخفاء إذا تلاها حرف مفخم مثل (ق، ط، ص، ض، ظ) وترقق مع غيرها.',
    color: 'text-violet-300 border-violet-400/30 bg-violet-500/15',
  },
  {
    id: 'qalqalah',
    titleAr: 'القلقلة (قطب جد)',
    titleEn: 'Al-Qalqalah (Echo)',
    categoryAr: 'صفات الحروف',
    letters: ['ق', 'ط', 'ب', 'ج', 'د'],
    ruleAr: 'اضطراب الصوت عند النطق بأحد حروف (قطب جد) الساكنة حتى يُسمع له نبرة قوية: صغرى وسط الكلمة، وكبرى عند الوقف.',
    ruleEn: 'A subtle bouncing echo when any of the 5 letters (ق ط ب ج د) carries a Sukoon.',
    exampleArabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ مِن شَرِّ مَا خَلَقَ',
    exampleSurahAr: 'سورة الإخلاص / الفلق',
    highlightToken: 'أَحَدٌ',
    tipAr: 'لا تُمل القلقلة إلى الفتح أو الكسر أو الضم، بل أبقِها صافية في مخرجها.',
    color: 'text-rose-300 border-rose-400/30 bg-rose-500/15',
  },
  {
    id: 'madd',
    titleAr: 'المد الطبيعي والمد المتصل',
    titleEn: 'Natural & Connected Madd',
    categoryAr: 'أحكام المدود',
    letters: ['ا', 'و', 'ي'],
    ruleAr: 'المد الطبيعي يُمد حركتين فقط، أما إذا تلا حرف المد همزة في الكلمة نفسها فيسمى مداً واجباً متصلاً ويُمد 4 أو 5 حركات.',
    ruleEn: 'Natural Madd is held 2 counts; if followed by Hamza in the same word (Muttasil), hold 4–5 counts.',
    exampleArabic: 'السَّمَاءِ ۝ إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ',
    exampleSurahAr: 'سورة البقرة / النصر',
    highlightToken: 'السَّمَاءِ',
    tipAr: 'وازن زمن المدود طوال التلاوة لتتناسق القراءة وتزداد جمالاً.',
    color: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/15',
  },
  {
    id: 'meem',
    titleAr: 'أحكام الميم الساكنة',
    titleEn: 'Meem Sakinah Rules',
    categoryAr: 'أحكام الميم الساكنة',
    letters: ['ب', 'م'],
    ruleAr: 'إخفاء شفوي عند الباء (تَرْمِيهِمْ بِحِجَارَةٍ)، وإدغام مثلين صغير عند الميم (لَهُمْ مَغْفِرَةٌ)، وإظهار شفوي عند باقي الحروف.',
    ruleEn: 'Labial Ikhfa before Baa (ب), Idgham before Meem (م), and clear Izhar before all other letters.',
    exampleArabic: 'تَرْمِيهِمْ بِحِجَارَةٍ ۝ لَهُمْ مَغْفِرَةٌ',
    exampleSurahAr: 'سورة الفيل / الملك',
    highlightToken: 'تَرْمِيهِمْ بِحِجَارَةٍ',
    tipAr: 'احذر من إخفاء الميم عند الواو والفاء (عَلَيْهِمْ وَلَا) لقرب المخرج.',
    color: 'text-teal-300 border-teal-400/30 bg-teal-500/15',
  },
  {
    id: 'tafkhim',
    titleAr: 'التفخيم والترقيق',
    titleEn: 'Tafkhim & Tarqiq',
    categoryAr: 'صفات الحروف',
    letters: ['خ', 'ص', 'ض', 'غ', 'ط', 'ق', 'ظ'],
    ruleAr: 'حروف الاستعلاء السبعة (خُصَّ ضَغْطٍ قِظْ) مفخمة دائماً، بينما الراء ولام لفظ الجلالة تُفخّم أو تُرقّق بحسب الحركة السابقة.',
    ruleEn: 'The 7 elevated letters (خ ص ض غ ط ق ظ) are always heavy; Raa and Allah’s name vary by preceding vowel.',
    exampleArabic: 'صِرَاطَ الَّذِينَ ۝ بِسْمِ اللَّهِ',
    exampleSurahAr: 'سورة الفاتحة',
    highlightToken: 'صِرَاطَ',
    tipAr: 'تُرقّق لام لفظ الجلالة بعد الكسر (بِسْمِ اللَّهِ) وتُفخّم بعد الفتح والضم (قَالَ اللَّهُ).',
    color: 'text-orange-300 border-orange-400/30 bg-orange-500/15',
  },
];

export type QuizCategory = 'all' | 'ayah' | 'seerah' | 'tajweed' | 'asma';

export interface QuizQuestion {
  id: string;
  category: Exclude<QuizCategory, 'all'>;
  questionAr: string;
  questionEn: string;
  optionsAr: [string, string, string, string];
  optionsEn: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanationAr: string;
  explanationEn: string;
}

export const QUIZ_QUESTIONS: readonly QuizQuestion[] = [
  {
    id: 'q1',
    category: 'ayah',
    questionAr: 'أكمل الآية: {فَإِنَّ مَعَ الْعُسْرِ ...}',
    questionEn: 'Complete the verse: "For indeed, with hardship [will be]..."',
    optionsAr: ['يُسْرًا', 'فَرَجًا', 'خَيْرًا', 'نَصْرًا'],
    optionsEn: ['Ease (Yusra)', 'Relief', 'Goodness', 'Victory'],
    correctIndex: 0,
    explanationAr: 'سورة الشرح آية ٥: {فَإِنَّ مَعَ الْعُسْرِ يُسْرًا} وتكررت مرتين لتأكيد أن العسر الواحد لا يغلب يسرين.',
    explanationEn: 'Surah Ash-Sharh 94:5 — Repeated twice to reassure the heart.',
  },
  {
    id: 'q2',
    category: 'ayah',
    questionAr: 'ما السورة التي تسمى «قلب القرآن»؟',
    questionEn: 'Which Surah is known as the "Heart of the Quran"?',
    optionsAr: ['سورة الرحمن', 'سورة يس', 'سورة الملك', 'سورة الواقعة'],
    optionsEn: ['Ar-Rahman', 'Ya-Sin', 'Al-Mulk', 'Al-Waqiah'],
    correctIndex: 1,
    explanationAr: 'سورة يس هي السورة رقم 36 في المصحف الشريف واشتهرت بقلب القرآن لتركيزها على التوحيد والبعث.',
    explanationEn: 'Surah Ya-Sin (Chapter 36) focuses deeply on Tawheed and resurrection.',
  },
  {
    id: 'q3',
    category: 'ayah',
    questionAr: 'ما السورة الوحيدة في القرآن التي لا تبدأ بالبسملة؟',
    questionEn: 'Which is the only Surah in the Quran that does not begin with Bismillah?',
    optionsAr: ['سورة الأنفال', 'سورة النمل', 'سورة التوبة', 'سورة محمد'],
    optionsEn: ['Al-Anfal', 'An-Naml', 'At-Tawbah', 'Muhammad'],
    correctIndex: 2,
    explanationAr: 'سورة التوبة (براءة) لا تبدأ بالبسملة، بينما ذُكرت البسملة مرتين في سورة النمل.',
    explanationEn: 'Surah At-Tawbah (Chapter 9) begins without Bismillah, while An-Naml mentions it twice.',
  },
  {
    id: 'q4',
    category: 'ayah',
    questionAr: 'أكمل الآية: {أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ ...}',
    questionEn: 'Complete: "Unquestionably, by the remembrance of Allah ... are assured."',
    optionsAr: ['النُّفُوسُ', 'الْقُلُوبُ', 'الصُّدُورُ', 'الْأَرْوَاحُ'],
    optionsEn: ['Souls', 'Hearts (Al-Qulub)', 'Chests', 'Spirits'],
    correctIndex: 1,
    explanationAr: 'سورة الرعد آية ٢٨: {أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ}.',
    explanationEn: 'Surah Ar-Ra’d 13:28: "Unquestionably, by the remembrance of Allah hearts are assured."',
  },
  {
    id: 'q5',
    category: 'tajweed',
    questionAr: 'ما حروف القلقلة المجموعة في كلمتين؟',
    questionEn: 'Which 5 letters are the letters of Qalqalah?',
    optionsAr: ['يرملون', 'قطب جد', 'خص ضغط قظ', 'أجد قط بكت'],
    optionsEn: ['Yarmalun', 'Qutb Jad (ق ط ب ج د)', 'Khussa Daghtin Qiz', 'Ajid Qat Bakat'],
    correctIndex: 1,
    explanationAr: 'حروف القلقلة خمسة مجموعة في عبارة (قُطْبُ جَدٍّ): القاف والطاء والباء والجيم والدال.',
    explanationEn: 'The 5 Qalqalah letters are grouped in "Qutb Jad" (ق ط ب ج د).',
  },
  {
    id: 'q6',
    category: 'tajweed',
    questionAr: 'ما حكم النون الساكنة في قوله تعالى {مِنْ بَعْدِ}؟',
    questionEn: 'What is the Tajweed rule in "Min Ba’di" (مِنْ بَعْدِ)?',
    optionsAr: ['إظهار حلقي', 'إدغام بغنة', 'إقلاب', 'إخفاء شفوي'],
    optionsEn: ['Izhar Halqi', 'Idgham', 'Iqlab', 'Ikhfa Shafawi'],
    correctIndex: 2,
    explanationAr: 'جاء بعد النون الساكنة حرف الباء، فحكمها الإقلاب (تُقلب ميماً مخفاة بغنة حركتين).',
    explanationEn: 'Noon Sakinah followed by Baa (ب) is always Iqlab.',
  },
  {
    id: 'q7',
    category: 'tajweed',
    questionAr: 'كم عدد حروف الإظهار الحلقي؟',
    questionEn: 'How many letters belong to Al-Izhar Al-Halqi?',
    optionsAr: ['4 حروف', '5 حروف', '6 حروف', '7 حروف'],
    optionsEn: ['4 letters', '5 letters', '6 letters', '7 letters'],
    correctIndex: 2,
    explanationAr: 'حروف الإظهار الحلقي ستة: الهمزة، الهاء، العين، الحاء، الغين، الخاء.',
    explanationEn: 'Six throat letters: ء، هـ، ع، ح، غ، خ.',
  },
  {
    id: 'q8',
    category: 'tajweed',
    questionAr: 'في قوله تعالى {بِسْمِ اللَّهِ}، ما حكم لام لفظ الجلالة؟',
    questionEn: 'In "Bismillah", how is the Lam of Allah’s name pronounced?',
    optionsAr: ['مفخمة', 'مرققة', 'مقلقلة', 'مدغمة'],
    optionsEn: ['Heavy (Mufakhamah)', 'Light (Muraqqaqah)', 'Qalqalah', 'Merged'],
    correctIndex: 1,
    explanationAr: 'تُرقّق لام لفظ الجلالة لأنها سُبقت بكسر أصلي في (بِسْمِ).',
    explanationEn: 'It is light (Tarqiq) because it is preceded by a Kasrah.',
  },
  {
    id: 'q9',
    category: 'seerah',
    questionAr: 'في أي عام هجري وقعت غزوة بدر الكبرى؟',
    questionEn: 'In which Hijri year did the Battle of Badr take place?',
    optionsAr: ['السنة الأولى للهجرة', 'السنة الثانية للهجرة', 'السنة الثالثة للهجرة', 'السنة الخامسة للهجرة'],
    optionsEn: ['1 AH', '2 AH', '3 AH', '5 AH'],
    correctIndex: 1,
    explanationAr: 'وقعت غزوة بدر الكبرى في السابع عشر من رمضان في السنة الثانية للهجرة.',
    explanationEn: 'Badr took place on 17 Ramadan, 2 AH.',
  },
  {
    id: 'q10',
    category: 'seerah',
    questionAr: 'من أول من آمن بالنبي ﷺ من النساء؟',
    questionEn: 'Who was the first woman to embrace Islam?',
    optionsAr: ['عائشة رضي الله عنها', 'فاطمة رضي الله عنها', 'خديجة بنت خويلد رضي الله عنها', 'سمية رضي الله عنها'],
    optionsEn: ['Aisha (RA)', 'Fatimah (RA)', 'Khadijah bint Khuwaylid (RA)', 'Sumayyah (RA)'],
    correctIndex: 2,
    explanationAr: 'أم المؤمنين خديجة بنت خويلد رضي الله عنها هي أول من آمن وصدّق برسالة النبي ﷺ.',
    explanationEn: 'Khadijah bint Khuwaylid (RA) was the very first believer.',
  },
  {
    id: 'q11',
    category: 'seerah',
    questionAr: 'ما اسم الغار الذي كان يتعبد فيه النبي ﷺ قبل البعثة؟',
    questionEn: 'What is the name of the cave where the Prophet ﷺ received the first revelation?',
    optionsAr: ['غار ثور', 'غار حراء', 'غار أحد', 'غار بدر'],
    optionsEn: ['Cave of Thawr', 'Cave of Hira', 'Cave of Uhud', 'Cave of Badr'],
    correctIndex: 1,
    explanationAr: 'غار حراء في جبل النور بمكة المكرمة حيث نزل جبريل عليه السلام بـ {اقْرَأْ}.',
    explanationEn: 'Cave of Hira on Jabal Al-Nour in Makkah.',
  },
  {
    id: 'q12',
    category: 'asma',
    questionAr: 'ما معنى اسم الله الحسنى «الوَدُود»؟',
    questionEn: 'What is the meaning of Allah’s Name "Al-Wadud"?',
    optionsAr: ['شديد العقاب', 'المحبّ لعباده الصالحين والمحبوب في قلوبهم', 'المحصي لكل شيء', 'القابض الباسط'],
    optionsEn: ['The Strict', 'The Most Loving & Beloved', 'The Counter', 'The Expander'],
    correctIndex: 1,
    explanationAr: 'الودود هو المحبّ لأوليائه المتودد إليهم بالنعم والمغفرة والمحبوب في قلوب المؤمنين.',
    explanationEn: 'Al-Wadud means The Most Loving and Beloved to faithful hearts.',
  },
  {
    id: 'q13',
    category: 'asma',
    questionAr: 'ما اسم الله الحسنى الذي يعني «القائم على كل نفس بما كسبت، الدائم الباقي»؟',
    questionEn: 'Which Name of Allah means "The Sustainer of all existence"?',
    optionsAr: ['القيّوم', 'المصور', 'المهيمن', 'البارئ'],
    optionsEn: ['Al-Qayyum', 'Al-Musawwir', 'Al-Muhaymin', 'Al-Bari'],
    correctIndex: 0,
    explanationAr: 'القيّوم ورد مقترناً بالحي في آية الكرسي {اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ}.',
    explanationEn: 'Al-Qayyum appears alongside Al-Hayy in Ayat Al-Kursi.',
  },
  {
    id: 'q14',
    category: 'asma',
    questionAr: 'ما هي أعظم آية في كتاب الله تعالى كما أخبر النبي ﷺ؟',
    questionEn: 'Which is the greatest verse in the Quran as taught by the Prophet ﷺ?',
    optionsAr: ['آية الدَّين', 'آية الكرسي', 'خواتيم البقرة', 'آية النور'],
    optionsEn: ['Verse of Debt', 'Ayat Al-Kursi', 'Last 2 verses of Al-Baqarah', 'Verse of Light'],
    correctIndex: 1,
    explanationAr: 'آية الكرسي (البقرة: ٢٥٥) هي أعظم آية في القرآن لاشتمالها على أسمى معاني التوحيد.',
    explanationEn: 'Ayat Al-Kursi (Al-Baqarah 2:255) is the greatest verse of the Quran.',
  },
  {
    id: 'q15',
    category: 'ayah',
    questionAr: 'كم عدد سور القرآن الكريم؟',
    questionEn: 'How many Surahs are in the Noble Quran?',
    optionsAr: ['110 سورة', '112 سورة', '114 سورة', '120 سورة'],
    optionsEn: ['110 Surahs', '112 Surahs', '114 Surahs', '120 Surahs'],
    correctIndex: 2,
    explanationAr: 'يتكون القرآن الكريم من 114 سورة و30 جزءاً تبدأ بالفاتحة وتختم بالناس.',
    explanationEn: 'The Quran consists of 114 Surahs and 30 Juz.',
  },
  {
    id: 'q16',
    category: 'seerah',
    questionAr: 'من الصحابي الملقب بـ «ذي النورين»؟',
    questionEn: 'Which companion was titled "Dhul-Nurayn" (Possessor of Two Lights)?',
    optionsAr: ['عمر بن الخطاب', 'عثمان بن عفان', 'علي بن أبي طالب', 'أبو بكر الصديق'],
    optionsEn: ['Umar ibn Al-Khattab', 'Uthman ibn Affan', 'Ali ibn Abi Talib', 'Abu Bakr As-Siddiq'],
    correctIndex: 1,
    explanationAr: 'عثمان بن عفان رضي الله عنه لأنه تزوج ابنتي النبي ﷺ رقية ثم أم كلثوم رضي الله عنهما.',
    explanationEn: 'Uthman ibn Affan (RA), who married two daughters of the Prophet ﷺ.',
  },
];

export interface CardThemePreset {
  id: string;
  nameAr: string;
  nameEn: string;
  bgStops: [string, string, string];
  accent: string;
  text: string;
  muted: string;
  border: string;
}

export const CARD_STUDIO_THEMES: readonly CardThemePreset[] = [
  {
    id: 'emerald-haramain',
    nameAr: 'زمرد الحرمين',
    nameEn: 'Haramain Emerald',
    bgStops: ['#041b15', '#0a3327', '#020c0a'],
    accent: '#fbbf24',
    text: '#f8fafc',
    muted: '#a7f3d0',
    border: 'rgba(251, 191, 36, 0.45)',
  },
  {
    id: 'midnight-gold',
    nameAr: 'ذهب الليل الملكي',
    nameEn: 'Midnight Royal Gold',
    bgStops: ['#060919', '#111b3a', '#03050e'],
    accent: '#f59e0b',
    text: '#ffffff',
    muted: '#fde68a',
    border: 'rgba(245, 158, 11, 0.45)',
  },
  {
    id: 'liquid-sapphire',
    nameAr: 'زجاج الياقوت السائل',
    nameEn: 'Liquid Sapphire',
    bgStops: ['#071426', '#0e3059', '#030a14'],
    accent: '#38bdf8',
    text: '#f0f9ff',
    muted: '#bae6fd',
    border: 'rgba(56, 189, 248, 0.45)',
  },
  {
    id: 'madinah-rose',
    nameAr: 'شفق المدينة',
    nameEn: 'Madinah Dusk',
    bgStops: ['#220919', '#42142d', '#11040c'],
    accent: '#fb7185',
    text: '#fff1f2',
    muted: '#fecdd3',
    border: 'rgba(251, 113, 133, 0.45)',
  },
  {
    id: 'desert-dawn',
    nameAr: 'فجر الصحراء الدافئ',
    nameEn: 'Desert Dawn',
    bgStops: ['#24140a', '#4a2611', '#140b05'],
    accent: '#fb923c',
    text: '#fff7ed',
    muted: '#fed7aa',
    border: 'rgba(251, 146, 60, 0.45)',
  },
  {
    id: 'royal-ivory',
    nameAr: 'رقّ المخطوطات العاجي',
    nameEn: 'Manuscript Ivory',
    bgStops: ['#fdf8ee', '#f5e9d3', '#efe0c2'],
    accent: '#92400e',
    text: '#1c1917',
    muted: '#78350f',
    border: 'rgba(146, 64, 14, 0.35)',
  },
];

export interface CardQuotePreset {
  id: string;
  text: string;
  source: string;
}

export const CARD_STUDIO_QUOTES: readonly CardQuotePreset[] = [
  {
    id: 'q-1',
    text: '﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾',
    source: 'سورة الرعد — آية ٢٨',
  },
  {
    id: 'q-2',
    text: '﴿ فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا ﴾',
    source: 'سورة الشرح — آية ٥–٦',
  },
  {
    id: 'q-3',
    text: '﴿ وَمَنْ يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ ﴾',
    source: 'سورة الطلاق — آية ٣',
  },
  {
    id: 'q-4',
    text: '﴿ رَبِّ اشْرَحْ لِي صَدْرِي ۝ وَيَسِّرْ لِي أَمْرِي ﴾',
    source: 'سورة طه — آية ٢٥–٢٦',
  },
  {
    id: 'q-5',
    text: '«لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ»',
    source: 'دعوة ذي النون — سورة الأنبياء',
  },
  {
    id: 'q-6',
    text: '﴿ وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ ﴾',
    source: 'سورة البقرة — آية ١٨٦',
  },
];

export const KHUSHU_VERSES: readonly { arabic: string; ref: string }[] = [
  { arabic: '﴿ قَدْ أَفْلَحَ الْمُؤْمِنُونَ ۝ الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ ﴾', ref: 'المؤمنون: ١–٢' },
  { arabic: '﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾', ref: 'الرعد: ٢٨' },
  { arabic: '﴿ وَاسْجُدْ وَاقْتَرِبْ ﴾', ref: 'العلق: ١٩' },
  { arabic: '﴿ إِنَّنِي أَنَا اللَّهُ لَا إِلَهَ إِلَّا أَنَا فَاعْبُدْنِي وَأَقِمِ الصَّلَاةَ لِذِكْرِي ﴾', ref: 'طه: ١٤' },
  { arabic: '﴿ فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ ﴾', ref: 'البقرة: ١٥٢' },
];
